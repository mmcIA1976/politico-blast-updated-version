import * as THREE from "three";
import type { Builder } from "./monuments";

// La Sagrada Familia con detalle: nave con ventanales de vidriera y contrafuertes, pináculos
// con cestos de fruta de trencadís, la fachada del Nacimiento con sus tres portales orgánicos
// y el ciprés con palomas, las torres campanario parabólicas con las aberturas en espiral y
// los remates de mosaico, la fachada de la Pasión detrás con sus columnas en hueso, las torres
// de los evangelistas, la de la Virgen con la estrella y la de Jesucristo con la cruz blanca.
// Y una grúa, porque siempre está en obras. Mira hacia -z (hacia el jugador que llega).
const ball = new THREE.SphereGeometry(1, 12, 10);
const lump = new THREE.DodecahedronGeometry(1, 0);
const cone = new THREE.ConeGeometry(1, 1, 10);
const STONE = "#d9bf95";
const STONE_D = "#bfa077";
const STONE_L = "#e8d5b2";
const DARK = "#3d3128";
const MOSAIC = ["#f2c14e", "#e8392f", "#ffffff", "#3cb371", "#ff8a1a", "#2d7fd0"];

// Torre parabólica (torno): radio que se estrecha hacia arriba como un huso
function spire(R: number, H: number, seg = 14) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    pts.push(new THREE.Vector2(Math.max(0.05, R * Math.pow(1 - u, 0.62)), u * H));
  }
  return new THREE.LatheGeometry(pts, seg);
}
const rad = (R: number, H: number, y: number) => R * Math.pow(Math.max(0, 1 - y / H), 0.62);

function bellTower(b: Builder, x: number, z: number, R: number, H: number, k: number, face = -1) {
  b.shape(spire(R, H), [x, 0, z], [1, 1, 1], STONE, 0.07);
  // Aberturas en espiral (las "persianas" de las campanas)
  for (let y = H * 0.18; y < H * 0.82; y += 0.75) {
    const a = y * 0.55 + k;
    for (const off of [0, Math.PI * 0.66, Math.PI * 1.33]) {
      const ang = a + off;
      const r = rad(R, H, y) * 0.98;
      const g = new THREE.BoxGeometry(0.1, 0.42, 0.22).rotateY(-ang);
      b.shape(g, [x + Math.cos(ang) * r, y, z + Math.sin(ang) * r], [1, 1, 1], DARK, 0);
    }
  }
  // Inscripción vertical ("Sanctus") como franja clara en la cara visible
  for (let y = H * 0.55; y < H * 0.78; y += 0.5) b.box([0.22, 0.28, 0.06], [x, y, z + face * (rad(R, H, y) + 0.02)], "#f6efe0", 0);
  // Remate de trencadís: báculo y mitra con la cruz de bolas
  const top = H * 0.86;
  b.shape(new THREE.CylinderGeometry(0.22, rad(R, H, top), H * 0.14, 10), [x, top + H * 0.07, z], [1, 1, 1], STONE_L, 0.04);
  for (let i = 0; i < 4; i++) b.shape(new THREE.CylinderGeometry(0.34 - i * 0.04, 0.36 - i * 0.04, 0.35, 10), [x, H + 0.2 + i * 0.36, z], [1, 1, 1], MOSAIC[(k + i) % 4], 0.03);
  const hy = H + 1.9;
  b.shape(ball, [x, hy, z], [0.42, 0.42, 0.42], "#e8392f", 0.04);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    b.box([Math.abs(dx) * 0.6 + 0.16, 0.16, Math.abs(dz) * 0.6 + 0.16], [x + dx * 0.35, hy, z + dz * 0.35], "#ffffff", 0.02);
    b.shape(ball, [x + dx * 0.72, hy, z + dz * 0.72], [0.17, 0.17, 0.17], "#f2c14e", 0.02);
  }
  b.box([0.14, 0.7, 0.14], [x, hy + 0.6, z], "#ffffff", 0.02);
  b.shape(ball, [x, hy + 1.0, z], [0.17, 0.17, 0.17], "#f2c14e", 0.02);
}

// Pináculo de cesto de frutas de colores (sobre la nave)
function fruitBasket(b: Builder, x: number, y: number, z: number, k: number) {
  b.shape(new THREE.CylinderGeometry(0.35, 0.18, 0.5, 8), [x, y + 0.25, z], [1, 1, 1], STONE_L, 0.03);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + k;
    b.shape(ball, [x + Math.cos(a) * 0.2, y + 0.65 + (i % 2) * 0.18, z + Math.sin(a) * 0.2], [0.2, 0.2, 0.2], MOSAIC[(i + k) % MOSAIC.length], 0.02);
  }
  b.shape(ball, [x, y + 1.0, z], [0.18, 0.22, 0.18], MOSAIC[(k + 3) % MOSAIC.length], 0.02);
}

// Arco parabólico de un portal, con superficie "goteante" de piedra esculpida
function portal(b: Builder, x: number, z: number, w: number, h: number, seed: number) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    pts.push(new THREE.Vector2((w / 2) * Math.sqrt(1 - u), u * h));
  }
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  for (const p of pts) shape.lineTo(-p.x, p.y);
  for (let i = pts.length - 1; i >= 0; i--) shape.lineTo(pts[i].x, pts[i].y);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false });
  b.shape(g, [x, 0, z - 0.6], [1, 1, 1], STONE_D, 0.05);
  const inner = new THREE.ShapeGeometry(shape).scale(0.62, 0.7, 1).rotateY(Math.PI);
  b.shape(inner, [x, 0, z - 0.62], [1, 1, 1], DARK, 0);
  // Esculturas y "goterones" alrededor del arco
  let r = seed;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 22; i++) {
    const u = rnd();
    const side = rnd() < 0.5 ? -1 : 1;
    const px = side * (w / 2) * Math.sqrt(1 - u) * (0.75 + rnd() * 0.3);
    b.shape(lump, [x + px, u * h, z - 0.7 - rnd() * 0.2], [0.22 + rnd() * 0.18, 0.3 + rnd() * 0.3, 0.18], rnd() < 0.2 ? STONE_L : STONE, 0.02);
  }
  for (let i = 0; i < 6; i++) b.shape(cone, [x + (rnd() - 0.5) * w * 0.5, h * (0.55 + rnd() * 0.3), z - 0.8], [0.12, 0.5 + rnd() * 0.4, 0.12], STONE_L, 0.015);
  // Figuras en el parteluz
  b.box([0.3, h * 0.4, 0.3], [x, h * 0.2, z - 0.7], STONE_L, 0.03);
  b.shape(ball, [x, h * 0.42, z - 0.75], [0.25, 0.32, 0.22], STONE_L, 0.02);
}

export function sagradaFamilia2(b: Builder, x: number, z: number) {
  // ---- Nave y transepto ----
  const NW = 10;
  const NL = 19;
  b.box([NW, 12, NL], [x, 6, z + 1], STONE, 0.12);
  b.box([NW + 6, 10, 5], [x, 5, z + 1], STONE, 0.12); // transepto
  b.box([NW - 2, 4, NL - 2], [x, 14, z + 1], STONE_D, 0.1);
  b.shape(new THREE.CylinderGeometry(5, 5, 11, 16, 1, false, 0, Math.PI).rotateY(-Math.PI / 2), [x, 5.5, z + 1 + NL / 2], [1, 1, 1], STONE, 0.1); // ábside
  // Ventanales de vidriera y contrafuertes en los muros laterales
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const wz = z - 6.5 + i * 3;
      if (Math.abs(wz - (z + 1)) < 2.6) continue;
      b.box([0.15, 6, 1.4], [x + s * (NW / 2 + 0.03), 6, wz], i % 2 ? "#3f6fb0" : "#c9573a", 0.03);
      b.shape(new THREE.CylinderGeometry(0.7, 0.7, 0.15, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(s > 0 ? 0 : Math.PI), [x + s * (NW / 2 + 0.03), 9, wz], [1, 1, 1], "#f2c14e", 0);
      b.box([0.8, 11, 0.6], [x + s * (NW / 2 + 0.35), 5.5, wz + 1.5], STONE_D, 0.05);
      fruitBasket(b, x + s * (NW / 2 - 0.2), 12, wz + 1.5, i + (s > 0 ? 2 : 0));
    }
  }

  // ---- Fachada del Nacimiento (hacia el jugador) ----
  const fz = z + 1 - NL / 2;
  b.box([NW + 2, 9, 1.4], [x, 4.5, fz - 0.2], STONE, 0.1);
  portal(b, x, fz - 0.9, 3.6, 8.2, 7);
  portal(b, x - 3.5, fz - 0.9, 2.4, 6.2, 11);
  portal(b, x + 3.5, fz - 0.9, 2.4, 6.2, 13);
  // Cuatro campanarios del Nacimiento
  [-4.3, -1.6, 1.6, 4.3].forEach((dx, i) => bellTower(b, x + dx, fz - 0.2, 1.15, i === 1 || i === 2 ? 22 : 19.5, i));

  // ---- Fachada de la Pasión (detrás): columnas inclinadas como huesos ----
  const pz = z + 1 + NL / 2 + 4.6;
  b.box([NW + 2, 8, 1.2], [x, 4, pz - 0.6], STONE_L, 0.1);
  for (let i = -3; i <= 3; i++) {
    const g = new THREE.CylinderGeometry(0.28, 0.42, 6.5, 8).rotateZ(i * 0.06);
    b.shape(g, [x + i * 1.6, 3.25, pz + 0.6], [1, 1, 1], STONE_L, 0.04);
  }
  b.box([NW + 4, 0.8, 2.2], [x, 6.8, pz + 0.4], STONE_L, 0.06);
  [-4.3, -1.6, 1.6, 4.3].forEach((dx, i) => bellTower(b, x + dx, pz - 0.6, 1.05, i === 1 || i === 2 ? 20 : 18, i + 2, 1));

  // ---- Torres de los evangelistas, de la Virgen y de Jesucristo ----
  const cz = z + 1;
  ([[-3.2, -2.6], [3.2, -2.6], [-3.2, 4.6], [3.2, 4.6]] as const).forEach(([dx, dz], i) => {
    b.shape(spire(1.5, 24), [x + dx, 0, cz + dz], [1, 1, 1], STONE, 0.08);
    for (let y = 15; y < 21; y += 1.2) b.box([0.12, 0.6, 0.2], [x + dx, y, cz + dz - rad(1.5, 24, y)], DARK, 0);
    b.shape(ball, [x + dx, 24.5, cz + dz], [0.8, 0.9, 0.8], MOSAIC[i % 4], 0.05); // símbolos (toro, león, águila, ángel)
    b.shape(cone, [x + dx, 25.6, cz + dz], [0.35, 0.9, 0.35], "#ffffff", 0.03);
  });
  // Torre de la Virgen con su estrella de doce puntas
  b.shape(spire(1.7, 28), [x, 0, cz + 6.2], [1, 1, 1], STONE, 0.08);
  const sy = 29.2;
  for (let k = 0; k < 6; k++) b.shape(new THREE.ConeGeometry(0.22, 2.4, 4).rotateZ((k / 6) * Math.PI), [x, sy, cz + 6.2], [1, 1, 1], "#f7f0dc", 0.02);
  b.shape(ball, [x, sy, cz + 6.2], [0.55, 0.55, 0.55], "#fff6c8", 0.03);
  // Torre de Jesucristo, la más alta, con la cruz blanca de cuatro brazos
  b.shape(spire(2.4, 34), [x, 0, cz], [1, 1, 1], STONE, 0.1);
  for (let y = 16; y < 28; y += 1.0) {
    const a = y * 0.7;
    b.shape(new THREE.BoxGeometry(0.12, 0.5, 0.3).rotateY(-a), [x + Math.cos(a) * rad(2.4, 34, y), y, cz + Math.sin(a) * rad(2.4, 34, y)], [1, 1, 1], DARK, 0);
  }
  const cy = 35.4;
  b.box([0.5, 3.2, 0.5], [x, cy, cz], "#ffffff", 0.04);
  b.box([2.6, 0.5, 0.5], [x, cy + 0.5, cz], "#ffffff", 0.04);
  b.box([0.5, 0.5, 2.6], [x, cy + 0.5, cz], "#ffffff", 0.04);

  // ---- Grúa de obra: pequeña, detrás del ábside y con la pluma corta sobre el templo ----
  const kx = x + 2;
  const kz = z + 13;
  for (let y = 0; y < 26; y += 2) {
    b.box([0.8, 2, 0.08], [kx, y + 1, kz - 0.4], "#f2b01e", 0.03);
    b.box([0.8, 2, 0.08], [kx, y + 1, kz + 0.4], "#f2b01e", 0.03);
    b.box([0.08, 2, 0.8], [kx - 0.4, y + 1, kz], "#f2b01e", 0.03);
  }
  b.box([10, 0.6, 0.6], [kx - 2, 26.3, kz], "#f2b01e", 0.05);
  b.box([1.8, 1.5, 1.2], [kx + 3, 25.7, kz], "#5b5f6b", 0.05);
  b.box([1.3, 1.2, 1.2], [kx, 27.2, kz], "#e8392f", 0.05);
  b.box([0.06, 6, 0.06], [kx - 6, 23.2, kz], "#222222", 0);
  b.box([0.7, 0.45, 0.7], [kx - 6, 20.1, kz], "#5b5f6b", 0.03);
}

// Lo que da sombra del templo: sus volúmenes simplificados (nave, transepto, torres y cimborrio)
const UNIT = new THREE.BoxGeometry(1, 1, 1);
// Las torres van más altas que las de verdad: con el sol bajo, su sombra cruza la calle y llega a la
// plaza clara, donde se recorta bien
const TALL = 1.55;
export function sagradaShadow(b: Builder, x: number, z: number) {
  const cz = z + 1, fz = cz - 9.5, pz = cz + 14.1;
  const box = (dx: number, y0: number, y1: number, zc: number, w: number, l: number) => b.cast?.(UNIT, [x + dx, (y0 + y1) / 2, zc], [w, y1 - y0, l]);
  box(0, 0, 12, cz, 10, 19);
  box(0, 0, 10, cz, 16, 5);
  box(0, 12, 16, cz, 8, 17);
  box(0, 0, 9, fz - 0.2, 12, 1.4);
  box(0, 0, 8, pz - 0.6, 12, 1.2);
  [-4.3, -1.6, 1.6, 4.3].forEach((dx, i) => {
    const mid = i === 1 || i === 2;
    b.cast?.(spire(1.15, mid ? 22 : 19.5), [x + dx, 0, fz - 0.2], [1, 1.05 * TALL, 1]);
    b.cast?.(spire(1.05, mid ? 20 : 18), [x + dx, 0, pz - 0.6], [1, 1.05, 1]);
  });
  for (const [dx, dz] of [[-3.2, -2.6], [3.2, -2.6], [-3.2, 4.6], [3.2, 4.6]]) b.cast?.(spire(1.5, 25.5), [x + dx, 0, cz + dz], [1, 1.05 * TALL, 1]);
  b.cast?.(spire(1.7, 30), [x, 0, cz + 6.2], [1, 1.05 * TALL, 1]);
  b.cast?.(spire(2.4, 34), [x, 0, cz], [1, 1.05 * TALL, 1]);
  box(0, 33.5 * TALL, 38 * TALL, cz, 0.6, 0.6);
  box(0, 35.8 * TALL, 36.5 * TALL, cz, 3, 0.6);
  box(0, 35.8 * TALL, 36.5 * TALL, cz, 0.6, 3);
}
