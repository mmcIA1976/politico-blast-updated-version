import { createContext, useContext, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

// Animación de ataque de los enemigos en tres tiempos, como en los dibujos animados:
//  1. Anticipación (WINDUP s antes del disparo): se giran hacia el jugador, se encogen y se
//     echan hacia atrás temblando mientras se carga una bola de energía delante de la boca.
//  2. Acción (el disparo): estirón y embestida hacia delante con un fogonazo.
//  3. Recuperación (RECOVER s): vuelven a su postura con un pequeño rebote.
// Los cuerpos (pulpo, cangrejo) leen el mismo estado para mover tentáculos y pinzas.
export const WINDUP = 0.6;
export const RECOVER = 0.45;

export type AttackState = { wind: number; rec: number; yaw: number };
export const AttackContext = createContext<React.MutableRefObject<AttackState> | null>(null);
export const useAttack = () => useContext(AttackContext);

const ease = (x: number) => x * x * (3 - 2 * x);
const orbMat = new THREE.MeshBasicMaterial({ color: "#ff9a1f", transparent: true, opacity: 0.9, depthWrite: false });
const orbCore = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.95, depthWrite: false });
const flashMat = new THREE.MeshBasicMaterial({ color: "#ffb02e", transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
const sphere = new THREE.SphereGeometry(1, 14, 10);
const ring = new THREE.RingGeometry(0.6, 1, 20);

// mouth: dónde nace el disparo, en coordenadas del enemigo (mirando a -z)
// style "orb": bola de energía y fogonazo (cangrejo, gorila, pingüino)
// style "hop": sin bola; mueve las patas cada vez más rápido y al disparar da un saltito (pulpo)
export function AttackPose({ id, children, mouth = [0, 1.55, -1.0] as [number, number, number], strength = 1, style = "orb" }: { id: string; children: ReactNode; mouth?: [number, number, number]; strength?: number; style?: "orb" | "hop" }) {
  const state = useRef<AttackState>({ wind: 0, rec: 1, yaw: 0 });
  const body = useRef<THREE.Group>(null);
  const turn = useRef<THREE.Group>(null);
  const orb = useRef<THREE.Group>(null);
  const flash = useRef<THREE.Mesh>(null);
  const seed = useMemo(() => Math.random() * 10, []);

  useFrame((s) => {
    const game = useArcadeGame.getState();
    const e = game.enemies.find((x) => x.id === id);
    if (!e) return;
    const now = s.clock.getElapsedTime();
    const p = game.playerPosition;
    const st = state.current;
    const ahead = e.position.z > p.z - 3;
    // 1. Anticipación
    const w = !e.dying && ahead && e.shootTimer < WINDUP ? 1 - e.shootTimer / WINDUP : 0;
    st.wind = w;
    // 3. Recuperación desde el último disparo
    st.rec = e.lastShotTime !== undefined ? THREE.MathUtils.clamp((now - e.lastShotTime) / RECOVER, 0, 1) : 1;
    // Se gira hacia el jugador al apuntar y mantiene el giro hasta recuperarse
    const target = Math.atan2(-(p.x - e.position.x), -(p.z - e.position.z));
    const aim = Math.max(st.wind, 1 - st.rec);
    st.yaw += (target * aim - st.yaw) * 0.2;

    const a = ease(st.wind) * strength;
    const r = 1 - st.rec; // 1 justo al disparar → 0 recuperado
    const kick = r * r * strength;
    const tremble = a > 0.6 ? Math.sin(now * 70 + seed) * 0.04 * a : 0;
    if (turn.current) turn.current.rotation.y = st.yaw;
    if (body.current) {
      // Encoge y se echa atrás (anticipación) / se estira y embiste (acción) / rebota (recuperación)
      const bounce = st.rec < 1 ? Math.sin(st.rec * Math.PI * 2) * 0.06 * (1 - st.rec) : 0;
      body.current.scale.set(1 + a * 0.12 - kick * 0.08, 1 - a * 0.2 + kick * 0.22 + bounce, 1 + a * 0.12 - kick * 0.08);
      body.current.rotation.x = a * 0.28 - kick * 0.42;
      body.current.rotation.z = tremble;
      body.current.position.z = -kick * 0.55 + a * 0.15;
      if (style === "hop") {
        // Saltito al disparar y pequeño aplastamiento al caer
        const hop = st.rec < 1 ? Math.sin(Math.min(1, st.rec * 1.4) * Math.PI) : 0;
        const land = st.rec > 0.7 && st.rec < 1 ? Math.sin(((st.rec - 0.7) / 0.3) * Math.PI) * 0.15 : 0;
        body.current.position.y = hop * 0.75;
        body.current.position.z = -kick * 0.25 + a * 0.05;
        body.current.rotation.x = a * 0.12 - kick * 0.15;
        body.current.scale.set(1 + a * 0.08 + land, 1 - a * 0.12 + hop * 0.1 - land, 1 + a * 0.08 + land);
      }
    }
    if (orb.current) {
      // Bola de energía que crece y parpadea; desaparece al disparar
      const show = style === "orb" && a > 0.05 && r < 0.05;
      orb.current.visible = show;
      if (show) {
        const k = a * (0.46 + Math.sin(now * 40) * 0.05);
        orb.current.scale.setScalar(k);
        orbMat.opacity = 0.55 + a * 0.4;
      }
    }
    if (flash.current) {
      // Fogonazo que se abre al disparar
      flash.current.visible = style === "orb" && r > 0.45;
      const k = 0.6 + (1 - r) * 2.2;
      flash.current.scale.setScalar(k);
      (flash.current.material as THREE.MeshBasicMaterial).opacity = r * 0.85;
    }
  });

  return (
    <AttackContext.Provider value={state}>
      <group ref={turn}>
        <group ref={body}>{children}</group>
        <group ref={orb} position={mouth} visible={false}>
          <mesh geometry={sphere} material={orbMat} />
          <mesh geometry={sphere} material={orbCore} scale={0.5} />
        </group>
        <mesh ref={flash} geometry={ring} material={flashMat} position={[mouth[0], mouth[1], mouth[2] - 0.9]} visible={false} />
      </group>
    </AttackContext.Provider>
  );
}
