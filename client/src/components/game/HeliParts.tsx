import { kinded } from "./surface";
import { forwardRef, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Fuse } from "./fuse";
import * as THREE from "three";
import { ink, tm } from "./RideProps";
import { heliCorridor } from "./rideConfig";

// Piezas de la transición en helicóptero (Valencia → Sevilla): el helicóptero, los tanques,
// las baterías lanzamisiles, los misiles y los puentes de autovía bajo los que hay que pasar.
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  cylZ: new THREE.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2),
  ball: new THREE.SphereGeometry(1, 16, 12),
  cone: new THREE.ConeGeometry(1, 1, 10),
};
const glass = kinded(new THREE.MeshToonMaterial({ color: "#7fc8ef", transparent: true, opacity: 0.55 }), "glass");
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

// ---- Helicóptero de transporte (mira hacia +z). Los rotores se exponen para girarlos ----
export type HeliRefs = { main: THREE.Group | null; tail: THREE.Group | null };

// Perfil lateral del fuselaje (z hacia delante, y hacia arriba), extruido a lo ancho
function fuselageGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(-1.55, 0.5);
  sh.lineTo(1.05, 0.5);
  sh.quadraticCurveTo(1.75, 0.52, 1.88, 0.95); // panza del morro
  sh.quadraticCurveTo(1.9, 1.32, 1.42, 1.6); // morro y parabrisas
  sh.lineTo(0.75, 1.72);
  sh.lineTo(-0.35, 1.74);
  sh.lineTo(-0.55, 1.98); // capó del motor
  sh.lineTo(-1.45, 2.0);
  sh.quadraticCurveTo(-1.85, 1.95, -2.05, 1.66);
  sh.lineTo(-2.2, 1.42);
  sh.lineTo(-2.15, 1.12);
  sh.quadraticCurveTo(-1.9, 0.62, -1.55, 0.5);
  const depth = 1.0;
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.16, bevelSegments: 4, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}
// Cristalera del morro: el mismo perfil recortado delante
function canopyGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0.85, 1.05);
  sh.lineTo(1.84, 1.05);
  sh.quadraticCurveTo(1.86, 1.34, 1.42, 1.6);
  sh.lineTo(0.85, 1.7);
  sh.lineTo(0.85, 1.05);
  const depth = 1.06;
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.17, bevelSize: 0.15, bevelSegments: 4, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}
const HG = {
  body: fuselageGeo(),
  canopy: canopyGeo(),
  boom: new THREE.CylinderGeometry(0.15, 0.34, 1, 14).rotateX(-Math.PI / 2), // estrecha hacia -z
  blade: new THREE.BoxGeometry(1, 1, 1),
};
const canopyGlass = kinded(new THREE.MeshToonMaterial({ color: "#5d8fa8", transparent: true, opacity: 0.85 }), "glass");

function Ex({ geo, color, mat, at = [0, 0, 0], k = 1.035 }: { geo: THREE.BufferGeometry; color?: string; mat?: THREE.Material; at?: [number, number, number]; k?: number }) {
  return (
    <group position={at}>
      <mesh geometry={geo} material={mat ?? tm(color!)} castShadow />
      <mesh geometry={geo} material={ink} scale={[k, k, k]} />
    </group>
  );
}

export const Helicopter = forwardRef<HeliRefs, { color?: string; shade?: string }>(function Helicopter({ color, shade: shadeIn }, ref) {
  const set = (k: keyof HeliRefs) => (el: THREE.Group | null) => {
    if (ref && typeof ref !== "function" && ref.current) ref.current[k] = el;
  };
  const body = color ?? "#55613a"; // verde oliva
  const shade = shadeIn ?? "#434d2d";
  const dark = "#25291f";
  const metal = "#3a3d40";
  return (
    <group position={[0, 0, 0.3]}>
      <Fuse id={`helicóptero ${body} ${shade}`}>
      {/* Fuselaje y cristalera */}
      <Ex geo={HG.body} color={body} />
      <Ex geo={HG.canopy} mat={canopyGlass} k={1.0} />
      {/* Marcos de la cristalera */}
      <P geo={G.box} color={dark} at={[0, 1.36, 1.6]} rot={[0.75, 0, 0]} scale={[0.05, 0.62, 0.05]} line={0} />
      {[-0.62, 0.62].map((x) => (
        <P key={x} geo={G.box} color={dark} at={[x, 1.38, 1.2]} rot={[0.35, 0, 0]} scale={[0.04, 0.62, 0.05]} line={0} />
      ))}
      {/* Panza más oscura y franja de puerta */}
      <P geo={G.box} color={shade} at={[0, 0.5, -0.2]} scale={[1.28, 0.12, 2.6]} line={0} />
      {/* Puerta corredera abierta: hueco oscuro y la puerta desplazada hacia atrás */}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <P geo={G.box} color="#14161a" at={[sd * 0.66, 1.12, 0.15]} scale={[0.04, 0.88, 1.15]} line={0} />
          <P geo={G.box} color={shade} at={[sd * 0.72, 1.14, -0.95]} scale={[0.05, 0.92, 1.05]} line={0.03} />
          <P geo={G.box} color="#6f8794" at={[sd * 0.75, 1.32, -0.95]} scale={[0.02, 0.3, 0.42]} line={0} />
          {/* Ventanilla del piloto */}
          <P geo={G.box} color="#6f8794" at={[sd * 0.67, 1.3, 0.98]} scale={[0.03, 0.34, 0.5]} line={0} />
          {/* Rueda de escalón y estribo */}
          <P geo={G.box} color={dark} at={[sd * 0.78, 0.6, 0.15]} scale={[0.14, 0.04, 1.0]} line={0} />
          {/* Patines con sus travesaños curvos */}
          <P geo={G.cylZ} color={metal} at={[sd * 0.95, 0.05, 0.1]} scale={[0.055, 0.055, 3.0]} line={0.02} />
          <P geo={G.cylZ} color={metal} at={[sd * 0.95, 0.12, 1.66]} rot={[0.5, 0, 0]} scale={[0.055, 0.055, 0.35]} line={0.02} />
          {[0.75, -0.75].map((z) => (
            <P key={z} geo={G.box} color={metal} at={[sd * 0.82, 0.3, z]} rot={[0, 0, sd * 0.45]} scale={[0.06, 0.55, 0.07]} line={0.015} />
          ))}
        </group>
      ))}
      {/* Tomas de aire y escape del motor */}
      {[-0.5, 0.5].map((x) => (
        <P key={x} geo={G.box} color={dark} at={[x, 1.92, -0.75]} scale={[0.06, 0.12, 0.4]} line={0} />
      ))}
      <P geo={G.cylZ} color="#2b2b2b" at={[0, 1.78, -2.35]} scale={[0.2, 0.2, 0.3]} line={0.02} />
      {/* Botalón de cola con aleta, estabilizador y rotor de cola */}
      <group position={[0, 1.45, -3.5]} scale={[1, 1, 2.9]}>
        <mesh geometry={HG.boom} material={tm(body)} castShadow />
        <mesh geometry={HG.boom} material={ink} scale={[1.08, 1.08, 1.01]} />
      </group>
      <P geo={G.box} color={body} at={[0, 1.95, -4.95]} rot={[-0.45, 0, 0]} scale={[0.09, 1.05, 0.45]} line={0.03} />
      <P geo={G.box} color={body} at={[0, 1.42, -4.1]} scale={[1.3, 0.05, 0.32]} line={0.03} />
      {[-0.65, 0.65].map((x) => (
        <P key={x} geo={G.box} color={body} at={[x, 1.48, -4.1]} scale={[0.05, 0.2, 0.32]} line={0.02} />
      ))}
      <P geo={G.box} color={body} at={[0, 1.25, -4.95]} rot={[0.45, 0, 0]} scale={[0.07, 0.35, 0.25]} line={0.02} />
      </Fuse>
      <group ref={set("tail")} position={[0.12, 2.15, -5.1]}><Fuse id="rotor de cola">
        <P geo={G.cyl} color={metal} at={[0, 0, 0]} rot={[0, 0, Math.PI / 2]} scale={[0.07, 0.1, 0.07]} line={0} />
        <P geo={G.box} color={dark} at={[0.04, 0, 0]} scale={[0.03, 1.05, 0.11]} line={0.015} />
        <mesh rotation={[0, Math.PI / 2, 0]} position={[0.05, 0, 0]}>
          <circleGeometry args={[0.55, 24]} />
          <meshBasicMaterial color="#d8d8d8" transparent opacity={0.14} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      </Fuse></group>
      {/* Mástil, cabeza del rotor y dos palas largas */}
      <Fuse id="mástil"><P geo={G.cyl} color={metal} at={[0, 2.12, -0.35]} scale={[0.12, 0.35, 0.12]} line={0.02} /></Fuse>
      <group ref={set("main")} position={[0, 2.32, -0.35]}><Fuse id="rotor">
        <P geo={G.cyl} color={metal} at={[0, 0, 0]} scale={[0.2, 0.12, 0.2]} line={0.02} />
        <P geo={G.box} color={metal} at={[0, 0.1, 0]} scale={[0.9, 0.06, 0.08]} line={0.015} />
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <P geo={HG.blade} color={dark} at={[0, 0.02, sd * 2.25]} rot={[sd * 0.04, 0, 0]} scale={[0.26, 0.04, 4.1]} line={0.015} />
            <P geo={HG.blade} color="#e8c23a" at={[0, 0.02, sd * 4.22]} scale={[0.265, 0.045, 0.16]} line={0} />
          </group>
        ))}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.6, 4.3, 48]} />
          <meshBasicMaterial color="#cfcfcf" transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      </Fuse></group>
      <Fuse id="luces y número">
      {/* Luces de navegación y baliza */}
      <mesh geometry={G.ball} material={glowRed} position={[0, 0.42, -1.0]} scale={0.07} />
      <mesh geometry={G.ball} material={glowRed} position={[0, 2.5, -5.05]} scale={0.06} />
      {/* Número de cola en blanco (sin banderas) */}
      {[-1, 1].map((sd) => (
        <P key={sd} geo={G.box} color="#d9d4bf" at={[sd * 0.27, 1.5, -3.2]} scale={[0.02, 0.12, 0.5]} line={0} />
      ))}
      </Fuse>
    </group>
  );
});

// ---- Helicóptero de la policía: negro y blanco, con sus dos luces ----
const beacon = (c: string) => [new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })];
const RED_LIGHT = beacon("#ff2320"), BLUE_LIGHT = beacon("#2a6bff"), OFF_LIGHT = new THREE.MeshBasicMaterial({ color: "#2a2d36" });
// Letrero POLICÍA de los costados
const policeText = new THREE.PlaneGeometry(1.7, 0.34);
const policeInk = (() => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 52;
  const g = c.getContext("2d")!;
  g.fillStyle = "#16181e";
  g.font = "900 44px Inter, Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("POLICÍA", 128, 28);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
})();
export const PoliceHeli = forwardRef<HeliRefs>(function PoliceHeli(_, ref) {
  const lamps = useRef<(THREE.Mesh | null)[]>([]), halos = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((s) => {
    // Destellos alternos, dos rápidos de cada color
    const k = (s.clock.elapsedTime * 1.7) % 1;
    [0, 1].forEach((i) => {
      const q = (k + i * 0.5) % 1, on = q < 0.12 || (q > 0.2 && q < 0.32), h = halos.current[i], l = lamps.current[i];
      if (h) h.visible = on;
      if (l) l.material = on ? (i ? BLUE_LIGHT : RED_LIGHT)[0] : OFF_LIGHT;
    });
  });
  return (
    <group>
      <Helicopter ref={ref} color="#23252c" shade="#f4f4f0" />
      <Fuse id="librea policía">
        {/* Puertas, morro y cola blancos sobre el fuselaje negro, con la banda azul y el letrero */}
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <P geo={G.box} color="#f7f7f2" at={[sd * 0.71, 0.92, 0.75]} scale={[0.05, 0.62, 2.0]} line={0.025} />
            <P geo={G.box} color="#f7f7f2" at={[sd * 0.72, 1.0, -0.95]} scale={[0.05, 0.66, 1.1]} line={0.025} />
            <P geo={G.box} color="#2a6bff" at={[sd * 0.75, 0.72, 0.1]} scale={[0.03, 0.12, 3.1]} line={0} />
            <P geo={G.box} color="#f7f7f2" at={[sd * 0.3, 1.45, -3.0]} scale={[0.06, 0.34, 1.7]} line={0.025} />
            <mesh geometry={policeText} material={policeInk} position={[sd * 0.755, 1.0, 0.1]} rotation={[0, sd * Math.PI / 2, 0]} />
          </group>
        ))}
        <P geo={G.box} color="#f7f7f2" at={[0, 0.82, 2.12]} rot={[-0.15, 0, 0]} scale={[1.16, 0.42, 0.16]} line={0.03} />
        <P geo={G.box} color="#f7f7f2" at={[0, 1.93, 0.2]} scale={[1.0, 0.07, 1.15]} line={0.025} />
        <P geo={G.box} color="#f7f7f2" at={[0, 2.16, -1.0]} scale={[0.66, 0.07, 0.85]} line={0.025} />
        <P geo={G.box} color="#f7f7f2" at={[0, 0.46, 1.2]} scale={[1.2, 0.1, 1.7]} line={0.02} />
        <P geo={G.box} color="#f7f7f2" at={[0, 2.22, -4.72]} rot={[-0.45, 0, 0]} scale={[0.14, 0.42, 0.5]} line={0.025} />
        <P geo={G.box} color="#3a3d40" at={[0, 0.36, 1.75]} scale={[1.7, 0.12, 0.2]} line={0.025} />
      </Fuse>
      {[-1, 1].map((sd, i) => (
        <group key={sd} position={[sd * 0.74, 0.3, 1.86]}>
          <mesh ref={(el) => (lamps.current[i] = el)} geometry={G.ball} material={OFF_LIGHT} scale={0.24} />
          <mesh ref={(el) => (halos.current[i] = el)} geometry={G.ball} material={(i ? BLUE_LIGHT : RED_LIGHT)[1]} scale={0.72} />
        </group>
      ))}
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

// ---- Montañas que cierran el paso antes de cada puente (grupo colocado en el puente) ----
const MG = {
  peak: (() => {
    const g = new THREE.ConeGeometry(1, 1, 7, 3);
    // Un poco de irregularidad en las laderas para que no parezcan conos perfectos
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > -0.5 && y < 0.5) {
        const j = 1 + Math.sin(i * 12.9898) * 0.12;
        pos.setX(i, pos.getX(i) * j);
        pos.setZ(i, pos.getZ(i) * j);
      }
    }
    g.computeVertexNormals();
    return g.toNonIndexed();
  })(),
};
const rockMats = ["#8a7a66", "#7b6d5c", "#94846c", "#6f6456"].map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
const snowMat = tm("#f4f1ea");
const MOUNTAIN_INK = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });

export function Mountains({ bz, bridges }: { bz: number; bridges: number[] }) {
  const peaks = useMemo(() => {
    let r = Math.round(bz) * 7919 + 13;
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    const out: { x: number; z: number; rad: number; h: number; m: number; ry: number; snow: boolean }[] = [];
    for (const side of [-1, 1]) {
      // Fila interior: marca el borde del pasillo
      for (let z = -36; z <= 19; z += 3.6 + rnd() * 1.4) {
        const c = heliCorridor(bz + z, bridges);
        if (c > 17.5) continue;
        const rad = 3.2 + rnd() * 1.8;
        out.push({ x: side * (c + 0.6 + rad * 0.92), z, rad, h: 9 + rnd() * 6, m: Math.floor(rnd() * 4), ry: rnd() * 6, snow: false });
      }
      // Filas exteriores, más altas y nevadas
      for (let z = -34; z <= 17; z += 6 + rnd() * 3) {
        const c = heliCorridor(bz + z, bridges);
        if (c > 17.5) continue;
        const rad = 6 + rnd() * 4;
        out.push({ x: side * (c + 5 + rad), z: z + rnd() * 2, rad, h: 16 + rnd() * 9, m: Math.floor(rnd() * 4), ry: rnd() * 6, snow: true });
        const rad2 = 8 + rnd() * 5;
        out.push({ x: side * (c + 15 + rad2), z: z + 3, rad: rad2, h: 20 + rnd() * 10, m: Math.floor(rnd() * 4), ry: rnd() * 6, snow: true });
      }
    }
    return out;
  }, [bz, bridges]);
  return (
    <group>
      {peaks.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation={[0, p.ry, 0]}>
          <mesh geometry={MG.peak} material={rockMats[p.m]} position={[0, p.h / 2, 0]} scale={[p.rad, p.h, p.rad]} castShadow receiveShadow />
          <mesh geometry={MG.peak} material={MOUNTAIN_INK} position={[0, p.h / 2, 0]} scale={[p.rad * 1.03, p.h * 1.02, p.rad * 1.03]} />
          {p.snow && <mesh geometry={MG.peak} material={snowMat} position={[0, p.h * 0.86, 0]} scale={[p.rad * 0.3, p.h * 0.29, p.rad * 0.3]} />}
        </group>
      ))}
    </group>
  );
}

// ---- Obús de tanque: cuerpo de latón, ojiva de acero y estela trazadora (apunta a +z) ----
const shellTrail = new THREE.MeshBasicMaterial({ color: "#ffb03a", transparent: true, opacity: 0.75, toneMapped: false, depthWrite: false });
const shellTrail2 = new THREE.MeshBasicMaterial({ color: "#ff5a1f", transparent: true, opacity: 0.45, toneMapped: false, depthWrite: false });
const SG = {
  body: new THREE.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2),
  nose: new THREE.ConeGeometry(1, 1, 12).rotateX(Math.PI / 2),
  trail: new THREE.ConeGeometry(1, 1, 10).rotateX(-Math.PI / 2),
};
export const TankShell = forwardRef<THREE.Group>(function TankShell(_, ref) {
  return (
    <group ref={ref} visible={false}>
      <group scale={1.8}>
        {/* Casquillo de latón con banda de forzamiento */}
        <P geo={SG.body} color="#c89b3c" at={[0, 0, 0]} scale={[0.14, 0.14, 0.55]} line={0.03} />
        <P geo={SG.body} color="#8a5a2b" at={[0, 0, 0.2]} scale={[0.15, 0.15, 0.06]} line={0} />
        {/* Ojiva de acero */}
        <P geo={SG.body} color="#4d5258" at={[0, 0, 0.38]} scale={[0.14, 0.14, 0.2]} line={0.03} />
        <P geo={SG.nose} color="#4d5258" at={[0, 0, 0.64]} scale={[0.14, 0.14, 0.32]} line={0.03} />
        {/* Estela trazadora */}
        <mesh geometry={SG.trail} material={shellTrail} position={[0, 0, -1.0]} scale={[0.12, 0.12, 1.5]} />
        <mesh geometry={SG.trail} material={shellTrail2} position={[0, 0, -1.45]} scale={[0.2, 0.2, 2.4]} />
      </group>
    </group>
  );
});
