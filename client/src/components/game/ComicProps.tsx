import * as THREE from "three";
import { Ink, toonRamp } from "./comic";

type Pos = [number, number, number];

function Box({ size, at, color, glow }: { size: Pos; at: Pos; color: string; glow?: boolean }) {
  return (
    <mesh position={at} castShadow>
      <boxGeometry args={size} />
      <meshToonMaterial color={color} gradientMap={toonRamp} emissive={glow ? color : "#000000"} emissiveIntensity={glow ? 0.7 : 0} />
      <Ink />
    </mesh>
  );
}

export function ComicLamp({ position }: { position: Pos }) {
  const arm = position[0] > 0 ? -1 : 1;
  return (
    <group position={position}>
      <Box size={[0.18, 3.6, 0.18]} at={[0, 1.8, 0]} color="#33405c" />
      <Box size={[1, 0.14, 0.14]} at={[arm * 0.5, 3.6, 0]} color="#33405c" />
      <Box size={[0.6, 0.25, 0.4]} at={[arm * 1, 3.5, 0]} color="#ffe27a" glow />
    </group>
  );
}

export function ComicBench({ position }: { position: Pos }) {
  return (
    <group position={position}>
      <Box size={[1.2, 0.14, 0.55]} at={[0, 0.35, 0]} color="#b06a32" />
      <Box size={[1.2, 0.45, 0.1]} at={[0, 0.7, -0.24]} color="#b06a32" />
      <Box size={[0.1, 0.3, 0.45]} at={[-0.45, 0.15, 0]} color="#3d4458" />
      <Box size={[0.1, 0.3, 0.45]} at={[0.45, 0.15, 0]} color="#3d4458" />
    </group>
  );
}

export { ComicCar } from "./ComicCar";

// ---------- Objetos de parque ----------
const parkInk = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const parkMats = new Map<string, THREE.MeshToonMaterial>();
const pm = (c: string, glow = 0) => {
  const k = c + glow;
  if (!parkMats.has(k)) parkMats.set(k, new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp, emissive: glow ? c : "#000000", emissiveIntensity: glow }));
  return parkMats.get(k)!;
};
const PG = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 24),
  bowl: new THREE.CylinderGeometry(1, 0.6, 1, 20),
  ball: new THREE.IcosahedronGeometry(1, 1),
  jet: new THREE.ConeGeometry(1, 1, 10),
};
function PP({ geo, color, at, scale, line = 0.05, glow = 0 }: { geo: THREE.BufferGeometry; color: string; at: Pos; scale: Pos; line?: number; glow?: number }) {
  return (
    <group position={at}>
      <mesh geometry={geo} material={pm(color, glow)} scale={scale} castShadow />
      {line > 0 && <mesh geometry={geo} material={parkInk} scale={scale.map((v) => v + line * 2) as Pos} />}
    </group>
  );
}

export function ComicPlanter({ position }: { position: Pos }) {
  const flowers = ["#ff4d6d", "#ffd34d", "#b44dff", "#ffffff", "#ff8a1a"];
  return (
    <group position={position}>
      <PP geo={PG.box} color="#c8653d" at={[0, 0.32, 0]} scale={[1.05, 0.64, 1.05]} />
      <PP geo={PG.box} color="#e2894f" at={[0, 0.66, 0]} scale={[1.15, 0.1, 1.15]} line={0.03} />
      <PP geo={PG.box} color="#5a3a24" at={[0, 0.7, 0]} scale={[0.9, 0.06, 0.9]} line={0} />
      <PP geo={PG.ball} color="#3f8a3f" at={[0, 0.95, 0]} scale={[0.45, 0.3, 0.45]} line={0.03} />
      {[[0.28, 0.28], [-0.28, 0.28], [0.28, -0.28], [-0.28, -0.28], [0, 0]].map(([x, z], i) => (
        <PP key={i} geo={PG.ball} color={flowers[i]} at={[x, 1.12 + (i === 4 ? 0.12 : 0), z]} scale={[0.16, 0.16, 0.16]} line={0.04} />
      ))}
    </group>
  );
}

export function ComicFountain({ position }: { position: Pos }) {
  return (
    <group position={position}>
      <PP geo={PG.cyl} color="#e8dcc4" at={[0, 0.25, 0]} scale={[1.6, 0.5, 1.6]} />
      <PP geo={PG.cyl} color="#4aa3df" at={[0, 0.47, 0]} scale={[1.4, 0.06, 1.4]} line={0} glow={0.15} />
      <PP geo={PG.cyl} color="#d8ccb0" at={[0, 0.9, 0]} scale={[0.25, 1, 0.25]} />
      <PP geo={PG.bowl} color="#e8dcc4" at={[0, 1.45, 0]} scale={[0.75, 0.25, 0.75]} />
      <PP geo={PG.cyl} color="#4aa3df" at={[0, 1.58, 0]} scale={[0.65, 0.04, 0.65]} line={0} glow={0.15} />
      <PP geo={PG.jet} color="#bfe8ff" at={[0, 2.05, 0]} scale={[0.14, 0.9, 0.14]} line={0.02} glow={0.3} />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        return <PP key={i} geo={PG.ball} color="#bfe8ff" at={[Math.cos(a) * 0.9, 0.95, Math.sin(a) * 0.9]} scale={[0.09, 0.25, 0.09]} line={0} glow={0.3} />;
      })}
    </group>
  );
}

export function ComicParkBench({ position }: { position: Pos }) {
  // El respaldo da al paseo (al centro)
  const back = position[0] > 0 ? 0.22 : -0.22;
  return (
    <group position={position}>
      {[-0.15, 0, 0.15].map((dx, i) => (
        <PP key={i} geo={PG.box} color="#b06a32" at={[dx, 0.42, 0]} scale={[0.12, 0.06, 1.5]} line={0.03} />
      ))}
      {[0.55, 0.72].map((y) => (
        <PP key={y} geo={PG.box} color="#b06a32" at={[back, y, 0]} scale={[0.06, 0.12, 1.5]} line={0.03} />
      ))}
      {[-0.6, 0.6].map((dz) => (
        <PP key={dz} geo={PG.box} color="#2a5a3a" at={[0, 0.3, dz]} scale={[0.5, 0.6, 0.08]} line={0.03} />
      ))}
    </group>
  );
}
