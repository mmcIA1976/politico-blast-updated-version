import { forwardRef, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { toonRamp } from "./comic";
import { G as LG, SKINS } from "./CityLife";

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

// ---------- Llamas (conos que bailan) ----------
export function Flames({ scale = 1, count = 3, spread = 0.18 }: { scale?: number; count?: number; spread?: number }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const seed = useMemo(() => Math.random() * 10, []);
  useFrame((s) => {
    const t = s.clock.elapsedTime * 9 + seed;
    refs.current.forEach((f, i) => {
      if (!f) return;
      const k = 1 + Math.sin(t + i * 2.1) * 0.22 + Math.sin(t * 1.7 + i) * 0.12;
      f.scale.y = (0.95 - (i % 3) * 0.22) * k * scale;
    });
  });
  const items = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const layer = i % 3;
    const r = layer === 0 ? 0.3 : layer === 1 ? 0.22 : 0.13;
    items.push(
      <mesh
        key={i}
        ref={(el) => (refs.current[i] = el)}
        geometry={RG.flame}
        material={flameMats[layer]}
        position={[Math.cos(a) * spread * scale * (layer ? 0.5 : 1), 0, Math.sin(a) * spread * scale * (layer ? 0.5 : 1)]}
        scale={[r * scale, scale, r * scale]}
      />,
    );
  }
  return <group>{items}</group>;
}

// ---------- Bidón con fuego ----------
export function FireBarrel() {
  return (
    <group>
      <P geo={RG.cyl} color="#9c4a2c" at={[0, 0.55, 0]} scale={[0.45, 1.1, 0.45]} />
      <mesh geometry={RG.cyl} material={tm("#6e2f1d")} position={[0, 0.3, 0]} scale={[0.47, 0.08, 0.47]} />
      <mesh geometry={RG.cyl} material={tm("#6e2f1d")} position={[0, 0.8, 0]} scale={[0.47, 0.08, 0.47]} />
      <mesh geometry={RG.cyl} material={tm("#2a1d1a")} position={[0, 1.1, 0]} scale={[0.4, 0.02, 0.4]} />
      <group position={[0, 1.08, 0]}>
        <Flames scale={1.25} count={6} />
      </group>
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
        <Flames scale={0.32} count={3} spread={0.05} />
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
export function FirePuddle() {
  const spots: [number, number, number][] = [
    [0, 0, 1.25], [0.8, 0.3, 0.8], [-0.7, 0.5, 0.9], [0.4, -0.8, 0.75], [-0.6, -0.6, 0.8], [0.9, -0.3, 0.6], [-0.2, 0.9, 0.7],
  ];
  return (
    <group>
      <mesh geometry={RG.disc} position={[0, 0.03, 0]} scale={1.6}>
        <meshBasicMaterial color="#3a1a12" transparent opacity={0.75} depthWrite={false} />
      </mesh>
      <mesh geometry={RG.disc} position={[0, 0.04, 0]} scale={1.35}>
        <meshBasicMaterial color="#ff5a1f" transparent opacity={0.55} toneMapped={false} depthWrite={false} />
      </mesh>
      {spots.map(([x, z, s], i) => (
        <group key={i} position={[x, 0.04, z]}>
          <Flames scale={s} count={3} spread={0.1} />
        </group>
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
