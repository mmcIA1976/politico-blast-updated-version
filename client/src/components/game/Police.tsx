import { forwardRef, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { Builder, GEO, inkMat, mat, prep } from "./toonBuild";

// Policía de las transiciones: coche patrulla y cuatro agentes. Cada modelo va fundido en dos
// mallas y se comparte entre todas sus copias.
type Geo = { solid: THREE.BufferGeometry; ink: THREE.BufferGeometry };
const cache = new Map<string, Geo>();
const model = (key: string, fn: (b: Builder) => void): Geo => {
  let g = cache.get(key);
  if (!g) {
    const b = new Builder();
    b.kind = key.startsWith("cop") ? "none" : key.startsWith("car") && key !== "carB" ? "car" : null;
    fn(b);
    cache.set(key, (g = b.merge()));
  }
  return g;
};
const M = ({ g, shadow = true }: { g: Geo; shadow?: boolean }) => (
  <>
    <mesh geometry={g.solid} material={mat} castShadow={shadow} />
    <mesh geometry={g.ink} material={inkMat} />
  </>
);

// Caja con la parte de arriba más estrecha (cabina, capó en cuña)
const wedge = (tx: number, tz: number, shift = 0) => {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * tx, p.getY(i), p.getZ(i) * tz + shift);
  g.computeVertexNormals();
  return prep(g);
};
const PG = {
  cabin: wedge(0.8, 0.62, -0.04),
  body: wedge(0.93, 0.96),
  wheel: prep(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14).rotateZ(Math.PI / 2)),
  hub: prep(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8).rotateZ(Math.PI / 2)),
  head: prep(new THREE.SphereGeometry(1, 14, 11)),
  limb: prep(new THREE.CapsuleGeometry(1, 2.6, 3, 8)),
  torso: prep(new THREE.LatheGeometry([[0.001, 0], [0.26, 0], [0.31, 0.16], [0.32, 0.4], [0.3, 0.56], [0.2, 0.67], [0.001, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 12)),
};

function carModel(burnt: boolean) {
  return model(burnt ? "carB" : "car", (b) => {
    const white = burnt ? "#332d2e" : "#f6f7fa";
    const blue = burnt ? "#241f22" : "#1d4fbf";
    const glass = burnt ? "#0f0c0e" : "#35506e";
    const trim = burnt ? "#5f3524" : "#2a2a33";
    b.add(PG.body, white, [0, 0.66, 0], [1.94, 0.6, 4.35]);
    b.add(GEO.box, trim, [0, 0.4, 0], [1.98, 0.2, 4.42], [0, 0, 0], 0.03);
    // Capó y maletero en azul
    b.add(GEO.box, blue, [0, 0.965, 1.5], [1.62, 0.04, 1.05], [0.03, 0, 0], 0.02);
    b.add(GEO.box, blue, [0, 0.965, -1.78], [1.62, 0.04, 0.62], [0, 0, 0], 0.02);
    b.add(PG.cabin, glass, [0, 1.26, -0.2], [1.76, 0.62, 2.5]);
    b.add(GEO.box, white, [0, 1.58, -0.3], [1.44, 0.08, 1.6], [0, 0, 0], 0.03);
    for (const s of [-1, 1]) {
      // Montantes, ajedrezado lateral, retrovisores, faros y pilotos
      b.add(GEO.box, white, [s * 0.79, 1.26, -0.2], [0.1, 0.62, 0.16], [0, 0, s * 0.27], 0);
      for (let i = 0; i < 12; i++) b.add(GEO.box, i % 2 ? blue : burnt ? "#3d3436" : "#ffd23a", [s * 0.965, i % 4 < 2 ? 0.74 : 0.6, -1.9 + i * 0.345], [0.04, 0.14, 0.345], [0, 0, 0], 0);
      b.add(GEO.box, white, [s * 1.06, 1.1, 0.78], [0.24, 0.17, 0.14], [0, 0, 0], 0.025);
      b.add(GEO.box, burnt ? "#2a2324" : "#fff3b0", [s * 0.66, 0.76, 2.17], [0.42, 0.22, 0.07], [0, 0, 0], 0.025);
      b.add(GEO.box, burnt ? "#2a2324" : "#e02b20", [s * 0.7, 0.78, -2.18], [0.38, 0.2, 0.06], [0, 0, 0], 0.025);
      for (const z of [-1.35, 1.35]) {
        b.add(PG.wheel, "#1d1a20", [s * 0.93, 0.38, z]);
        b.add(PG.hub, burnt ? "#5f3524" : "#cfd3dc", [s * 0.93, 0.38, z], [1, 1, 1], [0, 0, 0], 0);
      }
    }
    b.add(GEO.box, trim, [0, 0.62, 2.2], [0.75, 0.22, 0.06], [0, 0, 0], 0.02); // parrilla
    // Defensa delantera de tubo
    for (const x of [-0.42, 0.42]) b.add(GEO.box, trim, [x, 0.68, 2.3], [0.1, 0.56, 0.1], [0, 0, 0], 0.025);
    b.add(GEO.box, trim, [0, 0.9, 2.3], [1.15, 0.1, 0.1], [0, 0, 0], 0.025);
    b.add(GEO.box, "#f4f1e6", [0, 0.6, -2.2], [0.56, 0.16, 0.05], [0, 0, 0], 0.02); // matrícula
    // Puente de luces y antena
    b.add(GEO.box, "#2a2a33", [0, 1.66, -0.25], [1.42, 0.09, 0.42], [0, 0, 0], 0.03);
    b.add(GEO.box, burnt ? "#2a2324" : "#7d1f24", [-0.4, 1.76, -0.25], [0.58, 0.16, 0.32], [0, 0, 0], 0.03);
    b.add(GEO.box, burnt ? "#2a2324" : "#1c3f8f", [0.4, 1.76, -0.25], [0.58, 0.16, 0.32], [0, 0, 0], 0.03);
    b.add(GEO.cyl, "#2a2a33", [0.55, 1.35, -1.85], [0.02, 0.85, 0.02], [-0.15, 0, 0], 0.015);
    if (burnt) b.add(GEO.box, "#2a2324", [0.1, 1.3, 1.5], [1.5, 0.07, 1.1], [-0.85, 0.1, 0]);
  });
}

const sirenRed = new THREE.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false });
const sirenBlue = new THREE.MeshBasicMaterial({ color: "#2a6bff", toneMapped: false });
const glowTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.35, "rgba(255,255,255,0.5)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const glow = (color: string) => new THREE.MeshBasicMaterial({ map: glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const glowRed = glow("#ff3030");
const glowBlue = glow("#3a7bff");
const flashMat = glow("#ffd060");
const glowPlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const box = new THREE.BoxGeometry(0.62, 0.2, 0.36);

// Rótulos: capó (se lee de frente) y maletero (se lee desde detrás)
let signMat: THREE.Material | null = null;
const signGeo = (() => {
  const q = (w: number, h: number, z: number, y: number, flip: boolean) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2).rotateY(flip ? 0 : Math.PI).translate(0, y, z);
  const a = q(1.5, 0.42, 1.5, 1.005, true), b = q(1.5, 0.42, -1.78, 0.995, false), c = q(1.3, 0.4, -0.85, 1.63, false);
  const g = new THREE.BufferGeometry();
  const cat = (n: string, s: number) => g.setAttribute(n, new THREE.Float32BufferAttribute([a, b, c].flatMap((k) => Array.from(k.attributes[n].array)), s));
  cat("position", 3);
  cat("normal", 3);
  cat("uv", 2);
  const ix: number[] = [];
  [a, b, c].forEach((k, i) => Array.from(k.index!.array).forEach((v) => ix.push(v + i * 4)));
  g.setIndex(ix);
  return g;
})();
function policeSign() {
  if (signMat) return signMat;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 140;
  const g = c.getContext("2d")!;
  g.font = "900 122px Impact, 'Arial Black', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 14;
  g.lineJoin = "round";
  g.strokeStyle = "#140d12";
  g.fillStyle = "#ffffff";
  g.strokeText("POLICÍA", 256, 78, 480);
  g.fillText("POLICÍA", 256, 78, 480);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (signMat = new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp, transparent: true, depthWrite: false }));
}

export function PoliceCar({ phase = 0, burnt = false }: { phase?: number; burnt?: boolean }) {
  const red = useRef<THREE.Group>(null);
  const blue = useRef<THREE.Group>(null);
  const g = useMemo(() => carModel(burnt), [burnt]);
  useFrame((s) => {
    // Destellos alternos, con doble parpadeo como las sirenas de verdad
    if (burnt) return;
    const f = (s.clock.elapsedTime * 2.2 + phase) % 1;
    if (red.current) red.current.visible = f < 0.12 || (f > 0.2 && f < 0.32);
    if (blue.current) blue.current.visible = (f > 0.5 && f < 0.62) || (f > 0.7 && f < 0.82);
  });
  return (
    <group>
      <M g={g} />
      {!burnt && (
        <>
          <mesh geometry={signGeo} material={policeSign()} />
          <group ref={red}>
            <mesh geometry={box} material={sirenRed} position={[-0.4, 1.77, -0.25]} />
            <mesh geometry={glowPlane} material={glowRed} position={[-0.6, 1.95, -0.25]} scale={4.4} />
          </group>
          <group ref={blue}>
            <mesh geometry={box} material={sirenBlue} position={[0.4, 1.77, -0.25]} />
            <mesh geometry={glowPlane} material={glowBlue} position={[0.6, 1.95, -0.25]} scale={4.4} />
          </group>
        </>
      )}
    </group>
  );
}

// ---------- Agentes ----------
export type CopRefs = { root: THREE.Group | null; arm: THREE.Group | null; flash: THREE.Mesh | null };
const NAVY = "#24386b";
const DARK = "#17151c";
const GOLD = "#ffc93a";
const COPS = [
  { skin: "#f1c7a5", hair: "#5a3420", kind: "moustache", wide: 1.18 },
  { skin: "#c68b5e", hair: "#1f1a1c", kind: "riot", wide: 1.1 },
  { skin: "#e0a77a", hair: "#c9803a", kind: "ponytail", wide: 0.95 },
  { skin: "#8d5a3b", hair: "#1f1a1c", kind: "shades", wide: 1.08 },
] as const;

function copBody(k: number) {
  const { skin, hair, kind, wide: w } = COPS[k];
  return model("cop" + k, (b) => {
    // Piernas abiertas, botas y pistolera
    for (const s of [-1, 1]) {
      b.group([s * 0.15, 0.72, 0], [s * -0.04, 0, s * 0.13], () => {
        b.add(PG.limb, "#1c2b52", [0, -0.25, 0], [0.125, 0.13, 0.125]);
        b.add(GEO.cyl, DARK, [0, -0.53, 0], [0.125, 0.2, 0.125]);
        b.add(PG.head, DARK, [0, -0.63, 0.08], [0.125, 0.09, 0.19]);
      });
    }
    b.add(GEO.box, DARK, [0.33 * w, 0.62, 0.02], [0.1, 0.24, 0.18], [0, 0, 0], 0.025);
    b.group([0, 0.72, 0], [0, 0, 0], () => {
      b.add(PG.torso, NAVY, [0, 0, 0], [1.06, 1, 0.88]);
      if (kind === "moustache") b.add(PG.head, NAVY, [0, 0.2, 0.12], [0.3, 0.24, 0.24], [0, 0, 0], 0); // barriga
      b.add(GEO.cyl, DARK, [0, 0.04, 0], [0.315, 0.1, 0.27], [0, 0, 0], 0.02);
      b.add(GEO.box, GOLD, [0, 0.04, 0.27], [0.13, 0.1, 0.04], [0, 0, 0], 0.015);
      // Chaleco con banda reflectante, placa y corbata
      b.add(PG.torso, kind === "riot" ? "#2b2a35" : "#1a2a55", [0, 0.16, 0], [1.13, 0.68, 0.96]);
      b.add(GEO.box, "#eef1f6", [0, 0.33, 0.3], [0.5, 0.075, 0.03], [0, 0, 0], 0);
      b.add(GEO.box, "#eef1f6", [0, 0.36, -0.3], [0.5, 0.13, 0.03], [0, 0, 0], 0);
      b.add(GEO.box, GOLD, [-0.15, 0.5, 0.285], [0.11, 0.13, 0.03], [0, 0, 0.1], 0.015);
      for (const s of [-1, 1]) b.add(GEO.box, GOLD, [s * 0.24, 0.63, 0], [0.17, 0.04, 0.16], [0, 0, -s * 0.35], 0.018);
      b.add(GEO.cyl, skin, [0, 0.7, 0.01], [0.1, 0.14, 0.1], [0, 0, 0], 0.02);
    }, [w, 1, w]);
    // Brazo izquierdo: en jarras, o con el escudo
    b.group([-0.36 * w, 1.3, 0], kind === "riot" ? [-0.9, 0.2, 0.1] : [0.1, 0, -0.55], () => {
      b.add(PG.limb, NAVY, [0, -0.25, 0], [0.1, 0.125, 0.1]);
      b.add(GEO.ball, skin, [0, -0.57, 0], [0.095, 0.095, 0.095]);
    });
    if (kind === "riot") {
      b.group([-0.38, 1.0, 0.52], [0.05, -0.15, 0], () => {
        b.add(GEO.box, "#9fc4d8", [0, 0, 0], [0.66, 1.1, 0.06]);
        b.add(GEO.box, NAVY, [0, 0.1, 0.035], [0.68, 0.24, 0.02], [0, 0, 0], 0);
        b.add(GEO.box, "#ffffff", [0, 0.1, 0.05], [0.48, 0.08, 0.02], [0, 0, 0], 0);
      });
    }
    // Cabeza
    b.group([0, 1.71, 0.03], [0, 0, 0], () => {
      b.add(PG.head, skin, [0, 0, 0], [0.28, 0.29, 0.28]);
      for (const s of [-1, 1]) b.add(GEO.ball, skin, [s * 0.28, -0.01, 0], [0.05, 0.075, 0.05], [0, 0, 0], 0.02);
      b.add(GEO.ball, skin, [0, -0.03, 0.29], [0.055, 0.055, 0.05], [0, 0, 0], 0.012);
      if (kind === "shades") {
        for (const s of [-1, 1]) b.add(GEO.box, DARK, [s * 0.11, 0.05, 0.26], [0.18, 0.12, 0.05], [0, 0, 0], 0);
        b.add(GEO.box, DARK, [0, 0.07, 0.265], [0.1, 0.03, 0.04], [0, 0, 0], 0);
        b.add(GEO.box, DARK, [0, -0.15, 0.25], [0.13, 0.03, 0.03], [0, 0, 0.12], 0);
      } else
        for (const s of [-1, 1]) {
          b.add(GEO.ball, "#ffffff", [s * 0.1, 0.04, 0.24], [0.068, 0.072, 0.04], [0, 0, 0], 0.012);
          b.add(GEO.ball, DARK, [s * 0.092, 0.035, 0.276], [0.028, 0.034, 0.015], [0, 0, 0], 0);
          b.add(GEO.box, hair, [s * 0.1, 0.135, 0.265], [0.15, 0.045, 0.04], [0, 0, s * 0.4], 0);
        }
      if (kind === "moustache") for (const s of [-1, 1]) b.add(GEO.ball, hair, [s * 0.075, -0.11, 0.27], [0.11, 0.05, 0.05], [0, 0, s * -0.3], 0.015);
      else if (kind === "ponytail") {
        b.add(PG.head, hair, [0, 0.03, -0.04], [0.295, 0.29, 0.28]);
        b.add(PG.head, hair, [0, -0.1, -0.36], [0.1, 0.26, 0.11], [-0.35, 0, 0]);
        b.add(GEO.box, "#a8323a", [0, -0.14, 0.262], [0.12, 0.03, 0.03], [0, 0, 0], 0);
      } else if (kind === "riot") b.add(GEO.box, DARK, [0, -0.14, 0.255], [0.12, 0.03, 0.03], [0, 0, 0], 0);
      if (kind === "riot") {
        // Casco con visera levantada
        b.add(PG.head, NAVY, [0, 0.07, -0.03], [0.335, 0.33, 0.33]);
        b.add(PG.head, skin, [0, -0.04, 0.09], [0.25, 0.23, 0.23], [0, 0, 0], 0);
        b.add(GEO.box, "#b8dcec", [0, 0.3, 0.22], [0.5, 0.05, 0.26], [-0.5, 0, 0], 0.025);
        b.add(GEO.box, GOLD, [0, 0.26, 0.29], [0.1, 0.1, 0.03], [0, 0, 0], 0.012);
      } else {
        // Gorra de plato
        b.add(GEO.cyl, DARK, [0, 0.19, 0], [0.285, 0.1, 0.285], [0.08, 0, 0], 0.025);
        b.add(GEO.cyl, NAVY, [0, 0.3, -0.01], [0.37, 0.13, 0.36], [0.08, 0, 0], 0.03);
        b.add(GEO.box, DARK, [0, 0.16, 0.31], [0.36, 0.035, 0.17], [0.3, 0, 0], 0.02);
        b.add(GEO.box, GOLD, [0, 0.27, 0.35], [0.1, 0.11, 0.03], [0.1, 0, 0], 0.012);
      }
    });
  });
}
const copArm = (k: number) =>
  model("copArm" + k, (b) => {
    const { skin } = COPS[k];
    b.add(PG.limb, NAVY, [0, -0.25, 0], [0.1, 0.125, 0.1]);
    b.add(GEO.ball, skin, [0, -0.57, 0], [0.095, 0.095, 0.095]);
    b.add(GEO.box, "#2b2a33", [0, -0.68, 0.1], [0.085, 0.12, 0.3], [0, 0, 0], 0.025);
    b.add(GEO.box, "#2b2a33", [0, -0.6, 0.02], [0.08, 0.16, 0.1], [0, 0, 0], 0.02);
  });

export const Cop = forwardRef<CopRefs, { variant: number }>(function Cop({ variant }, ref) {
  const r = ref as React.MutableRefObject<CopRefs>;
  const k = variant % COPS.length;
  const w = COPS[k].wide;
  return (
    <group ref={(el) => r && (r.current.root = el)}>
      <M g={copBody(k)} />
      {/* Brazo derecho con la pistola (se levanta para apuntar) */}
      <group ref={(el) => r && (r.current.arm = el)} position={[0.35 * w, 1.3, 0]}>
        <M g={copArm(k)} />
        <mesh ref={(el) => r && (r.current.flash = el)} geometry={glowPlane} material={flashMat} position={[0, -0.7, 0.42]} rotation={[Math.PI / 2, 0, 0]} scale={0.9} visible={false} />
      </group>
    </group>
  );
});

// ---------- Señales y meta ----------
export function signModel() {
  return model("sign", (b) => {
    // Panel azul de autovía sobre dos postes, con foco y pegatinas
    for (const x of [-1.7, 1.7]) {
      b.add(GEO.cyl, "#9a9daa", [x, 1.45, 0.12], [0.1, 2.9, 0.1]);
      b.add(GEO.box, "#7d766b", [x, 0.1, 0.12], [0.5, 0.24, 0.5]);
    }
    b.add(GEO.box, "#ffffff", [0, 3.3, 0], [5.0, 1.95, 0.12], [0, 0, 0], 0.07);
    b.add(GEO.box, "#1f5fae", [0, 3.3, -0.02], [4.8, 1.75, 0.12], [0, 0, 0], 0);
    b.add(GEO.box, "#e02b20", [-1.9, 2.75, -0.09], [0.5, 0.32, 0.02], [0, 0, 0.25], 0);
    b.add(GEO.cyl, "#ffd23a", [-2.0, 3.85, -0.09], [0.17, 0.02, 0.17], [Math.PI / 2, 0, 0], 0);
    for (const x of [-1.2, 1.2]) {
      b.add(GEO.box, "#6a6472", [x, 4.4, -0.35], [0.08, 0.08, 0.8], [0, 0, 0], 0.02);
      b.add(GEO.box, "#ffe9a8", [x, 4.33, -0.75], [0.4, 0.14, 0.22], [0, 0, 0], 0.025);
    }
  });
}
export function archModel(half: number) {
  return model("arch" + half, (b) => {
    const cols = ["#e02b20", "#ffd23a", "#39a05a", "#2f8fd0", "#ff5fb0"];
    for (const s of [-1, 1]) {
      const x = s * (half + 1.6);
      // Torres de celosía con base de hormigón
      b.add(GEO.box, "#a59d8f", [x, 0.3, 0], [1.9, 0.6, 1.9]);
      for (const dx of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) b.add(GEO.box, "#e02b20", [x + dx, 3.3, dz], [0.17, 5.6, 0.17], [0, 0, 0], 0.03);
      for (let i = 0; i < 4; i++) for (const dz of [-0.5, 0.5]) b.add(GEO.box, "#f4f1e6", [x, 1.3 + i * 1.35, dz], [1.55, 0.12, 0.1], [0, 0, i % 2 ? 0.75 : -0.75], 0.025);
      // Racimo de globos
      for (let i = 0; i < 7; i++) b.add(GEO.ball, cols[i % 5], [x + Math.cos(i * 0.9) * 0.62, 6.5 + (i % 3) * 0.5, -0.3 + Math.sin(i * 0.9) * 0.6], [0.4, 0.47, 0.4]);
      // Vallas de público con banderas
      for (let i = 0; i < 3; i++) {
        b.add(GEO.box, cols[i], [s * (half + 1.0), 0.6, -3 - i * 2.3], [0.1, 0.8, 2.1]);
        b.add(GEO.cyl, "#e9e4d6", [s * (half + 1.3), 1.5, -3 - i * 2.3], [0.05, 3, 0.05], [0, 0, 0], 0.025);
        b.add(GEO.box, cols[(i + 2) % 5], [s * (half + 1.85), 2.65, -3 - i * 2.3], [1.05, 0.62, 0.05], [0, 0, s * 0.1], 0.03);
      }
    }
    const W = half * 2 + 3.6;
    b.add(GEO.box, "#140d12", [0, 5.6, 0.12], [W + 0.3, 2.2, 0.3], [0, 0, 0], 0.05);
    b.add(GEO.box, "#ffd23a", [0, 5.6, 0], [W, 1.9, 0.3], [0, 0, 0], 0);
    // Cenefa de bombillas y banderines
    const n = 19;
    for (let i = 0; i < n; i++) for (const y of [4.72, 6.48]) b.add(GEO.ball, i % 2 ? "#ffffff" : "#ff8a1e", [-W / 2 + 0.4 + (i * (W - 0.8)) / (n - 1), y, -0.18], [0.12, 0.12, 0.1], [0, 0, 0], 0);
    for (let i = 0; i < 16; i++) b.add(GEO.cone, cols[i % 5], [-W / 2 + 0.7 + i * ((W - 1.4) / 15), 4.2, -0.05], [0.4, 0.75, 0.05], [Math.PI, 0, 0], 0.03);
    // Línea de meta a cuadros
    const c = 14, q = (half * 2) / c;
    for (let i = 0; i < c; i++) for (let j = 0; j < 2; j++) b.add(GEO.box, (i + j) % 2 ? "#1c181f" : "#f7f4ea", [-half + (i + 0.5) * q, 0.03, -0.6 + j * 1.2], [q, 0.02, 1.2], [0, 0, 0], 0);
  });
}
export const ModelMesh = M;
