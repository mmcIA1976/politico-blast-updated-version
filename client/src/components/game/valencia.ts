import * as THREE from "three";
import type { Builder } from "./monuments";

// Piezas de Valencia en clave de cómic: falla gigante, Ciudad de las Artes y las Ciencias,
// banderines de Fallas, picnics en el césped y el muro de piedra del antiguo cauce.
type Rnd = () => number;
const ball = new THREE.IcosahedronGeometry(1, 2);
const half = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const cyl = (rt: number, rb: number, h: number, n = 16) => new THREE.CylinderGeometry(rt, rb, h, n);
const tri = new THREE.ConeGeometry(0.22, 0.4, 3).rotateX(Math.PI).rotateY(Math.PI / 6);
const SKIN = ["#f1c7a5", "#e0a77a", "#c68b5e", "#8d5a3b"];
const SHIRT = ["#e8392f", "#2d5c9e", "#ffd34d", "#3cb371", "#ff7ad9", "#ffffff", "#ff8a1a"];

// ---------- Falla gigante: un murciélago (el "rat penat" valenciano) cocinando una paella ----------
export function falla(b: Builder, rnd: Rnd, x: number, z: number, s: number) {
  // Peana escalonada con franjas
  b.shape(cyl(3.6, 3.9, 0.8, 12), [x, 0.4, z], [1, 1, 1], "#2d5c9e", 0.04);
  b.shape(cyl(3.1, 3.4, 0.9, 12), [x, 1.25, z], [1, 1, 1], "#ffd34d", 0.04);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.box([0.5, 0.5, 0.06], [x + Math.cos(a) * 3.35, 1.25, z + Math.sin(a) * 3.35], i % 2 ? "#e8392f" : "#ffffff", 0);
  }
  const by = 1.7;
  // Paella gigante delante (hacia la calle)
  const px = x - s * 1.6;
  b.shape(cyl(2.0, 1.8, 0.35, 24), [px, by + 0.6, z], [1, 1, 1], "#3a3a48", 0.05);
  b.shape(cyl(1.85, 1.85, 0.1, 24), [px, by + 0.8, z], [1, 1, 1], "#f2b630", 0);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 1.6;
    const c = i % 3 === 0 ? "#e8392f" : i % 3 === 1 ? "#3cb371" : "#ffe9b0";
    b.box([0.35, 0.08, 0.12], [px + Math.cos(a) * r, by + 0.88, z + Math.sin(a) * r], c, 0);
  }
  for (const d of [-1, 1]) b.box([0.5, 0.12, 0.3], [px, by + 0.7, z + d * 2.15], "#3a3a48", 0.03);
  // Cuerpo del murciélago
  const bx = x + s * 0.6;
  b.shape(ball, [bx, by + 3.2, z], [1.7, 2.1, 1.5], "#5a3a8a", 0.06);
  b.shape(ball, [bx - s * 0.6, by + 2.9, z], [0.9, 1.3, 1.1], "#c9a6e8", 0); // barriga
  b.shape(ball, [bx, by + 5.6, z], [1.35, 1.25, 1.3], "#5a3a8a", 0.06); // cabeza
  for (const d of [-1, 1]) {
    b.shape(new THREE.ConeGeometry(0.45, 1.2, 4), [bx, by + 6.9, z + d * 0.75], [1, 1, 1], "#5a3a8a", 0.04); // orejas
    b.shape(ball, [bx - s * 1.05, by + 5.8, z + d * 0.45], [0.34, 0.42, 0.34], "#ffffff", 0.03); // ojos
    b.shape(ball, [bx - s * 1.3, by + 5.8, z + d * 0.42], [0.14, 0.2, 0.14], "#1e1b22", 0);
    // Alas abiertas en abanico
    for (let k = 0; k < 4; k++) {
      const w = new THREE.BoxGeometry(0.12, 0.5, 2.4).rotateX(d * (0.35 + k * 0.32));
      b.shape(w, [bx + s * 0.2, by + 3.8 + k * 0.35, z + d * (2.1 + k * 0.2)], [1, 1, 1], k % 2 ? "#3e2862" : "#5a3a8a", 0.03);
    }
  }
  b.box([0.12, 0.18, 1.0], [bx - s * 1.33, by + 5.15, z], "#e8392f", 0); // sonrisa
  for (const d of [-1, 1]) b.shape(new THREE.ConeGeometry(0.1, 0.25, 4).rotateX(Math.PI), [bx - s * 1.3, by + 4.95, z + d * 0.3], [1, 1, 1], "#ffffff", 0);
  // Gorro de cocinero
  b.shape(cyl(0.8, 0.8, 0.9), [bx, by + 7.1, z], [1, 1, 1], "#ffffff", 0.04);
  b.shape(ball, [bx, by + 7.8, z], [1.2, 0.7, 1.2], "#ffffff", 0.05);
  // Brazo con el cucharón metido en la paella
  const arm = new THREE.CylinderGeometry(0.22, 0.22, 2.6, 8).rotateZ(s * 0.9);
  b.shape(arm, [bx - s * 1.5, by + 3.6, z + 0.9], [1, 1, 1], "#5a3a8a", 0.04);
  const spoon = new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6).rotateZ(s * 0.5);
  b.shape(spoon, [px + s * 0.4, by + 2.2, z + 0.9], [1, 1, 1], "#a86b3c", 0.03);
  // Ninots pequeños alrededor: naranjas con cara
  for (const [dx, dz] of [[-2.6, -2.2], [-2.8, 2.0], [2.4, -2.6], [2.6, 2.4]] as const) {
    const ox = x + s * dx;
    const oz = z + dz;
    b.shape(ball, [ox, by + 0.6, oz], [0.65, 0.6, 0.65], "#ff8a1a", 0.05);
    b.shape(new THREE.ConeGeometry(0.18, 0.35, 4), [ox, by + 1.25, oz], [1, 1, 1], "#3cb371", 0.03);
    for (const d of [-1, 1]) b.shape(ball, [ox - s * 0.55, by + 0.75, oz + d * 0.2], [0.08, 0.11, 0.08], "#1e1b22", 0);
  }
}

// ---------- Ciudad de las Artes y las Ciencias ----------
// s: lado; mid: centro del tramo. Ocupa el césped de ese lado y más allá, sobre una lámina de agua.
export function artesCiencias(b: Builder, s: number, mid: number) {
  // Lámina de agua azul con borde
  b.box([32, 0.08, 26], [s * 32, 0.0, mid], "#3fa3df");
  b.box([32.6, 0.2, 0.5], [s * 32, 0.05, mid - 13.1], "#f2f2ee", 0.03);
  b.box([32.6, 0.2, 0.5], [s * 32, 0.05, mid + 13.1], "#f2f2ee", 0.03);
  b.box([0.5, 0.2, 26.6], [s * 16.1, 0.05, mid], "#f2f2ee", 0.03);
  // L'Hemisfèric: el "ojo" blanco con el párpado de costillas y la pupila
  const hx = s * 22;
  const hz = mid - 6;
  b.shape(half, [hx, 0, hz], [5.2, 2.6, 3.2], "#f4f4f0", 0.05);
  b.shape(half, [hx, 0.02, hz], [3.6, 2.2, 2.2], "#2f5a8a", 0); // cristal
  b.shape(ball, [hx, 1.2, hz], [1.2, 1.2, 1.2], "#7fc3ea", 0.04); // pupila
  for (let i = -4; i <= 4; i++) b.box([0.18, 0.14, 6.2], [hx + i * 1.1, Math.max(0.3, 2.6 * Math.sqrt(Math.max(0, 1 - ((i * 1.1) / 5.2) ** 2))), hz], "#ffffff", 0.02);
  // Reflejo en el agua (el ojo "completo")
  b.shape(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), [hx, 0.06, hz], [5.0, 1.2, 3.0], "#9fd3f5", 0);
  // Palau de les Arts: dos conchas blancas a los lados, cuerpo de mosaico y la gran pluma curva
  const ax = s * 31;
  const az = mid + 5;
  b.shape(ball, [ax, 2.6, az], [2.6, 3.2, 5.2], "#3d8fd1", 0.05); // cuerpo de trencadís azul
  for (const d of [-1, 1]) b.shape(half, [ax + d * 1.6, 0, az], [1.6, 5.2, 6.2], "#ffffff", 0.05); // conchas
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const y = 5.6 + Math.sin(t * Math.PI * 0.9) * 3.2;
    b.box([0.9, 0.4, 1.4], [ax, y, az - 7 + t * 14], "#ffffff", 0.04);
  }
  // Museu de les Ciències: costillas blancas en fila
  const mx = s * 40;
  for (let z = mid - 11; z <= mid + 11; z += 1.6) {
    b.box([0.6, 7, 0.5], [mx - s * 3, 3.5, z], "#ffffff", 0.04);
    b.box([0.5, 5, 0.5], [mx + s * 3, 2.5, z], "#ffffff", 0.04);
  }
  b.box([6.4, 0.4, 23], [mx, 6.8, mid], "#cfe8f5", 0.05);
  b.box([5.6, 6, 22], [mx, 3, mid], "#9fc9e0", 0.05);
}

// ---------- Banderines de Fallas cruzando el paseo entre dos farolas ----------
export function banderines(b: Builder, z: number, half = 13.7) {
  const colors = ["#e8392f", "#ffd34d", "#2d5c9e", "#3cb371", "#ff7ad9", "#ffffff", "#ff8a1a"];
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = -half + t * half * 2;
    const y = 4.4 - Math.sin(t * Math.PI) * 1.1;
    if (i < n) {
      const x2 = -half + ((i + 1) / n) * half * 2;
      const y2 = 4.4 - Math.sin(((i + 1) / n) * Math.PI) * 1.1;
      const len = Math.hypot(x2 - x, y2 - y);
      const g = new THREE.BoxGeometry(len, 0.03, 0.03).rotateZ(Math.atan2(y2 - y, x2 - x));
      b.shape(g, [(x + x2) / 2, (y + y2) / 2, z], [1, 1, 1], "#3a3a48", 0);
      b.shape(tri, [(x + x2) / 2, (y + y2) / 2 - 0.22, z], [1, 1, 1], colors[i % colors.length], 0.03);
    }
  }
}

// ---------- Familia de picnic sobre una manta ----------
export function picnic(b: Builder, rnd: Rnd, x: number, z: number) {
  b.box([2.2, 0.04, 1.7], [x, 0.03, z], "#e8392f", 0.02);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) if ((i + k) % 2) b.box([0.55, 0.045, 0.56], [x - 0.82 + i * 0.55, 0.035, z - 0.56 + k * 0.56], "#ffffff", 0);
  b.box([0.5, 0.35, 0.35], [x + 0.6, 0.22, z + 0.4], "#c8955a", 0.03); // cesta
  b.shape(ball, [x - 0.2, 0.12, z], [0.22, 0.1, 0.22], "#ff8a1a", 0.02); // naranjas
  b.shape(ball, [x - 0.45, 0.12, z + 0.15], [0.2, 0.1, 0.2], "#ff8a1a", 0.02);
  // Personas sentadas
  const spots: [number, number][] = [[-0.7, -0.55], [0.5, -0.6], [-0.1, 0.7]];
  spots.forEach(([dx, dz], i) => {
    if (i === 2 && rnd() < 0.4) return;
    const px = x + dx;
    const pz = z + dz;
    const shirt = SHIRT[Math.floor(rnd() * SHIRT.length)];
    b.shape(ball, [px, 0.45, pz], [0.28, 0.38, 0.24], shirt, 0.04);
    b.shape(ball, [px, 0.98, pz], [0.2, 0.2, 0.2], SKIN[Math.floor(rnd() * SKIN.length)], 0.04);
    b.shape(ball, [px, 1.07, pz], [0.21, 0.12, 0.21], rnd() < 0.5 ? "#3a2e28" : "#c9a25b", 0);
    b.box([0.42, 0.14, 0.5], [px, 0.12, pz + (dz < 0 ? 0.3 : -0.3)], "#3a4a6b", 0.02); // piernas
  });
}

// ---------- Muro de piedra del antiguo cauce del Turia, con barandilla arriba ----------
export const TURIA_WALL_H = 3.2;
export function turiaWall(b: Builder, x: number, z0: number, z1: number) {
  const L = z1 - z0;
  const zc = (z0 + z1) / 2;
  const s = Math.sign(x);
  b.box([1.2, TURIA_WALL_H, L], [x + s * 0.4, TURIA_WALL_H / 2, zc], "#d2bf98", 0.05);
  // Hiladas de sillares
  for (let y = 0.8; y < TURIA_WALL_H; y += 0.8) b.box([0.05, 0.06, L], [x - s * 0.21, y, zc], "#b8a37c", 0);
  for (let z = z0 + 0.6; z < z1; z += 1.8) b.box([0.05, TURIA_WALL_H - 0.2, 0.06], [x - s * 0.21, TURIA_WALL_H / 2, z], "#b8a37c", 0);
  // Remate y balaustrada
  b.box([1.5, 0.25, L], [x + s * 0.4, TURIA_WALL_H + 0.12, zc], "#e8dcc4", 0.04);
  for (let z = z0 + 0.4; z < z1; z += 0.7) b.box([0.16, 0.6, 0.16], [x, TURIA_WALL_H + 0.55, z], "#e8dcc4", 0.02);
  b.box([0.3, 0.14, L], [x, TURIA_WALL_H + 0.9, zc], "#f2e6d0", 0.03);
  // Arriba, la acera de la calle
  b.box([2.4, 0.12, L], [x + s * 1.8, TURIA_WALL_H, zc], "#d9cfb8");
}
