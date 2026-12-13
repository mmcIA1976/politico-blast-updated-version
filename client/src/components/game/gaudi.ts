import * as THREE from "three";
import type { Builder } from "./monuments";

// Casas de Gaudí para las calles de Barcelona, en clave de cómic.
// s: lado de la calle (-1 o 1); la fachada queda en x = s * front, mirando a la calle.
// z0..z0+len: tramo de calle que ocupa el edificio.
type Rnd = () => number;
const ball = new THREE.IcosahedronGeometry(1, 1);
const cyl = (rt: number, rb: number, h: number, n = 10) => new THREE.CylinderGeometry(rt, rb, h, n);
const TRENCADIS = ["#3d8fd1", "#56b6a5", "#8fd0e8", "#9b7fd0", "#f29b4b", "#ffffff", "#4f9a6a", "#e86a8a"];

// ---------- Casa Batlló ----------
export function casaBatllo(b: Builder, rnd: Rnd, s: number, z0: number, len: number, front = 20) {
  const depth = 8;
  const h = 12.5;
  const zc = z0 + len / 2;
  const L = len - 0.3;
  const fx = s * front;
  const out = (d: number) => fx - s * d;
  const cx = s * (front + depth / 2);

  // Cuerpo con fondo azul verdoso y mosaico de trencadís salpicado
  b.box([depth, h, L], [cx, h / 2, zc], "#79b4c4", 0.14);
  for (let i = 0; i < 150; i++) {
    const y = 4 + rnd() * (h - 4.6);
    const z = z0 + 0.5 + rnd() * (len - 1);
    const k = 0.18 + rnd() * 0.22;
    b.box([0.05, k, k], [out(0.03), y, z], TRENCADIS[Math.floor(rnd() * TRENCADIS.length)], 0);
  }

  // Planta noble: gran ventanal oscuro con columnas en forma de hueso y labio de piedra ondulado
  b.box([0.12, 3.6, L - 0.8], [out(0.05), 1.9, zc], "#2b2438", 0.05);
  for (let z = z0 + 0.9; z < z0 + len - 0.6; z += 1.45) {
    b.shape(cyl(0.16, 0.26, 3.6), [out(0.35), 1.8, z], [1, 1, 1], "#efe6d2", 0.04);
    b.shape(ball, [out(0.35), 2.2, z], [0.24, 0.3, 0.24], "#efe6d2", 0.03); // nudo del hueso
  }
  for (let z = z0 + 0.2; z < z0 + len - 0.2; z += 0.6) {
    const y = 3.85 + Math.sin(z * 1.4) * 0.22;
    b.box([0.55, 0.42, 0.62], [out(0.25), y, z], "#efe6d2", 0.04);
  }

  // Balcones en forma de antifaz, con barandilla blanca
  for (let y = 5.6, f = 0; y < h - 1.6; y += 2.1, f++) {
    for (let z = z0 + 1.3 + (f % 2) * 0.5; z < z0 + len - 1; z += 2.3) {
      b.box([0.08, 1.3, 0.8], [out(0.02), y, z], "#2b3a55", 0); // ventana
      b.box([0.5, 0.42, 1.05], [out(0.3), y - 0.6, z], "#efe6d2", 0.04); // antifaz
      b.box([0.06, 0.14, 0.22], [out(0.56), y - 0.55, z - 0.24], "#2b2438", 0); // agujeros del antifaz
      b.box([0.06, 0.14, 0.22], [out(0.56), y - 0.55, z + 0.24], "#2b2438", 0);
    }
  }

  // Tejado: lomo de dragón con escamas de colores
  const scales = ["#3cb371", "#2f9a8a", "#3d8fd1", "#7a5fc4", "#e86a8a", "#f29b4b"];
  for (let i = 0, z = z0 + 0.4; z < z0 + len - 0.3; z += 0.75, i++) {
    const bump = Math.sin(((z - z0) / len) * Math.PI) * 1.1;
    b.shape(ball, [cx - s * 1.4, h + 0.55 + bump, z], [1.4, 0.75, 0.5], scales[Math.floor((i / (len / 0.75)) * scales.length) % scales.length], 0.06);
    b.shape(ball, [cx - s * 1.4, h + 1.1 + bump, z], [0.25, 0.35, 0.25], "#ffffff", 0.04); // cresta
  }
  // Torre con bulbo y cruz de cuatro brazos
  const tz = z0 + 1.2;
  b.shape(cyl(0.5, 0.6, 3), [cx - s * 2.6, h + 1.5, tz], [1, 1, 1], "#efe6d2", 0.06);
  b.shape(ball, [cx - s * 2.6, h + 3.3, tz], [0.65, 0.7, 0.65], "#e8c85a", 0.05);
  b.box([0.25, 1.1, 0.25], [cx - s * 2.6, h + 4.3, tz], "#e8c85a", 0.03);
  b.box([0.9, 0.22, 0.22], [cx - s * 2.6, h + 4.4, tz], "#e8c85a", 0.03);
  b.box([0.22, 0.22, 0.9], [cx - s * 2.6, h + 4.4, tz], "#e8c85a", 0.03);
}

// ---------- La Pedrera (Casa Milà) ----------
export function laPedrera(b: Builder, rnd: Rnd, s: number, z0: number, len: number, front = 20) {
  const depth = 9;
  const h = 11.5;
  const zc = z0 + len / 2;
  const L = len - 0.3;
  const fx = s * front;
  const out = (d: number) => fx - s * d;
  const cx = s * (front + depth / 2);
  const stone = "#ece1c8";
  const stoneDark = "#d6c7a6";

  b.box([depth, h, L], [cx, h / 2, zc], stoneDark, 0.14);
  // Fachada de piedra ondulada: franjas por planta que avanzan y retroceden
  for (let y = 0.9, f = 0; y < h; y += 2.2, f++) {
    for (let z = z0 + 0.25; z < z0 + len - 0.2; z += 0.5) {
      const wave = 0.35 + 0.3 * Math.sin(z * 0.7 + f * 1.3);
      b.box([0.5 + wave, 0.75, 0.52], [out(wave / 2), y + Math.sin(z * 0.5 + f) * 0.15, z], stone, 0);
    }
    // Ventanas oscuras entre franjas
    if (y + 1.1 < h - 0.4) for (let z = z0 + 1; z < z0 + len - 0.8; z += 1.8) b.box([0.08, 1.05, 1.1], [out(0.02), y + 1.1, z], "#2b2438", 0);
    // Balcones de hierro retorcido, como algas
    if (f > 0 && y + 1.1 < h - 0.4) {
      for (let z = z0 + 1; z < z0 + len - 0.8; z += 1.8) {
        b.box([0.05, 0.06, 1.2], [out(0.75), y + 0.95, z], "#3a3640", 0);
        for (let k = 0; k < 3; k++) {
          const g = new THREE.BoxGeometry(0.045, 0.45, 0.045).rotateX((rnd() - 0.5) * 1.1).rotateZ((rnd() - 0.5) * 0.5);
          b.shape(g, [out(0.75), y + 0.75, z - 0.35 + k * 0.35], [1, 1, 1], "#3a3640", 0);
        }
      }
    }
  }
  // Remate ondulado y chimeneas "guerreros" en la azotea
  for (let z = z0 + 0.25; z < z0 + len - 0.2; z += 0.5) b.box([depth, 0.6, 0.52], [cx, h + 0.2 + Math.sin(z * 0.55) * 0.35, z], stone, 0);
  b.box([depth + 0.1, 0.1, L], [cx, h - 0.05, zc], stone, 0.1);
  for (let i = 0; i < 6; i++) {
    const x = cx + s * (-2.6 + (i % 3) * 2.2);
    const z = z0 + 1.8 + Math.floor(i / 3) * (len - 3.6);
    b.shape(cyl(0.35, 0.55, 1.4, 8), [x, h + 1.2, z], [1, 1, 1], i % 2 ? "#ffffff" : stone, 0.05);
    b.shape(ball, [x, h + 2.15, z], [0.5, 0.45, 0.5], i % 2 ? "#3cb371" : "#efe6d2", 0.04);
    b.box([0.08, 0.2, 0.5], [x - s * 0.45, h + 2.1, z], "#2b2438", 0); // la "mirilla" del casco
  }
}

// ---------- Banco ondulado de trencadís (como los del Park Güell) ----------
export function trencadisBench(b: Builder, rnd: Rnd, x: number, z: number, len = 4) {
  for (let i = 0; i < len / 0.35; i++) {
    const zz = z - len / 2 + i * 0.35;
    const xx = x + Math.sin(i * 0.7) * 0.35;
    b.box([0.6, 0.5, 0.38], [xx, 0.25, zz], "#efe6d2", 0.03);
    b.box([0.62, 0.1, 0.4], [xx, 0.52, zz], TRENCADIS[Math.floor(rnd() * TRENCADIS.length)], 0);
    b.box([0.14, 0.45, 0.38], [xx + Math.sign(x) * 0.3, 0.7, zz], TRENCADIS[Math.floor(rnd() * TRENCADIS.length)], 0.02);
  }
}

// ---------- Quiosco de flores de la Rambla ----------
export function flowerStall(b: Builder, rnd: Rnd, x: number, z: number) {
  const s = Math.sign(x) || 1;
  b.box([2, 2.2, 3], [x, 1.1, z], "#2f6a4a", 0.06);
  b.box([2.6, 0.18, 3.6], [x, 2.35, z], "#1f4a34", 0.05);
  b.box([0.6, 0.12, 3.8], [x - s * 1.4, 2.15, z], "#e8392f", 0.04);
  // Cubos con flores en escalones hacia la acera
  const flowers = ["#ff4d6d", "#ffd34d", "#ff8a1a", "#ffffff", "#c06ad8", "#e8392f"];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 5; i++) {
      const fz = z - 1.2 + i * 0.6;
      const fx = x - s * (1.2 + row * 0.45);
      const fy = 0.35 + (1 - row) * 0.3;
      b.box([0.35, 0.35, 0.35], [fx, fy, fz], "#7a7f8f", 0.02);
      for (let k = 0; k < 4; k++) b.shape(ball, [fx + (rnd() - 0.5) * 0.3, fy + 0.3 + rnd() * 0.15, fz + (rnd() - 0.5) * 0.3], [0.11, 0.11, 0.11], flowers[Math.floor(rnd() * flowers.length)], 0.02);
      b.shape(ball, [fx, fy + 0.22, fz], [0.2, 0.12, 0.2], "#3a9a44", 0);
    }
  }
}

// ---------- Palmera ----------
const palmLeaf = (a: number) => new THREE.BoxGeometry(0.35, 0.06, 1.9).translate(0, 0, 0.95).rotateX(0.45).rotateY(a);
const LEAVES = Array.from({ length: 7 }, (_, i) => palmLeaf((i / 7) * Math.PI * 2));
export function palm(b: Builder, x: number, z: number, h = 5) {
  for (let y = 0; y < h; y += 0.5) b.box([0.32, 0.52, 0.32], [x + Math.sin(y * 0.3) * 0.2, y + 0.25, z], (y * 2) % 2 ? "#a87a4a" : "#8f6538", 0.03);
  LEAVES.forEach((g, i) => b.shape(g, [x + Math.sin(h * 0.3) * 0.2, h + 0.1, z], [1, 1, 1], i % 2 ? "#3a9a44" : "#2f8a3a", 0.03));
}
