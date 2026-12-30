import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { addHole, LID_SHAKE } from "./holes";
import type { EntranceFx } from "./entrances";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

// Dibujo de las entradas especiales de los pulpos (entrances.ts):
//  - leap: salta desde un balcón dando una voltereta y cae en la calzada
//  - bounce: cae del cielo y viene dando botes; se estira al volar y se aplasta al caer
//  - manhole: sale de una alcantarilla cuando salta la tapa
// El grupo del enemigo está a y = 0.5 sobre el suelo, y sube con él al botar
const GROUND = -0.48;
const LEAP = 0.8, FALL = 0.6, SHAKE = LID_SHAKE, RISE = 0.5;
const disc = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
const ring = new THREE.RingGeometry(0.75, 1, 28).rotateX(-Math.PI / 2);
const puff = new THREE.IcosahedronGeometry(1, 1);
const shadowMat = new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.3, depthWrite: false });
const dustBase = new THREE.MeshBasicMaterial({ color: "#efe6d2", transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });

export function PulpoFx({ id, fx, spawnTime, side, x, z, children }: { id: string; fx: Exclude<EntranceFx, "drop">; spawnTime: number; side: number; x: number; z: number; children: ReactNode }) {
  const body = useRef<THREE.Group>(null), shadow = useRef<THREE.Mesh>(null), dust = useRef<THREE.Group>(null);
  const home = useMemo(() => ({ x, z, spin: Math.random() < 0.5 ? -1 : 1 }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const mats = useMemo(() => ({ dust: dustBase.clone() }), []);
  // La alcantarilla queda abierta para el resto del nivel (Manholes.tsx)
  useEffect(() => {
    if (fx === "manhole") addHole(home.x, home.z, spawnTime);
  }, [fx, home, spawnTime]);
  const st = useRef({ up: true, land: -9 });
  const lastY = useRef(0.5);

  useFrame((state) => {
    const a = state.clock.elapsedTime - spawnTime, t = state.clock.elapsedTime, g = body.current, s = st.current;
    if (!g) return;
    lastY.current = useArcadeGame.getState().enemies.find((e) => e.id === id)?.position.y ?? lastY.current;
    const h = lastY.current - 0.5; // lo que va por el aire (botes)
    let air = 0;
    if (fx === "leap" && a < LEAP) {
      const u = a / LEAP;
      air = 6.5 * (1 - u * u) + Math.sin(u * Math.PI) * 2.2;
      g.position.set(side * 12.5 * (1 - u), air, 0);
      g.rotation.z = side * Math.PI * 2 * (1 - u);
    } else if (fx === "bounce" && a < FALL) {
      const u = a / FALL;
      air = 16 * (1 - u * u);
      g.position.set(0, air, 0);
    } else if (fx === "manhole") {
      // Debajo del suelo hasta que salta la tapa; sale de golpe y da un saltito
      const u = Math.max(0, Math.min(1, (a - SHAKE) / RISE));
      const e = 1 - (1 - u) * (1 - u);
      g.visible = a > SHAKE;
      g.position.set(0, -4.6 * (1 - e) + Math.sin(u * Math.PI) * 1.3, 0);
      g.rotation.y = (1 - e) * 5 * home.spin;
    } else {
      g.position.set(0, 0, 0);
      g.rotation.z = 0;
    }
    if (fx !== "manhole") {
      const up = air > 0.01 || h > 0.02;
      if (s.up && !up) s.land = t;
      s.up = up;
      const q = t - s.land, sq = up ? 0 : Math.max(0, 1 - q / 0.26);
      if (up) g.scale.set(0.9, 1.15, 0.9);
      else g.scale.set(1 + sq * 0.38, 1 - sq * 0.42, 1 + sq * 0.38);
      if (shadow.current) {
        shadow.current.visible = up;
        shadow.current.position.y = GROUND - h + 0.02;
        shadow.current.scale.setScalar(Math.max(0.5, 1.5 - (air + h) * 0.075));
      }
      if (dust.current) {
        const u = q / 0.6;
        dust.current.visible = !up && u < 1;
        if (dust.current.visible) {
          dust.current.scale.setScalar(1 + u * 2.2);
          mats.dust.opacity = 0.8 * (1 - u);
        }
      }
      return;
    }
    if (dust.current) {
      const u = (a - SHAKE) / 0.7;
      dust.current.visible = u > 0 && u < 1;
      dust.current.scale.setScalar(1 + Math.max(0, u) * 1.8);
      mats.dust.opacity = 0.7 * (1 - u);
    }
  });

  return (
    <>
      <group ref={body} position={[0, fx === "manhole" ? -4.6 : 16, 0]} visible={fx !== "manhole"}>
        {children}
      </group>
      {fx !== "manhole" && <mesh ref={shadow} geometry={disc} material={shadowMat} visible={false} />}
      <group ref={dust} position={[0, GROUND + 0.05, 0]} visible={false}>
        <mesh geometry={ring} material={mats.dust} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} geometry={puff} material={mats.dust} position={[Math.cos(i * 1.05) * 0.9, 0.15, Math.sin(i * 1.05) * 0.9]} scale={0.22} />
        ))}
      </group>
    </>
  );
}
