import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { kindAlpha } from "./surface";
import { Builder, GEO, inkMat, mat, prep } from "./toonBuild";
import { GAP_END, GAP_START, RAMP_W, ROAD_HALF } from "./rideConfig";

// Río con el puente hundido y rampa de fabricación casera.
export const WATER_Y = -1.25;
const L = GAP_END - GAP_START;

const beaconMat = new THREE.MeshBasicMaterial({ color: "#ffb21e", toneMapped: false });
const beaconGeo = new THREE.SphereGeometry(0.15, 10, 8);
export function Beacon({ at, off = 0 }: { at: [number, number, number]; off?: number }) {
  return (
    <mesh
      geometry={beaconGeo}
      material={beaconMat}
      position={at}
      ref={(m) => {
        if (m) m.onBeforeRender = () => m.scale.setScalar((performance.now() / 420 + off) % 2 < 1.2 ? 1.15 : 0.75);
      }}
    />
  );
}

// ---------- Rampa: tablones, chapa y neumáticos ----------
const rampCache = new Map<string, { solid: THREE.BufferGeometry; ink: THREE.BufferGeometry }>();
function rampModel(w: number, l: number, h: number) {
  const key = `${w}|${l}|${h}`;
  const hit = rampCache.get(key);
  if (hit) return hit;
  const b = new Builder();
  const slope = Math.atan2(h, l);
  const len = Math.hypot(l, h);
  let s = 71;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  b.group([0, 0, 0], [-slope, 0, 0], () => {
    // Tablones atravesados, unos pintados y otros a pelo, con las puntas desiguales
    const n = Math.round(len / 0.36);
    const cols = ["#ffc928", "#f0b81f", "#ffd451", "#c98d4a", "#ffc928", "#e6ab1c"];
    for (let i = 0; i < n; i++)
      b.add(GEO.box, cols[Math.floor(r() * cols.length)], [(r() - 0.5) * 0.12, -0.06, (i + 0.5) * (len / n)], [w + (r() - 0.5) * 0.22, 0.11, len / n - 0.035], [0, (r() - 0.5) * 0.025, 0], 0.03);
    // Chapa estriada en el centro, con tornillos
    b.add(GEO.box, "#aab0bd", [0, 0.005, len * 0.5], [w * 0.4, 0.03, len * 0.96], [0, 0, 0], 0.025);
    for (const x of [-1, 1]) for (const z of [0.1, 0.5, 0.9]) b.add(GEO.cyl, "#565b68", [x * w * 0.17, 0.03, z * len], [0.05, 0.03, 0.05], [0, 0, 0], 0);
    // Galones negros que apuntan hacia el salto (y se repiten en los tablones)
    for (const k of [0.24, 0.52, 0.8])
      for (const side of [-1, 1]) {
        b.add(GEO.box, "#1e1b22", [side * 0.33, 0.028, k * len], [0.86, 0.02, 0.2], [0, side * 0.62, 0], 0);
        b.add(GEO.box, "#c62f2a", [side * (w * 0.36), 0.012, k * len], [0.62, 0.025, 0.17], [0, side * 0.62, 0], 0);
      }
    // Largueros a rayas en los bordes
    for (const side of [-1, 1]) {
      const m = 7;
      for (let i = 0; i < m; i++) b.add(GEO.box, i % 2 ? "#f4f1e6" : "#e02b20", [side * (w / 2 - 0.02), 0.06, (i + 0.5) * (len / m)], [0.15, 0.14, len / m], [0, 0, 0], 0.03);
    }
  });
  // Lo que la sujeta: neumáticos, bloques y puntales
  for (const x of [-w / 2 + 0.55, 0, w / 2 - 0.55]) {
    const n = Math.floor((h - 0.18) / 0.34);
    for (let i = 0; i < n; i++) b.add(GEO.tire, i % 2 ? "#4a4552" : "#3b3742", [x + (r() - 0.5) * 0.08, 0.17 + i * 0.34, l - 0.55], [1, 1, 1], [0, r() * 3, 0], 0.035);
  }
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) {
    b.add(GEO.box, "#8a5a32", [x, h / 2 - 0.05, l - 0.08], [0.17, h - 0.08, 0.17]);
    b.add(GEO.box, "#a8733c", [x, h * 0.36, l * 0.66], [0.12, 0.12, l * 0.62], [-0.32, 0, 0], 0.03);
    b.add(GEO.box, "#b9b2a4", [x * 0.98, 0.14, l * 0.45], [0.5, 0.26, 0.3]);
  }
  // Mástiles con banderines a los lados
  for (const s2 of [-1, 1]) {
    b.add(GEO.cyl, "#e9e4d6", [s2 * (w / 2 + 0.28), 1.05, l - 0.25], [0.05, 2.1, 0.05], [0, 0, 0], 0.03);
    b.add(GEO.cone, "#ff6a1a", [s2 * (w / 2 + 0.6), 1.85, l - 0.25], [0.22, 0.62, 0.03], [0, 0, -s2 * Math.PI / 2], 0.03);
  }
  const out = b.merge();
  rampCache.set(key, out);
  return out;
}

export function Ramp({ w, l, h }: { w: number; l: number; h: number }) {
  const m = useMemo(() => rampModel(w, l, h), [w, l, h]);
  return (
    <group>
      <mesh geometry={m.solid} material={mat} castShadow receiveShadow />
      <mesh geometry={m.ink} material={inkMat} />
      {[-1, 1].map((s) => (
        <Beacon key={s} at={[s * (w / 2 + 0.28), 2.2, l - 0.25]} off={s > 0 ? 1 : 0} />
      ))}
    </group>
  );
}

// ---------- Río ----------
const foamTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 128;
    const g = c.getContext("2d")!;
    let s = 33;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    // Orilla de espuma con borde de ondas (se repite sin costura) y burbujas sueltas
    g.fillStyle = "#f2fbff";
    g.beginPath();
    g.moveTo(0, 0);
    for (let x = 0; x <= 1024; x += 8) {
      const a = (x / 1024) * Math.PI * 2;
      g.lineTo(x, 34 + Math.sin(a * 5) * 13 + Math.sin(a * 11 + 1) * 9 + Math.sin(a * 23 + 2) * 5);
    }
    g.lineTo(1024, 0);
    g.fill();
    for (let i = 0; i < 70; i++) {
      const x = 12 + r() * 1000, y = 52 + r() * 60;
      g.globalAlpha = 0.85 * (1 - (y - 50) / 80);
      g.beginPath();
      g.ellipse(x, y, 5 + r() * 16, 3 + r() * 4, 0, 0, 7);
      g.fill();
    }
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    return t;
  };
})();
const ringGeo = new THREE.RingGeometry(0.72, 1, 24).rotateX(-Math.PI / 2);
const ringMat = new THREE.MeshBasicMaterial({ color: "#eefaff", transparent: true, opacity: 0.7, depthWrite: false });
const RG = { reed: prep(new THREE.ConeGeometry(1, 1, 4).translate(0, 0.5, 0)), rock: prep(new THREE.IcosahedronGeometry(1, 0)) };

const rng = (seed: number) => {
  let s = Math.abs(Math.round(seed)) * 7919 + 17;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 4; i++) r();
  return r;
};

const EARTH = kindAlpha("stone");
// Talud de tierra irregular, de la hierba al agua. dir: hacia dónde queda el agua
function bankGeometry(r: () => number, dir: 1 | -1) {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const f = [r() * 9, r() * 9, r() * 9];
  const n = (x: number, k: number) => Math.sin(x * 0.37 + f[k]) * 0.5 + Math.sin(x * 0.93 + f[k] * 2) * 0.32 + Math.sin(x * 2.3 + f[k] * 3) * 0.18;
  const C = ["#5b8f3c", "#7a5a34", "#94693d", "#6e4a2b", "#46301f"].map((c) => new THREE.Color(c));
  for (const [x0, x1] of [[-120, -ROAD_HALF - 0.55], [ROAD_HALF + 0.55, 120]]) {
    const base = pos.length / 3;
    const xs: number[] = [];
    for (let x = x0; x < x1; x += Math.abs(x) < 45 ? 0.9 : 5) xs.push(x);
    xs.push(x1);
    xs.forEach((x, i) => {
      const e = [
        [-0.75 + n(x, 0) * 0.5, 0.0],
        [-0.12 + n(x, 1) * 0.12, 0.09],
        [0.3 + n(x, 1) * 0.25, -0.35],
        [0.75 + n(x, 2) * 0.4, -0.85],
        [1.25 + n(x, 2) * 0.5, -1.5],
      ];
      e.forEach(([d, y], k) => {
        pos.push(x, y, d * dir);
        col.push(C[k].r, C[k].g, C[k].b, k ? EARTH : 1);
        if (i > 0 && k > 0) {
          const a = base + (i - 1) * 5 + k - 1, b = base + i * 5 + k - 1;
          // a, a+1 (hacia el agua), b, b+1
          if (dir > 0) idx.push(a, a + 1, b, b, a + 1, b + 1);
          else idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      });
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

export function River({ x: jx, seed, water }: { x: number; seed: number; water: THREE.Material }) {
  const { m, banks, floaters } = useMemo(() => {
    const r = rng(seed);
    const banks = [bankGeometry(r, 1), bankGeometry(r, -1)];
    const b = new Builder();
    // Estribos del puente: hormigón partido con los hierros al aire
    for (const [z, dir] of [[0, 1], [L, -1]] as const) {
      b.add(GEO.box, "#a59d8f", [0, -0.85, z + dir * 0.05], [ROAD_HALF * 2 + 1.5, 1.6, 0.5]);
      b.add(GEO.box, "#7d766b", [0, -1.05, z + dir * 0.33], [ROAD_HALF * 2 + 1.2, 0.18, 0.12], [0, 0, 0], 0.02);
      const n = 11;
      for (let i = 0; i < n; i++) {
        const x = -ROAD_HALF + 0.5 + (i * (ROAD_HALF * 2 - 1)) / (n - 1) + (r() - 0.5) * 0.5;
        const w = 1.1 + r() * 0.9;
        // Losas de asfalto rotas que cuelgan hacia el agua
        b.add(GEO.box, r() < 0.5 ? "#5b5866" : "#4b4855", [x, -0.12 - r() * 0.12, z + dir * (0.28 + r() * 0.22)], [w, 0.22, 0.6 + r() * 0.35], [dir * (0.25 + r() * 0.35), (r() - 0.5) * 0.5, (r() - 0.5) * 0.12]);
        // Hierros
        if (i % 2 === 0) for (let k = 0; k < 3; k++) b.add(GEO.cyl, "#a3532c", [x + (k - 1) * 0.25, -0.38 - r() * 0.2, z + dir * (0.7 + r() * 0.25)], [0.035, 0.75 + r() * 0.4, 0.035], [dir * (1.25 + r() * 0.5), 0, (r() - 0.5) * 0.7], 0.022);
      }
      // Quitamiedos arrancado y doblado
      for (const s of [-1, 1]) b.add(GEO.box, "#c9ccd6", [s * (ROAD_HALF + 0.95), 0.42, z + dir * 0.45], [0.1, 0.3, 1.3], [dir * 0.5, s * dir * 0.35, 0]);
    }
    // Pilares que quedaron en pie
    for (const x of [-4.6, 4.6]) {
      const top = -0.25 + r() * 0.25;
      b.add(GEO.cyl, "#b3ab9c", [x, (top - 1.7) / 2, L / 2], [0.62, top + 1.7, 0.62]);
      b.add(GEO.cyl, "#6d6b52", [x, -1.12, L / 2], [0.66, 0.3, 0.66], [0, 0, 0], 0); // verdín
      b.add(RG.rock, "#c6bfb0", [x + 0.12, top, L / 2], [0.6, 0.22, 0.55], [0.2, r() * 3, 0.15]);
      for (let k = 0; k < 5; k++) b.add(GEO.cyl, "#a3532c", [x + Math.cos(k * 1.26) * 0.35, top + 0.28, L / 2 + Math.sin(k * 1.26) * 0.35], [0.035, 0.6, 0.035], [(r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9], 0.022);
    }
    // Trozo de calzada hundido, con sus líneas pintadas
    const sx = jx > 0 ? -1.6 - r() * 1.5 : 1.6 + r() * 1.5;
    b.group([sx, -1.12, L * 0.52], [0.16, 0.35 - r() * 0.7, sx > 0 ? -0.2 : 0.2], () => {
      b.add(GEO.box, "#5b5866", [0, 0, 0], [3.6, 0.34, 3.9]);
      b.add(GEO.box, "#ffc928", [0.4, 0.18, 0], [0.14, 0.02, 3.7], [0, 0, 0], 0);
      b.add(GEO.box, "#ffc928", [0.7, 0.18, 0], [0.14, 0.02, 3.7], [0, 0, 0], 0);
      b.add(GEO.box, "#f4f1e6", [-1.3, 0.18, 0.4], [0.17, 0.02, 1.7], [0, 0, 0], 0);
      for (let k = 0; k < 4; k++) b.add(GEO.cyl, "#a3532c", [-1.2 + k * 0.75, 0, -2.15], [0.035, 0.6, 0.035], [1.4, 0, (r() - 0.5) * 0.6], 0.022);
    });
    // Coche medio hundido, fuera de la calzada
    const cs = r() < 0.5 ? -1 : 1;
    b.group([cs * (12.5 + r() * 4), -1.35, L * 0.5], [-0.32, cs * (0.5 + r() * 0.6), 0.12], () => {
      const c = ["#d6552c", "#e0b21e", "#4a86b8"][Math.floor(r() * 977) % 3];
      b.add(GEO.box, c, [0, 0.35, 0], [1.75, 0.6, 3.9]);
      b.add(GEO.box, "#3f5a6b", [0, 0.9, 0.1], [1.5, 0.55, 1.9]);
      b.add(GEO.box, c, [0, 1.2, 0.1], [1.45, 0.09, 1.7], [0, 0, 0], 0.03);
      for (const s of [-1, 1]) b.add(GEO.box, "#e02b20", [s * 0.62, 0.45, -1.97], [0.36, 0.18, 0.06], [0, 0, 0], 0.02);
      b.add(GEO.box, "#f4f1e6", [0, 0.3, -1.98], [0.55, 0.14, 0.05], [0, 0, 0], 0.02);
    });
    // Piedras, juncos y matas en las dos orillas
    for (const [z, dir] of [[0, 1], [L, -1]] as const)
      for (const s of [-1, 1])
        for (let x = 10.6; x < 46; x += 1.1 + r() * 2.4) {
          const t = r();
          if (t < 0.42) {
            const q = 0.25 + r() * 0.5;
            b.add(RG.rock, ["#9a958c", "#837e78", "#b0aa9d"][Math.floor(r() * 3)], [s * x, -1.15 + q * 0.25, z + dir * (1.25 + r() * 0.6)], [q * 1.25, q * 0.8, q], [r(), r() * 3, r()]);
          } else if (t < 0.78) {
            const n = 4 + Math.floor(r() * 4);
            for (let k = 0; k < n; k++) {
              const px = s * x + (r() - 0.5) * 0.7, pz = z + dir * (1.2 + r() * 0.5), h = 0.9 + r() * 0.75;
              b.add(RG.reed, k % 2 ? "#6f9a3a" : "#4f7d33", [px, -1.3, pz], [0.075, h, 0.075], [(r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.35], 0.02);
              if (k % 3 === 0) b.add(GEO.cyl, "#7a4a24", [px, -1.3 + h * 0.98, pz], [0.06, 0.26, 0.06], [0, 0, 0], 0.02);
            }
          } else b.add(GEO.ball, r() < 0.5 ? "#4f9a4a" : "#6aa83f", [s * x, 0.12, z - dir * (0.5 + r() * 0.5)], [0.5 + r() * 0.3, 0.38, 0.45], [0, r() * 3, 0]);
        }
    // Barrera de «puente cortado» a los lados de la rampa
    const beacons: [number, number, number][] = [];
    for (const [x0, x1] of [[-ROAD_HALF + 0.1, jx - RAMP_W / 2 - 0.75], [jx + RAMP_W / 2 + 0.75, ROAD_HALF - 0.1]]) {
      const w = x1 - x0;
      if (w < 0.9) continue;
      const n = Math.max(1, Math.round(w / 2.4));
      for (let i = 0; i < n; i++) {
        const c = x0 + (i + 0.5) * (w / n), q = w / n - 0.18;
        b.group([c, 0, -0.45], [0, (r() - 0.5) * 0.18, (r() - 0.5) * 0.05], () => {
          for (const y of [0.42, 0.86]) {
            b.add(GEO.box, "#f4f1e6", [0, y, 0], [q, 0.26, 0.08], [0, 0, 0], 0.035);
            const k = Math.max(2, Math.round(q / 0.5));
            for (let e = 0; e < k; e++) b.add(GEO.box, "#e02b20", [-q / 2 + (e + 0.5) * (q / k), y, -0.012], [q / k / 2, 0.245, 0.08], [0, 0, 0], 0);
          }
          for (const s of [-1, 1]) b.add(GEO.box, "#6a6472", [s * (q / 2 - 0.12), 0.5, 0.08], [0.09, 1.0, 0.09], [0, 0, 0], 0.025);
        });
        if (i % 2 === 0) beacons.push([c, 1.14, -0.45]);
      }
    }
    // Lo que flota
    const fl = (fn: (q: Builder) => void) => {
      const q = new Builder();
      fn(q);
      return q.merge();
    };
    const floaters = [
      { g: fl((q) => (q.add(GEO.cyl, "#2f6f9f", [0, 0, 0], [0.42, 1.1, 0.42], [Math.PI / 2, 0, 0.3]), q.add(GEO.cyl, "#e9e4d6", [0, 0, 0], [0.435, 0.24, 0.435], [Math.PI / 2, 0, 0.3], 0))), x: -7.2 + r() * 2, z: L * 0.3 },
      { g: fl((q) => (q.add(GEO.tire, "#3b3742", [0, 0, 0]), q.add(GEO.bag, "#efe9da", [0.05, 0.12, 0], [0.24, 0.2, 0.24]))), x: 7 + r() * 2, z: L * 0.68 },
      { g: fl((q) => (q.add(GEO.box, "#c9945a", [0, 0, 0], [1.7, 0.1, 0.3], [0, 0.5, 0]), q.add(GEO.box, "#a8733c", [0.2, 0.02, 0.5], [1.3, 0.1, 0.25], [0, -0.3, 0]))), x: -cs * (13 + r() * 5), z: L * 0.45 },
    ];
    return { m: { ...b.merge(), beacons }, banks, floaters };
  }, [jx, seed]);

  const foam = useMemo(() => {
    const t = foamTex().clone();
    t.needsUpdate = true;
    t.repeat.set(18, 1);
    return new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp, transparent: true, depthWrite: false });
  }, []);
  useEffect(
    () => () => {
      m.solid.dispose();
      m.ink.dispose();
      banks.forEach((g) => g.dispose());
      floaters.forEach((f) => (f.g.solid.dispose(), f.g.ink.dispose()));
    },
    [m, banks, floaters],
  );
  const fr = useRef<(THREE.Group | null)[]>([]);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((s, d) => {
    const t = s.clock.elapsedTime + seed;
    foam.map!.offset.x += d * 0.09;
    fr.current.forEach((g, i) => {
      if (!g) return;
      g.position.y = WATER_Y + 0.08 + Math.sin(t * 1.6 + i * 2) * 0.09;
      g.rotation.set(Math.sin(t * 1.3 + i) * 0.14, t * 0.12 * (i % 2 ? 1 : -1) + i, Math.sin(t * 1.7 + i) * 0.12);
    });
    rings.current.forEach((g, i) => g?.scale.setScalar(0.85 + ((t * 0.45 + i * 0.5) % 1) * 0.75));
  });

  return (
    <group>
      <mesh material={water} rotation={[-Math.PI / 2, 0, 0]} position={[0, WATER_Y, L / 2]} receiveShadow>
        <planeGeometry args={[240, L + 1.2]} />
      </mesh>
      {/* Espuma en las dos orillas */}
      {[0, 1].map((k) => (
        <mesh key={k} material={foam} rotation={[-Math.PI / 2, 0, k ? Math.PI : 0]} position={[0, WATER_Y + 0.03, k ? L - 1.55 : 1.55]} renderOrder={1}>
          <planeGeometry args={[240, 1.7]} />
        </mesh>
      ))}
      <mesh geometry={banks[0]} material={mat} receiveShadow />
      <mesh geometry={banks[1]} material={mat} position={[0, 0, L]} receiveShadow />
      <mesh geometry={m.solid} material={mat} castShadow receiveShadow />
      <mesh geometry={m.ink} material={inkMat} />
      {m.beacons.map((p, i) => (
        <Beacon key={i} at={p} off={i * 0.5} />
      ))}
      {[-4.6, 4.6].map((x, i) => (
        <mesh key={x} ref={(el) => (rings.current[i] = el)} geometry={ringGeo} material={ringMat} position={[x, WATER_Y + 0.04, L / 2]} renderOrder={1} />
      ))}
      {floaters.map((f, i) => (
        <group key={i} ref={(el) => (fr.current[i] = el)} position={[f.x, WATER_Y, f.z]}>
          <mesh geometry={f.g.solid} material={mat} />
          <mesh geometry={f.g.ink} material={inkMat} />
        </group>
      ))}
    </group>
  );
}

// ---------- Salpicadura al caer al agua ----------
export const splash = { t: 99, x: 0, z: 0 };
const dropGeo = new THREE.SphereGeometry(1, 7, 6);
const dropMat = new THREE.MeshBasicMaterial({ color: "#e4f6ff" });
const dropMat2 = new THREE.MeshBasicMaterial({ color: "#7fc4ee" });
export function Splash() {
  const root = useRef<THREE.Group>(null);
  const drops = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ a: i * 2.4, v: 1.2 + ((i * 37) % 10) * 0.28, up: 5 + ((i * 53) % 11) * 0.55, s: 0.13 + ((i * 29) % 7) * 0.035 })), []);
  useFrame((_, d) => {
    const g = root.current;
    if (!g) return;
    splash.t += Math.min(d, 0.05);
    const t = splash.t;
    g.visible = t < 1.5;
    if (!g.visible) return;
    g.position.set(splash.x, WATER_Y, splash.z);
    drops.forEach((q, i) => {
      const y = q.up * t - 6.5 * t * t;
      const m = g.children[i];
      m.position.set(Math.cos(q.a) * q.v * t, y, Math.sin(q.a) * q.v * t);
      m.scale.set(q.s, q.s * 1.5, q.s);
      m.visible = y > -0.05;
    });
    for (let k = 0; k < 2; k++) {
      const m = g.children[drops.length + k];
      m.scale.setScalar(0.4 + Math.max(0, t - k * 0.18) * 3.4);
      m.visible = t < 1.1;
    }
  });
  return (
    <group ref={root} visible={false}>
      {drops.map((_, i) => (
        <mesh key={i} geometry={dropGeo} material={i % 3 ? dropMat : dropMat2} />
      ))}
      {[0, 1].map((k) => (
        <mesh key={`r${k}`} geometry={ringGeo} material={ringMat} position={[0, 0.06, 0]} />
      ))}
    </group>
  );
}
