import * as THREE from "three";
import type { Builder } from "./monuments";

// Vegetación de jardín: arbustos de varias masas de hoja en verdes distintos, con flores
// pequeñas salpicadas (no bolas grandes de colores), setos de boj y cipreses podados.

type Rnd = () => number;
const lump = new THREE.DodecahedronGeometry(1, 0);
const speck = new THREE.IcosahedronGeometry(1, 0);
const ball = new THREE.SphereGeometry(1, 10, 8);
const cone = new THREE.ConeGeometry(1, 1, 8);
const GREENS = ["#2f6e34", "#3b7d3a", "#4a8a3c", "#2a5f35", "#567f3a"];

// Semilla determinista a partir de la posición, para que cada arbusto sea siempre igual
export function seeded(x: number, z: number): Rnd {
  let s = Math.floor(Math.abs(x * 73.1 + z * 37.7)) % 2147483646 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// Arbusto: 3–5 masas de hoja irregulares, tonos de verde mezclados y, si se pide, flores menudas
export function shrub(b: Builder, x: number, z: number, size: number, rnd: Rnd, flower?: string, y = 0) {
  const n = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const d = i === 0 ? 0 : size * (0.35 + rnd() * 0.3);
    const r = size * (i === 0 ? 0.62 : 0.4 + rnd() * 0.2);
    const g = new THREE.DodecahedronGeometry(1, 0).rotateY(rnd() * 6).rotateX((rnd() - 0.5) * 0.6);
    b.shape(g, [x + Math.cos(a) * d, y + r * 0.78, z + Math.sin(a) * d], [r, r * (0.78 + rnd() * 0.2), r], GREENS[Math.floor(rnd() * GREENS.length)], i === 0 ? 0.035 : 0.025);
  }
  if (flower) {
    const m = Math.round(6 + size * 8);
    for (let i = 0; i < m; i++) {
      const a = rnd() * Math.PI * 2;
      const d = rnd() * size * 0.7;
      const h = y + size * (0.85 + rnd() * 0.45) - d * 0.45;
      b.shape(speck, [x + Math.cos(a) * d, h, z + Math.sin(a) * d], [0.075, 0.06, 0.075], flower, 0);
    }
  }
}

// Seto de boj recortado (tramo recto)
export function hedge(b: Builder, x: number, z: number, len: number, alongZ: boolean, h = 0.55, w = 0.6) {
  b.box(alongZ ? [w, h, len] : [len, h, w], [x, h / 2, z], "#2f6e34", 0.035);
  // Lomo redondeado y más claro donde da el sol
  const g = new THREE.CylinderGeometry(w * 0.5, w * 0.5, len, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
  if (alongZ) g.rotateY(Math.PI / 2);
  b.shape(g, [x, h, z], [1, 0.45, 1], "#3a7c3c", 0.03);
}

// Ciprés o tejo podado en cono
export function topiary(b: Builder, x: number, z: number, h: number, rnd: Rnd) {
  b.shape(cone, [x, h / 2 + 0.1, z], [h * 0.22, h, h * 0.22], rnd() < 0.5 ? "#2a5f35" : "#2f6e34", 0.04);
}

// Glorieta ajardinada: bordillo, seto de boj en anillo, arbustos con flor y tejos podados
export function gardenRing(b: Builder, cx: number, cz: number, r: number, lawn: string, flowers: string[], inner = "#e9dcc4") {
  const rnd = seeded(cx + 11, cz);
  const disc = new THREE.CylinderGeometry(1, 1, 1, 40);
  b.shape(disc, [cx, 0.11, cz], [r, 0.22, r], "#d9cdb3", 0.03);
  b.shape(disc, [cx, 0.14, cz], [r - 0.35, 0.26, r - 0.35], "#6e5236");
  b.shape(disc, [cx, 0.16, cz], [r - 2.4, 0.3, r - 2.4], inner, 0.02);
  // Seto bajo de boj por fuera, en tramos
  const segs = 28;
  const rh = r - 0.6;
  for (let i = 0; i < segs; i++) {
    const a = ((i + 0.5) / segs) * Math.PI * 2;
    const g = new THREE.BoxGeometry(0.5, 0.6, ((2 * Math.PI * rh) / segs) * 1.03).rotateY(-a);
    b.shape(g, [cx + Math.cos(a) * rh, 0.52, cz + Math.sin(a) * rh], [1, 1, 1], "#2f6e34", 0.03);
  }
  // Césped del arriate y arbustos alternos con flor; tejos en cono cada cuarto
  b.shape(disc, [cx, 0.29, cz], [r - 0.85, 0.04, r - 0.85], lawn);
  b.shape(disc, [cx, 0.31, cz], [r - 2.1, 0.04, r - 2.1], inner);
  const rm = r - 1.45;
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.08;
    const px = cx + Math.cos(a) * rm;
    const pz = cz + Math.sin(a) * rm;
    if (i % 6 === 0) topiary(b, px, pz, 1.9, rnd);
    else shrub(b, px, pz, 0.48 + rnd() * 0.14, rnd, i % 2 ? flowers[Math.floor(rnd() * flowers.length)] : undefined, 0.3);
  }
}

// Arriate de flores: tierra con borde de boj y matas de flor
export function flowerBed(b: Builder, x: number, z: number, w: number, l: number, flowers: string[]) {
  const rnd = seeded(x, z);
  b.box([w, 0.18, l], [x, 0.09, z], "#6e5236", 0.03);
  hedge(b, x, z - l / 2, w, false, 0.4, 0.3);
  hedge(b, x, z + l / 2, w, false, 0.4, 0.3);
  hedge(b, x - w / 2, z, l, true, 0.4, 0.3);
  hedge(b, x + w / 2, z, l, true, 0.4, 0.3);
  for (let i = 0; i < 6; i++) {
    const fx = x + ((i % 2) - 0.5) * (w * 0.45);
    const fz = z - l / 2 + (Math.floor(i / 2) + 0.5) * (l / 3);
    shrub(b, fx, fz, 0.45, rnd, flowers[i % flowers.length], 0.15);
  }
}

// Árbol de parque con tronco que se abre en ramas y copa de muchas masas de hoja.
// "castano": castaño de indias (copa alta y densa, verde oscuro, a veces con flor blanca);
// "platano": plátano de sombra (tronco moteado, copa ancha y más clara).
const bark = new THREE.CylinderGeometry(1, 1.25, 1, 8);
const crown = new THREE.DodecahedronGeometry(1, 1);
export function parkTree(b: Builder, x: number, z: number, size: number, rnd: Rnd, kind: "castano" | "platano" = "castano", bloom = false) {
  const pl = kind === "platano";
  const trunkH = (pl ? 2.0 : 1.7) * size;
  const tr = 0.2 * size;
  b.shape(bark, [x, trunkH / 2, z], [tr, trunkH, tr], pl ? "#9a8f78" : "#5e3c28", 0.02);
  if (pl) for (let i = 0; i < 4; i++) b.shape(speck, [x + Math.cos(i * 1.7) * tr * 0.95, trunkH * (0.25 + i * 0.18), z + Math.sin(i * 1.7) * tr * 0.95], [0.12 * size, 0.18 * size, 0.06 * size], "#d9d1b8", 0);
  b.shape(new THREE.CylinderGeometry(1, 1, 1, 10), [x, 0.03, z], [tr * 3.2, 0.06, tr * 3.2], "#7a5f4a"); // alcorque
  // Ramas principales
  const crownY = trunkH + (pl ? 1.3 : 1.6) * size;
  const spread = (pl ? 1.5 : 1.1) * size;
  const n = 3;
  const tips: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd();
    const tx = x + Math.cos(a) * spread * 0.55;
    const tz = z + Math.sin(a) * spread * 0.55;
    const ty = trunkH + 0.9 * size;
    tips.push([tx, ty, tz]);
    const d = new THREE.Vector3(tx - x, ty - trunkH * 0.85, tz - z);
    const g = new THREE.CylinderGeometry(0.07 * size, 0.12 * size, d.length(), 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    b.shape(g, [(x + tx) / 2, (trunkH * 0.85 + ty) / 2, (z + tz) / 2], [1, 1, 1], pl ? "#8f846c" : "#5e3c28", 0.0125);
  }
  // Copa: masa central, anillo de masas laterales y alguna arriba
  const greens = pl ? ["#5f9a42", "#6aa84a", "#4f8c3c", "#7ab255"] : ["#2f6e34", "#3b7d3a", "#2a6332", "#46883e"];
  const g = () => greens[Math.floor(rnd() * greens.length)];
  const R = (pl ? 1.35 : 1.15) * size;
  b.shape(crown, [x, crownY, z], [R * 1.15, R * (pl ? 0.8 : 1.0), R * 1.15], g(), 0.0225);
  const m = 6;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * Math.PI * 2 + rnd() * 0.6;
    const d = spread * (0.75 + rnd() * 0.25);
    const r = R * (0.55 + rnd() * 0.2);
    b.shape(crown, [x + Math.cos(a) * d, crownY - 0.2 * size + rnd() * 0.5 * size, z + Math.sin(a) * d], [r, r * (pl ? 0.75 : 0.85), r], g(), 0.02);
  }
  for (let i = 0; i < 2; i++) {
    const a = rnd() * 6.28;
    const r = R * (0.5 + rnd() * 0.15);
    b.shape(crown, [x + Math.cos(a) * spread * 0.35, crownY + R * 0.75, z + Math.sin(a) * spread * 0.35], [r, r * 0.85, r], g(), 0.02);
  }
  // Flores blancas en piña del castaño (primavera)
  if (bloom && !pl)
    for (let i = 0; i < 10; i++) {
      const a = rnd() * 6.28;
      const d = spread * (0.9 + rnd() * 0.45);
      b.shape(cone, [x + Math.cos(a) * d, crownY + (rnd() - 0.2) * R, z + Math.sin(a) * d], [0.13 * size, 0.42 * size, 0.13 * size], "#f7f2e6", 0.0075);
    }
  void tips;
}

// Naranjo valenciano: tronco corto encalado de blanco abajo, copa redonda y densa de hojas
// verde oscuro brillante en muchas masas, y naranjas pequeñas repartidas por fuera.
export function orangeTree(b: Builder, x: number, z: number, size: number, rnd: Rnd, fruit = true) {
  const h = 1.0 * size;
  b.shape(new THREE.CylinderGeometry(0.13 * size, 0.18 * size, h, 8), [x, h / 2, z], [1, 1, 1], "#6b4430", 0.0175);
  b.shape(new THREE.CylinderGeometry(0.185 * size, 0.19 * size, 0.45 * size, 8), [x, 0.22 * size, z], [1, 1, 1], "#f4f1ea", 0.01); // cal
  b.shape(new THREE.CylinderGeometry(1, 1, 1, 10), [x, 0.03, z], [0.55 * size, 0.06, 0.55 * size], "#7a5f4a"); // alcorque
  const cy = h + 0.9 * size;
  const R = 0.95 * size;
  const greens = ["#2a6332", "#2f6e34", "#357a38", "#23562c"];
  b.shape(crown, [x, cy, z], [R, R * 0.9, R], greens[0], 0.0225);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rnd() * 0.5;
    const d = R * 0.62;
    const r = R * (0.5 + rnd() * 0.15);
    b.shape(crown, [x + Math.cos(a) * d, cy + (rnd() - 0.4) * R * 0.5, z + Math.sin(a) * d], [r, r * 0.85, r], greens[1 + (i % 3)], 0.0175);
  }
  b.shape(crown, [x, cy + R * 0.6, z], [R * 0.55, R * 0.45, R * 0.55], "#3b8540", 0.015);
  if (fruit)
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2;
      const el = (rnd() - 0.35) * 1.2;
      const rr = R * 1.02;
      b.shape(ball, [x + Math.cos(a) * Math.cos(el) * rr, cy + Math.sin(el) * rr * 0.85, z + Math.sin(a) * Math.cos(el) * rr], [0.1 * size, 0.1 * size, 0.1 * size], "#ff8a1a", 0.006);
    }
}

// Palmera datilera: tronco curvado con anillos que se estrechan, penacho de hojas largas que
// caen en arco con sus foliolos, y racimos de dátiles bajo la copa.
export function palmTree(b: Builder, x: number, z: number, h: number, rnd: Rnd) {
  const lean = (rnd() - 0.5) * 0.8;
  const ang = rnd() * Math.PI * 2;
  const P = (t: number) => new THREE.Vector3(x + Math.cos(ang) * lean * t * t * h * 0.35, t * h, z + Math.sin(ang) * lean * t * t * h * 0.35);
  const pts = Array.from({ length: 8 }, (_, i) => P(i / 7));
  b.shape(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.2, 8, false), [0, 0, 0], [1, 1, 1], "#9a7450", 0);
  for (let i = 0; i < 14; i++) {
    const p = P(i / 14 + 0.03);
    b.shape(new THREE.CylinderGeometry(0.25 - i * 0.004, 0.27 - i * 0.004, 0.12, 8), [p.x, p.y, p.z], [1, 1, 1], i % 2 ? "#8a6440" : "#a5805a", 0.015);
  }
  const top = P(1);
  b.shape(ball, [top.x, top.y, top.z], [0.4, 0.35, 0.4], "#7a6a3a", 0.02);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.3;
    const up = 0.35 + (i % 3) * 0.25;
    const L = 2.4 + rnd() * 0.6;
    const q: THREE.Vector3[] = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      q.push(new THREE.Vector3(top.x + Math.cos(a) * L * t, top.y + Math.sin(up) * L * t - t * t * L * 0.75, top.z + Math.sin(a) * L * t));
    }
    const col = i % 2 ? "#3a8a3a" : "#2f7a35";
    b.shape(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 10, 0.05, 4, false), [0, 0, 0], [1, 1, 1], "#5f7a32", 0);
    // Foliolos a ambos lados del nervio
    for (let k = 1; k <= 5; k++) {
      const c = new THREE.CatmullRomCurve3(q).getPoint((k - 0.5) / 5);
      const w = 0.62 * (1 - k / 7);
      const g = new THREE.BoxGeometry(w * 2, 0.04, 0.5).rotateY(-a + Math.PI / 2);
      b.shape(g, [c.x, c.y - 0.05, c.z], [1, 1, 1], col, 0.015);
    }
  }
  // Dátiles
  for (let i = 0; i < 3; i++) {
    const a = rnd() * 6.28;
    b.shape(ball, [top.x + Math.cos(a) * 0.35, top.y - 0.45, top.z + Math.sin(a) * 0.35], [0.11, 0.18, 0.11], "#e0a021", 0.015);
  }
}
