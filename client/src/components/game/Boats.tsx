import { forwardRef, useMemo } from "react";
import * as THREE from "three";
import { toonRamp } from "./comic";

// Barcos de la ría de Bilbao: gabarra de pasajeros y trainera de remo. Miran hacia +z.
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const mats = new Map<string, THREE.Material>();
const m = (c: string) => {
  if (!mats.has(c)) mats.set(c, new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp }));
  return mats.get(c)!;
};
const foam = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55, depthWrite: false });

// Casco visto desde arriba: popa recta y proa en punta, extruido hacia arriba
function hull(width: number, length: number, height: number, bow = 0.35, stern = 0.85) {
  const w = width / 2;
  const l = length / 2;
  const s = new THREE.Shape();
  s.moveTo(-w * stern, -l);
  s.lineTo(w * stern, -l);
  s.quadraticCurveTo(w * 1.05, -l * 0.6, w, 0);
  s.quadraticCurveTo(w, l * (1 - bow), 0, l);
  s.quadraticCurveTo(-w, l * (1 - bow), -w, 0);
  s.quadraticCurveTo(-w * 1.05, -l * 0.6, -w * stern, -l);
  // El plano XY se tumba: y del dibujo pasa a ser z (hacia proa) y la extrusión, la altura
  return new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).rotateY(Math.PI);
}

function Inked({ geo, color, at = [0, 0, 0], scale = 1.04 }: { geo: THREE.BufferGeometry; color: string; at?: [number, number, number]; scale?: number }) {
  return (
    <group position={at}>
      <mesh geometry={geo} material={m(color)} castShadow />
      <mesh geometry={geo} material={ink} scale={[scale, 1.02, scale]} />
    </group>
  );
}

const box = new THREE.BoxGeometry(1, 1, 1);
const head = new THREE.SphereGeometry(0.2, 10, 8);
const body = new THREE.CapsuleGeometry(0.2, 0.3, 4, 8);
const wakeGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0);
  s.lineTo(0.3, 0);
  s.lineTo(2.2, -9);
  s.lineTo(1.4, -9);
  s.lineTo(0, -1.5);
  s.lineTo(-1.4, -9);
  s.lineTo(-2.2, -9);
  s.closePath();
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI);
})();

export function Gabarra() {
  const g = useMemo(
    () => ({
      hull: hull(3.4, 10, 1.0),
      band: hull(3.46, 10.06, 0.22),
      deck: hull(3.0, 9.4, 0.1),
    }),
    [],
  );
  const people = [[-0.8, -2.8, "#e8392f"], [0.7, -3.4, "#2d5c9e"], [0.9, 3.2, "#ffd34d"], [-0.6, 3.6, "#3cb371"]] as const;
  return (
    <group>
      <mesh geometry={wakeGeo} material={foam} position={[0, 0.02, -5]} />
      <Inked geo={g.hull} color="#b8322c" at={[0, -0.5, 0]} />
      <mesh geometry={g.band} material={m("#f2f2ee")} position={[0, 0.2, 0]} />
      <mesh geometry={g.deck} material={m("#8a6a4a")} position={[0, 0.5, 0]} />
      {/* Cabina acristalada con techo */}
      <group position={[0, 0.6, 0]}>
        <mesh geometry={box} material={m("#f4f4f0")} position={[0, 0.7, -0.3]} scale={[2.4, 1.4, 4.6]} castShadow />
        <mesh geometry={box} material={ink} position={[0, 0.7, -0.3]} scale={[2.5, 1.5, 4.7]} />
        <mesh geometry={box} material={m("#3f6f9a")} position={[0, 0.85, -0.3]} scale={[2.42, 0.5, 4.3]} />
        <mesh geometry={box} material={m("#2d5c9e")} position={[0, 1.5, -0.3]} scale={[2.7, 0.18, 5.0]} castShadow />
        <mesh geometry={box} material={ink} position={[0, 1.5, -0.3]} scale={[2.8, 0.26, 5.1]} />
        {/* Puente de mando */}
        <mesh geometry={box} material={m("#f4f4f0")} position={[0, 2.0, 1.4]} scale={[1.4, 0.8, 1.1]} />
        <mesh geometry={box} material={m("#3f6f9a")} position={[0, 2.05, 1.96]} scale={[1.2, 0.4, 0.04]} />
        <mesh geometry={box} material={m("#3a3a48")} position={[0, 2.6, 1.2]} scale={[0.08, 0.6, 0.08]} />
      </group>
      {/* Barandilla de proa y popa */}
      {[-4.2, 3.6].map((z) => (
        <mesh key={z} geometry={box} material={m("#f2f2ee")} position={[0, 1.0, z]} scale={[2.4, 0.06, 0.06]} />
      ))}
      {/* Pasajeros en cubierta */}
      {people.map(([x, z, c], i) => (
        <group key={i} position={[x, 0.55, z]}>
          <mesh geometry={body} material={m(c)} position={[0, 0.45, 0]} />
          <mesh geometry={head} material={m("#e0a77a")} position={[0, 0.9, 0]} />
        </group>
      ))}
      {/* Bandera */}
      <mesh geometry={box} material={m("#3a3a48")} position={[0, 1.5, -4.6]} scale={[0.05, 1.2, 0.05]} />
      <mesh geometry={box} material={m("#e8392f")} position={[0, 1.9, -4.9]} scale={[0.04, 0.35, 0.6]} />
      <mesh geometry={box} material={m("#3cb371")} position={[0, 1.9, -4.9]} scale={[0.05, 0.08, 0.6]} />
    </group>
  );
}

// Trainera: casco largo y fino, seis remeros con remos alternos y el patrón a popa.
// Los remos se exponen para animarlos.
export const Trainera = forwardRef<(THREE.Group | null)[]>(function Trainera(_, ref) {
  const g = useMemo(() => ({ hull: hull(1.3, 10, 0.55, 0.25, 0.55), stripe: hull(1.34, 10.04, 0.1, 0.25, 0.55) }), []);
  const oarGeo = useMemo(() => new THREE.BoxGeometry(2.6, 0.06, 0.12).translate(1.3, 0, 0), []);
  const set = (i: number) => (el: THREE.Group | null) => {
    if (ref && typeof ref !== "function") (ref.current ??= [])[i] = el;
  };
  return (
    <group>
      <mesh geometry={wakeGeo} material={foam} position={[0, 0.02, -4.5]} scale={[0.5, 1, 0.7]} />
      <Inked geo={g.hull} color="#2d5c9e" at={[0, -0.25, 0]} />
      <mesh geometry={g.stripe} material={m("#ffd34d")} position={[0, 0.1, 0]} />
      {Array.from({ length: 6 }, (_, k) => {
        const z = -2.8 + k * 1.1;
        const side = k % 2 ? 1 : -1;
        return (
          <group key={k} position={[0, 0.3, z]}>
            <mesh geometry={body} material={m("#ffd34d")} position={[0, 0.35, 0]} rotation={[-0.3, 0, 0]} />
            <mesh geometry={head} material={m(["#e0a77a", "#f1c7a5", "#c68b5e"][k % 3])} position={[0, 0.75, 0.12]} />
            <group ref={set(k)} position={[side * 0.3, 0.35, 0.1]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
              <mesh geometry={oarGeo} material={m("#8f6538")} rotation={[0, 0, -0.35]} />
            </group>
          </group>
        );
      })}
      {/* Patrón a popa */}
      <group position={[0, 0.3, -4]}>
        <mesh geometry={body} material={m("#e8392f")} position={[0, 0.35, 0]} />
        <mesh geometry={head} material={m("#e0a77a")} position={[0, 0.75, 0]} />
      </group>
    </group>
  );
});
