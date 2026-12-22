import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { PatinadorModel, type PatinadorLook, type PatinadorRig } from "./Patinador";

// El del patinete como enemigo (el modelo está en Patinador.tsx): se orienta hacia donde va, se
// tumba en las curvas, se agacha al embestir, suelta una mano para disparar y, al derribarlo,
// el patín se va al suelo de lado y derrapa.
const SCALE = 1.5;
const WHEEL = 0.135 * SCALE;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const lineMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.75, toneMapped: false, depthWrite: false });
const lineGeo = new THREE.BoxGeometry(0.035, 0.035, 1).translate(0, 0, -0.5);

export function PatinadorEnemy({ id, look }: { id: string; look: PatinadorLook }) {
  const root = useRef<THREE.Group>(null);
  const tip = useRef<THREE.Group>(null);
  const rig = useRef<PatinadorRig>(null);
  const lines = useRef<THREE.Group>(null);
  const style = useMemo(() => look, []); // no cambia de gorra si se pasa de nivel con él en pantalla
  const S = useMemo(() => ({ x: NaN, z: 0, yaw: NaN, speed: 0, steer: 0, crouch: 0, shoot: 0, hit: 0, hp: NaN, spin: 0, side: 1 }), []);
  useFrame((state, delta) => {
    const e = useArcadeGame.getState().enemies.find((q) => q.id === id);
    const g = root.current;
    if (!e || !g || !rig.current || !tip.current) return;
    const dt = Math.max(1e-3, Math.min(delta, 0.05)), t = state.clock.elapsedTime;
    if (Number.isNaN(S.x)) {
      S.x = e.position.x;
      S.z = e.position.z;
      S.yaw = e.skate?.h ?? Math.PI;
    }
    const dx = e.position.x - S.x, dz = e.position.z - S.z, d = Math.hypot(dx, dz);
    S.x = e.position.x;
    S.z = e.position.z;
    if (d > 6) S.yaw = e.skate?.h ?? S.yaw; // ha dado la vuelta fuera de la pantalla
    if (d / dt < 60) S.speed += (d / dt - S.speed) * Math.min(1, dt * 7);
    let rate = 0;
    if (d > 0.004 && d < 6 && !e.dying) {
      const step = wrap(Math.atan2(dx, dz) - S.yaw) * Math.min(1, dt * 8);
      S.yaw += step;
      rate = step / dt;
    }
    S.steer += (Math.max(-1, Math.min(1, rate * 0.3)) - S.steer) * Math.min(1, dt * 7);
    S.spin += (S.speed * dt) / WHEEL;
    if (e.health < S.hp) S.hit = 1;
    S.hp = e.health;
    S.hit = Math.max(0, S.hit - dt / 0.35);
    // Suelta una mano mientras dispara
    const ph = e.skate?.phase;
    const aim = !e.dying && (ph === "circle" || (ph === "pass" && e.skate!.a > 0) || (e.lastShotTime !== undefined && t - e.lastShotTime < 0.35)) ? 1 : 0;
    S.shoot += (aim - S.shoot) * Math.min(1, dt * 14);
    S.crouch += ((e.charging ? 1 : 0) - S.crouch) * Math.min(1, dt * 8);

    // Derribado: cae de lado y derrapa girando
    const p = e.dying ? e.dyingProgress || 0 : 0;
    const fall = Math.min(1, p * 3);
    const f = fall * fall;
    if (!e.dying) S.side = S.steer < 0 ? -1 : 1;
    g.rotation.y = S.yaw + S.side * (1 - (1 - p) * (1 - p)) * 1.9;
    const slide = (1 - (1 - p) * (1 - p)) * 1.6;
    g.position.set(Math.sin(S.yaw) * slide, 0, Math.cos(S.yaw) * slide);
    tip.current.rotation.z = -S.side * f * 1.42;
    tip.current.position.y = f * 0.12 + Math.sin(Math.PI * fall) * 0.25;
    g.scale.setScalar(Math.max(0.001, 1 - Math.max(0, (p - 0.85) / 0.15)));
    rig.current.pose({ t, speed: S.speed, steer: S.steer * (1 - f), crouch: S.crouch, shoot: S.shoot, hit: S.hit * S.hit, fall: f, spin: S.spin });
    const l = lines.current!;
    l.visible = S.speed > 7 && !e.dying;
    if (l.visible) l.children.forEach((c, i) => (c.scale.z = 0.7 + Math.abs(Math.sin(t * 25 + i * 1.7)) * 1.1));
  });
  return (
    <group position={[0, -0.5, 0]}>
      <group ref={root}>
        <group ref={tip}>
          <PatinadorModel ref={rig} look={style} scale={SCALE} />
        </group>
        <group ref={lines} visible={false}>
          {[[-0.45, 0.5], [0.45, 0.7], [-0.35, 1.5], [0.35, 1.9]].map(([x, y], i) => (
            <mesh key={i} geometry={lineGeo} material={lineMat} position={[x, y, -1.2]} />
          ))}
        </group>
      </group>
    </group>
  );
}
