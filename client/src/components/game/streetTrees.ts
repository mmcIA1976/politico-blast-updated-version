import * as THREE from "three";
import { seeded } from "./plants";

// Árbol de acera: cada uno sale distinto (altura, porte, inclinación, ramas y verdes).
// Tronco que se abre en ramas a la vista y una masa de hojas en la punta de cada rama.
type V3 = [number, number, number];
type CityBuilder = {
  box: (size: V3, pos: V3, color: string, line?: number) => void;
  shape: (g: THREE.BufferGeometry, pos: V3, scale: V3, color: string, line?: number) => void;
  cast: (g: THREE.BufferGeometry, pos: V3, scale: V3) => void;
  blob?: (x: number, z: number, r: number, k: number, y?: number) => void;
};
type Habit = {
  h: [number, number]; // altura total
  trunk: number; // parte del árbol que es tronco limpio
  limbs: [number, number];
  spread: number; // lo que se abren las ramas, según la altura
  leaf: [number, number]; // tamaño de las masas de hoja, según la altura
  flat: number; // achatado de las masas
  top: number; // masa de la guía central (0 = sin guía)
};
const HABITS: Habit[] = [
  { h: [4.6, 5.6], trunk: 0.42, limbs: [4, 5], spread: 0.2, leaf: [0.15, 0.2], flat: 0.85, top: 0.22 }, // redondo
  { h: [5.8, 6.9], trunk: 0.36, limbs: [5, 6], spread: 0.13, leaf: [0.12, 0.15], flat: 1.1, top: 0.15 }, // alto y estrecho
  { h: [4.8, 5.8], trunk: 0.46, limbs: [4, 6], spread: 0.26, leaf: [0.14, 0.18], flat: 0.62, top: 0.17 }, // aparasolado
  { h: [5.0, 6.2], trunk: 0.34, limbs: [3, 4], spread: 0.23, leaf: [0.16, 0.2], flat: 0.85, top: 0 }, // abierto en horquilla
  { h: [3.7, 4.3], trunk: 0.42, limbs: [3, 3], spread: 0.17, leaf: [0.17, 0.21], flat: 0.9, top: 0.2 }, // joven
];
// Orden barajado: dos vecinos nunca tienen el mismo porte
const ORDER = [1, 0, 3, 4, 2, 0, 1, 2, 3, 0, 4, 1, 3, 2];
const BARK = ["#6b4430", "#5f4436", "#77513a", "#64503f"];
const UP = new THREE.Vector3(0, 1, 0);
// Hoja de sombra: un rombo encarado al sol de la calle
const LEAF = new THREE.CircleGeometry(1, 5).scale(1, 0.72, 1).rotateY(Math.PI); // de espaldas: el mapa de sombras dibuja las caras traseras
const SUN = new THREE.Vector3(-9, 13, 2.5).normalize();
const TO_SUN = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), SUN);
const SUN_X = new THREE.Vector3(1, 0, 0).applyQuaternion(TO_SUN);
const SUN_Y = new THREE.Vector3(0, 1, 0).applyQuaternion(TO_SUN);

export function streetTree(b: CityBuilder, x: number, z: number, n: number, greens: string[], opts: { shadow?: boolean; oranges?: boolean } = {}) {
  const rnd = seeded(x * 3 + n * 19.3, z * 7 + n * 5.1);
  for (let i = 0; i < 4; i++) rnd();
  const r = (a: number, c: number) => a + rnd() * (c - a);
  // Los naranjos son de copa redonda y porte medio
  const k = opts.oranges ? HABITS[[0, 4, 3][n % 3]] : HABITS[ORDER[n % ORDER.length]];
  const H = r(k.h[0], k.h[1]) * (opts.oranges ? 0.9 : 1.1);
  const bark = BARK[Math.floor(rnd() * BARK.length)];
  const w = 0.12 + H * 0.017; // grosor del tronco
  const limb = (from: V3, to: V3, r0: number, r1: number, shadow = false) => {
    const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const g = new THREE.CylinderGeometry(r1, r0, d.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
    const at: V3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
    b.shape(g, at, [1, 1, 1], bark, 0.018);
    if (shadow && opts.shadow) b.cast(g, at, [1.1, 1, 1.1]);
  };
  const tufts: { at: V3; s: number }[] = [];
  const leaves = (at: V3, s: number, tone: number) => {
    const g = new THREE.IcosahedronGeometry(1, 1).rotateY(rnd() * 6).rotateX(rnd() * 6);
    const sc: V3 = [s * r(0.92, 1.12), s * k.flat * r(0.9, 1.08), s * r(0.92, 1.12)];
    // Abajo los verdes de la ciudad; arriba, los claros donde da la luz
    const color = tone > 0.62 ? (rnd() < 0.5 ? "#72c25e" : "#66b355") : greens[Math.floor(rnd() * greens.length)];
    b.shape(g, at, sc, color, 0.03);
    if (opts.shadow) {
      // La copa da sombra con hojas sueltas y no con una bola maciza: entre ellas cuela el sol
      const n = 26;
      for (let i = 0; i < n; i++) {
        const q = Math.sqrt((i + 0.5) / n) * 0.93, a = i * 2.39996 + rnd() * 0.6;
        const leaf = LEAF.clone().rotateZ(rnd() * 6).applyQuaternion(TO_SUN);
        const o = SUN_X.clone().multiplyScalar(Math.cos(a) * q).addScaledVector(SUN_Y, Math.sin(a) * q);
        const z = 0.86 * s * r(0.27, 0.36);
        b.cast(leaf, [at[0] + o.x * sc[0], at[1] + o.y * sc[1], at[2] + o.z * sc[2]], [z, z, z]);
      }
    }
    tufts.push({ at, s });
  };

  b.box([1.3, 0.03, 1.3], [x, 0.01, z], "#7a5f4a");
  if (opts.shadow) b.blob?.(x, z, 0.62, 0.6, 0.032);
  // Tronco en dos tramos, algo torcido
  const lean = r(-0.05, 0.05) * H, leanZ = r(-0.06, 0.06) * H;
  const th = H * k.trunk;
  const knee: V3 = [x + lean * 0.25, th * 0.55, z + leanZ * 0.25];
  const fork: V3 = [x + lean, th, z + leanZ];
  limb([x, 0, z], knee, w * 1.35, w, true);
  limb([knee[0], knee[1] - 0.04, knee[2]], fork, w, w * 0.8, true);

  // Ramas: salen a distintas alturas y cada una acaba en su masa de hojas
  const count = Math.round(r(k.limbs[0], k.limbs[1]));
  const turn = rnd() * Math.PI * 2;
  const reach = H * k.spread;
  for (let i = 0; i < count; i++) {
    const a = turn + (i / count) * Math.PI * 2 + r(-0.35, 0.35);
    const lvl = k.top ? (i + r(0, 0.8)) / count : r(0.35, 0.9); // de abajo arriba
    const s = H * r(k.leaf[0], k.leaf[1]) * (1 - lvl * 0.15);
    const d = reach * r(0.8, 1.2) * (1 - lvl * 0.3);
    const y = th + (H - th) * (0.24 + lvl * 0.5);
    const tip: V3 = [fork[0] + Math.cos(a) * d, y, fork[2] + Math.sin(a) * d];
    const base: V3 = [x + lean * 0.9, th * (0.86 + lvl * 0.12), z + leanZ * 0.9];
    // Codo: la rama sale hacia fuera y luego sube
    const mid: V3 = [base[0] + (tip[0] - base[0]) * 0.62, base[1] + (tip[1] - base[1]) * 0.42, base[2] + (tip[2] - base[2]) * 0.62];
    limb(base, mid, w * 0.55, w * 0.42);
    limb(mid, tip, w * 0.42, w * 0.25);
    leaves(tip, s, lvl);
    // Alguna rama lleva una segunda mata más pequeña
    if (rnd() < 0.5) {
      const a2 = a + (rnd() < 0.5 ? -1 : 1) * r(0.5, 0.9);
      const t2: V3 = [tip[0] + Math.cos(a2) * s * 0.8, tip[1] + r(0.1, 0.6) * s, tip[2] + Math.sin(a2) * s * 0.8];
      limb(mid, t2, w * 0.3, w * 0.18);
      leaves(t2, s * r(0.55, 0.72), lvl + 0.25);
    }
  }
  // Guía central y copete
  if (k.top) {
    const s = H * k.top;
    const tip: V3 = [fork[0] + r(-0.1, 0.1), H - s * k.flat, fork[2] + r(-0.1, 0.1)];
    limb(fork, tip, w * 0.75, w * 0.3);
    leaves(tip, s, 0.8);
  }
  // Ramita baja que asoma del tronco, con su brote
  if (rnd() < 0.55) {
    const a = rnd() * Math.PI * 2;
    const from: V3 = [knee[0], th * 0.72, knee[2]];
    const to: V3 = [from[0] + Math.cos(a) * 0.5, from[1] + 0.38, from[2] + Math.sin(a) * 0.5];
    limb(from, to, w * 0.3, w * 0.16);
    leaves(to, r(0.2, 0.27), 0.3);
  }
  if (opts.oranges) {
    const g = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 11; i++) {
      const t = tufts[i % tufts.length];
      const a = rnd() * Math.PI * 2, e = r(-0.5, 0.5);
      b.shape(g, [t.at[0] + Math.cos(a) * t.s * 0.98 * Math.cos(e), t.at[1] + Math.sin(e) * t.s * k.flat, t.at[2] + Math.sin(a) * t.s * 0.98 * Math.cos(e)], [0.13, 0.13, 0.13], "#ff8a1a", 0.015);
    }
  }
}
