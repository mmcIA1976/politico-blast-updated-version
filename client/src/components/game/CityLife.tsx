import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { toonRamp } from "./comic";
import { cityTheme } from "./cityThemes";

// Vida en las calles de Santiago: peregrinos que caminan por las aceras, palomas que
// picotean (y salen volando si te acercas) y el orballo, la lluvia fina gallega.
export const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const mats = new Map<string, THREE.MeshToonMaterial>();
export const m = (c: string) => {
  if (!mats.has(c)) mats.set(c, new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp }));
  return mats.get(c)!;
};
export const G = {
  body: new THREE.CapsuleGeometry(0.24, 0.45, 4, 10),
  leg: new THREE.CapsuleGeometry(0.09, 0.4, 3, 6).translate(0, -0.25, 0),
  head: new THREE.SphereGeometry(0.2, 12, 10),
  pack: new THREE.BoxGeometry(0.42, 0.5, 0.26),
  brim: new THREE.CylinderGeometry(0.32, 0.32, 0.04, 14),
  crown: new THREE.CylinderGeometry(0.16, 0.19, 0.16, 12),
  staff: new THREE.CylinderGeometry(0.03, 0.03, 1.7, 6),
  gourd: new THREE.SphereGeometry(0.08, 8, 6),
  shell: new THREE.CircleGeometry(0.12, 10, 0, Math.PI),
  pigeon: new THREE.SphereGeometry(1, 10, 8),
};

export const JACKETS = ["#e8392f", "#2d5c9e", "#3cb371", "#ffb020", "#7a2fb8", "#ff7ad9", "#2a9d8f"];
export const SKINS = ["#f1c7a5", "#e0a77a", "#c68b5e", "#8d5a3b"];

export function Part({ geo, color, at, rot, scale = 1, line = 1.15 }: { geo: THREE.BufferGeometry; color: string; at: [number, number, number]; rot?: [number, number, number]; scale?: number | [number, number, number]; line?: number }) {
  const s: [number, number, number] = typeof scale === "number" ? [scale, scale, scale] : scale;
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={m(color)} scale={s} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={s.map((v) => v * line) as [number, number, number]} />}
    </group>
  );
}

type Walker = { x: number; z: number; dir: 1 | -1; speed: number; jacket: string; skin: string; hat: boolean; phase: number };

function Pilgrim({ w, refs, i }: { w: Walker; refs: React.MutableRefObject<(THREE.Group | null)[][]>; i: number }) {
  return (
    <group ref={(el) => ((refs.current[i] ??= [])[0] = el)} rotation={[0, w.dir > 0 ? 0 : Math.PI, 0]}>
      <group ref={(el) => ((refs.current[i] ??= [])[1] = el)} position={[-0.11, 0.62, 0]}>
        <Part geo={G.leg} color="#3a3a48" at={[0, 0, 0]} />
      </group>
      <group ref={(el) => ((refs.current[i] ??= [])[2] = el)} position={[0.11, 0.62, 0]}>
        <Part geo={G.leg} color="#3a3a48" at={[0, 0, 0]} />
      </group>
      <Part geo={G.body} color={w.jacket} at={[0, 1.0, 0]} />
      <Part geo={G.pack} color="#6b4430" at={[0, 1.08, -0.3]} />
      <mesh geometry={G.shell} material={m("#ffd34d")} position={[0, 1.18, -0.44]} rotation={[0, Math.PI, 0]} />
      <Part geo={G.head} color={w.skin} at={[0, 1.55, 0.02]} />
      {w.hat ? (
        <>
          <Part geo={G.brim} color="#c9a25b" at={[0, 1.68, 0.02]} line={1.08} />
          <Part geo={G.crown} color="#c9a25b" at={[0, 1.76, 0.02]} />
        </>
      ) : (
        <Part geo={G.head} color="#3a3a48" at={[0, 1.62, -0.02]} scale={[1.02, 0.7, 1.02]} />
      )}
      {/* Bordón con calabaza */}
      <group position={[0.32, 1.0, 0.15]} rotation={[0.15, 0, -0.05]}>
        <Part geo={G.staff} color="#8f6538" at={[0, 0, 0]} line={1.3} />
        <Part geo={G.gourd} color="#e2b56a" at={[0.06, 0.55, 0]} />
      </group>
    </group>
  );
}

const RAIN = 700;

export function CityLife() {
  const level = useArcadeGame((s) => s.level);
  const theme = cityTheme(level);
  if (!theme?.camino) return null;
  return <SantiagoLife />;
}

function SantiagoLife() {
  // Peregrinos por ambas aceras, en los dos sentidos
  const walkers = useMemo<Walker[]>(() => {
    const out: Walker[] = [];
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1;
      out.push({
        x: side * (16 + (i % 3) * 1.2),
        z: i * 7,
        dir: i % 3 === 0 ? -1 : 1,
        speed: 1.1 + (i % 4) * 0.25,
        jacket: JACKETS[i % JACKETS.length],
        skin: SKINS[i % SKINS.length],
        hat: i % 2 === 0,
        phase: i * 1.3,
      });
    }
    return out;
  }, []);
  const parts = useRef<(THREE.Group | null)[][]>([]);
  const holders = useRef<(THREE.Group | null)[]>([]);

  // Bandadas de palomas
  const flocks = useMemo(() => [0, 1, 2].map((i) => ({ x: (i % 2 ? 1 : -1) * (15 + i), z: 12 + i * 18, flying: 0 })), []);
  const flockRefs = useRef<(THREE.Group | null)[]>([]);
  const birdRefs = useRef<(THREE.Group | null)[][]>([]);

  // Orballo: gotas finas alrededor de la cámara
  const rain = useRef<THREE.InstancedMesh>(null);
  const drops = useMemo(() => Array.from({ length: RAIN }, () => [Math.random() * 60 - 30, Math.random() * 16, Math.random() * 60 - 15]), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const pz = playerWorldPosition.z;
    const t = state.clock.elapsedTime;

    walkers.forEach((w, i) => {
      w.z += w.dir * w.speed * dt;
      if (w.z < pz - 16) w.z += 70;
      if (w.z > pz + 54) w.z -= 70;
      const g = holders.current[i];
      if (g) g.position.set(w.x, 0, w.z);
      const p = parts.current[i];
      if (p) {
        const sw = Math.sin(t * w.speed * 5 + w.phase) * 0.5;
        if (p[1]) p[1].rotation.x = sw;
        if (p[2]) p[2].rotation.x = -sw;
        if (p[0]) p[0].position.y = Math.abs(Math.sin(t * w.speed * 5 + w.phase)) * 0.05;
      }
    });

    flocks.forEach((f, i) => {
      if (f.z < pz - 16) {
        f.z += 70;
        f.flying = 0;
      }
      const near = Math.hypot(playerWorldPosition.x - f.x, pz - f.z) < 5;
      if (near && f.flying === 0) f.flying = 0.001;
      if (f.flying > 0) f.flying += dt;
      const g = flockRefs.current[i];
      if (g) {
        g.position.set(f.x, f.flying > 0 ? f.flying * f.flying * 6 : 0, f.z + f.flying * 4);
        g.visible = f.flying < 2.5;
      }
      (birdRefs.current[i] || []).forEach((b, k) => {
        if (!b) return;
        if (f.flying > 0) b.rotation.x = Math.sin(t * 30 + k) * 0.4;
        else b.rotation.x = Math.max(0, Math.sin(t * 6 + k * 2)) * 0.7; // picotean
      });
    });

    const r = rain.current;
    if (r) {
      const cx = playerWorldPosition.x;
      drops.forEach((d, i) => {
        d[1] -= dt * 14;
        if (d[1] < 0) {
          d[1] += 16;
          d[0] = Math.random() * 60 - 30;
          d[2] = Math.random() * 60 - 15;
        }
        dummy.position.set(cx + d[0], d[1], pz + d[2]);
        dummy.updateMatrix();
        r.setMatrixAt(i, dummy.matrix);
      });
      r.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      {walkers.map((w, i) => (
        <group key={i} ref={(el) => (holders.current[i] = el)}>
          <Pilgrim w={w} refs={parts} i={i} />
        </group>
      ))}
      {flocks.map((f, i) => (
        <group key={i} ref={(el) => (flockRefs.current[i] = el)}>
          {[0, 1, 2, 3, 4].map((k) => (
            <group key={k} position={[Math.cos(k * 1.7) * 0.9, 0, Math.sin(k * 2.3) * 0.9]} rotation={[0, k * 1.3, 0]}>
              <group ref={(el) => ((birdRefs.current[i] ??= [])[k] = el)} position={[0, 0.18, 0]}>
                <Part geo={G.pigeon} color="#8c8f9e" at={[0, 0, 0]} scale={[0.14, 0.12, 0.2]} line={1.2} />
                <Part geo={G.pigeon} color="#6b7a8c" at={[0, 0.1, 0.16]} scale={0.08} line={1.2} />
              </group>
            </group>
          ))}
        </group>
      ))}
      <instancedMesh ref={rain} args={[undefined as any, undefined as any, RAIN]} frustumCulled={false}>
        <boxGeometry args={[0.025, 0.55, 0.025]} />
        <meshBasicMaterial color="#d8e6f2" transparent opacity={0.45} depthWrite={false} />
      </instancedMesh>
    </>
  );
}
