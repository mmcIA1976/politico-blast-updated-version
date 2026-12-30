import { reveal } from "./reveal";
import { kinded } from "./surface";
import { forwardRef } from "react";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { Fuse } from "./fuse";

// Moto de cómic (mira hacia +z): ruedas gordas, depósito rojo con franja, faro,
// manillar ancho y tubo de escape cromado. Las ruedas se exponen para hacerlas girar.
const ink = reveal(new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }));
const mats = new Map<string, THREE.Material>();
const m = (c: string) => {
  if (!mats.has(c)) mats.set(c, reveal(kinded(new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp }), "car")));
  return mats.get(c)!;
};
const glow = reveal(new THREE.MeshBasicMaterial({ color: "#fff6c8", toneMapped: false }));

const G = {
  tire: new THREE.TorusGeometry(0.33, 0.13, 10, 22).rotateY(Math.PI / 2),
  rim: new THREE.CylinderGeometry(0.22, 0.22, 0.12, 14).rotateZ(Math.PI / 2),
  spoke: new THREE.BoxGeometry(0.13, 0.42, 0.05),
  box: new THREE.BoxGeometry(1, 1, 1),
  ball: new THREE.SphereGeometry(1, 16, 12),
  tube: new THREE.CylinderGeometry(1, 1, 1, 10),
  light: new THREE.CylinderGeometry(0.17, 0.13, 0.14, 14).rotateX(Math.PI / 2),
  lens: new THREE.CircleGeometry(0.13, 14),
};

function P({ geo, color, at, scale = [1, 1, 1], rot, line = 0.05 }: { geo: THREE.BufferGeometry; color: string; at: [number, number, number]; scale?: [number, number, number]; rot?: [number, number, number]; line?: number }) {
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
      <mesh geometry={G.tire} material={ink} scale={1.1} />
      <mesh geometry={G.rim} material={m("#c9ccd6")} />
      <mesh geometry={G.spoke} material={m("#8a8d99")} />
      <mesh geometry={G.spoke} material={m("#8a8d99")} rotation={[Math.PI / 2, 0, 0]} />
    </>
  );
}

export const Motorbike = forwardRef<THREE.Group[], { color?: string }>(function Motorbike({ color = "#e8392f" }, ref) {
  const wheels = (i: number) => (el: THREE.Group | null) => {
    if (!ref || typeof ref === "function" || !el) return;
    (ref.current ??= [])[i] = el;
  };
  return (
    <group>
      <group ref={wheels(0)} position={[0, 0.46, -0.8]}>
        <Fuse id="rueda moto"><Wheel /></Fuse>
      </group>
      <group ref={wheels(1)} position={[0, 0.46, 0.85]}>
        <Fuse id="rueda moto"><Wheel /></Fuse>
      </group>
      <Fuse id={`moto ${color}`}>
      {/* Guardabarros */}
      <P geo={G.ball} color={color} at={[0, 0.78, 0.9]} scale={[0.2, 0.08, 0.42]} />
      <P geo={G.ball} color={color} at={[0, 0.82, -0.9]} scale={[0.2, 0.1, 0.45]} />
      {/* Horquilla */}
      <P geo={G.tube} color="#c9ccd6" at={[0.17, 0.82, 0.78]} scale={[0.04, 0.8, 0.04]} rot={[-0.35, 0, 0]} />
      <P geo={G.tube} color="#c9ccd6" at={[-0.17, 0.82, 0.78]} scale={[0.04, 0.8, 0.04]} rot={[-0.35, 0, 0]} />
      {/* Motor y chasis */}
      <P geo={G.box} color="#3d3a45" at={[0, 0.62, 0]} scale={[0.42, 0.42, 0.62]} />
      <P geo={G.tube} color="#8a8d99" at={[0, 0.48, 0.05]} scale={[0.17, 0.46, 0.17]} rot={[0, 0, Math.PI / 2]} />
      {/* Depósito con franja */}
      <P geo={G.ball} color={color} at={[0, 1.02, 0.3]} scale={[0.34, 0.24, 0.5]} />
      <mesh geometry={G.ball} material={m("#ffffff")} position={[0, 1.05, 0.3]} scale={[0.1, 0.245, 0.505]} />
      {/* Sillín */}
      <P geo={G.box} color="#1e1b22" at={[0, 0.98, -0.42]} scale={[0.4, 0.14, 0.7]} />
      <P geo={G.box} color={color} at={[0, 0.9, -0.95]} scale={[0.36, 0.16, 0.3]} />
      {/* Piloto trasero y matrícula */}
      <mesh geometry={G.box} material={m("#ff3030")} position={[0, 0.93, -1.11]} scale={[0.18, 0.07, 0.03]} />
      <P geo={G.box} color="#f4f1e6" at={[0, 0.68, -1.1]} scale={[0.3, 0.16, 0.02]} line={0.03} />
      {/* Escape */}
      <P geo={G.tube} color="#d6d9e2" at={[0.27, 0.5, -0.55]} scale={[0.07, 0.9, 0.07]} rot={[Math.PI / 2 - 0.15, 0, 0]} />
      <P geo={G.tube} color="#3d3a45" at={[0.27, 0.56, -1.0]} scale={[0.05, 0.05, 0.05]} rot={[Math.PI / 2, 0, 0]} line={0} />
      {/* Faro y manillar */}
      <P geo={G.light} color="#c9ccd6" at={[0, 1.15, 0.98]} />
      <mesh geometry={G.lens} material={glow} position={[0, 1.15, 1.06]} />
      <P geo={G.tube} color="#2b2830" at={[0, 1.36, 0.6]} scale={[0.035, 1.0, 0.035]} rot={[0, 0, Math.PI / 2]} />
      <P geo={G.tube} color="#1e1b22" at={[0.5, 1.36, 0.6]} scale={[0.055, 0.2, 0.055]} rot={[0, 0, Math.PI / 2]} />
      <P geo={G.tube} color="#1e1b22" at={[-0.5, 1.36, 0.6]} scale={[0.055, 0.2, 0.055]} rot={[0, 0, Math.PI / 2]} />
      <P geo={G.ball} color="#c9ccd6" at={[0.42, 1.45, 0.54]} scale={[0.07, 0.05, 0.03]} />
      <P geo={G.ball} color="#c9ccd6" at={[-0.42, 1.45, 0.54]} scale={[0.07, 0.05, 0.03]} />
      {/* Estriberas */}
      <P geo={G.tube} color="#8a8d99" at={[0, 0.58, -0.08]} scale={[0.035, 0.85, 0.035]} rot={[0, 0, Math.PI / 2]} line={0.03} />
      </Fuse>
    </group>
  );
});
