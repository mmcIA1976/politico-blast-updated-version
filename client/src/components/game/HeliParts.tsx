import { forwardRef } from "react";
import * as THREE from "three";
import { ink, tm } from "./RideProps";

// Piezas de la transición en helicóptero (Valencia → Sevilla): el helicóptero, los tanques,
// las baterías lanzamisiles, los misiles y los puentes de autovía bajo los que hay que pasar.
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  cylZ: new THREE.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2),
  ball: new THREE.SphereGeometry(1, 16, 12),
  cone: new THREE.ConeGeometry(1, 1, 10),
};
const glass = new THREE.MeshToonMaterial({ color: "#7fc8ef", transparent: true, opacity: 0.55 });
const glow = new THREE.MeshBasicMaterial({ color: "#ffb02e", toneMapped: false });
const glowRed = new THREE.MeshBasicMaterial({ color: "#ff3030", toneMapped: false });

function P({ geo, color, at, scale = [1, 1, 1], rot, line = 0.05 }: { geo: THREE.BufferGeometry; color: string; at: [number, number, number]; scale?: [number, number, number]; rot?: [number, number, number]; line?: number }) {
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={tm(color)} scale={scale} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={scale.map((v) => v + line) as [number, number, number]} />}
    </group>
  );
}

// ---- Helicóptero (mira hacia +z). Los rotores se exponen para girarlos ----
export type HeliRefs = { main: THREE.Group | null; tail: THREE.Group | null };
export const Helicopter = forwardRef<HeliRefs>(function Helicopter(_, ref) {
  const set = (k: keyof HeliRefs) => (el: THREE.Group | null) => {
    if (ref && typeof ref !== "function" && ref.current) ref.current[k] = el;
  };
  const body = "#3f5a3a";
  const dark = "#2a3328";
  return (
    <group>
      {/* Fuselaje, morro y cabina acristalada */}
      <P geo={G.ball} color={body} at={[0, 0.95, 0]} scale={[0.95, 0.85, 1.7]} line={0.06} />
      <P geo={G.ball} color={body} at={[0, 0.85, 1.25]} scale={[0.7, 0.6, 0.75]} line={0.05} />
      <mesh geometry={G.ball} material={glass} position={[0, 1.15, 1.2]} scale={[0.72, 0.6, 0.72]} />
      <mesh geometry={G.ball} material={ink} position={[0, 1.15, 1.2]} scale={[0.76, 0.64, 0.76]} />
      {/* Franjas y escarapela */}
      <P geo={G.box} color="#c4362f" at={[0, 0.95, -0.4]} scale={[1.92, 0.12, 0.3]} line={0} />
      <P geo={G.box} color="#ffd34d" at={[0, 0.95, -0.1]} scale={[1.92, 0.12, 0.3]} line={0} />
      {/* Puerta abierta lateral */}
      <P geo={G.box} color="#141018" at={[0.93, 0.95, 0.2]} scale={[0.04, 0.55, 0.7]} line={0} />
      {/* Cola */}
      <P geo={G.cylZ} color={body} at={[0, 1.15, -2.2]} scale={[0.22, 0.22, 2.4]} line={0.04} />
      <P geo={G.box} color={body} at={[0, 1.65, -3.3]} scale={[0.08, 0.95, 0.6]} line={0.03} />
      <P geo={G.box} color={body} at={[0, 1.2, -3.0]} scale={[1.1, 0.06, 0.35]} line={0.03} />
      <group ref={set("tail")} position={[0.12, 1.75, -3.4]}>
        <P geo={G.box} color={dark} at={[0, 0, 0]} scale={[0.04, 0.85, 0.12]} line={0.02} />
        <P geo={G.box} color={dark} at={[0, 0, 0]} scale={[0.04, 0.12, 0.85]} line={0.02} />
      </group>
      {/* Patines */}
      {[-0.65, 0.65].map((x) => (
        <group key={x}>
          <P geo={G.cylZ} color={dark} at={[x, 0.08, 0.1]} scale={[0.06, 0.06, 2.4]} line={0.02} />
          <P geo={G.box} color={dark} at={[x * 0.85, 0.35, 0.6]} rot={[0, 0, x > 0 ? 0.35 : -0.35]} scale={[0.06, 0.6, 0.06]} line={0} />
          <P geo={G.box} color={dark} at={[x * 0.85, 0.35, -0.5]} rot={[0, 0, x > 0 ? 0.35 : -0.35]} scale={[0.06, 0.6, 0.06]} line={0} />
        </group>
      ))}
      {/* Mástil y rotor principal */}
      <P geo={G.cyl} color={dark} at={[0, 1.9, 0]} scale={[0.14, 0.4, 0.14]} line={0.03} />
      <group ref={set("main")} position={[0, 2.12, 0]}>
        {[0, 1, 2, 3].map((k) => (
          <P key={k} geo={G.box} color={dark} at={[0, 0, 0]} rot={[0, (k * Math.PI) / 2, 0]} scale={[0.22, 0.05, 3.4]} line={0.02} />
        ))}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[3.4, 32]} />
          <meshBasicMaterial color="#d8d8d8" transparent opacity={0.12} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* Luz roja de posición */}
      <mesh geometry={G.ball} material={glowRed} position={[0, 0.5, -0.9]} scale={0.07} />
    </group>
  );
});

// ---- Tanque (mira hacia -z, hacia el helicóptero). La torreta se gira desde fuera ----
export const Tank = forwardRef<THREE.Group, { burnt?: boolean }>(function Tank({ burnt = false }, turret) {
  const c = burnt ? "#2a2624" : "#6b6a3a";
  const d = burnt ? "#1c1a19" : "#4c4b2a";
  return (
    <group scale={1.25}>
      {/* Orugas */}
      {[-0.95, 0.95].map((x) => (
        <group key={x}>
          <P geo={G.box} color="#2a2a2e" at={[x, 0.35, 0]} scale={[0.5, 0.6, 3.2]} line={0.04} />
          {[-1.2, -0.6, 0, 0.6, 1.2].map((z) => (
            <P key={z} geo={G.cyl} color="#4a4a52" at={[x * 1.07, 0.32, z]} rot={[0, 0, Math.PI / 2]} scale={[0.24, 0.1, 0.24]} line={0} />
          ))}
        </group>
      ))}
      {/* Casco */}
      <P geo={G.box} color={c} at={[0, 0.8, 0]} scale={[1.8, 0.5, 3.0]} line={0.05} />
      <P geo={G.box} color={d} at={[0, 0.82, -1.55]} rot={[0.5, 0, 0]} scale={[1.7, 0.4, 0.4]} line={0.03} />
      {/* Torreta con el cañón */}
      <group ref={turret} position={[0, 1.2, 0.2]}>
        <P geo={G.cyl} color={c} at={[0, 0.15, 0]} scale={[0.75, 0.45, 0.75]} line={0.05} />
        <P geo={G.box} color={d} at={[0, 0.2, 0.55]} scale={[1.0, 0.3, 0.5]} line={0.03} />
        <P geo={G.cylZ} color={d} at={[0, 0.2, -1.2]} scale={[0.1, 0.1, 1.8]} line={0.03} />
        <P geo={G.cylZ} color={d} at={[0, 0.2, -2.05]} scale={[0.15, 0.15, 0.25]} line={0.02} />
        <P geo={G.cyl} color={d} at={[0.35, 0.45, 0.25]} scale={[0.15, 0.15, 0.15]} line={0.02} />
      </group>
      {/* Estrella blanca de cómic */}
      {!burnt && <P geo={G.box} color="#f2efe0" at={[0.91, 0.8, 0]} scale={[0.02, 0.28, 0.28]} line={0} />}
    </group>
  );
});

// ---- Batería lanzamisiles en un camión, junto a la carretera ----
export const SamLauncher = forwardRef<THREE.Group, { burnt?: boolean }>(function SamLauncher({ burnt = false }, rack) {
  const c = burnt ? "#2a2624" : "#5d6b3e";
  return (
    <group scale={1.2}>
      <P geo={G.box} color={c} at={[0, 0.7, 0]} scale={[1.8, 0.5, 3.6]} line={0.05} />
      <P geo={G.box} color={c} at={[0, 1.3, -1.35]} scale={[1.7, 0.9, 0.9]} line={0.05} />
      <P geo={G.box} color="#7fc8ef" at={[0, 1.45, -1.82]} scale={[1.4, 0.35, 0.04]} line={0} />
      {[-1.2, 0, 1.2].map((z) =>
        [-0.9, 0.9].map((x) => <P key={`${x}${z}`} geo={G.cyl} color="#2a2a2e" at={[x, 0.35, z]} rot={[0, 0, Math.PI / 2]} scale={[0.35, 0.2, 0.35]} line={0.03} />),
      )}
      {/* Rampa de cuatro tubos, inclinada hacia arriba y hacia el helicóptero */}
      <group ref={rack} position={[0, 1.15, 0.6]}>
        <group rotation={[0.55, 0, 0]}>
          {[-0.32, 0.32].map((x) =>
            [0, 0.42].map((y) => (
              <group key={`${x}${y}`}>
                <P geo={G.cylZ} color={burnt ? "#1c1a19" : "#c9c2a0"} at={[x, y + 0.25, -0.6]} scale={[0.18, 0.18, 1.9]} line={0.03} />
                <P geo={G.cylZ} color="#c4362f" at={[x, y + 0.25, -1.56]} scale={[0.19, 0.19, 0.06]} line={0} />
              </group>
            )),
          )}
        </group>
      </group>
    </group>
  );
});

// ---- Misil con la llama del motor ----
export function MissileMesh() {
  return (
    <group>
      <P geo={G.cylZ} color="#e8e6de" at={[0, 0, 0]} scale={[0.14, 0.14, 1.1]} line={0.03} />
      <P geo={G.cone} color="#c4362f" at={[0, 0, 0.7]} rot={[Math.PI / 2, 0, 0]} scale={[0.14, 0.32, 0.14]} line={0.03} />
      {[0, 1, 2, 3].map((k) => (
        <P key={k} geo={G.box} color="#c4362f" at={[0, 0, -0.45]} rot={[0, 0, (k * Math.PI) / 2]} scale={[0.04, 0.45, 0.22]} line={0} />
      ))}
      <mesh geometry={G.cone} material={glow} position={[0, 0, -0.85]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.13, 0.5, 0.13]} />
    </group>
  );
}

// ---- Puente de autovía que cruza por encima de la carretera (hay que pasar por debajo) ----
export const BRIDGE_UNDER = 3.6; // altura libre bajo el tablero
export function Overpass() {
  const stone = "#cfc7b4";
  return (
    <group>
      {/* Tablero */}
      <P geo={G.box} color={stone} at={[0, BRIDGE_UNDER + 0.55, 0]} scale={[40, 1.1, 3.6]} line={0.06} />
      <P geo={G.box} color="#55566a" at={[0, BRIDGE_UNDER + 1.12, 0]} scale={[40, 0.06, 3.2]} line={0} />
      {[-1.7, 1.7].map((z) => (
        <P key={z} geo={G.box} color="#e8e2d2" at={[0, BRIDGE_UNDER + 1.45, z]} scale={[40, 0.6, 0.2]} line={0.03} />
      ))}
      {/* Franjas de aviso en el borde del tablero */}
      {Array.from({ length: 12 }, (_, i) => (
        <P key={i} geo={G.box} color={i % 2 ? "#ffd34d" : "#1e1b22"} at={[-11 + i * 2, BRIDGE_UNDER + 0.2, -1.82]} scale={[2, 0.4, 0.04]} line={0} />
      ))}
      {/* Pilas fuera de la calzada */}
      {[-11.2, 11.2].map((x) => (
        <P key={x} geo={G.box} color={stone} at={[x, BRIDGE_UNDER / 2, 0]} scale={[1.4, BRIDGE_UNDER, 2.6]} line={0.05} />
      ))}
    </group>
  );
}
