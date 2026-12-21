import { forwardRef, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { toonRamp } from "./comic";
import { G as LG, SKINS } from "./CityLife";
import { Fire, FireGlow, FirePool } from "./FireFx";

// Piezas de la minifase en moto: barricadas, bidones con fuego, rampas, punkis,
// cócteles molotov, charcos de fuego y el puente roto sobre el río.
export const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const mats = new Map<string, THREE.Material>();
export const tm = (c: string) => {
  if (!mats.has(c)) mats.set(c, new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp }));
  return mats.get(c)!;
};
const flameMats = ["#ff3b1f", "#ff8a1e", "#ffd23a"].map(
  (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: 0.92, depthWrite: false }),
);

export const RG = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  ball: new THREE.SphereGeometry(1, 12, 10),
  cone: new THREE.ConeGeometry(1, 1, 10),
  flame: new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0),
  tire: new THREE.TorusGeometry(0.34, 0.15, 8, 16).rotateX(Math.PI / 2),
  disc: new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
  ring: new THREE.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2),
  arm: new THREE.CapsuleGeometry(0.075, 0.42, 3, 6).translate(0, -0.26, 0),
  spike: new THREE.ConeGeometry(0.07, 0.26, 6),
};

function P({ geo, color, at, scale = [1, 1, 1], rot, line = 0.05 }: { geo: THREE.BufferGeometry; color: string; at: [number, number, number]; scale?: [number, number, number]; rot?: [number, number, number]; line?: number }) {
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={tm(color)} scale={scale} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={scale.map((v) => v + line) as [number, number, number]} />}
    </group>
  );
}

// ---------- Barricada: vallas a rayas, neumáticos y conos ----------
const stripeMat = (() => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 48;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 256, 48);
  g.fillStyle = "#e8251f";
  for (let x = -48; x < 300; x += 48) {
    g.beginPath();
    g.moveTo(x, 48);
    g.lineTo(x + 24, 48);
    g.lineTo(x + 48, 0);
    g.lineTo(x + 24, 0);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp });
})();

function Sawhorse({ x, w }: { x: number; w: number }) {
  return (
    <group position={[x, 0, 0]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (w / 2 - 0.15), 0, 0]}>
          <P geo={RG.box} color="#e9e2d0" at={[0, 0.5, -0.2]} scale={[0.1, 1.05, 0.1]} rot={[0.35, 0, 0]} />
          <P geo={RG.box} color="#e9e2d0" at={[0, 0.5, 0.2]} scale={[0.1, 1.05, 0.1]} rot={[-0.35, 0, 0]} />
        </group>
      ))}
      <group position={[0, 0.95, 0]}>
        <mesh geometry={RG.box} material={stripeMat} scale={[w, 0.34, 0.1]} castShadow />
        <mesh geometry={RG.box} material={ink} scale={[w + 0.06, 0.4, 0.16]} />
      </group>
      <group position={[0, 0.45, 0]}>
        <mesh geometry={RG.box} material={stripeMat} scale={[w - 0.3, 0.24, 0.08]} />
        <mesh geometry={RG.box} material={ink} scale={[w - 0.24, 0.3, 0.13]} />
      </group>
    </group>
  );
}

function Tires({ x, n = 3 }: { x: number; n?: number }) {
  return (
    <group position={[x, 0, 0]}>
      {Array.from({ length: n }, (_, i) => (
        <group key={i} position={[0, 0.15 + i * 0.29, 0]} rotation={[0, 0, (i % 2) * 0.12]}>
          <mesh geometry={RG.tire} material={tm("#2a272e")} castShadow />
          <mesh geometry={RG.tire} material={ink} scale={1.12} />
        </group>
      ))}
    </group>
  );
}

function Cone({ x, z = 0 }: { x: number; z?: number }) {
  return (
    <group position={[x, 0, z]}>
      <P geo={RG.box} color="#2a272e" at={[0, 0.04, 0]} scale={[0.6, 0.08, 0.6]} />
      <P geo={RG.cone} color="#ff6a1a" at={[0, 0.45, 0]} scale={[0.25, 0.8, 0.25]} />
      <mesh geometry={RG.cyl} material={tm("#ffffff")} position={[0, 0.5, 0]} scale={[0.16, 0.12, 0.16]} />
    </group>
  );
}

// Tramo de barricada entre x0 y x1 (todo en el mismo z)
export function BarricadeRun({ x0, x1, seed = 1 }: { x0: number; x1: number; seed?: number }) {
  const parts = useMemo(() => {
    const out: JSX.Element[] = [];
    let x = x0 + 0.4;
    let i = seed;
    while (x < x1 - 0.4) {
      const room = x1 - 0.4 - x;
      if (i % 3 === 2 && room > 0.8) {
        out.push(<Tires key={x} x={x + 0.4} n={2 + (i % 2)} />);
        x += 0.9;
      } else {
        const w = Math.min(2.4, room);
        if (w < 0.8) {
          out.push(<Cone key={x} x={x + w / 2} />);
          break;
        }
        out.push(<Sawhorse key={x} x={x + w / 2} w={w} />);
        x += w + 0.05;
      }
      i++;
    }
    out.push(<Cone key="c0" x={x0 + 0.3} z={-0.8} />);
    out.push(<Cone key="c1" x={x1 - 0.3} z={-0.8} />);
    return out;
  }, [x0, x1, seed]);
  return <>{parts}</>;
}

// ---------- Bidones ----------
// Pintura vieja, óxido, abolladuras y pintadas, dibujado en un lienzo que envuelve el bidón
type BarrelLook = { base: string; dark: string; art: "tag" | "hazard" | "stripe" | "plain" };
const BARREL_LOOKS: BarrelLook[] = [
  { base: "#b5532c", dark: "#6e2a16", art: "tag" },
  { base: "#2f6f9f", dark: "#1a3f5e", art: "stripe" },
  { base: "#e0a31c", dark: "#8f5c10", art: "hazard" },
  { base: "#4d7a4a", dark: "#2a4a2c", art: "plain" },
];
const barrelMats = new Map<number, THREE.Material>();
function barrelMat(k: number) {
  const hit = barrelMats.get(k);
  if (hit) return hit;
  const { base, dark, art } = BARREL_LOOKS[k];
  let r = k * 977 + 13;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const W = 512, H = 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  // Mancha irregular (se repite al otro lado para que no se note la costura)
  const blot = (x: number, y: number, s: number, col: string) => {
    g.fillStyle = col;
    for (const ox of [-W, 0, W]) {
      g.beginPath();
      for (let a = 0; a < 9; a++) {
        const q = (a / 9) * Math.PI * 2;
        const d = s * (0.6 + ((a * 7 + Math.floor(x)) % 5) * 0.12);
        g.lineTo(x + ox + Math.cos(q) * d, y + Math.sin(q) * d * 0.8);
      }
      g.fill();
    }
  };
  if (art === "stripe") {
    g.fillStyle = "#e9e4d6";
    g.fillRect(0, 98, W, 60);
  }
  if (art === "hazard")
    for (let x = -60; x < W + 60; x += 64) {
      g.fillStyle = "#1c181d";
      g.beginPath();
      g.moveTo(x, 158);
      g.lineTo(x + 32, 158);
      g.lineTo(x + 64, 98);
      g.lineTo(x + 32, 98);
      g.fill();
    }
  // Óxido: manchas y chorretones que caen de los aros
  for (let i = 0; i < 16; i++) blot(rnd() * W, rnd() < 0.5 ? 235 - rnd() * 30 : rnd() * H, 10 + rnd() * 20, "#7a3518");
  for (let i = 0; i < 9; i++) blot(rnd() * W, rnd() * H, 5 + rnd() * 9, "#4a2012");
  for (let i = 0; i < 18; i++) {
    g.fillStyle = "rgba(90,38,18,0.75)";
    g.fillRect(rnd() * W, rnd() < 0.5 ? 86 : 166, 3 + rnd() * 5, 14 + rnd() * 46);
  }
  // Pintada de espray, una por cada cara
  if (art === "tag" || art === "plain") {
    g.font = "900 74px Impact, 'Arial Black', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    [128, 384].forEach((x, i) => {
      g.save();
      g.translate(x, 128);
      g.rotate(-0.1 + i * 0.18);
      g.lineWidth = 12;
      g.strokeStyle = "#17121a";
      g.fillStyle = art === "tag" ? "#f4f1e6" : "#ff4fa3";
      const txt = art === "tag" ? ["¡NO!", "¡YA!"][i] : ["PUNK", "¡NO!"][i];
      g.strokeText(txt, 0, 0);
      g.fillText(txt, 0, 0);
      g.restore();
    });
  }
  // Aros, tizne de arriba y agujeros por los que asoman las brasas
  g.fillStyle = dark;
  for (const y of [78, 160]) g.fillRect(0, y, W, 9);
  const soot = g.createLinearGradient(0, 0, 0, 80);
  soot.addColorStop(0, "rgba(18,10,10,0.95)");
  soot.addColorStop(1, "rgba(18,10,10,0)");
  g.fillStyle = soot;
  g.fillRect(0, 0, W, 80);
  for (let x = 20; x < W; x += 64) {
    g.fillStyle = "#1a0d0b";
    g.fillRect(x, 200, 26, 20);
    g.fillStyle = "#ff8a1e";
    g.fillRect(x + 5, 204, 16, 12);
    g.fillStyle = "#ffe08a";
    g.fillRect(x + 9, 208, 8, 5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  const m = new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp });
  barrelMats.set(k, m);
  return m;
}
// Perfil con dos aros marcados y reborde arriba y abajo; las abolladuras hunden la chapa
const barrelGeo = (dents: [number, number, number][]) => {
  const pts = [[0.44, 0], [0.47, 0.03], [0.45, 0.08], [0.45, 0.34], [0.485, 0.38], [0.45, 0.42], [0.45, 0.7], [0.485, 0.74], [0.45, 0.78], [0.45, 1.06], [0.48, 1.1], [0.47, 1.14], [0.4, 1.13]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 18);
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    uv.setY(i, y / 1.14);
    const a = Math.atan2(z, x);
    let k = 1;
    for (const [da, dy, amt] of dents) {
      const d = Math.abs(Math.atan2(Math.sin(a - da), Math.cos(a - da)));
      k -= amt * Math.max(0, 1 - d / 0.75) * Math.max(0, 1 - Math.abs(y - dy) / 0.4);
    }
    p.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  return g;
};
const BARREL_GEO = [barrelGeo([[-1.2, 0.75, 0.3], [2.2, 0.3, 0.2]]), barrelGeo([[-2.1, 0.45, 0.34], [0.6, 0.85, 0.24]])];
const embers = new THREE.MeshBasicMaterial({ color: "#ff7a1a", toneMapped: false });

function BarrelBody({ look, dent, turn = 0 }: { look: number; dent: number; turn?: number }) {
  return (
    <group rotation={[0, turn, 0]}>
      <mesh geometry={BARREL_GEO[dent]} material={barrelMat(look)} castShadow />
      <mesh geometry={BARREL_GEO[dent]} material={ink} position={[0, -0.02, 0]} scale={[1.09, 1.03, 1.09]} />
      <mesh geometry={RG.disc} material={embers} position={[0, 1.0, 0]} scale={0.43} />
    </group>
  );
}

// ---------- Bidón con fuego (cuatro estampas distintas, todas del mismo tamaño para chocar) ----------
export function FireBarrel({ variant = 0 }: { variant?: number }) {
  const k = variant % 4;
  if (k === 2)
    // Volcado, con el combustible ardiendo en el suelo
    return (
      <group scale={1.12}>
        <FireGlow r={2.3} />
        <group position={[0.35, 0, 0.1]}>
          <FirePool r={0.95} />
          <Fire at={[0.12, 0.04, 0]} w={0.95} h={1.0} smoke />
          <Fire at={[0.5, 0.04, -0.25]} w={0.6} h={0.6} />
        </group>
        <group position={[0.3, 0.47, 0.05]} rotation={[0, 0.35, Math.PI / 2]}>
          <BarrelBody look={2} dent={1} turn={1.9} />
        </group>
      </group>
    );
  return (
    <group scale={1.12}>
      <FireGlow r={2.2} />
      <group rotation={k === 1 ? [0.05, 0, -0.07] : undefined}>
        <BarrelBody look={k} dent={k === 1 ? 1 : 0} turn={Math.PI / 2 + ((variant * 0.37) % 0.5) - 0.25} />
        {/* Tablones ardiendo que asoman */}
        <P geo={RG.box} color="#6b4226" at={[0.16, 1.2, 0.08]} scale={[0.12, 0.75, 0.07]} rot={[0.15, 0.4, -0.42]} line={0.045} />
        <P geo={RG.box} color="#4a2c1a" at={[-0.17, 1.18, -0.04]} scale={[0.1, 0.65, 0.07]} rot={[-0.2, 0.2, 0.36]} line={0.045} />
        <Fire at={[0, 0.98, 0]} w={1.15} h={1.35} smoke />
      </group>
      {k === 3 && (
        // Neumático apoyado
        <group position={[-0.62, 0.36, -0.2]} rotation={[Math.PI / 2 - 0.25, 0, 0.9]}>
          <mesh geometry={RG.tire} material={tm("#35313b")} castShadow />
          <mesh geometry={RG.tire} material={ink} scale={1.1} />
        </group>
      )}
    </group>
  );
}

// ---------- Rampa de madera pintada ----------
export function rampGeometry(w: number, l: number, h: number) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(l, 0);
  s.lineTo(l, h);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(w / 2, 0, 0);
}

export function Ramp({ w, l, h }: { w: number; l: number; h: number }) {
  const geo = useMemo(() => rampGeometry(w, l, h), [w, l, h]);
  const slope = Math.atan2(h, l);
  const len = Math.hypot(l, h);
  return (
    <group>
      <mesh geometry={geo} material={tm("#ffc928")} castShadow receiveShadow />
      <mesh geometry={geo} material={ink} scale={[1.03, 1.06, 1.03]} position={[0, -0.02, -0.04]} />
      {/* Franjas negras en la cara inclinada */}
      {[-0.32, 0, 0.32].map((k, i) => (
        <mesh key={i} geometry={RG.box} material={tm("#1e1b22")} position={[k * w, h / 2 + 0.02, l / 2]} rotation={[-slope, 0, 0.6]} scale={[0.32, 0.02, len * 0.8]} />
      ))}
      {/* Patas */}
      <P geo={RG.box} color="#8a5a32" at={[-w / 2 + 0.15, h / 2, l - 0.1]} scale={[0.16, h, 0.16]} />
      <P geo={RG.box} color="#8a5a32" at={[w / 2 - 0.15, h / 2, l - 0.1]} scale={[0.16, h, 0.16]} />
    </group>
  );
}

// ---------- Punki con cresta ----------
const MOHAWKS = ["#ff2fa0", "#39e639", "#2fd0ff", "#ffd400", "#ff6a1a"];

export type PunkRefs = { root: THREE.Group | null; arm: THREE.Group | null; bottle: THREE.Group | null };

export const Punk = forwardRef<PunkRefs, { variant: number }>(function Punk({ variant }, ref) {
  const r = ref as React.MutableRefObject<PunkRefs>;
  const hair = MOHAWKS[variant % MOHAWKS.length];
  const skin = SKINS[variant % SKINS.length];
  const jacket = variant % 3 === 2 ? "#5a2f8a" : "#25222b";
  return (
    <group ref={(el) => r && (r.current.root = el)}>
      {/* Piernas con botas */}
      {[-0.13, 0.13].map((x) => (
        <group key={x} position={[x, 0.66, 0]}>
          <P geo={LG.leg} color="#3b4e86" at={[0, 0, 0]} />
          <P geo={RG.box} color="#1a171d" at={[0, -0.6, 0.05]} scale={[0.2, 0.18, 0.32]} />
        </group>
      ))}
      <P geo={LG.body} color={jacket} at={[0, 1.08, 0]} scale={[1.1, 1, 1]} />
      {/* Tachuelas */}
      {[-0.14, 0, 0.14].map((x) => (
        <mesh key={x} geometry={RG.spike} material={tm("#d6d9e2")} position={[x, 1.42, 0.22]} rotation={[Math.PI / 2, 0, 0]} />
      ))}
      <P geo={LG.head} color={skin} at={[0, 1.62, 0.02]} />
      {/* Gafas de sol */}
      <mesh geometry={RG.box} material={tm("#111015")} position={[0, 1.66, 0.19]} scale={[0.34, 0.08, 0.05]} />
      {/* Cresta */}
      {[-0.14, -0.05, 0.05, 0.14, 0.22].map((z, i) => (
        <group key={i} position={[0, 1.86 - Math.abs(z - 0.04) * 0.6, z - 0.04]} rotation={[-0.25 + i * 0.12, 0, 0]}>
          <mesh geometry={RG.cone} material={tm(hair)} scale={[0.07, 0.34, 0.11]} />
          <mesh geometry={RG.cone} material={ink} scale={[0.09, 0.38, 0.13]} />
        </group>
      ))}
      {/* Brazo izquierdo */}
      <group position={[-0.32, 1.32, 0]} rotation={[0, 0, -0.25]}>
        <P geo={RG.arm} color={jacket} at={[0, 0, 0]} />
      </group>
      {/* Brazo derecho con la botella */}
      <group ref={(el) => r && (r.current.arm = el)} position={[0.32, 1.32, 0]}>
        <P geo={RG.arm} color={jacket} at={[0, 0, 0]} />
        <group ref={(el) => r && (r.current.bottle = el)} position={[0, -0.62, 0]}>
          <Molotov />
        </group>
      </group>
    </group>
  );
});

// ---------- Cóctel molotov ----------
export function Molotov() {
  return (
    <group>
      <P geo={RG.cyl} color="#3f9a5a" at={[0, 0.0, 0]} scale={[0.1, 0.3, 0.1]} line={0.04} />
      <P geo={RG.cyl} color="#3f9a5a" at={[0, 0.22, 0]} scale={[0.045, 0.16, 0.045]} line={0.03} />
      <mesh geometry={RG.box} material={tm("#efe6d0")} position={[0, 0.33, 0]} scale={[0.07, 0.1, 0.07]} />
      <group position={[0, 0.36, 0]}>
        <Fire at={[0, -0.04, 0]} w={0.36} h={0.5} />
      </group>
    </group>
  );
}

// Marca en el suelo donde va a caer el cóctel
export function TargetMark() {
  return (
    <group>
      <mesh geometry={RG.ring} material={flameMats[0]} scale={1.5} position={[0, 0.05, 0]} />
      <mesh geometry={RG.box} material={flameMats[0]} scale={[2.2, 0.01, 0.16]} position={[0, 0.05, 0]} rotation={[0, Math.PI / 4, 0]} />
      <mesh geometry={RG.box} material={flameMats[0]} scale={[2.2, 0.01, 0.16]} position={[0, 0.05, 0]} rotation={[0, -Math.PI / 4, 0]} />
    </group>
  );
}

// Charco de fuego que deja el cóctel al romperse
const PUDDLE_FIRES: [number, number, number, boolean][] = [
  [0, 0.45, 1.5, true], [0.85, 0.15, 1.0, false], [-0.8, 0.2, 1.1, false], [0.35, -0.6, 1.0, false], [-0.5, -0.65, 0.85, false],
];
export function FirePuddle() {
  return (
    <group>
      <FireGlow r={3} />
      <FirePool r={1.75} />
      {PUDDLE_FIRES.map(([x, z, s, smoke], i) => (
        <Fire key={i} at={[x, 0.04, z]} w={s} h={s} smoke={smoke} />
      ))}
    </group>
  );
}

// ---------- Patrulla de policía (al otro lado del río en la primera escapada) ----------
// Coche patrulla blanco y azul con la barra de luces encendida (rojo y azul alternos)
const sirenRed = new THREE.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false });
const sirenBlue = new THREE.MeshBasicMaterial({ color: "#2a6bff", toneMapped: false });
const sirenOff = new THREE.MeshBasicMaterial({ color: "#3a2f38" });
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
const glowRed = new THREE.MeshBasicMaterial({ map: glowTex, color: "#ff3030", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const glowBlue = new THREE.MeshBasicMaterial({ map: glowTex, color: "#3a7bff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const glowPlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export function PoliceCar({ phase = 0, burnt = false }: { phase?: number; burnt?: boolean }) {
  const red = useRef<THREE.Group>(null);
  const blue = useRef<THREE.Group>(null);
  useFrame((s) => {
    // Destellos alternos, con doble parpadeo como las sirenas de verdad
    const t = s.clock.elapsedTime * 2.2 + phase;
    const f = t % 1;
    const on = f < 0.12 || (f > 0.2 && f < 0.32);
    const on2 = (f > 0.5 && f < 0.62) || (f > 0.7 && f < 0.82);
    if (red.current) red.current.visible = on && !burnt;
    if (blue.current) blue.current.visible = on2 && !burnt;
  });
  return (
    <group>
      {/* Carrocería (mira hacia +z) */}
      <P geo={RG.box} color={burnt ? "#2a2624" : "#f3f4f7"} at={[0, 0.62, 0]} scale={[1.9, 0.62, 4.3]} />
      <P geo={RG.box} color={burnt ? "#1e1b1a" : "#f3f4f7"} at={[0, 1.18, -0.25]} scale={[1.7, 0.55, 2.2]} />
      {/* Franja azul en los laterales y el capó */}
      {[-0.97, 0.97].map((x) => (
        <mesh key={x} geometry={RG.box} material={tm("#1d4fbf")} position={[x, 0.66, 0]} scale={[0.04, 0.22, 4.1]} />
      ))}
      <mesh geometry={RG.box} material={tm("#1d4fbf")} position={[0, 0.94, 1.4]} scale={[1.5, 0.02, 0.9]} />
      {/* Ventanillas */}
      <mesh geometry={RG.box} material={tm("#3a4a6b")} position={[0, 1.22, 0.86]} scale={[1.55, 0.42, 0.04]} rotation={[0.5, 0, 0]} />
      <mesh geometry={RG.box} material={tm("#3a4a6b")} position={[0, 1.22, -1.36]} scale={[1.55, 0.42, 0.04]} />
      {[-0.86, 0.86].map((x) => (
        <mesh key={x} geometry={RG.box} material={tm("#3a4a6b")} position={[x, 1.24, -0.25]} scale={[0.04, 0.34, 1.9]} />
      ))}
      {/* Ruedas */}
      {[-0.95, 0.95].flatMap((x) => [1.35, -1.35].map((z) => (
        <group key={`${x}${z}`} position={[x, 0.36, z]} rotation={[0, 0, Math.PI / 2]}>
          <mesh geometry={RG.cyl} material={tm("#17151a")} scale={[0.36, 0.26, 0.36]} />
          <mesh geometry={RG.cyl} material={tm("#bfc3cc")} scale={[0.16, 0.28, 0.16]} />
        </group>
      )))}
      {/* Faros */}
      {[-0.6, 0.6].map((x) => (
        <mesh key={x} geometry={RG.box} material={tm("#fff6c8")} position={[x, 0.72, 2.16]} scale={[0.4, 0.16, 0.04]} />
      ))}
      {/* Barra de luces */}
      <mesh geometry={RG.box} material={tm("#2a2a33")} position={[0, 1.5, -0.25]} scale={[1.3, 0.1, 0.36]} />
      <mesh geometry={RG.box} material={sirenOff} position={[-0.34, 1.62, -0.25]} scale={[0.56, 0.16, 0.3]} />
      <mesh geometry={RG.box} material={sirenOff} position={[0.34, 1.62, -0.25]} scale={[0.56, 0.16, 0.3]} />
      <group ref={red}>
        <mesh geometry={RG.box} material={sirenRed} position={[-0.34, 1.63, -0.25]} scale={[0.58, 0.18, 0.32]} />
        <mesh geometry={glowPlane} material={glowRed} position={[-0.6, 1.8, -0.25]} scale={4.2} />
      </group>
      <group ref={blue}>
        <mesh geometry={RG.box} material={sirenBlue} position={[0.34, 1.63, -0.25]} scale={[0.58, 0.18, 0.32]} />
        <mesh geometry={glowPlane} material={glowBlue} position={[0.6, 1.8, -0.25]} scale={4.2} />
      </group>
    </group>
  );
}

// Policía: uniforme azul marino, gorra de plato y pistola en la mano derecha
export type CopRefs = { root: THREE.Group | null; arm: THREE.Group | null; flash: THREE.Mesh | null };
const flashMat = new THREE.MeshBasicMaterial({ map: glowTex, color: "#ffd060", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
export const Cop = forwardRef<CopRefs, { variant: number }>(function Cop({ variant }, ref) {
  const r = ref as React.MutableRefObject<CopRefs>;
  const skin = SKINS[(variant + 1) % SKINS.length];
  const navy = "#1c2b4f";
  return (
    <group ref={(el) => r && (r.current.root = el)}>
      {[-0.13, 0.13].map((x) => (
        <group key={x} position={[x, 0.66, 0]}>
          <P geo={LG.leg} color={navy} at={[0, 0, 0]} />
          <P geo={RG.box} color="#111015" at={[0, -0.6, 0.05]} scale={[0.2, 0.18, 0.32]} />
        </group>
      ))}
      <P geo={LG.body} color={navy} at={[0, 1.08, 0]} scale={[1.1, 1, 1]} />
      {/* Cinturón y placa */}
      <mesh geometry={RG.box} material={tm("#111015")} position={[0, 0.86, 0]} scale={[0.56, 0.08, 0.5]} />
      <mesh geometry={RG.box} material={tm("#e8c04a")} position={[-0.12, 1.32, 0.24]} scale={[0.1, 0.12, 0.03]} />
      <P geo={LG.head} color={skin} at={[0, 1.62, 0.02]} />
      {/* Gorra de plato */}
      <P geo={RG.cyl} color={navy} at={[0, 1.82, 0.02]} scale={[0.23, 0.14, 0.23]} line={0.04} />
      <mesh geometry={RG.box} material={tm("#111015")} position={[0, 1.76, 0.22]} scale={[0.3, 0.03, 0.14]} />
      <mesh geometry={RG.box} material={tm("#e8c04a")} position={[0, 1.84, 0.25]} scale={[0.08, 0.06, 0.02]} />
      {/* Brazo izquierdo */}
      <group position={[-0.32, 1.32, 0]} rotation={[0, 0, -0.25]}>
        <P geo={RG.arm} color={navy} at={[0, 0, 0]} />
      </group>
      {/* Brazo derecho con la pistola (se levanta para apuntar) */}
      <group ref={(el) => r && (r.current.arm = el)} position={[0.3, 1.32, 0]}>
        <P geo={RG.arm} color={navy} at={[0, 0, 0]} />
        <mesh geometry={RG.box} material={tm("#1a1a1e")} position={[0, -0.62, 0.08]} scale={[0.08, 0.12, 0.24]} />
        <mesh ref={(el) => r && (r.current.flash = el)} geometry={glowPlane} material={flashMat} position={[0, -0.64, 0.4]} rotation={[Math.PI / 2, 0, 0]} scale={0.9} visible={false} />
      </group>
    </group>
  );
});

// Cadena de pinchos de la policía: banda negra y amarilla con dos filas de púas de acero.
// Va de x=0 a x=+17,2 (se despliega escalando en x desde el arcén).
const STRIP_GEO = (() => {
  const L = 17.2;
  const band: THREE.BufferGeometry[] = [];
  const yellow: THREE.BufferGeometry[] = [];
  const spikes: THREE.BufferGeometry[] = [];
  band.push(new THREE.BoxGeometry(L, 0.08, 0.75).translate(L / 2, 0.04, 0));
  for (let x = 0.2; x < L; x += 0.9) yellow.push(new THREE.BoxGeometry(0.45, 0.09, 0.77).translate(x + 0.22, 0.045, 0));
  for (let x = 0.2; x < L; x += 0.36)
    for (const z of [-0.2, 0.2]) spikes.push(new THREE.ConeGeometry(0.1, 0.38, 5).translate(x + (z > 0 ? 0.18 : 0), 0.27, z));
  return { band: mergeGeometries(band), yellow: mergeGeometries(yellow), spikes: mergeGeometries(spikes) };
})();
const steel = new THREE.MeshToonMaterial({ color: "#d6d9e2", gradientMap: toonRamp });
export function SpikeStrip() {
  return (
    <group>
      <mesh geometry={STRIP_GEO.band} material={tm("#1e1b22")} />
      <mesh geometry={STRIP_GEO.yellow} material={tm("#ffd23a")} />
      <mesh geometry={STRIP_GEO.spikes} material={steel} />
    </group>
  );
}
