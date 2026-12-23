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
// Fachada de trencadís azul verdoso salpicada de discos de cerámica, planta noble de piedra
// con ventanales ondulados y columnas en forma de hueso, balcones en forma de antifaz con los
// ojos huecos, ventanas ovaladas y el tejado de lomo de dragón con escamas de colores y la
// torre con el bulbo y la cruz de cuatro brazos.
const mask = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(-0.6, 0.1);
  sh.bezierCurveTo(-0.62, 0.42, -0.3, 0.5, 0, 0.36);
  sh.bezierCurveTo(0.3, 0.5, 0.62, 0.42, 0.6, 0.1);
  sh.bezierCurveTo(0.58, -0.25, 0.25, -0.4, 0, -0.22);
  sh.bezierCurveTo(-0.25, -0.4, -0.58, -0.25, -0.6, 0.1);
  for (const sx of [-1, 1]) {
    const h = new THREE.Path();
    h.absellipse(sx * 0.27, 0.08, 0.15, 0.11, 0, Math.PI * 2, false, 0);
    sh.holes.push(h);
  }
  return new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 });
})();
const disc = new THREE.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2);
const UNIT = new THREE.BoxGeometry(1, 1, 1);
const CONE = new THREE.CylinderGeometry(0.45, 1, 1, 8);
// Pie de la fachada: la acera se oscurece al acercarse
export function footShade(b: Builder, s: number, front: number, z0: number, len: number, k: number) {
  const fx = s * front;
  const q = (d0: number, d1: number, k0: number, k1: number) => b.shade?.([[fx - s * d0, 0.014, z0], [fx - s * d0, 0.014, z0 + len], [fx - s * d1, 0.014, z0 + len], [fx - s * d1, 0.014, z0]], [k0 * k, k0 * k, k1 * k, k1 * k]);
  q(0, 0.9, 0.6, 0.32);
  q(0.9, 2.6, 0.32, 0);
}

export function casaBatllo(b: Builder, rnd: Rnd, s: number, z0: number, len: number, shadow = false, front = 20) {
  const depth = 8;
  const h = 12.5;
  const zc = z0 + len / 2;
  const L = len - 0.3;
  const fx = s * front;
  const out = (d: number) => fx - s * d;
  const cx = s * (front + depth / 2);
  const sand = "#d9c6a0";
  const bone = "#f0e8d6";

  if (shadow) footShade(b, s, front, z0, len, 1);
  // Cuerpo con fondo claro y trencadís: más azul arriba, más verde abajo, con toques ocre
  b.box([depth, h, L], [cx, h / 2, zc], "#a9cfd6", 0.14);
  const blues = ["#3d8fd1", "#5aa6dc", "#8fd0e8", "#2f6fb0"];
  const greens = ["#56b6a5", "#4f9a6a", "#8fd0b8"];
  for (let i = 0; i < 320; i++) {
    const y = 4.4 + rnd() * (h - 4.8);
    const z = z0 + 0.4 + rnd() * (len - 0.8);
    const k = 0.1 + rnd() * 0.16;
    const up = (y - 4.4) / (h - 4.8);
    const pal = rnd() < 0.08 ? ["#f29b4b", "#e86a8a", "#ffffff"] : rnd() < up ? blues : greens;
    b.box([0.04, k, k * (0.7 + rnd() * 0.6)], [out(0.02), y, z], pal[Math.floor(rnd() * pal.length)], 0);
  }
  for (let i = 0; i < 26; i++) {
    const y = 4.8 + rnd() * (h - 5.4);
    const z = z0 + 0.6 + rnd() * (len - 1.2);
    const r = 0.16 + rnd() * 0.12;
    b.shape(disc, [out(0.04), y, z], [0.04, r, r], ["#f29b4b", "#e86a8a", "#3cb371", "#f2c14e"][i % 4], 0.01);
  }

  // Planta noble de piedra: cuerpo ondulado, ventanales oscuros y columnas de hueso
  b.box([0.9, 4.3, L - 0.2], [out(0.4), 2.15, zc], sand, 0.06);
  for (let z = z0 + 0.4; z < z0 + len - 0.3; z += 0.45) {
    const y = 4.25 + Math.sin(z * 1.25) * 0.3;
    b.shape(lumpG, [out(0.85), y, z], [0.35, 0.3, 0.3], sand, 0.02);
  }
  const bays = Math.max(3, Math.round(L / 1.6));
  for (let i = 0; i < bays; i++) {
    const z = z0 + 0.15 + (i + 0.5) * (L / bays);
    const w = (L / bays) * 0.72;
    b.box([0.12, 2.6, w], [out(0.88), 2.3, z], "#2b2438", 0.03);
    b.shape(disc, [out(0.9), 3.6, z], [0.12, w / 2, w / 2 * 0.55], "#2b2438", 0); // dintel ondulado
    for (let k = 0; k < 3; k++) b.box([0.06, 0.35, w * 0.25], [out(0.95), 3.35, z + (k - 1) * w * 0.3], ["#f2c14e", "#e86a8a", "#56b6a5"][(i + k) % 3], 0); // vidrieras
  }
  for (let i = 0; i <= bays; i++) {
    const z = z0 + 0.15 + i * (L / bays);
    b.shape(cyl(0.13, 0.22, 3.4), [out(1.0), 1.95, z], [1, 1, 1], bone, 0.03);
    b.shape(ball, [out(1.0), 2.4, z], [0.2, 0.26, 0.2], bone, 0.02);
    b.shape(ball, [out(1.0), 3.6, z], [0.24, 0.2, 0.24], bone, 0.02);
  }

  // Ventanas ovaladas con balcón de antifaz blanco (ojos huecos)
  for (let y = 5.8, f = 0; y < h - 1.5; y += 2.0, f++) {
    for (let z = z0 + 1.2 + (f % 2) * 0.55; z < z0 + len - 1; z += 2.2) {
      b.shape(disc, [out(0.02), y + 0.15, z], [0.08, 0.72, 0.48], "#2b3a55", 0.02);
      const mg = mask.clone().rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2);
      b.shape(mg, [out(0.34), y - 0.52, z], [1, 1, 1], bone, 0.03);
      b.box([0.38, 0.06, 0.95], [out(0.22), y - 0.78, z], bone, 0.02); // suelo del balcón
    }
  }

  // Tejado: lomo de dragón con escamas que pasan del verde al azul, morado y rosa
  const scales = ["#3cb371", "#2f9a8a", "#3d8fd1", "#4f6fc4", "#7a5fc4", "#c46aa8", "#e86a8a"];
  const rows = Math.floor((len - 0.6) / 0.55);
  for (let i = 0; i < rows; i++) {
    const z = z0 + 0.4 + i * 0.55;
    const u = i / Math.max(1, rows - 1);
    const bump = Math.sin(u * Math.PI) * 1.2;
    const col = scales[Math.min(scales.length - 1, Math.floor(u * scales.length))];
    for (let k = -2; k <= 2; k++) b.shape(ball, [cx - s * (1.4 + k * 0.55), h + 0.35 + bump - Math.abs(k) * 0.28, z], [0.42, 0.26, 0.34], col, 0.03);
    b.shape(ball, [cx - s * 1.4, h + 0.95 + bump, z], [0.22, 0.28, 0.22], i % 2 ? "#ffffff" : "#f2c14e", 0.03); // espinazo
  }
  // Torre con bulbo y cruz de cuatro brazos
  const tz = z0 + 1.2;
  const tx = cx - s * 2.6;
  b.shape(cyl(0.45, 0.6, 3.2), [tx, h + 1.6, tz], [1, 1, 1], bone, 0.06);
  for (let y = h + 0.6; y < h + 3; y += 0.5) b.box([0.06, 0.2, 0.3], [tx - s * 0.5, y, tz], ["#3d8fd1", "#e86a8a", "#3cb371"][Math.round(y * 2) % 3], 0);
  b.shape(ball, [tx, h + 3.5, tz], [0.62, 0.72, 0.62], "#e8c85a", 0.05);
  for (let y = 0; y < 3; y++) b.shape(new THREE.TorusGeometry(0.6 - y * 0.12, 0.04, 4, 16).rotateX(Math.PI / 2), [tx, h + 3.25 + y * 0.28, tz], [1, 1, 1], "#3d8fd1", 0);
  b.box([0.24, 1.0, 0.24], [tx, h + 4.6, tz], "#e8c85a", 0.03);
  b.box([0.9, 0.24, 0.24], [tx, h + 4.75, tz], "#e8c85a", 0.03);
  b.box([0.24, 0.24, 0.9], [tx, h + 4.75, tz], "#e8c85a", 0.03);
}
const lumpG = new THREE.DodecahedronGeometry(1, 0);

// ---------- La Pedrera (Casa Milà) ----------
// Fachada de piedra que ondula como el mar (franjas continuas por planta), ventanales oscuros,
// balcones de hierro retorcido como algas y azotea con escaleras de trencadís y las chimeneas
// "guerreros" con casco.
export function laPedrera(b: Builder, rnd: Rnd, s: number, z0: number, len: number, shadow = false, front = 20) {
  const depth = 9;
  const h = 11.5;
  const zc = z0 + len / 2;
  const L = len - 0.3;
  const fx = s * front;
  const out = (d: number) => fx - s * d;
  const cx = s * (front + depth / 2);
  const stone = "#ece1c8";
  const stoneDark = "#d6c7a6";
  const iron = "#2f2b33";

  b.box([depth, h, L], [cx, h / 2, zc], stoneDark, 0.14);
  b.box([0.1, h - 0.6, L - 0.2], [out(0.02), h / 2, zc], "#2b2438", 0); // huecos al fondo
  if (shadow) {
    footShade(b, s, front, z0, len, 0.65);
    // Azotea ondulada y chimeneas "guerreros", a la altura que cabe en la acera
    const H = 6;
    for (let z = z0 + 0.5; z < z0 + len; z += 0.7) {
      const top = H + Math.sin(z * 0.55) * 0.45;
      b.cast?.(UNIT, [s * (front + 0.5), top / 2, z], [0.4, top * 1.05, 0.78]);
    }
    for (const [dz, r, t] of [[2.2, 1.0, 1.3], [5.2, 0.36, 1.5], [6.6, 0.36, 1.2], [len - 5, 0.36, 1.5], [len - 2.2, 1.0, 1.3]]) b.cast?.(CONE, [s * (front + 0.5), H + t / 2, z0 + dz], [r, t, r]);
  }
  // Franjas onduladas continuas (tubos aplanados que avanzan y retroceden)
  const wave = (z: number, f: number) => 0.45 + 0.4 * Math.sin(z * 0.62 + f * 1.3);
  for (let y = 0.5, f = 0; y < h; y += 2.15, f++) {
    const pts: THREE.Vector3[] = [];
    for (let z = z0 + 0.15; z <= z0 + len - 0.15; z += 0.35) pts.push(new THREE.Vector3(out(wave(z, f)), y + Math.sin(z * 0.45 + f) * 0.18, z));
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, 0.5, 8, false);
    b.shape(g, [0, 0, 0], [1, 1, 1], stone, 0.03);
    // Pilares ondulados entre ventanales
    for (let z = z0 + 0.3; z < z0 + len - 0.2; z += 1.8) {
      const w = wave(z, f);
      b.shape(cyl(0.2, 0.3, 1.3, 8), [out(w * 0.75), y + 1.05, z], [1, 1, 1], stone, 0.03);
    }
    // Balcones de hierro como algas: varillas retorcidas que se enredan
    if (f > 0 && y + 1.1 < h - 0.4)
      for (let z = z0 + 1.2; z < z0 + len - 0.8; z += 1.8) {
        const w = wave(z, f);
        for (let k = 0; k < 4; k++) {
          const q: THREE.Vector3[] = [];
          for (let j = 0; j <= 4; j++) q.push(new THREE.Vector3(out(w + 0.55 + (rnd() - 0.5) * 0.25), y + 0.35 + j * 0.16, z - 0.5 + k * 0.33 + (rnd() - 0.5) * 0.35));
          b.shape(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 10, 0.035, 4, false), [0, 0, 0], [1, 1, 1], iron, 0);
        }
      }
  }
  // Remate ondulado de la azotea
  const top: THREE.Vector3[] = [];
  for (let z = z0 + 0.15; z <= z0 + len - 0.15; z += 0.35) top.push(new THREE.Vector3(out(0.4), h + 0.3 + Math.sin(z * 0.55) * 0.35, z));
  b.shape(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(top), top.length * 3, 0.45, 8, false), [0, 0, 0], [1, 1, 1], stone, 0.03);
  b.box([depth - 0.4, 0.2, L - 0.4], [cx, h + 0.05, zc], "#e2d6bb", 0.06);
  // Salidas de escalera cubiertas de trencadís
  for (const z of [z0 + 2.2, z0 + len - 2.2]) {
    b.shape(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), [cx + s * 0.6, h + 0.2, z], [1.1, 1.5, 1.1], "#efe6d2", 0.05);
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2;
      const t = rnd() * 1.2;
      b.box([0.15, 0.15, 0.15], [cx + s * 0.6 + Math.cos(a) * 1.0, h + 0.4 + t, z + Math.sin(a) * 1.0], TRENCADIS[i % TRENCADIS.length], 0);
    }
  }
  // Chimeneas "guerreros": fuste retorcido y casco con la cruz de la mirilla
  for (let i = 0; i < 6; i++) {
    const x = cx + s * (-2.6 + (i % 3) * 2.2);
    const z = z0 + 3.6 + Math.floor(i / 3) * Math.max(2, len - 7.2);
    b.shape(cyl(0.3, 0.5, 1.6, 8).rotateY(i), [x, h + 1.0, z], [1, 1, 1], i % 3 === 1 ? "#8fd0b8" : stone, 0.05);
    for (let k = 0; k < 3; k++) b.shape(new THREE.TorusGeometry(0.38 - k * 0.04, 0.06, 4, 10).rotateX(Math.PI / 2 + 0.3).rotateY(k * 1.2), [x, h + 0.6 + k * 0.42, z], [1, 1, 1], stoneDark, 0);
    b.shape(ball, [x, h + 2.1, z], [0.55, 0.5, 0.55], i % 3 === 1 ? "#3cb371" : "#efe6d2", 0.04);
    b.box([0.08, 0.5, 0.12], [x - s * 0.5, h + 2.1, z], "#2b2438", 0);
    b.box([0.08, 0.12, 0.5], [x - s * 0.5, h + 2.15, z], "#2b2438", 0);
    b.shape(cone, [x, h + 2.75, z], [0.22, 0.6, 0.22], i % 3 === 1 ? "#3cb371" : "#efe6d2", 0.03);
  }
}
const cone = new THREE.ConeGeometry(1, 1, 8);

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
export function flowerStall(b: Builder, rnd: Rnd, x: number, z: number, shadow = false) {
  const s = Math.sign(x) || 1;
  if (shadow) {
    b.cast?.(UNIT, [x, 1.1, z], [2, 2.2, 3]);
    b.cast?.(UNIT, [x, 2.35, z], [2.6, 0.18, 3.6]);
    b.cast?.(UNIT, [x - s * 1.4, 2.15, z], [0.6, 0.12, 3.8]);
    // Suelo oscuro alrededor y bajo los cubos de flores
    const q = (x0: number, x1: number, k0: number, k1: number) => b.shade?.([[x0, 0.014, z - 1.6], [x0, 0.014, z + 1.6], [x1, 0.014, z + 1.6], [x1, 0.014, z - 1.6]], [k0, k0, k1, k1]);
    q(x - s * 1, x - s * 1.9, 0.6, 0.4);
    q(x - s * 1.9, x - s * 2.4, 0.4, 0);
  }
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
export function palm(b: Builder, x: number, z: number, h = 5, shadow = false) {
  if (shadow) {
    b.cast?.(UNIT, [x + Math.sin(h * 0.15) * 0.2, h / 2, z], [0.34, h, 0.34]);
    LEAVES.forEach((g) => b.cast?.(g, [x + Math.sin(h * 0.3) * 0.2, h + 0.1, z], [1.15, 1, 1.15]));
  }
  for (let y = 0; y < h; y += 0.5) b.box([0.32, 0.52, 0.32], [x + Math.sin(y * 0.3) * 0.2, y + 0.25, z], (y * 2) % 2 ? "#a87a4a" : "#8f6538", 0.03);
  LEAVES.forEach((g, i) => b.shape(g, [x + Math.sin(h * 0.3) * 0.2, h + 0.1, z], [1, 1, 1], i % 2 ? "#3a9a44" : "#2f8a3a", 0.03));
}
