import * as THREE from "three";
import type { Builder } from "./monuments";

// Sevilla en clave de cómic: Torre del Oro junto al Guadalquivir, Plaza de España,
// farolillos de Feria, azulejos y macetas en las fachadas y puesto de castañas.
type Rnd = () => number;
const ball = new THREE.IcosahedronGeometry(1, 1);
const cyl = (rt: number, rb: number, h: number, n = 12) => new THREE.CylinderGeometry(rt, rb, h, n);
const TILES = ["#2d5c9e", "#f2c14e", "#ffffff", "#3a8a5a", "#e8392f"];

// ---------- Torre del Oro y la orilla del Guadalquivir ----------
export function torreDelOro(b: Builder, rnd: Rnd, s: number, mid: number) {
  // Río al fondo, con muelle de piedra y palmeras en la orilla
  b.box([30, 0.06, 30], [s * 37, -0.02, mid], "#3f86c4");
  for (let i = 0; i < 30; i++) b.box([1 + rnd() * 1.5, 0.01, 0.12], [s * (24 + rnd() * 26), 0.02, mid - 14 + rnd() * 28], "#9fd3f5", 0);
  b.box([2, 0.5, 30], [s * 22.6, 0.15, mid], "#c9b48a", 0.04);
  b.box([7, 0.14, 30], [s * 17.4, 0.0, mid], "#e3b04b"); // paseo de albero
  // Barco turístico
  b.box([3, 0.9, 8], [s * 33, 0.45, mid + 6], "#ffffff", 0.05);
  b.box([2.4, 1, 4], [s * 33, 1.4, mid + 6], "#2d5c9e", 0.04);
  // La torre: tres cuerpos dodecagonales, el primero dorado con almenas
  const tx = s * 19.5;
  const tz = mid - 4;
  b.shape(cyl(3.1, 3.3, 8.5), [tx, 4.25, tz], [1, 1, 1], "#e9b949", 0.08);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.box([0.7, 0.9, 0.7], [tx + Math.cos(a) * 3.0, 8.95, tz + Math.sin(a) * 3.0], "#e9b949", 0.04);
    if (i % 2 === 0) b.box([0.12, 1.4, 0.6], [tx + Math.cos(a) * 3.25, 5.5, tz + Math.sin(a) * 3.25], "#4a2f25", 0); // ventanas
  }
  b.shape(cyl(2.0, 2.1, 3.4), [tx, 10.6, tz], [1, 1, 1], "#f2cf6a", 0.06);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.box([0.45, 0.6, 0.45], [tx + Math.cos(a) * 1.95, 12.6, tz + Math.sin(a) * 1.95], "#f2cf6a", 0.03);
  }
  b.shape(cyl(1.1, 1.2, 2.2), [tx, 13.6, tz], [1, 1, 1], "#f7dc8a", 0.05);
  b.shape(ball, [tx, 15.0, tz], [1.15, 0.9, 1.15], "#f2c14e", 0.05);
  b.box([0.08, 1, 0.08], [tx, 16.2, tz], "#6b5a3a", 0);
  // Palmeras del paseo
  for (const pz of [mid + 6, mid + 12]) {
    const px = s * 17;
    for (let y = 0; y < 5; y += 0.5) b.box([0.32, 0.52, 0.32], [px + Math.sin(y * 0.3) * 0.2, y + 0.25, pz], (y * 2) % 2 ? "#a87a4a" : "#8f6538", 0.03);
    for (let k = 0; k < 7; k++) {
      const g = new THREE.BoxGeometry(0.35, 0.06, 1.9).translate(0, 0, 0.95).rotateX(0.45).rotateY((k / 7) * Math.PI * 2);
      b.shape(g, [px + 0.2, 5.1, pz], [1, 1, 1], k % 2 ? "#3a9a44" : "#2f8a3a", 0.03);
    }
  }
}

// ---------- Plaza de España ----------
// Semicírculo de ladrillo con galería, torres en los extremos, canal con puentes y bancos de azulejos
export function plazaEspana(b: Builder, rnd: Rnd, s: number, mid: number) {
  const cx = s * 22;
  const R = 15;
  // Suelo de la plaza
  b.box([34, 0.1, 30], [s * 30, -0.02, mid], "#e8c79a");
  for (let gz = mid - 14; gz < mid + 15; gz += 2) b.box([33, 0.01, 0.06], [s * 30, 0.035, gz], "#c9a57a", 0);
  // Edificio en semicírculo (de -80º a 80º visto desde la calle) con arcos y torres
  const N = 18;
  for (let i = 0; i <= N; i++) {
    const a = -1.35 + (i / N) * 2.7;
    const x = cx + s * Math.cos(a) * R;
    const z = mid + Math.sin(a) * R;
    const seg = new THREE.BoxGeometry(2.2, 6.5, 2.8).rotateY(-s * a);
    b.shape(seg, [x, 3.25, z], [1, 1, 1], "#c8603a", 0.05);
    const arch = new THREE.BoxGeometry(0.2, 2.2, 1.3).rotateY(-s * a);
    b.shape(arch, [x - s * Math.cos(a) * 1.15, 1.2, z - Math.sin(a) * 1.15], [1, 1, 1], "#3a2a22", 0);
    const top = new THREE.BoxGeometry(2.5, 0.4, 3.1).rotateY(-s * a);
    b.shape(top, [x, 6.7, z], [1, 1, 1], "#f2e6d0", 0.03);
  }
  for (const d of [-1, 1]) {
    const a = 1.42 * d;
    const x = cx + s * Math.cos(a) * R;
    const z = mid + Math.sin(a) * R;
    b.box([3, 13, 3], [x, 6.5, z], "#c8603a", 0.08);
    b.box([3.4, 0.5, 3.4], [x, 13.2, z], "#f2e6d0", 0.05);
    b.box([2.2, 2.4, 2.2], [x, 14.6, z], "#c8603a", 0.06);
    b.shape(new THREE.ConeGeometry(1.4, 2.4, 4).rotateY(Math.PI / 4), [x, 17, z], [1, 1, 1], "#2d5c9e", 0.05);
  }
  // Canal en semicírculo con agua y puentes de cerámica
  for (let i = 0; i < 26; i++) {
    const a = -1.3 + (i / 25) * 2.6;
    const r = R - 4.2;
    const x = cx + s * Math.cos(a) * r;
    const z = mid + Math.sin(a) * r;
    const g = new THREE.BoxGeometry(1.6, 0.08, 1.2).rotateY(-s * a);
    b.shape(g, [x, 0.02, z], [1, 1, 1], "#3f9ad4", 0);
    const rim = new THREE.BoxGeometry(0.3, 0.35, 1.25).rotateY(-s * a);
    b.shape(rim, [x - s * Math.cos(a) * 0.95, 0.17, z - Math.sin(a) * 0.95], [1, 1, 1], "#f2e6d0", 0.02);
  }
  for (const a of [-0.7, 0, 0.7]) {
    const r = R - 4.2;
    const x = cx + s * Math.cos(a) * r;
    const z = mid + Math.sin(a) * r;
    const deck = new THREE.BoxGeometry(2.4, 0.3, 1.8).rotateY(-s * a);
    b.shape(deck, [x, 0.55, z], [1, 1, 1], "#f2e6d0", 0.04);
    for (const d of [-0.8, 0.8]) {
      const rail = new THREE.BoxGeometry(2.4, 0.5, 0.15).rotateY(-s * a);
      b.shape(rail, [x - Math.sin(a) * d * s * 0, 0.95, z + d], [1, 1, 1], TILES[(Math.round(a * 10) + 10) % TILES.length], 0.02);
    }
  }
  // Bancos de azulejos de las provincias junto al canal
  for (let i = 0; i < 9; i++) {
    const a = -1.2 + (i / 8) * 2.4;
    const r = R - 1.6;
    const x = cx + s * Math.cos(a) * r;
    const z = mid + Math.sin(a) * r;
    const back = new THREE.BoxGeometry(0.25, 1.0, 1.4).rotateY(-s * a);
    b.shape(back, [x, 0.5, z], [1, 1, 1], TILES[i % TILES.length], 0.03);
    const seat = new THREE.BoxGeometry(0.6, 0.15, 1.4).rotateY(-s * a);
    b.shape(seat, [x - s * Math.cos(a) * 0.4, 0.4, z - Math.sin(a) * 0.4], [1, 1, 1], "#f2e6d0", 0.02);
  }
  // Fuente central
  b.shape(cyl(1.8, 2, 0.6, 16), [cx + s * 1, 0.3, mid], [1, 1, 1], "#f2e6d0", 0.04);
  b.shape(cyl(1.5, 1.5, 0.2, 16), [cx + s * 1, 0.62, mid], [1, 1, 1], "#3f9ad4", 0);
  b.shape(cyl(0.2, 0.3, 2, 8), [cx + s * 1, 1.6, mid], [1, 1, 1], "#f2e6d0", 0.03);
}

// ---------- Farolillos de Feria colgados de lado a lado de la calle ----------
const LANTERN = new THREE.SphereGeometry(0.32, 10, 8);
export function farolillos(b: Builder, rnd: Rnd, z: number, half = 19.5, lit = false) {
  const n = 22;
  const colors = ["#e8392f", "#3cb371", "#ffffff", "#ffd34d", "#e8392f", "#2d9e5a"];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = -half + t * half * 2;
    const y = 6.6 - Math.sin(t * Math.PI) * 1.2;
    const c = colors[Math.floor(rnd() * colors.length)];
    if (lit && b.glow) {
      // Encendidos: el papel brilla con su color, algo más cálido
      b.glow!(LANTERN, [x, y - 0.35, z], [1, 1.25, 1], new THREE.Color(c).lerp(new THREE.Color("#ffd27a"), 0.12).getStyle());
    } else b.shape(LANTERN, [x, y - 0.35, z], [1, 1.25, 1], c, 0.05);
    b.box([0.42, 0.06, 0.42], [x, y - 0.02, z], "#3a3a48", 0);
    // Lunares blancos en los farolillos de color
    if (c !== "#ffffff") for (const [dx, dy] of [[0.18, -0.25], [-0.15, -0.45], [0.05, -0.62]]) b.box([0.05, 0.08, 0.1], [x + dx, y + dy, z - 0.3], "#ffffff", 0);
  }
  for (let i = 0; i < n * 2; i++) {
    const t0 = i / (n * 2);
    const t1 = (i + 1) / (n * 2);
    const x0 = -half + t0 * half * 2, x1 = -half + t1 * half * 2;
    const y0 = 6.6 - Math.sin(t0 * Math.PI) * 1.2, y1 = 6.6 - Math.sin(t1 * Math.PI) * 1.2;
    const g = new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), 0.03, 0.03).rotateZ(Math.atan2(y1 - y0, x1 - x0));
    b.shape(g, [(x0 + x1) / 2, (y0 + y1) / 2, z], [1, 1, 1], "#3a3a48", 0);
  }
}

// ---------- Puesto de castañas asadas ----------
export function castanera(b: Builder, x: number, z: number) {
  const s = Math.sign(x) || 1;
  b.box([1.4, 0.9, 0.9], [x, 0.45, z], "#6b4430", 0.05);
  b.box([1.6, 0.12, 1.1], [x, 0.95, z], "#3a3a48", 0.03);
  b.shape(cyl(0.45, 0.45, 0.35, 14), [x, 1.2, z], [1, 1, 1], "#2a2a30", 0.04);
  for (let i = 0; i < 8; i++) b.shape(ball, [x + Math.cos(i) * 0.25, 1.42, z + Math.sin(i) * 0.25], [0.1, 0.07, 0.1], "#7a3e1c", 0);
  b.box([0.12, 1.6, 0.12], [x + s * 0.55, 1.9, z - 0.3], "#3a3a48", 0.02); // chimenea
  b.box([1.6, 0.1, 1.3], [x, 2.8, z], "#c4362f", 0.04); // tejadillo
  // La castañera
  b.shape(ball, [x - s * 0.95, 0.95, z], [0.32, 0.5, 0.3], "#7a2f3a", 0.04);
  b.shape(ball, [x - s * 0.95, 1.65, z], [0.2, 0.2, 0.2], "#e0a77a", 0.04);
  b.shape(ball, [x - s * 0.95, 1.74, z], [0.22, 0.13, 0.22], "#3a2e28", 0);
}

// ---------- Zócalo de azulejos y macetas azules en una fachada (calle andaluza) ----------
export function andaluzFacade(b: Builder, rnd: Rnd, fx: number, z0: number, len: number) {
  const s = Math.sign(fx);
  const out = (d: number) => fx - s * d;
  // Zócalo de azulejo a cuadros
  for (let z = z0 + 0.3; z < z0 + len - 0.3; z += 0.5) {
    for (let y = 0.25; y < 1.1; y += 0.5) b.box([0.05, 0.46, 0.46], [out(0.03), y, z], TILES[(Math.floor(z * 2) + Math.floor(y * 2)) % 3 === 0 ? 0 : (Math.floor(z * 2) + Math.floor(y * 2)) % 3 === 1 ? 1 : 2], 0);
  }
  // Macetas azules colgadas con geranios
  for (let z = z0 + 1.1; z < z0 + len - 0.8; z += 1.3) {
    if (rnd() < 0.35) continue;
    b.box([0.22, 0.26, 0.3], [out(0.15), 1.75, z], "#2d5c9e", 0.02);
    b.shape(ball, [out(0.2), 2.0, z], [0.2, 0.14, 0.2], "#3a8a44", 0);
    b.shape(ball, [out(0.28), 2.08, z], [0.1, 0.1, 0.1], rnd() < 0.6 ? "#e8392f" : "#ff7ad9", 0);
  }
}
