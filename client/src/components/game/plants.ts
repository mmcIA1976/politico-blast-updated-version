import * as THREE from "three";
import type { Builder } from "./monuments";

// Vegetación de jardín: arbustos de varias masas de hoja en verdes distintos, con flores
// pequeñas salpicadas (no bolas grandes de colores), setos de boj y cipreses podados.

type Rnd = () => number;
const lump = new THREE.DodecahedronGeometry(1, 0);
const speck = new THREE.IcosahedronGeometry(1, 0);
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
  b.box(alongZ ? [w * 0.8, 0.06, len - 0.1] : [len - 0.1, 0.06, w * 0.8], [x, h + 0.02, z], "#3f8040", 0);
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
