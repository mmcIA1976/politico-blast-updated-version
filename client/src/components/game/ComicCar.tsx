import { kinded } from "./surface";
import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { toonRamp } from "./comic";
import { Fuse } from "./fuse";

// Coches aparcados de cómic: turismo, furgoneta y taxi de Madrid.
// Ocupan lo mismo que antes (1,5 x 3), así que los choques no cambian.
type Pos = [number, number, number];
type V3 = [number, number, number];

const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const mats = new Map<string, THREE.MeshToonMaterial>();
function toon(color: string, glow = 0) {
  const key = color + glow;
  if (!mats.has(key)) mats.set(key, kinded(new THREE.MeshToonMaterial({ color, gradientMap: toonRamp, emissive: glow ? color : "#000000", emissiveIntensity: glow }), "car"));
  return mats.get(key)!;
}
const rounded = new Map<string, THREE.BufferGeometry>();
function rbox(w: number, h: number, d: number, r: number) {
  const key = [w, h, d, r].join("|");
  if (!rounded.has(key)) rounded.set(key, new RoundedBoxGeometry(w, h, d, 3, r));
  return rounded.get(key)!;
}
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  wheel: new THREE.CylinderGeometry(0.3, 0.3, 0.26, 16).rotateZ(Math.PI / 2),
  hub: new THREE.CylinderGeometry(0.15, 0.15, 0.28, 12).rotateZ(Math.PI / 2),
  light: new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12).rotateX(Math.PI / 2),
};

function Part({ geo, color, at, scale = [1, 1, 1], rot, line = 0.05, glow = 0 }: { geo: THREE.BufferGeometry; color: string; at: V3; scale?: V3; rot?: V3; line?: number; glow?: number }) {
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={toon(color, glow)} scale={scale} castShadow receiveShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={scale.map((s, i) => s + line * 2 / (geo === G.box ? 1 : [1, 1, 1][i])) as V3} />}
    </group>
  );
}
// Caja simple con contorno (las medidas van en scale)
const B = (size: V3, at: V3, color: string, opts: { line?: number; glow?: number; rot?: V3 } = {}) => (
  <Part geo={G.box} color={color} at={at} scale={size} line={opts.line ?? 0.04} glow={opts.glow} rot={opts.rot} />
);

const GLASS = "#8fd3f0";
const GLASS_DARK = "#4b7fa8";

function Wheels({ z }: { z: number }) {
  return (
    <>
      {[-0.68, 0.68].map((x) => (
        <group key={x} position={[x, 0.3, z]}>
          <mesh geometry={G.wheel} material={toon("#1d1b22")} castShadow />
          <mesh geometry={G.wheel} material={ink} scale={1.12} />
          <mesh geometry={G.hub} material={toon("#c9ced8")} />
        </group>
      ))}
    </>
  );
}

function Lights({ front, back, y }: { front: number; back: number; y: number }) {
  return (
    <>
      {[-0.5, 0.5].map((x) => (
        <group key={x}>
          <Part geo={G.light} color="#fff6c2" glow={0.9} at={[x, y, front]} line={0.04} />
          <Part geo={G.box} color="#ff2f3f" glow={0.7} at={[x, y, back]} scale={[0.3, 0.13, 0.05]} line={0.03} />
        </group>
      ))}
      {B([1.3, 0.14, 0.12], [0, y - 0.22, front - 0.02], "#9aa0ad")}
      {B([1.3, 0.14, 0.12], [0, y - 0.22, back + 0.02], "#9aa0ad")}
      {B([0.55, 0.16, 0.04], [0, y - 0.02, front + 0.01], "#2a2a33", { line: 0.02 })}
    </>
  );
}

function Mirrors({ y, z }: { y: number; z: number }) {
  return <>{[-0.8, 0.8].map((x) => <group key={x}>{B([0.12, 0.1, 0.16], [x, y, z], "#2a2a33", { line: 0.03 })}</group>)}</>;
}

function Sedan({ paint }: { paint: string }) {
  return (
    <>
      <Part geo={rbox(1.5, 0.55, 2.95, 0.14)} color={paint} at={[0, 0.55, 0]} line={0.05} />
      <Part geo={rbox(1.3, 0.55, 1.55, 0.16)} color={paint} at={[0, 1.05, -0.2]} line={0.05} />
      {/* Ventanillas */}
      {B([1.1, 0.42, 0.04], [0, 1.05, 0.6], GLASS, { rot: [-0.35, 0, 0], line: 0.02 })}
      {B([1.1, 0.38, 0.04], [0, 1.05, -1.0], GLASS_DARK, { rot: [0.35, 0, 0], line: 0.02 })}
      {[-0.66, 0.66].map((x) => (
        <group key={x}>
          {B([0.03, 0.34, 0.62], [x, 1.08, 0.12], GLASS, { line: 0.02 })}
          {B([0.03, 0.34, 0.55], [x, 1.08, -0.55], GLASS, { line: 0.02 })}
          {B([0.03, 0.04, 2.2], [x * 1.13, 0.62, 0], "#ffffff", { line: 0 })}
        </group>
      ))}
      <Mirrors y={0.95} z={0.62} />
      <Lights front={1.48} back={-1.48} y={0.6} />
      <Wheels z={0.95} />
      <Wheels z={-0.95} />
    </>
  );
}

function Taxi() {
  return (
    <>
      <Sedan paint="#f7f7f2" />
      {/* Franja roja diagonal en las puertas, como los taxis de Madrid */}
      {[-0.77, 0.77].map((x) => (
        <group key={x}>{B([0.03, 0.16, 1.5], [x, 0.58, 0.05], "#d4101f", { rot: [0.22, 0, 0], line: 0.02 })}</group>
      ))}
      {/* Luz verde y cartel de TAXI */}
      {B([0.5, 0.16, 0.22], [0, 1.42, -0.2], "#f2f2f2", { line: 0.04 })}
      {B([0.12, 0.1, 0.12], [0.2, 1.55, -0.2], "#30e070", { glow: 1, line: 0.03 })}
      {B([0.4, 0.06, 0.02], [0, 1.42, -0.08], "#d4101f", { line: 0 })}
    </>
  );
}

function Van({ paint }: { paint: string }) {
  return (
    <>
      <Part geo={rbox(1.5, 1.25, 2.95, 0.16)} color={paint} at={[0, 0.9, -0.05]} line={0.05} />
      <Part geo={rbox(1.5, 0.5, 0.6, 0.14)} color={paint} at={[0, 0.55, 1.2]} line={0.05} />
      {B([1.2, 0.48, 0.04], [0, 1.2, 1.18], GLASS, { rot: [-0.45, 0, 0], line: 0.02 })}
      {[-0.76, 0.76].map((x) => (
        <group key={x}>
          {B([0.03, 0.4, 0.55], [x, 1.2, 0.85], GLASS, { line: 0.02 })}
          {B([0.03, 0.42, 1.5], [x, 1.08, -0.45], "#ffffff", { line: 0.02 })}
          {B([0.02, 0.24, 1.2], [x * 1.01, 1.08, -0.45], paint, { line: 0 })}
        </group>
      ))}
      <Mirrors y={1.15} z={0.95} />
      <Lights front={1.52} back={-1.54} y={0.6} />
      <Wheels z={1.0} />
      <Wheels z={-0.95} />
    </>
  );
}

const PAINT: Record<string, string> = {
  "#ff0000": "#e8392f",
  "#0000ff": "#2f6fe8",
  "#ffff00": "#ffc83a",
  "#ffffff": "#f2f2ee",
  "#000000": "#3a3a48",
  "#00ff00": "#3cc46a",
};

export function ComicCar({ position, color, model }: { position: Pos; color: string; model?: "sedan" | "taxi" | "van" }) {
  const paint = PAINT[color] ?? color;
  // Tipo de coche según su posición: siempre el mismo para cada sitio
  const kind = useMemo(() => {
    if (model) return model;
    const k = Math.abs(Math.round(position[2] / 40)) % 5;
    return k === 1 ? "taxi" : k === 3 ? "van" : "sedan";
  }, [position, model]);
  const flip = position[0] > 0 ? Math.PI : 0; // los de la derecha miran al otro lado, como en la realidad
  // Escala real: frente al soldado y los peatones (≈1,8 m) un coche mide ≈4,4 m
  return (
    <group position={position} rotation={[0, flip, 0]} scale={1.45}>
      <Fuse id={`coche ${kind} ${kind === "taxi" ? "" : paint}`}>{kind === "taxi" ? <Taxi /> : kind === "van" ? <Van paint={paint} /> : <Sedan paint={paint} />}</Fuse>
    </group>
  );
}
