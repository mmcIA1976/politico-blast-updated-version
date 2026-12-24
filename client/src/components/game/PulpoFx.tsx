import { useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { sfxClank } from "@/lib/retroSfx";
import type { EntranceFx } from "./entrances";

// Dibujo de las entradas especiales de los pulpos (entrances.ts):
//  - leap: salta desde un balcón dando una voltereta y cae en la calzada
//  - bounce: cae del cielo y viene dando botes; se estira al volar y se aplasta al caer
//  - manhole: una tapa de alcantarilla tiembla, sale volando y asoma el pulpo
// El grupo del enemigo está a y = 0.5 sobre el suelo, y sube con él al botar
const GROUND = -0.48;
const LEAP = 0.8, FALL = 0.6, SHAKE = 0.6, RISE = 0.5;
const disc = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
const ring = new THREE.RingGeometry(0.75, 1, 28).rotateX(-Math.PI / 2);
const puff = new THREE.IcosahedronGeometry(1, 1);
const lidGeo = new THREE.CylinderGeometry(1.12, 1.12, 0.13, 24);
const lidInk = new THREE.CylinderGeometry(1.2, 1.2, 0.17, 24);
const rib = new THREE.BoxGeometry(1.5, 0.05, 0.14);
const rim = new THREE.RingGeometry(1.08, 1.32, 28).rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.3, depthWrite: false });
const dustBase = new THREE.MeshBasicMaterial({ color: "#efe6d2", transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
const holeBase = new THREE.MeshBasicMaterial({ color: "#0c0a10", transparent: true, opacity: 1, depthWrite: false });
const lidMat = new THREE.MeshToonMaterial({ color: "#7b808c", gradientMap: toonRamp });
const ribMat = new THREE.MeshToonMaterial({ color: "#555a66", gradientMap: toonRamp });
const inkMat = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });

export function PulpoFx({ fx, spawnTime, side, x, y, z, children }: { fx: Exclude<EntranceFx, "drop">; spawnTime: number; side: number; x: number; y: number; z: number; children: ReactNode }) {
  const body = useRef<THREE.Group>(null), shadow = useRef<THREE.Mesh>(null), dust = useRef<THREE.Group>(null);
  const hole = useRef<THREE.Group>(null), lid = useRef<THREE.Group>(null);
  const home = useMemo(() => ({ x, z, spin: Math.random() < 0.5 ? -1 : 1 }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const mats = useMemo(() => ({ dust: dustBase.clone(), hole: holeBase.clone() }), []);
  const st = useRef({ up: true, land: -9, clank: 0 });
  const now = useRef({ x, y, z });
  now.current = { x, y, z };

  useFrame((state) => {
    const a = state.clock.elapsedTime - spawnTime, t = state.clock.elapsedTime, g = body.current, s = st.current;
    if (!g) return;
    const h = now.current.y - 0.5; // lo que va por el aire (botes)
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
      g.position.set(0, -3.4 * (1 - e) + Math.sin(u * Math.PI) * 1.3, 0);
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
    // La boca de la alcantarilla se queda en su sitio aunque el pulpo se vaya
    const fade = a < 2.6 ? 1 : Math.max(0, 1 - (a - 2.6) / 0.8);
    const hg = hole.current, l = lid.current;
    if (!hg || !l) return;
    hg.visible = fade > 0.01;
    hg.position.set(home.x - now.current.x, GROUND - h, home.z - now.current.z);
    mats.hole.opacity = fade;
    if (a < SHAKE) {
      // Tiembla cada vez más
      const k = a / SHAKE;
      l.position.set(Math.sin(a * 60) * 0.07 * k, 0.09 + Math.abs(Math.sin(a * 34)) * 0.22 * k, 0);
      l.rotation.set(Math.sin(a * 41) * 0.16 * k, 0, Math.cos(a * 37) * 0.16 * k);
      l.scale.setScalar(Math.min(1, a / 0.15));
    } else {
      // Vuela dando vueltas y cae al lado
      const u = Math.min(1, (a - SHAKE) / 0.95), b = Math.max(0, a - SHAKE - 0.95);
      const wob = Math.max(0, 1 - b / 0.5) * (u >= 1 ? 1 : 0);
      l.position.set(home.spin * 2.7 * u, 0.09 + Math.sin(u * Math.PI) * 4.6, 0.4 * u);
      l.rotation.set(u < 1 ? u * Math.PI * 6 : Math.sin(b * 40) * 0.2 * wob, 0, u < 1 ? u * Math.PI * 2 * home.spin : Math.cos(b * 36) * 0.2 * wob);
      l.scale.setScalar(Math.max(0.001, fade));
      if (s.clank === 0 || (s.clank === 1 && u >= 1)) {
        s.clank++;
        sfxClank();
      }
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
      <group ref={body} position={[0, fx === "manhole" ? -3.4 : 16, 0]} visible={fx !== "manhole"}>
        {children}
      </group>
      {fx !== "manhole" && <mesh ref={shadow} geometry={disc} material={shadowMat} visible={false} />}
      <group ref={dust} position={[0, GROUND + 0.05, 0]} visible={false}>
        <mesh geometry={ring} material={mats.dust} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} geometry={puff} material={mats.dust} position={[Math.cos(i * 1.05) * 0.9, 0.15, Math.sin(i * 1.05) * 0.9]} scale={0.22} />
        ))}
      </group>
      {fx === "manhole" && (
        <group ref={hole} position={[0, GROUND, 0]}>
          <mesh geometry={disc} material={mats.hole} position={[0, 0.025, 0]} scale={1.12} />
          <mesh geometry={rim} material={ribMat} position={[0, 0.03, 0]} />
          <group ref={lid} scale={0.001}>
            <mesh geometry={lidGeo} material={lidMat} castShadow />
            <mesh geometry={lidInk} material={inkMat} />
            {[-0.45, 0, 0.45].map((d) => (
              <mesh key={d} geometry={rib} material={ribMat} position={[0, 0.08, d]} />
            ))}
          </group>
        </group>
      )}
    </>
  );
}
