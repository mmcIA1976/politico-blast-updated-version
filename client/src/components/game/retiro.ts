import * as THREE from "three";
import type { Builder } from "./monuments";
import { gardenRing, seeded, shrub } from "./plants";

// Madrid, parque del Retiro: Palacio de Cristal, fuente del Ángel Caído, parterres de boj
// a la francesa, bancos de forja y farolas fernandinas. Todo en piezas de cómic con contorno.

const ball = new THREE.SphereGeometry(1, 12, 10);
const cyl = (seg = 12) => new THREE.CylinderGeometry(1, 1, 1, seg);
const CYL8 = cyl(8);
const CYL16 = cyl(16);
const halfCyl = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2); // bóveda a lo largo de z
const dome = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const cone = new THREE.ConeGeometry(1, 1, 10);
const IRON = "#1e1f24";
const GLASS = "#bfe2ee";
const GLASS_DARK = "#8fc0d4";
const WHITE = "#f7f6f0";

// ---------- Farola fernandina: pie de fundición, fuste negro y tres faroles ----------
export function farolaFernandina(b: Builder, x: number, z: number) {
  b.shape(CYL8, [x, 0.3, z], [0.32, 0.6, 0.32], IRON, 0.03);
  b.shape(CYL8, [x, 0.72, z], [0.22, 0.24, 0.22], IRON, 0.02);
  b.shape(CYL8, [x, 2.1, z], [0.09, 2.6, 0.09], IRON, 0.02);
  b.shape(CYL8, [x, 3.42, z], [0.16, 0.14, 0.16], IRON, 0.02);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    const lx = x + Math.cos(a) * 0.55;
    const lz = z + Math.sin(a) * 0.55;
    b.box([0.6, 0.06, 0.06], [x + Math.cos(a) * 0.28, 3.5, z + Math.sin(a) * 0.28], IRON, 0);
    b.box([0.3, 0.42, 0.3], [lx, 3.74, lz], "#ffe9a8", 0.03);
    b.shape(cone, [lx, 4.06, lz], [0.24, 0.22, 0.24], IRON, 0.02);
  }
  b.shape(cone, [x, 3.95, z], [0.12, 0.5, 0.12], IRON, 0.02);
}

// ---------- Banco de forja con listones de madera, mirando al paseo (side: lado del paseo) ----------
export function ironBench(b: Builder, x: number, z: number, s: number) {
  const wood = "#9a6239";
  // Asiento y respaldo (el respaldo queda hacia fuera del paseo)
  for (const dx of [-0.16, 0.06]) b.box([0.18, 0.06, 2], [x + s * dx, 0.48, z], wood, 0.02);
  for (const dy of [0.72, 0.92]) b.box([0.06, 0.14, 2], [x + s * 0.24, dy, z], wood, 0.02);
  // Patas y brazos de hierro con curva
  for (const dz of [-0.92, 0.92]) {
    b.box([0.5, 0.06, 0.07], [x, 0.44, z + dz], IRON, 0.01);
    b.box([0.06, 0.46, 0.07], [x - s * 0.2, 0.22, z + dz], IRON, 0.01);
    b.box([0.06, 0.95, 0.07], [x + s * 0.24, 0.48, z + dz], IRON, 0.01);
    b.box([0.42, 0.06, 0.07], [x + s * 0.02, 0.66, z + dz], IRON, 0.01);
    b.shape(ball, [x - s * 0.2, 0.68, z + dz], [0.06, 0.06, 0.06], IRON, 0);
  }
}

// ---------- Parterre de boj a la francesa: marco de seto, aspa central, flores y un tejo podado ----------
export function parterre(b: Builder, x: number, z: number, flowers: string[]) {
  const box = "#2f7a3a";
  const W = 3.6;
  const L = 6;
  b.box([W + 0.4, 0.06, L + 0.4], [x, 0.03, z], "#e9dcc4"); // gravilla alrededor
  b.box([W, 0.08, L], [x, 0.06, z], "#7a5a3a");
  // Marco de boj
  b.box([W, 0.42, 0.3], [x, 0.25, z - L / 2], box, 0.04);
  b.box([W, 0.42, 0.3], [x, 0.25, z + L / 2], box, 0.04);
  b.box([0.3, 0.42, L], [x - W / 2, 0.25, z], box, 0.04);
  b.box([0.3, 0.42, L], [x + W / 2, 0.25, z], box, 0.04);
  // Aspa de boj
  const a = Math.atan2(W, L);
  const len = Math.hypot(W, L) - 0.5;
  for (const sgn of [-1, 1]) b.shape(new THREE.BoxGeometry(0.26, 0.36, len).rotateY(sgn * a), [x, 0.22, z], [1, 1, 1], box, 0.04);
  // Matas de flor en los cuatro triángulos
  const rnd = seeded(x, z);
  let n = 0;
  for (const [dx, dz] of [[0, -1.9], [0, 1.9], [-1.1, 0], [1.1, 0]] as const) shrub(b, x + dx, z + dz, 0.5, rnd, flowers[n++ % flowers.length], 0.1);
  // Tejo podado en cono en el centro y bolas en las esquinas
  b.shape(cone, [x, 0.95, z], [0.55, 1.6, 0.55], "#2a6a35", 0.05);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.shape(ball, [x + dx * (W / 2), 0.6, z + dz * (L / 2)], [0.34, 0.34, 0.34], "#3a8a44", 0.04);
}

// ---------- Palacio de Cristal con su estanque (side: lado del paseo; mid: centro en z) ----------
export function palacioCristal(b: Builder, s: number, mid: number) {
  const X = (d: number) => s * d; // distancia al eje del paseo
  // Explanada de albero delante del pórtico, con escalinata, parterres de boj y dos cipreses
  b.box([5, 0.06, 20], [X(15.4), 0.02, mid], "#e2cc98");
  for (const dz of [-10.1, 10.1]) b.box([5, 0.18, 0.2], [X(15.4), 0.08, mid + dz], "#d9cdb3", 0.02);
  for (let i = 0; i < 3; i++) b.box([0.45, 0.3 + i * 0.3, 6], [X(16.25 + i * 0.45), 0.15 + i * 0.15, mid], i % 2 ? "#e8dcc4" : "#d9cdb3", 0.03);
  for (const dz of [-6.4, 6.4]) {
    b.box([2.6, 0.3, 4.4], [X(15.6), 0.15, mid + dz], "#2f6e34", 0.04);
    b.box([2.1, 0.06, 3.8], [X(15.6), 0.32, mid + dz], "#4f9a4a", 0);
    b.shape(CYL8, [X(15.6), 0.9, mid + dz], [0.16, 1.2, 0.16], "#6b4430", 0.03);
    b.shape(cone, [X(15.6), 2.6, mid + dz], [0.7, 3.2, 0.7], "#2a5f35", 0.05);
  }
  // Zócalo de ladrillo con franja de cerámica azul
  const x0 = X(23.5);
  b.box([9.2, 0.9, 17], [x0, 0.45, mid], "#c8784a", 0.06);
  b.box([9.3, 0.22, 17.1], [x0, 0.72, mid], "#2d6fae", 0);
  // Nave: paredes de cristal con montantes blancos y bóveda de cristal
  const H = 5.4;
  b.box([6, H, 15], [x0, 0.9 + H / 2, mid], GLASS, 0.06);
  for (let k = -7; k <= 7; k += 1)
    b.box([0.1, H, 0.1], [x0 - s * 3.02, 0.9 + H / 2, mid + k], WHITE, 0);
  for (const y of [2.4, 4.2, 6.0]) b.box([0.1, 0.12, 15], [x0 - s * 3.02, y, mid], WHITE, 0);
  b.shape(halfCyl, [x0, 0.9 + H, mid], [3, 3, 15], GLASS_DARK, 0.05);
  for (let k = -7; k <= 7; k += 1.5) b.shape(new THREE.TorusGeometry(3.02, 0.06, 4, 18, Math.PI).rotateY(Math.PI / 2), [x0, 0.9 + H, mid + k], [1, 1, 1], WHITE, 0);
  // Crucero más alto con la cúpula
  const HT = 7.2;
  b.box([9, HT, 5.6], [x0, 0.9 + HT / 2, mid], GLASS, 0.06);
  for (let k = -2.6; k <= 2.6; k += 1.3) b.box([0.1, HT, 0.1], [x0 - s * 4.52, 0.9 + HT / 2, mid + k], WHITE, 0);
  for (const y of [3, 5.2, 7.4]) b.box([0.1, 0.12, 5.6], [x0 - s * 4.52, y, mid], WHITE, 0);
  b.box([9.2, 0.4, 5.8], [x0, 0.9 + HT, mid], WHITE, 0.04);
  b.shape(dome, [x0, 0.9 + HT + 0.2, mid], [2.8, 3.4, 2.8], GLASS_DARK, 0.06);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI;
    b.shape(new THREE.TorusGeometry(2.82, 0.05, 4, 18, Math.PI).rotateY(a), [x0, 0.9 + HT + 0.2, mid], [1, 1.2, 1], WHITE, 0);
  }
  b.shape(CYL8, [x0, 0.9 + HT + 3.8, mid], [0.4, 0.6, 0.4], WHITE, 0.03);
  b.shape(ball, [x0, 0.9 + HT + 4.3, mid], [0.25, 0.25, 0.25], "#d4b24a", 0.02);
  // Pórtico de columnas jónicas hacia el estanque
  const px = x0 - s * 5.1;
  b.box([1.6, 0.3, 5.2], [px, 1.05, mid], "#e8dcc4", 0.04);
  for (const dz of [-2.1, -0.7, 0.7, 2.1]) {
    b.shape(CYL16, [px - s * 0.3, 2.9, mid + dz], [0.22, 3.4, 0.22], WHITE, 0.03);
    b.box([0.55, 0.2, 0.55], [px - s * 0.3, 4.7, mid + dz], "#e8dcc4", 0.02);
  }
  b.box([1.8, 0.6, 5.6], [px, 5.1, mid], WHITE, 0.05);
  b.shape(new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4), [px, 5.9, mid], [1.1, 1.0, 3.6], "#e8dcc4", 0.04);
}

// ---------- Fuente del Ángel Caído ----------
// Glorieta ajardinada; pilón circular de granito con molduras; pedestal octogonal con paneles
// tallados y ocho figuras de bronce que echan agua por peces; y arriba, sobre la roca, Lucifer
// cayendo de espaldas con las alas abiertas, un brazo alzado y la serpiente enroscada.
const ring = (r: number, t: number) => new THREE.TorusGeometry(r, t, 6, 40).rotateX(Math.PI / 2);
const round = new THREE.CylinderGeometry(1, 1, 1, 40);
const oct = new THREE.CylinderGeometry(1, 1, 1, 8).rotateY(Math.PI / 8);
const cap = (len: number, r: number) => new THREE.CapsuleGeometry(r, len, 4, 8);
// Pieza orientada de a hacia b (brazos, piernas, plumas)
function limb(b: Builder, from: THREE.Vector3, to: THREE.Vector3, r: number, color: string, ink = 0.025) {
  const d = new THREE.Vector3().subVectors(to, from);
  const g = cap(Math.max(0.01, d.length() - r), r);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  const m = from.clone().add(to).multiplyScalar(0.5);
  b.shape(g, [m.x, m.y, m.z], [1, 1, 1], color, ink);
}
function tube(b: Builder, pts: THREE.Vector3[], r: number, color: string, ink = 0) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 6, r, 6, false);
  b.shape(g, [0, 0, 0], [1, 1, 1], color, ink);
}

export function angelCaido(b: Builder, s: number, mid: number) {
  const x = s * 22;
  const V = (dx: number, y: number, dz: number) => new THREE.Vector3(x + dx, y, mid + dz);
  const bronze = "#3f4d3e";
  const verd = "#5f7a62"; // pátina
  const granite = "#c9c0aa";
  const stone = "#e6dcc6";
  const stoneDark = "#cbbf a5".replace(" ", "");
  const water = "#4d9fd6";
  const jet = "#cfeafc";

  // Glorieta: seto de boj, arbustos y suelo de albero alrededor
  gardenRing(b, x, mid, 8.8, "#6cbf4a", ["#ff4d6d", "#ffffff", "#b44dff", "#ffd34d"], "#e6d2a4");

  // Pilón circular: muro de granito con moldura, agua y ondas
  b.shape(round, [x, 0.45, mid], [4.7, 0.9, 4.7], granite, 0.05);
  b.shape(ring(4.62, 0.2), [x, 0.95, mid], [1, 1, 1], "#ddd4bf", 0.02);
  b.shape(ring(4.75, 0.12), [x, 0.12, mid], [1, 1, 1], "#b3aa94", 0.02);
  b.shape(round, [x, 0.93, mid], [4.45, 0.08, 4.45], water);
  for (const r of [2.9, 3.5, 4.05]) b.shape(ring(r, 0.03), [x, 0.98, mid], [1, 1, 1], "#a6d6f5", 0);

  // Pedestal: zócalo octogonal en el agua, cuerpo con paneles, molduras y cornisa
  b.shape(oct, [x, 1.25, mid], [2.15, 0.9, 2.15], granite, 0.04);
  b.shape(oct, [x, 1.75, mid], [2.3, 0.14, 2.3], "#ddd4bf", 0.03);
  b.shape(oct, [x, 2.85, mid], [1.4, 2.1, 1.4], stone, 0.05);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const g = new THREE.BoxGeometry(0.06, 1.4, 0.62).rotateY(-a);
    b.shape(g, [x + Math.cos(a) * 1.3, 2.85, mid + Math.sin(a) * 1.3], [1, 1, 1], stoneDark, 0.01);
    const g2 = new THREE.BoxGeometry(0.05, 0.5, 0.3).rotateY(-a);
    b.shape(g2, [x + Math.cos(a) * 1.33, 2.95, mid + Math.sin(a) * 1.33], [1, 1, 1], "#efe6d2", 0);
  }
  b.shape(oct, [x, 3.95, mid], [1.6, 0.2, 1.6], "#ddd4bf", 0.03);
  b.shape(round, [x, 4.45, mid], [1.05, 0.85, 1.05], stone, 0.04);
  b.shape(ring(1.07, 0.07), [x, 4.45, mid], [1, 1, 1], verd, 0); // guirnalda
  b.shape(round, [x, 4.95, mid], [1.3, 0.2, 1.3], "#ddd4bf", 0.03);
  b.shape(round, [x, 5.2, mid], [1.0, 0.3, 1.0], granite, 0.03);

  // Ocho figuras de bronce sentadas en el zócalo, con un pez del que sale un chorro al pilón
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const c = Math.cos(a);
    const n = Math.sin(a);
    const P = (r: number, y: number, side = 0) => V(c * r - n * side, y, n * r + c * side);
    b.shape(ball, [P(1.85, 2.15).x, 2.15, P(1.85, 2.15).z], [0.26, 0.34, 0.26], bronze, 0.03); // cuerpo
    b.shape(ball, [P(1.98, 2.6).x, 2.6, P(1.98, 2.6).z], [0.17, 0.18, 0.17], bronze, 0.03); // cabeza
    for (const sd of [-0.12, 0.12]) b.shape(cone, [P(1.95, 2.8, sd).x, 2.8, P(1.95, 2.8, sd).z], [0.04, 0.14, 0.04], bronze, 0); // cuernos
    limb(b, P(2.0, 1.95, -0.15), P(2.3, 1.85, -0.18), 0.07, bronze); // piernas colgando
    limb(b, P(2.0, 1.95, 0.15), P(2.3, 1.85, 0.18), 0.07, bronze);
    limb(b, P(1.95, 2.3, -0.2), P(2.25, 2.15, 0), 0.06, bronze); // brazos sujetando el pez
    limb(b, P(1.95, 2.3, 0.2), P(2.25, 2.15, 0), 0.06, bronze);
    limb(b, P(2.1, 2.1, 0), P(2.55, 2.25, 0), 0.12, verd); // pez
    b.shape(cone, [P(2.12, 2.07, 0).x, 2.07, P(2.12, 2.07, 0).z], [0.12, 0.18, 0.12], verd, 0.02);
    // Chorro en arco hasta el agua
    tube(b, [P(2.62, 2.28), P(3.1, 2.45), P(3.55, 1.7), P(3.75, 0.85)], 0.05, jet);
  }

  // Roca de bronce
  for (const [dx, dy, dz, r] of [[0, 5.55, 0, 0.62], [0.35, 5.5, 0.3, 0.45], [-0.3, 5.48, -0.32, 0.48], [0.1, 5.85, -0.1, 0.38]] as const)
    b.shape(new THREE.DodecahedronGeometry(1, 0).rotateY(dx * 7), [x + dx, dy, mid + dz], [r, r * 0.8, r], bronze, 0.03);

  // Lucifer cayendo de espaldas (mira hacia el paseo)
  const f = -s; // hacia el paseo
  const hip = V(f * 0.05, 6.15, 0);
  const chest = V(f * 0.4, 6.75, 0.1);
  const head = V(f * 0.7, 7.15, 0.15);
  limb(b, hip, chest, 0.27, bronze, 0.035); // tronco
  b.shape(ball, [head.x, head.y, head.z], [0.22, 0.24, 0.22], bronze, 0.03);
  b.shape(ball, [head.x - f * 0.05, head.y + 0.08, head.z], [0.24, 0.2, 0.25], "#34402f", 0.02); // melena
  // Piernas: una apoyada en la roca y otra doblada en el aire
  limb(b, hip, V(f * -0.3, 5.75, -0.45), 0.13, bronze);
  limb(b, V(f * -0.3, 5.75, -0.45), V(f * 0.15, 5.65, -0.85), 0.11, bronze);
  limb(b, hip, V(f * 0.45, 6.35, 0.55), 0.13, bronze);
  limb(b, V(f * 0.45, 6.35, 0.55), V(f * 0.2, 5.85, 0.8), 0.11, bronze);
  // Brazos: uno alzado al cielo, el otro agarrado a la roca
  limb(b, chest, V(f * 0.65, 7.45, -0.3), 0.09, bronze);
  limb(b, V(f * 0.65, 7.45, -0.3), V(f * 0.85, 8.1, -0.45), 0.08, bronze);
  limb(b, chest, V(f * 0.1, 6.35, 0.55), 0.09, bronze);
  // Alas abiertas: plumas largas en abanico desde la espalda
  for (const side of [-1, 1]) {
    const root = V(f * 0.25, 6.85, side * 0.25);
    for (let i = 0; i < 6; i++) {
      const ang = 0.15 + i * 0.22;
      const len = 1.9 - i * 0.18;
      const tip = V(f * (0.1 - i * 0.12), 6.85 + Math.cos(ang) * len * 0.75, side * (0.25 + Math.sin(ang) * len));
      limb(b, root, tip, 0.1 - i * 0.008, i % 2 ? verd : bronze, 0.02);
    }
  }
  // Serpiente enroscada al cuerpo y la pierna
  const coil: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const a = u * Math.PI * 5;
    const c = new THREE.Vector3().lerpVectors(V(f * -0.25, 5.8, -0.4), chest, u);
    coil.push(new THREE.Vector3(c.x + Math.cos(a) * 0.3, c.y + Math.sin(a) * 0.06, c.z + Math.sin(a) * 0.3));
  }
  tube(b, coil, 0.06, "#2c3a2b", 0.015);
  const last = coil[coil.length - 1];
  b.shape(ball, [last.x + f * 0.15, last.y + 0.1, last.z], [0.1, 0.07, 0.14], "#2c3a2b", 0.015);
}

// ---------- Monumento a Alfonso XII en el Estanque Grande ----------
// Plataforma de granito con escalinata al agua y leones, gran columnata semicircular con
// balaustrada y pabellones en los extremos, pedestal con grupos escultóricos y la columna
// con la estatua ecuestre en bronce. side: lado del estanque; mira hacia el paseo.
export function alfonsoMonument(b: Builder, s: number, mid: number) {
  const x = s * 27.5;
  const f = -s; // hacia el paseo
  const V = (dx: number, y: number, dz: number) => new THREE.Vector3(x + dx, y, mid + dz);
  const stone = "#ece3cf";
  const stone2 = "#ddd2ba";
  const granite = "#c2b9a4";
  const bronze = "#465a47";
  const verd = "#668a6b";
  const col = new THREE.CylinderGeometry(1, 1, 1, 14);

  // Plataforma en el agua con cornisa y escalinata ancha hacia el paseo
  b.box([10, 0.9, 17], [x - f * 0.5, 0.45, mid], granite, 0.08);
  b.box([10.3, 0.18, 17.3], [x - f * 0.5, 0.92, mid], stone2, 0.04);
  for (let i = 0; i < 5; i++) b.box([0.55, 0.18 + i * 0.18, 7.5 - i * 0.2], [x + f * (5.6 - i * 0.5), 0.09 + i * 0.09, mid], i % 2 ? stone : stone2, 0.03);
  // Leones tumbados sobre pedestales a los lados de la escalinata
  for (const dz of [-4.5, 4.5]) {
    const lx = f * 4.2;
    b.box([2.2, 0.9, 1.1], [x + lx, 1.4, mid + dz], stone2, 0.05);
    b.box([2.4, 0.15, 1.3], [x + lx, 1.9, mid + dz], stone, 0.03);
    limb(b, V(lx - f * 0.7, 2.3, dz), V(lx + f * 0.35, 2.3, dz), 0.32, bronze, 0.03); // cuerpo
    b.shape(ball, [x + lx + f * 0.65, 2.65, mid + dz], [0.42, 0.45, 0.42], verd, 0.03); // melena
    b.shape(ball, [x + lx + f * 0.9, 2.6, mid + dz], [0.22, 0.24, 0.2], bronze, 0.02); // hocico
    for (const pz of [-0.2, 0.2]) limb(b, V(lx + f * 0.4, 2.05, dz + pz), V(lx + f * 1.05, 2.05, dz + pz), 0.1, bronze, 0.02); // patas
    limb(b, V(lx - f * 0.7, 2.2, dz), V(lx - f * 1.05, 2.05, dz + 0.4), 0.05, bronze, 0.01); // cola
  }

  // Columnata semicircular detrás de la estatua, con basas, capiteles, entablamento y balaustrada
  const R = 6.4;
  const H = 4.6;
  const N = 14;
  const arc = (a: number, r = R) => V(-f * Math.cos(a) * r - f * 0.8, 0, Math.sin(a) * r);
  for (let i = 0; i <= N; i++) {
    const a = -Math.PI / 2 + (i / N) * Math.PI;
    const p = arc(a);
    b.box([0.75, 0.3, 0.75], [p.x, 1.15, p.z], stone2, 0.03);
    b.shape(col, [p.x, 1.3 + H / 2, p.z], [0.26, H, 0.26], stone, 0.03);
    b.box([0.7, 0.22, 0.7], [p.x, 1.3 + H + 0.11, p.z], stone2, 0.02);
  }
  for (let i = 0; i < N; i++) {
    const a0 = -Math.PI / 2 + (i / N) * Math.PI;
    const a1 = -Math.PI / 2 + ((i + 1) / N) * Math.PI;
    const p0 = arc(a0);
    const p1 = arc(a1);
    const len = p0.distanceTo(p1) + 0.12;
    const ang = Math.atan2(p1.x - p0.x, p1.z - p0.z);
    const mx = (p0.x + p1.x) / 2;
    const mz = (p0.z + p1.z) / 2;
    b.shape(new THREE.BoxGeometry(0.9, 0.55, len).rotateY(ang), [mx, 1.3 + H + 0.5, mz], [1, 1, 1], stone, 0.04); // arquitrabe y friso
    b.shape(new THREE.BoxGeometry(1.15, 0.2, len).rotateY(ang), [mx, 1.3 + H + 0.87, mz], [1, 1, 1], stone2, 0.03); // cornisa
    b.shape(new THREE.BoxGeometry(0.5, 0.12, len).rotateY(ang), [mx, 1.3 + H + 1.5, mz], [1, 1, 1], stone, 0.02); // pasamanos
    for (const u of [0.25, 0.5, 0.75]) {
      const q = new THREE.Vector3().lerpVectors(p0, p1, u);
      b.shape(col, [q.x, 1.3 + H + 1.2, q.z], [0.09, 0.5, 0.09], stone, 0); // balaustres
    }
  }
  // Pabellones de los extremos con grupos escultóricos encima
  for (const sd of [-1, 1]) {
    const p = arc(sd * Math.PI / 2);
    const px = p.x + f * 0.3;
    b.box([2, H + 1.3, 1.6], [px, 1.3 + (H + 1.3) / 2 - 0.3, p.z + sd * 0.4], stone, 0.06);
    b.box([2.3, 0.3, 1.9], [px, 1.3 + H + 1.2, p.z + sd * 0.4], stone2, 0.04);
    b.box([0.12, 1.8, 0.9], [px + f * 1.02, 3.3, p.z + sd * 0.4], stone2, 0.02); // relieve
    b.box([1.3, 0.6, 1.1], [px, 1.3 + H + 1.65, p.z + sd * 0.4], granite, 0.03);
    b.shape(ball, [px, 1.3 + H + 2.4, p.z + sd * 0.4], [0.45, 0.6, 0.42], bronze, 0.03);
    b.shape(ball, [px, 1.3 + H + 3.15, p.z + sd * 0.4], [0.22, 0.24, 0.22], bronze, 0.02);
    limb(b, V(px - x, 1.3 + H + 2.7, p.z - mid + sd * 0.4), V(px - x + f * 0.3, 1.3 + H + 3.6, p.z - mid + sd * 0.6), 0.07, bronze, 0.02);
  }

  // Pedestal escalonado con grupos escultóricos en las esquinas
  b.box([5.2, 0.6, 5.2], [x, 1.2, mid], granite, 0.06);
  b.box([4.4, 0.6, 4.4], [x, 1.8, mid], stone2, 0.05);
  b.box([3.4, 2.4, 3.4], [x, 3.3, mid], stone, 0.07);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const gx = x + dx * 1.95;
    const gz = mid + dz * 1.95;
    b.shape(ball, [gx, 2.75, gz], [0.42, 0.55, 0.42], bronze, 0.03);
    b.shape(ball, [gx, 3.45, gz], [0.22, 0.24, 0.22], bronze, 0.02);
    b.shape(ball, [gx + dx * 0.3, 2.35, gz + dz * 0.3], [0.35, 0.18, 0.3], verd, 0.02);
  }
  b.box([0.1, 1.4, 2.2], [x + f * 1.72, 3.3, mid], stone2, 0.02); // relieve frontal
  b.box([3.8, 0.3, 3.8], [x, 4.65, mid], stone2, 0.04);
  // Columna con fuste estriado (aristas) y capitel
  b.shape(new THREE.CylinderGeometry(0.75, 0.85, 4.6, 16), [x, 7.1, mid], [1, 1, 1], stone, 0.05);
  for (const y of [5.3, 9.0]) b.shape(new THREE.TorusGeometry(0.82, 0.08, 5, 20).rotateX(Math.PI / 2), [x, y, mid], [1, 1, 1], stone2, 0);
  b.box([2.2, 0.35, 2.2], [x, 9.55, mid], stone2, 0.04);
  b.box([2.5, 0.25, 2.5], [x, 9.85, mid], stone, 0.03);

  // Estatua ecuestre: caballo encabritado al paso, mirando al paseo, y el rey con bastón
  const by = 10.0;
  const hb = V(f * 0.1, by + 1.05, 0); // cuerpo
  limb(b, V(-f * 0.55, by + 1.0, 0), V(f * 0.6, by + 1.15, 0), 0.38, bronze, 0.035);
  limb(b, V(f * 0.6, by + 1.3, 0), V(f * 0.95, by + 1.95, 0), 0.2, bronze, 0.03); // cuello
  limb(b, V(f * 0.95, by + 1.95, 0), V(f * 1.3, by + 1.8, 0), 0.15, bronze, 0.03); // cabeza
  b.shape(cone, [x + f * 0.9, by + 2.2, mid], [0.05, 0.16, 0.05], bronze, 0); // orejas
  limb(b, V(f * 0.55, by + 1.3, 0), V(f * 0.85, by + 1.95, 0.05), 0.1, verd, 0); // crin
  for (const pz of [-0.18, 0.18]) {
    limb(b, V(f * 0.5, by + 0.85, pz), V(f * 0.55, by + 0.05, pz), 0.08, bronze, 0.02); // patas delanteras
    limb(b, V(-f * 0.45, by + 0.85, pz), V(-f * 0.5, by + 0.05, pz), 0.08, bronze, 0.02); // traseras
  }
  limb(b, V(f * 0.55, by + 0.9, 0.18), V(f * 0.85, by + 0.55, 0.18), 0.08, bronze, 0.02); // mano alzada
  limb(b, V(-f * 0.6, by + 1.1, 0), V(-f * 0.85, by + 0.5, 0), 0.07, bronze, 0.02); // cola
  // Jinete
  limb(b, V(0, by + 1.45, 0), V(f * 0.05, by + 2.2, 0), 0.24, bronze, 0.03);
  b.shape(ball, [x + f * 0.08, by + 2.5, mid], [0.17, 0.19, 0.17], bronze, 0.02);
  for (const pz of [-0.32, 0.32]) limb(b, V(0, by + 1.4, pz * 0.7), V(f * 0.15, by + 0.85, pz), 0.08, bronze, 0.02); // piernas
  limb(b, V(f * 0.05, by + 2.05, 0.25), V(f * 0.5, by + 2.3, 0.45), 0.06, bronze, 0.02); // brazo con bastón
  limb(b, V(f * 0.5, by + 2.3, 0.45), V(f * 0.8, by + 2.55, 0.5), 0.025, "#2f3a2f", 0);
  void hb;
}
