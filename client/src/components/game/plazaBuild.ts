import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { builder, seeded } from "./cityBuilder";
import { AISLES, AISLE_W, CZ, GALLERY, GATE, RING, ROWS, VOMS, rowR } from "./plaza";
import { TOWERS } from "./PlazaLights";

// El edificio de la plaza: ruedo, barrera, callejón, tendidos con escaleras y vomitorios, galería de
// arcos, palco, puerta de toriles y la ciudad encendida detrás. Ángulos: x = cos a, z = sen a; la
// puerta queda en a = 90°. La galería del lado de la cámara va en una malla aparte para poder ocultarla.
const R = RING, TAU = Math.PI * 2, UP = Math.PI / 2;
const ball = new THREE.IcosahedronGeometry(1, 1), pearl = new THREE.OctahedronGeometry(1, 0), unit = new THREE.BoxGeometry(1, 1, 1);
type V3 = [number, number, number];
// La misma pieza, un poco más gorda por todos los lados: sirve de contorno
function fatter(g: THREE.BufferGeometry, o: number) {
  const f = g.clone(), c = new THREE.Vector3(), s = new THREE.Vector3();
  f.computeBoundingBox();
  f.boundingBox!.getCenter(c);
  f.boundingBox!.getSize(s);
  return f.translate(-c.x, -c.y, -c.z).scale(1 + (2 * o) / s.x, 1 + (2 * o) / s.y, 1 + (2 * o) / s.z).translate(c.x, c.y, c.z);
}
const put = (b: B, g: THREE.BufferGeometry, at: V3, scale: V3, color: string, outline = 0) => {
  const q = g.clone().scale(...scale);
  b.shape(q, at, [1, 1, 1], color);
  if (outline) b.line(fatter(q, outline), at);
};
type B = ReturnType<typeof builder>;
const away = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// Coloca una pieza en el anillo: u a lo largo del círculo, v hacia fuera, girada para mirar al centro
const ring = (b: B, g: THREE.BufferGeometry, r: number, a: number, y: number, color: string, outline = 0, u = 0, v = 0) => {
  const at: V3 = [Math.cos(a) * (r + v) + Math.sin(a) * u, y, CZ + Math.sin(a) * (r + v) - Math.cos(a) * u];
  b.shape(g.clone().rotateY(UP - a), at, [1, 1, 1], color);
  if (outline) b.line(fatter(g, outline).rotateY(UP - a), at);
};
const slab = (b: B, r: number, a: number, size: [number, number, number], y: number, color: string, outline = 0, u = 0, v = 0, tilt = 0) => {
  const g = new THREE.BoxGeometry(...size);
  if (tilt) g.rotateX(tilt);
  ring(b, g, r, a, y, color, outline, u, v);
};
const lamp = (b: B, r: number, a: number, y: number, s: number, color: string, u = 0, v = 0) =>
  b.glow(ball, [Math.cos(a) * (r + v) + Math.sin(a) * u, y, CZ + Math.sin(a) * (r + v) - Math.cos(a) * u], [s, s * 1.3, s], color);
const extrude = (s: THREE.Shape, depth: number, seg = 8) => new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: seg }).translate(0, 0, -depth / 2);

// ---- Rótulos ---- un solo dibujo con todos los letreros
const SIGNS = ["TORILES", "SOL 1", "SOL 2", "SOL 3", "SOL 4", "SOMBRA 1", "SOMBRA 2", "SOMBRA 3", "SOMBRA 4", "PALCO", "SALIDA", "SILENCIO"];
const signCell = (i: number) => ({ x: (i % 3) / 3, y: 1 - (Math.floor(i / 3) + 1) / 4 });
export function signTexture() {
  const c = document.createElement("canvas"), W = 256, H = 72;
  c.width = W * 3;
  c.height = H * 4;
  const g = c.getContext("2d")!;
  g.textAlign = "center";
  g.textBaseline = "middle";
  SIGNS.forEach((t, i) => {
    const x = (i % 3) * W, y = Math.floor(i / 3) * H, sol = t.startsWith("SOL"), som = t.startsWith("SOMBRA");
    g.fillStyle = "#140d12";
    g.fillRect(x, y, W, H);
    g.fillStyle = sol ? "#ffd24a" : som ? "#5a69b8" : i === 10 ? "#2c8a4a" : "#fff4dc";
    g.fillRect(x + 5, y + 5, W - 10, H - 10);
    g.strokeStyle = sol ? "#b3151f" : som ? "#ffffff" : i === 10 ? "#ffffff" : "#b3151f";
    g.lineWidth = 3;
    g.strokeRect(x + 11, y + 11, W - 22, H - 22);
    g.fillStyle = g.strokeStyle;
    g.font = '900 38px "Arial Black", Impact, Inter, sans-serif';
    g.fillText(t, x + W / 2, y + H / 2 + 2);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Arco de herradura: panel con el hueco, y dovelas alternas roja y crema
const W = GALLERY.w, HOLE = W * 0.37, SPRING = 2.35, TOP = GALLERY.h;
const archPanel = (() => {
  const s = new THREE.Shape(), cy = SPRING + HOLE * 0.45, a0 = -0.48;
  s.moveTo(-W / 2 - 0.02, SPRING);
  s.lineTo(-Math.cos(a0) * HOLE, SPRING);
  s.absarc(0, cy, HOLE, Math.PI - a0, a0, true);
  s.lineTo(W / 2 + 0.02, SPRING);
  s.lineTo(W / 2 + 0.02, TOP);
  s.lineTo(-W / 2 - 0.02, TOP);
  return extrude(s, 0.5, 9);
})();
const VOUS = 11;
const voussoir = (i: number) => {
  const a = -0.42 + (i / (VOUS - 1)) * (Math.PI + 0.84), r = HOLE + 0.22;
  return new THREE.BoxGeometry(0.46, ((Math.PI + 0.84) * r) / VOUS + 0.03, 0.62).rotateZ(a).translate(Math.cos(a) * r, SPRING + HOLE * 0.45 + Math.sin(a) * r, 0);
};
const vouss = [0, 1].map((odd) => mergeGeometries(Array.from({ length: VOUS }, (_, i) => i).filter((i) => i % 2 === odd).map(voussoir))!);
// Mantón colgado: borde en ondas y flecos
const shawl = (w: number, h: number) => {
  const s = new THREE.Shape(), n = 6;
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, -h);
  for (let i = 0; i < n; i++) s.quadraticCurveTo(w / 2 - ((i + 0.5) / n) * w, -h - 0.32, w / 2 - ((i + 1) / n) * w, -h);
  return extrude(s, 0.07, 3);
};

export function makePlaza() {
  const b = builder(), near = builder(), wood = builder(), stone = builder(), rnd = seeded(11);
  const front = (a: number) => Math.sin(a) < -0.3; // lado de la cámara
  const gateGap = (a: number, r: number, w: number) => Math.sin(a) > 0 && Math.abs(Math.cos(a) * r) < w;

  // ---- Ruedo ---- albero liso
  b.shape(new THREE.CylinderGeometry(R + 2, R + 2, 0.1, 96), [0, -0.05, CZ], [1, 1, 1], "#e2b56a");
  for (let i = 0; i < 50; i++) b.box([0.4 + rnd(), 0.01, 0.12], [(rnd() - 0.5) * 44, 0.005, CZ + (rnd() - 0.5) * 44], "#d1a157");

  // ---- Barrera ---- tablas con remaches, postes, remate y estribo blanco
  const N = 96, seg = (TAU * R) / N;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    if (gateGap(a, R, GATE.half + 0.9)) continue;
    slab(wood, R, a, [seg + 0.05, 1.5, 0.3], 0.75, i % 2 ? "#ab2a2a" : "#a02626", 0.02);
    for (const u of [-0.25, 0.25]) slab(wood, R, a, [0.05, 1.3, 0.04], 0.78, "#6a1616", 0, u * seg, -0.16);
    slab(wood, R, a, [seg + 0.05, 0.14, 0.52], 1.56, "#f3e6cb", 0.02);
    slab(wood, R, a, [seg + 0.05, 0.12, 0.3], 0.42, "#ffffff", 0.015, 0, -0.3);
    if (i % 2) continue;
    slab(wood, R, a, [0.3, 1.72, 0.42], 0.86, "#7c1c1c", 0.02, seg / 2);
    for (const y of [0.75, 1.3]) ring(b, pearl.clone().scale(0.07, 0.07, 0.05), R, a, y, "#ffc400", 0, seg / 2, -0.23);
  }
  // Burladeros: tablones con marco crema y una estrella
  const star = new THREE.Shape();
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * TAU, r = i % 2 ? 0.17 : 0.4; i ? star.lineTo(Math.sin(a) * r, Math.cos(a) * r) : star.moveTo(0, 0.4); }
  const starGeo = extrude(star, 0.05);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    slab(wood, R - 1.3, a, [3.2, 1.75, 0.26], 0.9, "#a52a2a", 0.05);
    for (const u of [-0.8, 0, 0.8]) slab(wood, R - 1.3, a, [0.05, 1.5, 0.03], 0.9, "#6a1616", 0, u, -0.14);
    slab(wood, R - 1.3, a, [3.4, 0.16, 0.42], 1.82, "#f3e6cb", 0.03);
    for (const u of [-1.62, 1.62]) slab(wood, R - 1.3, a, [0.22, 1.95, 0.4], 0.97, "#f3e6cb", 0.03, u);
    ring(b, starGeo, R - 1.3, a, 1, "#ffc400", 0.02, 0, -0.17);
  }

  // ---- Callejón y contrabarrera ----
  const band = (pts: [number, number][], start: number, len: number, color: string) =>
    stone.shape(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), Math.max(6, Math.round((len / TAU) * 96)), start, len), [0, 0, CZ], [1, 1, 1], color, 0);
  const halves: [number, string, string, string][] = [[0, "#e9c46a", "#c99a3e", "#ffe3a0"], [Math.PI, "#9aa2c2", "#6d759a", "#c3caea"]]; // sol y sombra: asiento, contrahuella y canto
  const wallY = 2.45, r0 = R + 2;
  for (const [s, seat, riser, lip] of halves) {
    band([[r0, 0], [r0, wallY]], s, Math.PI, "#efe3c8");
    band([[r0 - 0.03, 0], [r0 - 0.03, 0.55]], s, Math.PI, "#b3151f");
    band([[r0 - 0.03, 1.9], [r0 - 0.03, 2.12]], s, Math.PI, "#b3151f");
    for (let i = 0; i < ROWS; i++) {
      const r = r0 + i * 1.5, y = 1.6 + (i + 1) * 0.85;
      if (i) band([[r, y - 0.85], [r, y - 0.1]], s, Math.PI, riser);
      band([[r, y - 0.1], [r - 0.06, y - 0.1], [r - 0.06, y], [r + 0.14, y + 0.004]], s, Math.PI, lip);
      // Banco corrido de madera
      band([[r + 0.68, y], [r + 0.68, y + 0.4], [r + 1.08, y + 0.4], [r + 1.08, y]], s, Math.PI, lip);
      band([[r, y], [r + 1.5, y]], s, Math.PI, i % 2 ? seat : new THREE.Color(seat).multiplyScalar(0.93).getStyle());
    }
  }
  const rail = (r: number, y: number, t: number, color: string) => b.shape(new THREE.TorusGeometry(r, t, 4, 120).rotateX(UP), [0, y, CZ], [1, 1, 1], color, 0);
  // Barandilla de la primera fila (se corta en la puerta con la caseta, que va por delante)
  rail(r0 + 0.05, wallY + 0.75, 0.045, "#2c2430");
  rail(r0 + 0.05, wallY + 0.4, 0.03, "#2c2430");
  for (let i = 0; i < 60; i++) slab(b, r0 + 0.05, ((i + 0.5) / 60) * TAU, [0.07, 0.8, 0.07], wallY + 0.38, "#2c2430");

  // ---- Escaleras entre sectores, con pasamanos ----
  const topY = 1.6 + ROWS * 0.85, RE = r0 + ROWS * 1.5;
  for (const a of AISLES) {
    for (let i = 0; i < ROWS; i++) {
      const r = r0 + i * 1.5, y = 1.6 + (i + 1) * 0.85;
      slab(stone, r + 0.75, a, [AISLE_W, 0.06, 1.5], y + 0.03, "#f1e7d2", 0);
      slab(stone, r - 0.36, a, [AISLE_W, 0.45, 0.72], y - 0.6, "#f1e7d2", 0.02);
      slab(stone, r - 0.7, a, [AISLE_W, 0.07, 0.08], y - 0.37, "#c4121f");
      slab(stone, r + 0.03, a, [AISLE_W, 0.07, 0.08], y + 0.05, "#c4121f");
      if (i % 2 === 0) slab(b, r + 0.7, a, [0.07, 1.05, 0.07], y + 0.52, "#2c2430");
    }
    const len = Math.hypot(ROWS * 1.5 - 1.5, (ROWS - 1) * 0.85);
    slab(b, (r0 + RE) / 2, a, [0.09, 0.09, len], wallY + 1.05 + (ROWS - 1) * 0.425, "#ffc400", 0.015, 0, 0, -Math.atan2(0.85, 1.5));
  }
  // ---- Vomitorios ---- bocas por donde sale la gente
  const signs: THREE.BufferGeometry[] = [];
  const sign = (i: number, w: number, h: number, r: number, a: number, y: number, v = 0) => {
    const g = new THREE.PlaneGeometry(w, h).rotateY(Math.PI), uv = g.attributes.uv, c = signCell(i);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, c.x + uv.getX(k) / 3, c.y + uv.getY(k) / 4);
    signs.push(g.rotateY(UP - a).translate(Math.cos(a) * (r + v), y, CZ + Math.sin(a) * (r + v)));
  };
  let sol = 0, som = 0;
  for (const a of VOMS) {
    const i = 4, r = rowR(i) - 0.55, y = 1.6 + (i + 1) * 0.85;
    slab(b, r, a, [3.5, 3.05, 4.4], y + 1.3, "#efe3c8", 0.05, 0, 2.2);
    slab(b, r, a, [2.3, 2.25, 0.1], y + 1.12, "#0d0709", 0, 0, -0.03);
    for (const s of [-1, 1]) slab(b, r, a, [0.32, 2.4, 0.22], y + 1.2, "#b3432a", 0.02, s * 1.3, -0.08);
    slab(b, r, a, [3, 0.32, 0.24], y + 2.42, "#b3432a", 0.02, 0, -0.08);
    slab(b, r, a, [3.7, 0.2, 4.6], y + 2.9, "#b3151f", 0.03, 0, 2.2);
    for (const s of [-1, 1]) lamp(b, r, a, y + 2.1, 0.16, "#ffd27a", s * 1.62, -0.25);
    const sunny = Math.cos(a) > 0;
    sign(sunny ? 1 + (sol++ % 4) : 5 + (som++ % 4), 2.7, 0.76, r, a, y + 3.45, -0.05);
    slab(b, r, a, [2.9, 0.92, 0.12], y + 3.45, "#140d12", 0, 0, 0.04);
  }

  // ---- Galería de arcos ----
  const G = GALLERY.n, rg = GALLERY.r, gy = GALLERY.y;
  for (const [t, c] of [[b, false], [near, true]] as const) {
    const at = (a: number) => front(a) === c;
    for (let i = 0; i < G; i++) {
      const a = (i / G) * TAU, e = a + Math.PI / G;
      if (!at(a) || gateGap(a, rg, 5.4)) continue;
      // Frente: friso de azulejos, balaustrada, columna, arco y dovelas
      slab(t, rg, a, [W + 0.1, 0.5, 0.7], gy - 0.1, "#efe3c8", 0.02);
      for (let k = 0; k < 6; k++) slab(t, rg, a, [W / 6 - 0.05, 0.4, 0.06], gy - 0.62, k % 2 ? "#2d7fbf" : "#f7efd9", 0, (k - 2.5) * (W / 6), -0.3);
      slab(t, rg, a, [W, 0.14, 0.34], gy + 1.05, "#f7efd9", 0.02);
      for (let k = 0; k < 5; k++) slab(t, rg, a, [0.16, 0.86, 0.16], gy + 0.58, "#f7efd9", 0, (k - 2) * (W / 5));
      ring(t, archPanel, rg, a, gy, "#d06a3e", 0.03);
      ring(t, vouss[0], rg, a, gy, "#f7e9cc");
      ring(t, vouss[1], rg, a, gy, "#a8231f");
      ring(t, new THREE.CylinderGeometry(0.2, 0.24, SPRING - 0.2, 8), rg, e, gy + SPRING / 2, "#f7efd9", 0.03);
      slab(t, rg, e, [0.75, 0.24, 0.72], gy + SPRING - 0.1, "#ffc400", 0.02);
      // Fondo encendido, suelo y techo
      t.glow(unit.clone().scale(W + 0.6, TOP + 1.3, 0.2).rotateY(UP - a), [Math.cos(a) * (rg + 3.2), gy + TOP / 2 + 0.65, CZ + Math.sin(a) * (rg + 3.2)], [1, 1, 1], i % 2 ? "#7a3f1f" : "#6c361a");
      slab(t, rg, a, [W + 0.5, 0.2, 3.4], gy, "#b98a52", 0, 0, 1.6);
      slab(t, rg, a, [0.5, 0.75, 0.05], gy + 3.6, "#ffd98a", 0, 0, 3.05);
      // Tejadillo de teja, canalón y bola
      const roof = new THREE.BoxGeometry(W + 0.5, 0.24, 5.2).rotateX(-0.36);
      ring(t, roof, rg, a, gy + TOP + 0.85, i % 2 ? "#c4552c" : "#b84c26", 0.03, 0, 1.5);
      for (let k = 0; k < 5; k++) slab(t, rg, a, [0.2, 0.2, 5.2], gy + TOP + 1.02, "#dd7142", 0, (k - 2) * (W / 5), 1.5, -0.36);
      slab(t, rg, a, [W + 0.2, 0.28, 0.5], gy + TOP + 0.04, "#f7efd9", 0.02, 0, -0.5);
      // Colgaduras en un balcón sí y otro no
      if (i % 2) {
        const col = ["#c4121f", "#ffc400", "#2d7fbf", "#7a2f8a"][((i - 1) / 2) % 4];
        ring(t, shawl(W * 0.62, 1.25), rg, a, gy + 1.08, col, 0.02, 0, -0.36);
        ring(t, new THREE.CylinderGeometry(0.34, 0.34, 0.09, 10).rotateX(UP), rg, a, gy + 0.5, col === "#ffc400" ? "#c4121f" : "#ffd34d", 0, 0, -0.42);
      }
      // Farol de forja en cada columna par
      if (i % 2 === 0) {
        slab(t, rg, e, [0.07, 0.07, 0.75], gy + 2.9, "#1c1418", 0, 0, -0.6);
        slab(t, rg, e, [0.34, 0.1, 0.34], gy + 2.78, "#1c1418", 0, 0, -0.92);
        lamp(t, rg, e, gy + 2.45, 0.2, "#ffd27a", 0, -0.92);
        slab(t, rg, e, [0.2, 0.08, 0.2], gy + 2.12, "#1c1418", 0, 0, -0.92);
      }
      // Farolillos de papel colgados bajo el alero, y bandera cada cuatro arcos
      for (let k = 0; k < 4; k++) lamp(t, rg, a, gy + TOP - 0.45 - Math.sin(((k + 0.5) / 4) * Math.PI) * 0.45, 0.22, ["#ff5a4a", "#ffd34d", "#6fe07a", "#5ac8ff", "#ff8ad0"][(i * 4 + k) % 5], (k - 1.5) * (W / 4), -0.95);
      if (i % 4 === 1) {
        const y = gy + TOP + 2, fl: [string, number, number][] = [["#d4101f", 0.36, 3.6], ["#ffc400", 0.72, 3.06], ["#d4101f", 0.36, 2.52]];
        slab(t, rg, a, [0.13, 4.4, 0.13], y + 1.7, "#3a2a22", 0.03, 0, 3.4);
        for (const [cl, h, fy] of fl) slab(t, rg, a, [2.2, h, 0.06], y + fy, cl, 0.02, 1.15, 3.4);
      }
    }
  }
  // Muro exterior y zócalo bajo la galería
  band([[RE, topY], [rg + 0.3, topY]], 0, TAU, "#d8c39a");
  band([[rg + 3.4, gy + TOP], [rg + 3.4, 0]], 0, TAU, "#8a3a22");

  // ---- Puerta de toriles ----
  const gz = CZ + R - 0.8, gh = GATE.half, gt = GATE.h;
  b.box([gh * 2 + 3.4, 7.7, 9], [0, 3.85, gz + 5.2], "#a8482a", 0.06);
  b.box([gh * 2, gt, 0.2], [0, gt / 2, gz + 0.66], "#080407");
  for (const s of [-1, 1]) {
    b.box([0.9, gt + 0.5, 1], [s * (gh + 0.45), (gt + 0.5) / 2, gz + 0.35], "#f7ecd8", 0.05);
    b.box([1.2, 0.3, 1.25], [s * (gh + 0.45), gt + 0.3, gz + 0.3], "#ffc400", 0.03);
    // Zócalo de azulejos
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) b.box([0.27, 0.27, 0.06], [s * (gh + 0.45) + (i - 1) * 0.3, 0.2 + j * 0.3, gz - 0.18], (i + j) % 2 ? "#2d7fbf" : j % 2 ? "#ffd34d" : "#ffffff");
    b.box([0.1, 0.1, 0.7], [s * (gh + 0.45), gt - 0.35, gz - 0.45], "#1c1418");
    b.box([0.42, 0.12, 0.42], [s * (gh + 0.45), gt - 0.5, gz - 0.75], "#1c1418");
    b.glow(ball, [s * (gh + 0.45), gt - 0.95, gz - 0.75], [0.27, 0.38, 0.27], "#ffcf6b");
  }
  // Dintel de dovelas rojas y crema, y cartel
  for (let i = 0; i < 13; i++) b.box([(gh * 2) / 13 + 0.02, 0.85, 1.1], [(i - 6) * ((gh * 2) / 13), gt + 0.62, gz + 0.3], i % 2 ? "#a8231f" : "#f7e9cc", i === 6 ? 0.04 : 0);
  b.box([gh * 2 + 2.9, 0.22, 1.3], [0, gt + 1.15, gz + 0.3], "#ffc400", 0.03);
  b.box([gh * 2 + 3.8, 0.35, 9.4], [0, 7.8, gz + 5.1], "#ffc400", 0.05);
  sign(0, 3.6, 1, R - 0.8, UP, gt + 0.62, -0.32);

  // ---- Palco del tribunal ----
  const pz = CZ + R + 8.6;
  b.box([8.6, 2.2, 3.6], [0, 8.9, pz + 0.3], "#f2e6d0", 0.06);
  b.box([8.8, 0.2, 0.5], [0, 10.05, pz - 1.6], "#ffc400", 0.03);
  for (const [x, c, d] of [[-2.75, "#c4121f", "#ffc400"], [0, "#ffc400", "#c4121f"], [2.75, "#c4121f", "#ffc400"]] as const) {
    put(b, shawl(2.5, 1.4), [x, 9.98, pz - 1.74], [1, 1, 1], c, 0.03);
    for (let i = 0; i < 5; i++) put(b, new THREE.CylinderGeometry(0.17, 0.17, 0.08, 7).rotateX(UP), [x + (i - 2) * 0.46, 9.35 + (i % 2) * 0.28, pz - 1.8], [1, 1, 1], d);
  }
  b.box([8.4, 4, 0.3], [0, 11.8, pz + 2], "#7a1f2b");
  for (const x of [-4.1, 4.1]) {
    b.box([0.4, 4.2, 0.4], [x, 11.8, pz - 1.4], "#f2e6d0", 0.04);
    b.box([0.66, 0.24, 0.66], [x, 13.7, pz - 1.4], "#ffc400", 0.03);
  }
  // Cortinas recogidas
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box([0.42, 3.4 - i * 0.75, 0.16], [s * (3.65 - i * 0.42), 13.7 - (3.4 - i * 0.75) / 2, pz - 1.1], i % 2 ? "#a3101b" : "#c4121f", 0.02);
  b.box([9.8, 0.5, 4.6], [0, 14, pz + 0.2], "#c4121f", 0.06);
  for (let k = 0; k < 9; k++) b.box([0.52, 0.55, 0.12], [-4.16 + k * 1.04, 13.55, pz - 2.02], k % 2 ? "#ffc400" : "#c4121f", 0.03);
  // Frontón con reloj (las cinco de la tarde) y escudo inventado
  const ped = new THREE.Shape();
  ped.moveTo(-4.6, 0);
  ped.quadraticCurveTo(-3, 0.3, -2.4, 1.6);
  ped.quadraticCurveTo(0, 5.4, 2.4, 1.6);
  ped.quadraticCurveTo(3, 0.3, 4.6, 0);
  put(b, extrude(ped, 0.8, 7), [0, 14.25, pz - 1.2], [1, 1, 1], "#f2e6d0", 0.06);
  const disc = (r: number, z: number, c: string, o = 0) => put(b, new THREE.CylinderGeometry(r, r, 0.12, 24).rotateX(UP), [0, 15.75, z], [1, 1, 1], c, o);
  disc(1.12, pz - 1.68, "#ffc400", 0.05);
  b.glow(new THREE.CylinderGeometry(0.94, 0.94, 0.06, 24).rotateX(UP), [0, 15.75, pz - 1.76], [1, 1, 1], "#fff3cf");
  for (let h = 0; h < 12; h++) { const a = (h / 12) * TAU; b.box([0.09, 0.09, 0.05], [Math.sin(a) * 0.78, 15.75 + Math.cos(a) * 0.78, pz - 1.82], "#140d12"); }
  b.box([0.08, 0.72, 0.05], [0, 16.08, pz - 1.84], "#140d12");
  { const a = -(5 / 12) * TAU; put(b, new THREE.BoxGeometry(0.11, 0.52, 0.05).translate(0, 0.24, 0).rotateZ(-a), [0, 15.75, pz - 1.84], [1, 1, 1], "#140d12"); }
  // Escudo sobre la puerta: un botijo entre dos rayos
  const sh = new THREE.Shape();
  sh.moveTo(-0.85, 0.95);
  sh.lineTo(0.85, 0.95);
  sh.lineTo(0.85, -0.1);
  sh.quadraticCurveTo(0.8, -0.85, 0, -1.2);
  sh.quadraticCurveTo(-0.8, -0.85, -0.85, -0.1);
  const shield = extrude(sh, 0.14, 6);
  for (const x of [-4.05, 4.05]) {
    put(b, shield, [x, 6.2, gz + 0.62], [0.75, 0.8, 1], "#ffc400", 0.03);
    put(b, shield, [x, 6.2, gz + 0.54], [0.6, 0.66, 1], "#2d7fbf");
    put(b, ball, [x, 6.1, gz + 0.45], [0.26, 0.28, 0.06], "#f2e6d0", 0.015);
    b.box([0.1, 0.24, 0.06], [x, 6.45, gz + 0.45], "#f2e6d0", 0.01);
  }

  // ---- Banderines ---- abanico desde el frontón del palco hasta la galería del fondo
  const tri = new THREE.Shape();
  tri.moveTo(-0.3, 0);
  tri.lineTo(0.3, 0);
  tri.lineTo(0, -0.75);
  const pennant = extrude(tri, 0.03);
  for (const s of [-1, 1]) [0.42, 0.8, 1.2].forEach((da, j) => {
    const A = new THREE.Vector3(s * 2.2, 16.2, pz - 1.7), a = UP - s * da, E = new THREE.Vector3(Math.cos(a) * (rg - 0.6), gy + TOP + 0.2, CZ + Math.sin(a) * (rg - 0.6)), n = Math.round(A.distanceTo(E) / 1.05), p = new THREE.Vector3();
    const yaw = Math.atan2(-(E.z - A.z), E.x - A.x);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      p.lerpVectors(A, E, u).y -= Math.sin(u * Math.PI) * (1.2 + j * 0.5);
      put(b, pennant.clone().rotateY(yaw), [p.x, p.y, p.z], [1, 1, 1], ["#e8392f", "#ffd34d", "#4dc3ff", "#7ddc5a", "#ff8ad0", "#ffffff"][(i + j) % 6]);
      put(b, new THREE.BoxGeometry(1.1, 0.045, 0.045).rotateY(yaw), [p.x, p.y, p.z], [1, 1, 1], "#1c1418");
    }
  });

  // ---- Torres de focos ----
  for (const t of TOWERS) {
    const a = Math.atan2(t.z - CZ, t.x), rr = Math.hypot(t.x, t.z - CZ);
    slab(b, rr, a, [0.55, 24, 0.55], 12, "#3a3550", 0.05);
    slab(b, rr, a, [5, 2.8, 0.5], 23.4, "#2a2638", 0.06, 0, -0.3);
    for (let i = 0; i < 8; i++) lamp(b, rr, a, 22.8 + Math.floor(i / 4) * 1.2, 0.42, "#fff3cf", -1.8 + (i % 4) * 1.2, -0.7);
  }

  // ---- La ciudad detrás ---- casas y dos torres con ventanas encendidas
  const win = new THREE.BoxGeometry(1, 1.5, 0.1);
  // Está fuera de la plaza: los focos no la alumbran, así que va con su color tal cual
  b.setGlowColors(["#2b2b5c", "#33305f", "#262a55", "#3f3a70", "#4a3a66", "#574478", "#6a4a80"]);
  for (let i = 0; i < 44; i++) {
    const a = ((i + rnd() * 0.6) / 44) * TAU, r = 84 + rnd() * 26, w = 9 + rnd() * 7, h = 20 + rnd() * 20;
    if (front(a)) continue;
    slab(b, r, a, [w, h, 8], h / 2, ["#2b2b5c", "#33305f", "#262a55"][i % 3], 0.12);
    slab(b, r, a, [w + 0.8, 0.7, 8.8], h, "#3f3a70");
    for (let k = 0; k < 9; k++) if (rnd() < 0.62) {
      const u = ((k % 3) - 1) * w * 0.29, y = h - 2.6 - Math.floor(k / 3) * 3.4;
      b.glow(win.clone().rotateY(UP - a), [Math.cos(a) * (r - 4.1) + Math.sin(a) * u, y, CZ + Math.sin(a) * (r - 4.1) - Math.cos(a) * u], [1, 1, 1], ["#ffd98a", "#ffb85a", "#ffe9b8"][k % 3]);
    }
  }
  for (const [a, h] of [[UP - 0.52, 52], [UP + 0.7, 46]] as const) {
    slab(b, 100, a, [8, h, 8], h / 2, "#4a3a66", 0.15);
    slab(b, 100, a, [6.4, 8, 6.4], h + 4, "#574478", 0.15);
    ring(b, new THREE.ConeGeometry(5, 8, 4).rotateY(Math.PI / 4), 100, a, h + 12, "#6a4a80", 0.15);
    for (const u of [-1.4, 1.4]) b.glow(win.clone().scale(1.2, 2.6, 1).rotateY(UP - a), [Math.cos(a) * 96.6 + Math.sin(a) * u, h + 4, CZ + Math.sin(a) * 96.6 - Math.cos(a) * u], [1, 1, 1], "#ffcf6b");
  }
  b.setGlowColors(null);
  return { main: b.build(), near: near.build(), wood: wood.build(), stone: stone.build(), signs: mergeGeometries(signs)! };
}
