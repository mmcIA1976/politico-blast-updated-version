import * as THREE from "three";
import { useNoReflect } from "./noReflect";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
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

const lampBulb = new THREE.MeshBasicMaterial({ color: "#ffe6a0", toneMapped: false });
// Charco de luz: degradado radial suave, del centro brillante al borde sin corte
const lampPoolTex = (() => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.25, "rgba(255,255,255,0.75)");
  grd.addColorStop(0.55, "rgba(255,255,255,0.32)");
  grd.addColorStop(0.8, "rgba(255,255,255,0.1)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const lampPool = new THREE.MeshBasicMaterial({ color: "#ffb04a", map: lampPoolTex, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

export function ComicLamp({ position, variant, night = false }: { position: Pos; variant?: "modernista"; night?: boolean }) {
  const arm = position[0] > 0 ? -1 : 1;
  if (variant === "modernista") {
    // Farola modernista del Eixample: fuste verde oscuro con anillos dorados, volutas y dos globos
    return (
      <group position={position}>
        <Box size={[0.5, 0.5, 0.5]} at={[0, 0.25, 0]} color="#24483a" />
        <Box size={[0.2, 4.2, 0.2]} at={[0, 2.3, 0]} color="#2f5a48" />
        {[1.2, 2.6, 3.9].map((y) => (
          <Box key={y} size={[0.32, 0.12, 0.32]} at={[0, y, 0]} color="#d9b04a" />
        ))}
        {[-1, 1].map((d) => (
          <group key={d}>
            <Box size={[0.9, 0.1, 0.1]} at={[d * 0.45, 4.2, 0]} color="#2f5a48" />
            <Box size={[0.1, 0.35, 0.1]} at={[d * 0.85, 4.05, 0]} color="#2f5a48" />
            <mesh position={[d * 0.9, 4.55, 0]}>
              <sphereGeometry args={[0.32, 14, 10]} />
              <meshToonMaterial color="#fff1b8" gradientMap={toonRamp} emissive="#ffe27a" emissiveIntensity={0.8} />
              <Ink />
            </mesh>
          </group>
        ))}
        <Box size={[0.14, 0.5, 0.14]} at={[0, 4.6, 0]} color="#d9b04a" />
      </group>
    );
  }
  return (
    <group position={position}>
      <Box size={[0.18, 3.6, 0.18]} at={[0, 1.8, 0]} color="#33405c" />
      <Box size={[1, 0.14, 0.14]} at={[arm * 0.5, 3.6, 0]} color="#33405c" />
      {night ? (
        <>
          <mesh position={[arm, 3.38, 0]} material={lampBulb}>
            <boxGeometry args={[0.5, 0.1, 0.32]} />
          </mesh>
          <Box size={[0.6, 0.2, 0.4]} at={[arm * 1, 3.55, 0]} color="#33405c" />
          {/* Charco de luz cálida en el suelo */}
          <mesh position={[arm, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={lampPool}>
            <planeGeometry args={[8, 8]} />
          </mesh>
        </>
      ) : (
        <Box size={[0.6, 0.25, 0.4]} at={[arm * 1, 3.5, 0]} color="#ffe27a" glow />
      )}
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
  lump: new THREE.DodecahedronGeometry(1, 0),
  speck: new THREE.IcosahedronGeometry(1, 0),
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

const PLANTER_LUMPS: (number | string)[][] = [
  [0, 0.98, 0, 0.36, "#3b7d3a"],
  [0.22, 0.9, 0.15, 0.26, "#2f6e34"],
  [-0.22, 0.9, 0.12, 0.27, "#4a8a3c"],
  [0.05, 0.9, -0.24, 0.26, "#2a5f35"],
];
const PLANTER_SPECKS: [number, number, number][] = Array.from({ length: 12 }, (_, i) => {
  const a = i * 2.39996;
  const d = 0.08 + (i % 4) * 0.08;
  return [Math.cos(a) * d, 1.26 - d * 0.5, Math.sin(a) * d];
});

export function ComicPlanter({ position, variant }: { position: Pos; variant?: "naranjo" | "hortensias" }) {
  const flowers = ["#ff4d6d", "#ffd34d", "#b44dff", "#ffffff", "#ff8a1a"];
  if (variant === "naranjo") {
    // Maceta de barro con un naranjo pequeño (Valencia)
    return (
      <group position={position}>
        <PP geo={PG.bowl} color="#c8653d" at={[0, 0.4, 0]} scale={[0.6, 0.8, 0.6]} />
        <PP geo={PG.cyl} color="#e2894f" at={[0, 0.82, 0]} scale={[0.66, 0.08, 0.66]} line={0.03} />
        <PP geo={PG.cyl} color="#6b4430" at={[0, 1.3, 0]} scale={[0.08, 0.9, 0.08]} line={0.03} />
        <PP geo={PG.ball} color="#2f7a3a" at={[0, 2.0, 0]} scale={[0.75, 0.65, 0.75]} />
        {[0, 1, 2, 3, 4].map((k) => (
          <PP key={k} geo={PG.ball} color="#ff8a1a" at={[Math.cos(k * 1.3) * 0.62, 1.9 + (k % 2) * 0.3, Math.sin(k * 1.3) * 0.62]} scale={[0.12, 0.12, 0.12]} line={0.03} />
        ))}
      </group>
    );
  }
  if (variant === "hortensias") {
    // Jardinera de piedra con hortensias azules y rosas (Bilbao)
    return (
      <group position={position}>
        <PP geo={PG.box} color="#a9a393" at={[0, 0.35, 0]} scale={[1.6, 0.7, 1.0]} />
        <PP geo={PG.box} color="#c9c2b0" at={[0, 0.72, 0]} scale={[1.7, 0.08, 1.1]} line={0.03} />
        <PP geo={PG.ball} color="#3f7a3f" at={[0, 0.95, 0]} scale={[0.7, 0.3, 0.42]} line={0.03} />
        {[[-0.45, 0.05], [0, -0.15], [0.45, 0.08], [-0.2, 0.2], [0.25, 0.25]].map(([x, z], i) => (
          <PP key={i} geo={PG.ball} color={i % 2 ? "#9a7ae0" : "#6a9ae8"} at={[x, 1.15, z]} scale={[0.26, 0.22, 0.26]} line={0.03} />
        ))}
      </group>
    );
  }
  return (
    <group position={position}>
      <PP geo={PG.box} color="#c8653d" at={[0, 0.32, 0]} scale={[1.05, 0.64, 1.05]} />
      <PP geo={PG.box} color="#e2894f" at={[0, 0.66, 0]} scale={[1.15, 0.1, 1.15]} line={0.03} />
      <PP geo={PG.box} color="#5a3a24" at={[0, 0.7, 0]} scale={[0.9, 0.06, 0.9]} line={0} />
      {/* Mata de hoja en varias masas y flores menudas salpicadas */}
      {PLANTER_LUMPS.map(([x, y, z, r, c], i) => (
        <PP key={i} geo={PG.lump} color={c as string} at={[x as number, y as number, z as number]} scale={[r as number, (r as number) * 0.85, r as number]} line={0.03} />
      ))}
      {PLANTER_SPECKS.map(([x, y, z], i) => (
        <PP key={"f" + i} geo={PG.speck} color={flowers[i % flowers.length]} at={[x, y, z]} scale={[0.07, 0.055, 0.07]} line={0} />
      ))}
    </group>
  );
}

// Fuente de parque: pilón octogonal de piedra, pila central de dos tazas y cortinas de agua
const FG = {
  // Muro del pilón hueco (perfil girado en octógono): pared exterior, borde ancho y pared interior
  basin: new THREE.LatheGeometry(
    [new THREE.Vector2(2.5, 0), new THREE.Vector2(2.5, 0.62), new THREE.Vector2(2.62, 0.62), new THREE.Vector2(2.62, 0.78), new THREE.Vector2(2.2, 0.78), new THREE.Vector2(2.2, 0.45)],
    8,
  ),
  floor: new THREE.CylinderGeometry(2.25, 2.25, 0.45, 8),
  pool: new THREE.CylinderGeometry(2.25, 2.25, 0.04, 32),
  shaft: new THREE.CylinderGeometry(0.32, 0.42, 1.3, 10),
  bowl: new THREE.CylinderGeometry(1, 0.45, 0.32, 20),
  bowlWater: new THREE.CylinderGeometry(0.9, 0.9, 0.03, 24),
  shaft2: new THREE.CylinderGeometry(0.17, 0.22, 0.75, 10),
  bowl2: new THREE.CylinderGeometry(0.55, 0.25, 0.22, 16),
  finial: new THREE.SphereGeometry(0.2, 10, 8),
  curtain: new THREE.CylinderGeometry(1.0, 1.18, 0.95, 28, 1, true),
  curtain2: new THREE.CylinderGeometry(0.55, 0.7, 0.75, 20, 1, true),
  ring: new THREE.RingGeometry(0.9, 1.0, 32),
  spout: new THREE.CylinderGeometry(0.04, 0.09, 0.6, 8, 1, true),
};
let fountainTex: { water: THREE.Texture; stream: THREE.Texture } | null = null;
function fountainTextures() {
  if (fountainTex) return fountainTex;
  // Agua del pilón: azul con ondas claras
  const w = document.createElement("canvas");
  w.width = w.height = 128;
  const g = w.getContext("2d")!;
  g.fillStyle = "#4f9fd6";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "rgba(220,240,255,0.7)";
  g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 128, y = Math.random() * 128, r = 6 + Math.random() * 14;
    g.beginPath();
    g.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
  }
  const water = new THREE.CanvasTexture(w);
  water.wrapS = water.wrapT = THREE.RepeatWrapping;
  water.colorSpace = THREE.SRGBColorSpace;
  // Chorros: rayas verticales semitransparentes que bajan
  const st = document.createElement("canvas");
  st.width = 128;
  st.height = 64;
  const h = st.getContext("2d")!;
  for (let x = 0; x < 128; x += 2) {
    const a = 0.15 + Math.random() * 0.6;
    const grad = h.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, `rgba(230,246,255,${a})`);
    grad.addColorStop(0.5, `rgba(200,232,255,${a * 0.6})`);
    grad.addColorStop(1, `rgba(230,246,255,${a})`);
    h.fillStyle = grad;
    h.fillRect(x, 0, 1 + Math.random() * 1.5, 64);
  }
  const stream = new THREE.CanvasTexture(st);
  stream.wrapS = stream.wrapT = THREE.RepeatWrapping;
  stream.colorSpace = THREE.SRGBColorSpace;
  fountainTex = { water, stream };
  return fountainTex;
}

// Escultura de acero oxidado sobre peana de piedra (Bilbao), en lugar de fuente
function RustSculpture({ position }: { position: Pos }) {
  const arc = useMemo(() => new THREE.TorusGeometry(1.3, 0.22, 8, 20, Math.PI * 1.3), []);
  return (
    <group position={position}>
      <PP geo={PG.cyl} color="#a9a393" at={[0, 0.3, 0]} scale={[2.2, 0.6, 2.2]} />
      <PP geo={PG.cyl} color="#c9c2b0" at={[0, 0.63, 0]} scale={[2.3, 0.08, 2.3]} line={0.03} />
      {[0, 1, 2].map((k) => (
        <group key={k} position={[0, 2.0 + k * 0.4, 0]} rotation={[k * 0.9, k * 1.4, 0.3 + k * 0.5]}>
          <mesh geometry={arc} material={pm(k % 2 ? "#8a3f1e" : "#a84f24")} castShadow />
          <mesh geometry={arc} material={parkInk} scale={1.06} />
        </group>
      ))}
      <PP geo={PG.box} color="#8a3f1e" at={[0, 1.2, 0]} scale={[0.35, 1.2, 0.35]} />
    </group>
  );
}

export function ComicFountain({ position, variant }: { position: Pos; variant?: "escultura" }) {
  if (variant === "escultura") return <RustSculpture position={position} />;
  const tex = useMemo(() => {
    const t = fountainTextures();
    const stream = t.stream.clone();
    stream.repeat.set(4, 1);
    stream.needsUpdate = true;
    return { water: t.water, stream };
  }, []);
  const streamMat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex.stream, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: "#e8f6ff" }), [tex]);
  const waterMat = useMemo(() => new THREE.MeshToonMaterial({ map: tex.water, gradientMap: toonRamp }), [tex]);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false, side: THREE.DoubleSide }), []);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const phase = useMemo(() => Math.random() * 10, []);
  useFrame((state) => {
    const t = state.clock.elapsedTime + phase;
    tex.stream.offset.y = -t * 1.2;
    rings.current.forEach((r, i) => {
      if (!r) return;
      const k = (t * 0.6 + i * 0.5) % 1;
      r.scale.setScalar(1.1 + k * 0.9);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.6;
    });
  });
  const stone = "#e8dcc4";
  const stone2 = "#d8ccb0";
  return (
    <group position={position}>
      {/* Pilón octogonal */}
      <mesh geometry={FG.floor} material={pm(stone2)} position={[0, 0.22, 0]} />
      <mesh geometry={FG.basin} material={pm(stone)} castShadow />
      <mesh geometry={FG.basin} material={parkInk} scale={[1.03, 1.04, 1.03]} />
      <mesh geometry={FG.pool} material={waterMat} position={[0, 0.6, 0]} />
      {/* Pila central con dos tazas */}
      <PP geo={FG.shaft} color={stone} at={[0, 1.3, 0]} scale={[1, 1, 1]} line={0.04} />
      <PP geo={FG.bowl} color={stone2} at={[0, 2.05, 0]} scale={[1, 1, 1]} line={0.03} />
      <mesh geometry={FG.bowlWater} material={waterMat} position={[0, 2.2, 0]} />
      <PP geo={FG.shaft2} color={stone} at={[0, 2.55, 0]} scale={[1, 1, 1]} line={0.05} />
      <PP geo={FG.bowl2} color={stone2} at={[0, 2.98, 0]} scale={[1, 1, 1]} line={0.04} />
      <PP geo={FG.finial} color={stone} at={[0, 3.2, 0]} scale={[1, 1.4, 1]} line={0.06} />
      {/* Cortinas de agua que caen de cada taza y surtidor */}
      <mesh geometry={FG.curtain} material={streamMat} position={[0, 1.7, 0]} />
      <mesh geometry={FG.curtain2} material={streamMat} position={[0, 2.62, 0]} />
      <mesh geometry={FG.spout} material={streamMat} position={[0, 3.55, 0]} />
      {/* Salpicaduras en el pilón */}
      {[0, 1].map((i) => (
        <mesh key={i} ref={(el) => (rings.current[i] = el)} geometry={FG.ring} material={i ? ringMat.clone() : ringMat} position={[0, 0.63, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      ))}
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

// ---------- Terraza de bar: mesas con sillas y gente sentada tomando algo ----------
const TER = {
  top: new THREE.CylinderGeometry(0.45, 0.45, 0.06, 18),
  pole: new THREE.CylinderGeometry(0.04, 0.04, 0.75, 8),
  foot: new THREE.CylinderGeometry(0.25, 0.28, 0.04, 14),
  seat: new THREE.BoxGeometry(0.46, 0.06, 0.46),
  back: new THREE.BoxGeometry(0.46, 0.5, 0.06),
  leg: new THREE.BoxGeometry(0.04, 0.5, 0.04),
  cup: new THREE.CylinderGeometry(0.06, 0.05, 0.1, 10),
  glass: new THREE.CylinderGeometry(0.05, 0.04, 0.2, 10),
  body: new THREE.CapsuleGeometry(0.22, 0.36, 4, 10),
  limb: new THREE.CapsuleGeometry(0.085, 0.36, 3, 6),
  head: new THREE.SphereGeometry(0.2, 12, 10),
  hair: new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
};
const terMats = new Map<string, THREE.Material>();
const tmat = (c: string) => {
  if (!terMats.has(c)) terMats.set(c, new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp }));
  return terMats.get(c)!;
};
const terInk = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
function TP({ geo, color, at, rot, s = 1, ink = 1.12 }: { geo: THREE.BufferGeometry; color: string; at: Pos; rot?: Pos; s?: number | Pos; ink?: number }) {
  const sc: Pos = typeof s === "number" ? [s, s, s] : s;
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={tmat(color)} scale={sc} castShadow />
      {ink > 0 && <mesh geometry={geo} material={terInk} scale={sc.map((v) => v * ink) as Pos} />}
    </group>
  );
}

function BistroChair({ color, face }: { color: string; face: 1 | -1 }) {
  // face: hacia dónde mira el asiento (+z o -z)
  return (
    <group rotation={[0, face > 0 ? 0 : Math.PI, 0]}>
      <TP geo={TER.seat} color={color} at={[0, 0.5, 0]} />
      <TP geo={TER.back} color={color} at={[0, 0.78, -0.22]} />
      {[-0.19, 0.19].map((x) => [-0.19, 0.19].map((z) => <TP key={`${x}${z}`} geo={TER.leg} color="#3a3a48" at={[x, 0.25, z]} ink={0} />))}
    </group>
  );
}

const SHIRTS = ["#e8392f", "#2d5c9e", "#ffd34d", "#3cb371", "#ff7ad9", "#f2f2ee", "#7a2fb8"];
const SKIN = ["#f1c7a5", "#e0a77a", "#c68b5e", "#8d5a3b"];
const HAIR = ["#3a2e28", "#1e1b22", "#c9a25b", "#8a4a2a", "#9a9aa8"];

function Sitter({ seed, face }: { seed: number; face: 1 | -1 }) {
  const arm = useRef<THREE.Group>(null);
  const phase = useMemo(() => seed * 1.7, [seed]);
  useFrame((s) => {
    // De vez en cuando se lleva la taza a la boca
    const k = Math.max(0, Math.sin(s.clock.elapsedTime * 0.7 + phase) - 0.6) / 0.4;
    if (arm.current) arm.current.rotation.x = -0.9 - k * 1.3;
  });
  const shirt = SHIRTS[seed % SHIRTS.length];
  const skin = SKIN[seed % SKIN.length];
  return (
    <group rotation={[0, face > 0 ? 0 : Math.PI, 0]}>
      {/* Muslos hacia la mesa y piernas colgando */}
      {[-0.11, 0.11].map((x) => (
        <group key={x}>
          <TP geo={TER.limb} color="#3a4a6b" at={[x, 0.6, 0.16]} rot={[Math.PI / 2, 0, 0]} />
          <TP geo={TER.limb} color="#3a4a6b" at={[x, 0.3, 0.38]} />
        </group>
      ))}
      <TP geo={TER.body} color={shirt} at={[0, 0.98, -0.05]} />
      <TP geo={TER.head} color={skin} at={[0, 1.45, -0.03]} />
      <mesh geometry={TER.hair} material={tmat(HAIR[seed % HAIR.length])} position={[0, 1.48, -0.06]} />
      <group position={[-0.28, 1.15, 0]} rotation={[-0.7, 0, 0.15]}>
        <TP geo={TER.limb} color={shirt} at={[0, -0.18, 0]} s={0.9} />
      </group>
      <group ref={arm} position={[0.28, 1.15, 0]}>
        <TP geo={TER.limb} color={shirt} at={[0, -0.18, 0]} s={0.9} />
        <TP geo={TER.cup} color="#ffffff" at={[0, -0.38, 0.02]} ink={1.2} />
      </group>
    </group>
  );
}

// Una terraza: dos mesas seguidas junto a la fachada, con sus sillas y algún cliente
export function ComicTerrace({ position, seed = 0 }: { position: Pos; seed?: number }) {
  const chair = seed % 2 ? "#2f6a4a" : "#c8955a";
  const holder = useRef<THREE.Group>(null);
  useNoReflect(holder);
  return (
    <group position={position} ref={holder}>
      {[-1.15, 1.15].map((dz, t) => (
        <group key={dz} position={[0, 0, dz]}>
          <TP geo={TER.foot} color="#3a3a48" at={[0, 0.02, 0]} />
          <TP geo={TER.pole} color="#3a3a48" at={[0, 0.4, 0]} ink={0} />
          <TP geo={TER.top} color={seed % 3 === 1 ? "#d6d9e2" : "#f2f2ee"} at={[0, 0.78, 0]} ink={1.08} />
          <TP geo={TER.glass} color="#ffc23a" at={[0.12, 0.91, 0.1]} ink={1.2} />
          <TP geo={TER.cup} color="#ffffff" at={[-0.15, 0.86, -0.08]} ink={1.2} />
          <group position={[0, 0, -0.62]}>
            <BistroChair color={chair} face={1} />
            {(seed + t) % 3 !== 2 && <Sitter seed={seed * 3 + t} face={1} />}
          </group>
          <group position={[0, 0, 0.62]}>
            <BistroChair color={chair} face={-1} />
            {(seed + t) % 2 === 0 && <Sitter seed={seed * 3 + t + 5} face={-1} />}
          </group>
        </group>
      ))}
      {/* Pizarra con el menú, hacia la calle */}
      <group position={[-Math.sign(position[0] || 1) * 0.9, 0, 2.4]} rotation={[0, Math.PI / 2, 0]}>
        <TP geo={TER.back} color="#2a2a30" at={[0, 0.5, 0]} s={[1.1, 1.6, 1]} rot={[0.15, 0, 0]} />
      </group>
    </group>
  );
}
