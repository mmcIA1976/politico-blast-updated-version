import { kinded } from "./surface";
import { forwardRef } from "react";
import * as THREE from "three";
import { toonRamp } from "./comic";

// Patinete eléctrico de cómic (mira hacia +z): plataforma baja con lija, ruedas pequeñas,
// barra de dirección inclinada con manillar, faro delantero y piloto trasero.
// Las ruedas se exponen para hacerlas girar, como en la moto.
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const mats = new Map<string, THREE.Material>();
const m = (c: string) => {
  if (!mats.has(c)) mats.set(c, kinded(new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp }), "car"));
  return mats.get(c)!;
};
const glow = new THREE.MeshBasicMaterial({ color: "#fff6c8", toneMapped: false });
const tail = new THREE.MeshBasicMaterial({ color: "#ff3030", toneMapped: false });

const G = {
  tire: new THREE.TorusGeometry(0.15, 0.06, 8, 18).rotateY(Math.PI / 2),
  hub: new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12).rotateZ(Math.PI / 2),
  box: new THREE.BoxGeometry(1, 1, 1),
  tube: new THREE.CylinderGeometry(1, 1, 1, 10),
  light: new THREE.CylinderGeometry(0.08, 0.06, 0.08, 12).rotateX(Math.PI / 2),
};

function P({ geo, color, at, scale = [1, 1, 1], rot, line = 0.04 }: { geo: THREE.BufferGeometry; color: string; at: [number, number, number]; scale?: [number, number, number]; rot?: [number, number, number]; line?: number }) {
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={m(color)} scale={scale} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={scale.map((v) => v + line) as [number, number, number]} />}
    </group>
  );
}

function Wheel() {
  return (
    <>
      <mesh geometry={G.tire} material={m("#26222a")} castShadow />
      <mesh geometry={G.tire} material={ink} scale={1.14} />
      <mesh geometry={G.hub} material={m("#c9ccd6")} />
    </>
  );
}

export const ElectricScooter = forwardRef<THREE.Group[], { color?: string }>(function ElectricScooter({ color = "#2fb8e8" }, ref) {
  const wheels = (i: number) => (el: THREE.Group | null) => {
    if (!ref || typeof ref === "function" || !el) return;
    (ref.current ??= [])[i] = el;
  };
  return (
    <group>
      <group ref={wheels(0)} position={[0, 0.21, -0.62]}>
        <Wheel />
      </group>
      <group ref={wheels(1)} position={[0, 0.21, 0.66]}>
        <Wheel />
      </group>
      {/* Plataforma con lija negra y laterales de color */}
      <P geo={G.box} color={color} at={[0, 0.24, -0.02]} scale={[0.34, 0.09, 1.12]} />
      <mesh geometry={G.box} material={m("#1e1b22")} position={[0, 0.29, -0.06]} scale={[0.28, 0.012, 0.92]} />
      {/* Guardabarros trasero con piloto */}
      <P geo={G.box} color="#2a2a30" at={[0, 0.38, -0.66]} rot={[0.35, 0, 0]} scale={[0.2, 0.03, 0.32]} />
      <mesh geometry={G.box} material={tail} position={[0, 0.36, -0.82]} scale={[0.1, 0.04, 0.02]} />
      {/* Barra de dirección inclinada hacia atrás */}
      <P geo={G.tube} color="#c9ccd6" at={[0, 0.72, 0.6]} rot={[-0.16, 0, 0]} scale={[0.035, 0.98, 0.035]} />
      <P geo={G.box} color={color} at={[0, 0.48, 0.66]} rot={[-0.16, 0, 0]} scale={[0.1, 0.22, 0.1]} />
      {/* Manillar con puños y pantalla */}
      <P geo={G.tube} color="#2a2a30" at={[0, 1.2, 0.52]} rot={[0, 0, Math.PI / 2]} scale={[0.03, 0.62, 0.03]} />
      <P geo={G.tube} color="#1e1b22" at={[0.27, 1.2, 0.52]} rot={[0, 0, Math.PI / 2]} scale={[0.04, 0.12, 0.04]} line={0.02} />
      <P geo={G.tube} color="#1e1b22" at={[-0.27, 1.2, 0.52]} rot={[0, 0, Math.PI / 2]} scale={[0.04, 0.12, 0.04]} line={0.02} />
      <mesh geometry={G.box} material={m("#5fd0f0")} position={[0, 1.23, 0.53]} scale={[0.09, 0.02, 0.06]} />
      {/* Faro */}
      <P geo={G.light} color="#2a2a30" at={[0, 1.05, 0.6]} line={0.02} />
      <mesh geometry={G.light} material={glow} position={[0, 1.05, 0.645]} scale={[0.8, 0.8, 0.2]} />
    </group>
  );
});
