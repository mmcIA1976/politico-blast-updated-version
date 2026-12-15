import * as THREE from "three";
import type { Builder } from "./monuments";

// Madrid, parque del Retiro: Palacio de Cristal, fuente del Ángel Caído, parterres de boj
// a la francesa, bancos de forja y farolas fernandinas. Todo en piezas de cómic con contorno.

const ball = new THREE.SphereGeometry(1, 12, 10);
const cyl = (seg = 12) => new THREE.CylinderGeometry(1, 1, 1, seg);
const CYL8 = cyl(8);
const CYL16 = cyl(16);
const halfCyl = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2); // bóveda a lo largo de z
const dome = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const cone = new THREE.ConeGeometry(1, 1, 10);
const rotBox = (a: number) => new THREE.BoxGeometry(1, 1, 1).rotateY(a);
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
  for (const sgn of [-1, 1]) b.shape(rotBox(sgn * a), [x, 0.22, z], [0.26, 0.36, len], box, 0.04);
  // Flores en los cuatro triángulos
  let n = 0;
  for (const [dx, dz] of [[0, -1.9], [0, 1.9], [-1.1, 0], [1.1, 0]] as const)
    for (let k = 0; k < 4; k++) {
      const fx = x + dx + ((k % 2) - 0.5) * (dx ? 0.3 : 0.7);
      const fz = z + dz + (Math.floor(k / 2) - 0.5) * (dz ? 0.3 : 0.7);
      b.shape(ball, [fx, 0.3, fz], [0.2, 0.2, 0.2], flowers[n++ % flowers.length], 0.02);
    }
  // Tejo podado en cono en el centro y bolas en las esquinas
  b.shape(cone, [x, 0.95, z], [0.55, 1.6, 0.55], "#2a6a35", 0.05);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.shape(ball, [x + dx * (W / 2), 0.6, z + dz * (L / 2)], [0.34, 0.34, 0.34], "#3a8a44", 0.04);
}

// ---------- Palacio de Cristal con su estanque (side: lado del paseo; mid: centro en z) ----------
export function palacioCristal(b: Builder, s: number, mid: number) {
  const X = (d: number) => s * d; // distancia al eje del paseo
  // Estanque delante, con borde de piedra y escalinata que baja al agua
  b.box([4.2, 0.06, 22], [X(16), -0.02, mid], "#3f86b8");
  for (const dz of [-11.2, 11.2]) b.box([4.6, 0.35, 0.4], [X(16), 0.12, mid + dz], "#d9cdb3", 0.03);
  b.box([0.4, 0.35, 22.8], [X(13.9), 0.12, mid], "#d9cdb3", 0.03);
  for (let i = 0; i < 4; i++) b.box([0.6, 0.25 + i * 0.25, 7], [X(17.4 + i * 0.6), 0.12 + i * 0.12, mid], i % 2 ? "#e8dcc4" : "#d9cdb3", 0.03);
  // Cipreses de los pantanos dentro del agua
  for (const dz of [-8, 7.5]) {
    b.shape(CYL8, [X(15.6), 1.4, mid + dz], [0.28, 2.8, 0.28], "#6b4430", 0.04);
    b.shape(cone, [X(15.6), 3.8, mid + dz], [1.3, 3.4, 1.3], "#4f7a3a", 0.06);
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
export function angelCaido(b: Builder, s: number, mid: number) {
  const x = s * 20;
  const bronze = "#3f4b40";
  const stone = "#d8cdb5";
  // Glorieta de arena con bordillo y parterres alrededor
  b.shape(CYL16, [x, 0.02, mid], [9, 0.06, 9], "#ead9b2");
  b.shape(CYL16, [x, 0.05, mid], [9.2, 0.1, 9.2], "#cdbb98", 0.02);
  // Pilón octogonal con agua
  b.shape(CYL8, [x, 0.4, mid], [4.4, 0.8, 4.4], stone, 0.06);
  b.shape(CYL8, [x, 0.72, mid], [4.0, 0.2, 4.0], "#4a9ad0");
  // Pedestal en tres cuerpos con figuras y caños
  b.shape(CYL8, [x, 1.4, mid], [2.1, 1.6, 2.1], stone, 0.06);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const fx = x + Math.cos(a) * 2.1;
    const fz = mid + Math.sin(a) * 2.1;
    if (k % 2 === 0) {
      // Figuras de bronce sentadas en el borde (diablillos con peces)
      b.shape(ball, [fx, 2.45, fz], [0.38, 0.5, 0.38], bronze, 0.04);
      b.shape(ball, [fx, 3.05, fz], [0.22, 0.22, 0.22], bronze, 0.03);
    } else {
      // Chorro de agua cayendo al pilón
      b.shape(cone, [x + Math.cos(a) * 2.9, 1.5, mid + Math.sin(a) * 2.9], [0.12, 1.1, 0.12], "#cfe9fb", 0);
    }
  }
  b.shape(CYL8, [x, 3.4, mid], [1.4, 2.4, 1.4], "#e4dac4", 0.05);
  b.shape(CYL16, [x, 5.0, mid], [1.0, 0.8, 1.0], stone, 0.04);
  // El ángel cayendo: cuerpo inclinado, alas abiertas y la serpiente enroscada
  b.shape(ball, [x, 6.1, mid], [0.55, 0.85, 0.45], bronze, 0.05);
  b.shape(ball, [x - s * 0.25, 7.05, mid], [0.3, 0.3, 0.3], bronze, 0.04);
  b.shape(ball, [x + s * 0.5, 6.4, mid + 0.4], [0.18, 0.55, 0.18], bronze, 0.03); // brazo alzado
  for (const dz of [-1, 1]) b.shape(rotBox(dz * 0.5), [x + s * 0.2, 6.9, mid + dz * 1.0], [0.12, 1.3, 1.6], bronze, 0.04);
  b.shape(new THREE.TorusGeometry(0.55, 0.12, 6, 14), [x, 5.7, mid], [1, 1, 1], "#2f5a3a", 0.03);
}
