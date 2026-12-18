import * as THREE from "three";
import type { Builder } from "./monuments";

// Monumentos de Sevilla con detalle e iluminados de noche: la Giralda con la Catedral,
// la Torre del Oro junto al Guadalquivir y la Plaza de España.
type Rnd = () => number;
type V3 = [number, number, number];
const ball = new THREE.SphereGeometry(1, 14, 10);
const cone = new THREE.ConeGeometry(1, 1, 12);
const cyl = (rt: number, rb: number, h: number, n = 16) => new THREE.CylinderGeometry(rt, rb, h, n);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const BULB = "#ffd98a"; // luz cálida (va al canal de luz propia)
const lit = (b: Builder, g: THREE.BufferGeometry, p: V3, s: V3, c = BULB) => (b.glow ? b.glow(g, p, s, c) : b.shape(g, p, s, c, 0));

// Las piezas con su tamaño ya metido en la geometría (escala 1) reciben un contorno en metros,
// como las cajas: el constructor lo suma a la escala, así que se divide por su tamaño mayor
function inkFix(b: Builder): Builder {
  const size = new THREE.Vector3();
  return {
    ...b,
    shape(geo, pos, scale, color, outline) {
      let o = outline ?? 0;
      if (o > 0 && scale[0] === 1 && scale[1] === 1 && scale[2] === 1) {
        if (!geo.boundingBox) geo.computeBoundingBox();
        geo.boundingBox!.getSize(size);
        o = o / Math.max(size.x, size.y, size.z, 0.5);
      }
      b.shape(geo, pos, scale, color, o);
    },
  };
}

// Arco (medio punto o apuntado) como forma plana extruida a lo largo de +z
function archShape(w: number, h: number, pointed = false) {
  const hw = w / 2;
  const sh = new THREE.Shape();
  sh.moveTo(-hw, 0);
  sh.lineTo(hw, 0);
  if (pointed) {
    const r = w * 0.8;
    const rise = Math.sqrt(r * r - (r - hw) * (r - hw));
    const hs = h - rise;
    const aTop = Math.atan2(rise, -(r - hw));
    sh.lineTo(hw, hs);
    sh.absarc(hw - r, hs, r, 0, aTop, false);
    sh.absarc(-hw + r, hs, r, Math.PI - aTop, Math.PI, false);
  } else {
    const hs = h - hw;
    sh.lineTo(hw, hs);
    sh.absarc(0, hs, hw, 0, Math.PI, false);
  }
  sh.lineTo(-hw, 0);
  return sh;
}
const archCache = new Map<string, THREE.BufferGeometry>();
// Hueco de arco de ancho w, alto h y fondo d; orientado según la normal de la cara (dirección "a" en el plano xz)
function archGeo(w: number, h: number, d: number, pointed = false) {
  const k = `${w}|${h}|${d}|${pointed}`;
  let g = archCache.get(k);
  if (!g) {
    g = new THREE.ExtrudeGeometry(archShape(w, h, pointed), { depth: d, bevelEnabled: false, curveSegments: 8 });
    g.translate(0, 0, -d / 2);
    archCache.set(k, g);
  }
  return g;
}
// Coloca un arco en la cara de un prisma cuya normal forma ángulo `ang` (0 = +x) con el eje x
function archOn(b: Builder, x: number, y: number, z: number, ang: number, w: number, h: number, d: number, color: string, pointed = false, glow = false) {
  // El arco se extruye en z: lo giramos para que su fondo siga la normal
  const g = archGeo(w, h, d, pointed).clone().rotateY(Math.PI / 2 - ang);
  if (glow) lit(b, g, [x, y, z], [1, 1, 1], color);
  else b.shape(g, [x, y, z], [1, 1, 1], color, 0);
}
// Prisma regular de n lados (radio al vértice r), girado para que una cara mire a +x
const prism = (r: number, h: number, n: number) => new THREE.CylinderGeometry(r, r, h, n).rotateY(Math.PI / n);

// ======================================================================================
// La Giralda y la Catedral. (x, z): pie de la torre; side: lado de la calle (-1 o 1)
// ======================================================================================
export function giralda2(b0: Builder, x: number, z: number, side: -1 | 1) {
  const b = inkFix(b0);
  const brick = "#d98f5c"; // ladrillo iluminado por los focos
  const brickHi = "#f0b07a";
  const brickDk = "#b8693f";
  const stone = "#f6e6c2";
  const ochre = "#e9b949";
  const bronze = "#9a7a3a";
  const W = 4.4; // lado de la caña
  const H = 26; // altura de la caña almohade
  const hw = W / 2;
  const faces: [number, number, number][] = [
    [1, 0, 0],
    [-1, 0, Math.PI],
    [0, 1, Math.PI / 2],
    [0, -1, -Math.PI / 2],
  ];
  // Caña con aristas algo salientes
  b.box([W, H, W], [x, H / 2, z], brick, 0.12);
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.box([0.4, H, 0.4], [x + dx * (hw - 0.1), H / 2, z + dz * (hw - 0.1)], brickHi, 0.03);
  for (const [fx, fz, ang] of faces) {
    const px = (d: number, t: number) => x + fx * (hw + d) + (fx === 0 ? t : 0);
    const pz = (d: number, t: number) => z + fz * (hw + d) + (fz === 0 ? t : 0);
    const panel = (t: number, y: number, w: number, h: number, c: string, d = 0.04) =>
      b.box([fx !== 0 ? 0.08 : w, h, fz !== 0 ? 0.08 : w], [px(d, t), y, pz(d, t)], c, 0);
    // Calle central de ventanas (ajimeces) en cada tramo
    for (let y = 2.4, k = 0; y < H - 3; y += 3.6, k++) {
      panel(0, y + 0.9, 1.5, 2.6, brickHi, 0.03);
      archOn(b, px(0.06, 0), y, pz(0.06, 0), ang, 1.2, 2.2, 0.12, "#2a1c18");
      // Ajimez: dos arquillos y parteluz
      if (k % 2 === 1) {
        for (const o of [-0.3, 0.3]) archOn(b, px(0.1, o), y + 0.15, pz(0.1, o), ang, 0.48, 1.7, 0.08, "#ffcf7a", false, true);
        panel(0, y + 0.8, 0.08, 1.6, stone, 0.12);
      } else archOn(b, px(0.1, 0), y + 0.15, pz(0.1, 0), ang, 0.8, 1.8, 0.08, "#3a2a22");
      // Balconcillo
      panel(0, y - 0.05, 1.3, 0.14, stone, 0.18);
    }
    // Paños de sebka (rombos en relieve) en la mitad superior, a los lados
    for (const t of [-1.45, 1.45]) {
      const y0 = H * 0.42;
      const y1 = H - 2.2;
      panel(t, (y0 + y1) / 2, 1.1, y1 - y0, brickDk, 0.03);
      for (let y = y0 + 0.4; y < y1 - 0.3; y += 0.62)
        for (const o of [-0.27, 0.27]) {
          const g = box(0.08, 0.36, 0.36).rotateX(Math.PI / 4);
          const gg = fx !== 0 ? g : g.rotateY(Math.PI / 2);
          b.shape(gg, [px(0.07, t + (fx === 0 ? o + ((Math.round(y * 10) % 2) * 0.1) : 0)), y, pz(0.07, t + (fz === 0 ? o : 0))], [1, 1, 1], brickHi, 0);
        }
      // Arcos ciegos lobulados en la parte baja
      for (let y = 4; y < H * 0.4; y += 4.5) archOn(b, px(0.05, t), y, pz(0.05, t), ang, 0.8, 2.4, 0.08, brickDk);
    }
    // Friso de arquillos ciegos en lo alto de la caña
    for (let t = -1.8; t <= 1.81; t += 0.45) archOn(b, px(0.05, t), H - 1.6, pz(0.05, t), ang, 0.34, 1.0, 0.08, brickDk);
  }
  // Balcón corrido con balaustrada al pie del campanario
  b.box([W + 0.8, 0.3, W + 0.8], [x, H + 0.15, z], stone, 0.06);
  for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
    for (let t = -2.4; t <= 2.41; t += 0.4) b.shape(cyl(0.07, 0.07, 0.55, 6), [x + fx * (hw + 0.32) + (fx === 0 ? t : 0), H + 0.58, z + fz * (hw + 0.32) + (fz === 0 ? t : 0)], [1, 1, 1], stone, 0);
  b.box([W + 0.8, 0.12, W + 0.8], [x, H + 0.9, z], stone, 0.03);
  // Jarras de azucenas en las esquinas
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const vx = x + dx * (hw + 0.25);
    const vz = z + dz * (hw + 0.25);
    b.shape(ball, [vx, H + 1.35, vz], [0.32, 0.42, 0.32], bronze, 0.03);
    for (let k = 0; k < 5; k++) b.shape(cyl(0.03, 0.03, 0.9, 4), [vx + Math.cos(k * 1.3) * 0.15, H + 2.1, vz + Math.sin(k * 1.3) * 0.15], [1, 1, 1], bronze, 0);
  }

  // ---- Cuerpo de campanas: blanco con recercados ocres, cinco arcos por cara con campanas ----
  const Wb = 4.0;
  const Hb = 4.6;
  const yb = H + 0.9;
  b.box([Wb, Hb, Wb], [x, yb + Hb / 2, z], stone, 0.1);
  // Luz interior: las campanas se recortan contra el fondo iluminado
  lit(b, box(Wb - 0.5, Hb - 1.2, Wb - 0.5), [x, yb + Hb / 2 - 0.1, z], [1, 1, 1], "#ffc864");
  for (const [fx, fz, ang] of faces) {
    for (const t of [-1.25, 0, 1.25]) {
      const ax = x + fx * (Wb / 2 + 0.02) + (fx === 0 ? t : 0);
      const az = z + fz * (Wb / 2 + 0.02) + (fz === 0 ? t : 0);
      archOn(b, ax, yb + 0.6, az, ang, 0.9, 2.9, 0.1, "#ffd27a", false, true);
      // Campana de bronce
      b.shape(cone, [ax - fx * 0.35, yb + 2.35, az - fz * 0.35], [0.32, 0.6, 0.32], bronze, 0.02);
      // Pilastra entre arcos
      if (t < 1) b.box([fx !== 0 ? 0.14 : 0.18, Hb - 0.4, fz !== 0 ? 0.14 : 0.18], [ax + (fx === 0 ? 0.62 : fx * 0.06), yb + Hb / 2, az + (fz === 0 ? 0.62 : fz * 0.06)], ochre, 0.02);
    }
    // Friso con la inscripción (banda ocre) y cornisa
    b.box([fx !== 0 ? 0.1 : Wb, 0.5, fz !== 0 ? 0.1 : Wb], [x + fx * (Wb / 2 + 0.03), yb + Hb - 0.3, z + fz * (Wb / 2 + 0.03)], ochre, 0.02);
  }
  b.box([Wb + 0.4, 0.3, Wb + 0.4], [x, yb + Hb + 0.15, z], stone, 0.05);
  // ---- Cuerpo del reloj ----
  const yr = yb + Hb + 0.3;
  b.box([3.3, 2.6, 3.3], [x, yr + 1.3, z], stone, 0.08);
  for (const [fx, fz, ang] of faces) {
    archOn(b, x + fx * 1.67, yr + 0.3, z + fz * 1.67, ang, 1.0, 1.9, 0.08, "#ffd27a", false, true);
    b.box([fx !== 0 ? 0.1 : 2.9, 0.18, fz !== 0 ? 0.1 : 2.9], [x + fx * 1.7, yr + 2.45, z + fz * 1.7], ochre, 0.02);
  }
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.shape(ball, [x + dx * 1.75, yr + 2.85, z + dz * 1.75], [0.22, 0.3, 0.22], ochre, 0.02);
  b.box([3.6, 0.22, 3.6], [x, yr + 2.7, z], stone, 0.04);
  // ---- Cuerpo de estrellas (con balconcillo) ----
  const ye = yr + 2.8;
  b.shape(prism(1.6, 2.2, 8), [x, ye + 1.1, z], [1, 1, 1], stone, 0.07);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    archOn(b, x + Math.cos(a) * 1.5, ye + 0.35, z + Math.sin(a) * 1.5, a, 0.55, 1.4, 0.08, k % 2 ? "#ffd27a" : "#3a2a22", false, k % 2 === 1);
  }
  b.shape(prism(1.8, 0.2, 8), [x, ye + 2.3, z], [1, 1, 1], ochre, 0.04);
  // ---- Cuerpo de la carraca y cupulín ----
  const yc = ye + 2.4;
  b.shape(prism(1.1, 1.6, 8), [x, yc + 0.8, z], [1, 1, 1], stone, 0.06);
  b.shape(new THREE.SphereGeometry(1.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), [x, yc + 1.6, z], [1, 0.9, 1], ochre, 0.05);
  b.shape(ball, [x, yc + 2.8, z], [0.28, 0.28, 0.28], ochre, 0.02);
  // ---- El Giraldillo: figura de bronce con el estandarte que hace de veleta ----
  const yg = yc + 3.0;
  b.shape(cyl(0.05, 0.05, 0.6, 6), [x, yg + 0.3, z], [1, 1, 1], bronze, 0);
  b.shape(cone, [x, yg + 1.0, z], [0.28, 0.9, 0.28], bronze, 0.02); // túnica
  b.shape(ball, [x, yg + 1.62, z], [0.14, 0.16, 0.14], bronze, 0.02); // cabeza
  b.shape(cyl(0.025, 0.025, 1.9, 4), [x + 0.25, yg + 1.6, z], [1, 1, 1], bronze, 0); // asta
  b.box([0.05, 0.75, 0.9], [x + 0.25, yg + 2.1, z + side * 0.45], bronze, 0.02); // estandarte

  // ---- Catedral gótica detrás, con contrafuertes, pináculos, rosetón y portada iluminada ----
  const cx = x + side * 9.5;
  const cz = z + 8;
  const CW = 13;
  const CL = 22;
  b.box([CW, 11, CL], [cx, 5.5, cz], "#ead7ae", 0.14);
  b.box([CW - 4, 4.5, CL - 2], [cx, 13.2, cz], "#dcc79a", 0.1);
  // Cimborrio y linterna
  b.box([5, 3, 5], [cx, 17, cz + 2], "#e5d2a6", 0.08);
  for (let k = 0; k < 4; k++) b.shape(cone, [cx + (k % 2 ? 2 : -2), 19.4, cz + 2 + (k < 2 ? 2 : -2)], [0.35, 1.8, 0.35], "#e5d2a6", 0.03);
  const front = cz - CL / 2; // fachada hacia la calle de la Giralda (-z)
  for (let i = 0; i <= 6; i++) {
    for (const s2 of [-1, 1]) {
      const bx = cx + s2 * (CW / 2 + 0.5);
      const bz = front + 1 + i * 3.4;
      b.box([1.1, 9, 1.0], [bx, 4.5, bz], "#dcc79a", 0.06);
      b.shape(cone, [bx, 10.6, bz], [0.45, 2.6, 0.45], "#ead7ae", 0.04);
      // Arbotante
      b.shape(box(0.4, 0.4, 2.4).rotateZ(s2 * 0.6), [cx + s2 * (CW / 2 - 0.4), 10.4, bz], [1, 1, 1], "#dcc79a", 0.03);
      // Ventanal gótico iluminado
      if (i < 6) archOn(b, cx + s2 * (CW / 2 + 0.02), 4.5, bz + 1.7, s2 > 0 ? 0 : Math.PI, 1.4, 4.2, 0.08, "#ffcf7a", true, true);
    }
  }
  // Portada principal con arquivoltas apuntadas, puerta y rosetón
  for (let k = 0; k < 4; k++) archOn(b, cx, 0, front - 0.05 - k * 0.12, -Math.PI / 2, 4.6 - k * 0.7, 7.2 - k * 0.7, 0.12, k % 2 ? "#ead7ae" : "#c9b48a", true);
  archOn(b, cx, 0, front - 0.55, -Math.PI / 2, 1.9, 3.8, 0.08, "#4a2f25", true);
  b.shape(cyl(1.9, 1.9, 0.25, 24).rotateX(Math.PI / 2), [cx, 8.8, front - 0.1], [1, 1, 1], "#c9b48a", 0.03);
  lit(b, cyl(1.6, 1.6, 0.2, 24).rotateX(Math.PI / 2), [cx, 8.8, front - 0.2], [1, 1, 1], "#ffb860");
  for (let k = 0; k < 8; k++) b.shape(box(0.1, 3.1, 0.1).rotateZ((k / 8) * Math.PI), [cx, 8.8, front - 0.28], [1, 1, 1], "#7a6040", 0);
  // Gárgolas y pináculos en la cornisa de la fachada
  for (let k = -2; k <= 2; k++) b.shape(cone, [cx + k * 2.6, 12.5, front + 0.3], [0.4, 2.2, 0.4], "#ead7ae", 0.03);
}

// ======================================================================================
// Torre del Oro a orillas del Guadalquivir (ocupa el lado s del tramo)
// ======================================================================================
export function torreOro2(b0: Builder, rnd: Rnd, s: number, mid: number) {
  const b = inkFix(b0);
  // Río de noche con reflejos de las farolas y muelle de piedra
  b.box([30, 0.06, 40], [s * 37, -0.02, mid], "#1e4a7a");
  for (let i = 0; i < 40; i++) {
    const x = s * (24 + rnd() * 26);
    const z = mid - 18 + rnd() * 36;
    lit(b, box(0.9 + rnd() * 1.6, 0.01, 0.1), [x, 0.03, z], [1, 1, 1], rnd() < 0.5 ? "#ffd27a" : "#9fd3f5");
  }
  b.box([1.6, 0.9, 40], [s * 22.6, 0.0, mid], "#c9b48a", 0.04); // muro del muelle
  b.box([1.8, 0.14, 40], [s * 22.5, 0.5, mid], "#e2d2a8", 0.03);
  b.box([8, 0.14, 40], [s * 17.6, 0.0, mid], "#e3b04b"); // paseo de albero
  // Barandilla del muelle con farolas
  for (let z = mid - 19; z <= mid + 19; z += 1.2) b.box([0.06, 0.9, 0.06], [s * 21.9, 0.95, z], "#26232e", 0);
  b.box([0.08, 0.06, 40], [s * 21.9, 1.4, mid], "#26232e", 0);
  for (let z = mid - 16; z <= mid + 16; z += 8) {
    b.box([0.14, 3.4, 0.14], [s * 21.7, 2.2, z], "#26232e", 0.02);
    lit(b, box(0.38, 0.5, 0.38), [s * 21.7, 4.1, z], [1, 1, 1]);
    b.shape(cone, [s * 21.7, 4.5, z], [0.3, 0.3, 0.3], "#26232e", 0.01);
  }
  // Barco turístico iluminado
  {
    const bx = s * 32;
    const bz = mid + 9;
    b.box([3.2, 1.0, 9], [bx, 0.45, bz], "#f4f1ea", 0.05);
    b.shape(cone.clone().rotateX(Math.PI / 2), [bx, 0.45, bz + 5.2], [1.6, 1.6, 0.55], "#f4f1ea", 0.04);
    b.box([2.6, 1.1, 5.2], [bx, 1.5, bz - 0.4], "#2d5c9e", 0.04);
    for (let k = -2; k <= 2; k++) for (const d of [-1, 1]) lit(b, box(0.05, 0.5, 0.7), [bx + d * 1.31, 1.55, bz - 0.4 + k * 0.95], [1, 1, 1]);
    b.box([2.8, 0.1, 5.6], [bx, 2.1, bz - 0.4], "#f4f1ea", 0.03);
    for (let k = 0; k < 10; k++) lit(b, ball, [bx + (k % 2 ? 1.3 : -1.3), 2.2, bz - 3 + k * 0.6], [0.06, 0.06, 0.06]);
  }
  // ---- La torre: tres cuerpos ----
  const tx = s * 18.6;
  const tz = mid - 3;
  const gold = "#e6bd6a"; // piedra dorada bañada por los focos
  const gold2 = "#f0cc7e";
  // Primer cuerpo: dodecágono con almenas y ventanas
  const R1 = 3.4;
  const H1 = 9.5;
  b.shape(prism(R1, H1, 12), [tx, H1 / 2, tz], [1, 1, 1], gold, 0.1);
  b.shape(prism(R1 + 0.15, 0.6, 12), [tx, 0.3, tz], [1, 1, 1], "#c9a05a", 0.04); // zócalo
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rf = R1 * Math.cos(Math.PI / 12);
    // Almenas escalonadas
    b.box([0.75, 1.0, 0.75], [tx + ca * (rf - 0.25), H1 + 0.5, tz + sa * (rf - 0.25)], gold2, 0.04);
    b.shape(cone, [tx + ca * (rf - 0.25), H1 + 1.2, tz + sa * (rf - 0.25)], [0.36, 0.45, 0.36], gold2, 0.02);
    // Ventanas de arco en dos alturas, en caras alternas; la puerta mira al paseo
    if (i % 3 === 0) archOn(b, tx + ca * (rf + 0.02), 5.0, tz + sa * (rf + 0.02), a, 0.65, 1.5, 0.1, "#ffcf7a", false, true);
    if (i % 3 === 1) archOn(b, tx + ca * (rf + 0.02), 2.6, tz + sa * (rf + 0.02), a, 0.5, 1.1, 0.1, "#2a1c18");
    // Arquillos ciegos lobulados bajo el almenado
    archOn(b, tx + ca * (rf + 0.02), H1 - 1.6, tz + sa * (rf + 0.02), a, 1.0, 1.2, 0.08, "#c99a50");
  }
  // Puerta de entrada hacia la calle
  const ad = s > 0 ? Math.PI : 0;
  archOn(b, tx - s * (R1 * Math.cos(Math.PI / 12) + 0.03), 0, tz, ad, 1.4, 2.6, 0.12, "#4a2f25");
  // Segundo cuerpo: dodecágono de ladrillo con arcos polilobulados y almenas
  const R2 = 2.1;
  const H2 = 4.2;
  b.shape(prism(R2, H2, 12), [tx, H1 + H2 / 2, tz], [1, 1, 1], "#e2a66a", 0.08);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const rf = R2 * Math.cos(Math.PI / 12);
    archOn(b, tx + Math.cos(a) * (rf + 0.02), H1 + 0.9, tz + Math.sin(a) * (rf + 0.02), a, 0.6, 1.9, 0.08, i % 2 ? "#ffcf7a" : "#b8693f", false, i % 2 === 1);
    b.box([0.5, 0.7, 0.5], [tx + Math.cos(a) * (rf - 0.15), H1 + H2 + 0.35, tz + Math.sin(a) * (rf - 0.15)], "#e2a66a", 0.03);
  }
  // Tercer cuerpo (siglo XVIII): cilindro con ventanitas y cúpula dorada de azulejos
  b.shape(cyl(1.15, 1.25, 2.2, 16), [tx, H1 + H2 + 1.6, tz], [1, 1, 1], "#f6e6c2", 0.06);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    archOn(b, tx + Math.cos(a) * 1.18, H1 + H2 + 0.9, tz + Math.sin(a) * 1.18, a, 0.4, 1.0, 0.08, "#ffcf7a", false, true);
  }
  b.shape(cyl(1.35, 1.35, 0.18, 16), [tx, H1 + H2 + 2.75, tz], [1, 1, 1], "#f6e6c2", 0.03);
  b.shape(new THREE.SphereGeometry(1.2, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), [tx, H1 + H2 + 2.8, tz], [1, 1.15, 1], "#f2c14e", 0.05);
  for (let k = 0; k < 8; k++) b.shape(new THREE.TorusGeometry(1.2, 0.03, 4, 16, Math.PI).rotateY((k / 8) * Math.PI), [tx, H1 + H2 + 2.8, tz], [1, 1.15, 1], "#d9a43a", 0);
  b.shape(ball, [tx, H1 + H2 + 4.3, tz], [0.22, 0.22, 0.22], "#f2c14e", 0.02);
  b.shape(cyl(0.03, 0.03, 0.9, 4), [tx, H1 + H2 + 4.9, tz], [1, 1, 1], "#6b5a3a", 0);
  // Focos que bañan la torre desde el suelo
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    b.box([0.4, 0.3, 0.4], [tx + Math.cos(a) * (R1 + 0.8), 0.15, tz + Math.sin(a) * (R1 + 0.8)], "#26232e", 0.02);
    lit(b, box(0.26, 0.05, 0.26), [tx + Math.cos(a) * (R1 + 0.8), 0.32, tz + Math.sin(a) * (R1 + 0.8)], [1, 1, 1], "#fff2c4");
  }
  // Palmeras del paseo
  for (const pz of [mid + 6, mid + 14, mid - 13]) {
    const px = s * 16.4;
    for (let y = 0; y < 5.5; y += 0.5) b.box([0.34, 0.52, 0.34], [px + Math.sin(y * 0.3) * 0.2, y + 0.25, pz], (y * 2) % 2 ? "#a87a4a" : "#8f6538", 0.03);
    for (let k = 0; k < 8; k++) {
      const g = box(0.38, 0.06, 2.1).translate(0, 0, 1.05).rotateX(0.5).rotateY((k / 8) * Math.PI * 2);
      b.shape(g, [px + 0.2, 5.6, pz], [1, 1, 1], k % 2 ? "#3a9a44" : "#2f8a3a", 0.03);
    }
  }
}

// ======================================================================================
// Plaza de España: semicírculo de ladrillo con galería de arcos, torres barrocas,
// canal con barcas, puentes de cerámica y bancos de las provincias (ocupa el lado s)
// ======================================================================================
export function plazaEspana2(b0: Builder, rnd: Rnd, s: number, mid: number) {
  const b = inkFix(b0);
  const brick = "#cf7a4c";
  const brickDk = "#a95a36";
  const marble = "#f4ead6";
  const blue = "#2d5c9e";
  const tiles = ["#2d5c9e", "#f2c14e", "#f4f1ea", "#3a8a5a", "#c8553d"];
  const cx = s * 18.5; // centro del semicírculo (cerca de la calle para que se vea entera)
  const R = 13; // radio de la fachada
  // Suelo de la plaza con losas
  b.box([34, 0.1, 40], [s * 30, -0.02, mid], "#e3c294");
  for (let gz = mid - 19; gz < mid + 20; gz += 2) b.box([33, 0.01, 0.06], [s * 30, 0.035, gz], "#c9a57a", 0);
  const at = (a: number, r: number): [number, number] => [cx + s * Math.cos(a) * r, mid + Math.sin(a) * r];
  const rotOf = (a: number) => -s * a;
  const seg = (a: number, r: number, y: number, w: number, h: number, d: number, c: string, o = 0.04) => {
    const [x, z] = at(a, r);
    b.shape(box(d, h, w).rotateY(rotOf(a)), [x, y, z], [1, 1, 1], c, o);
  };
  const glowSeg = (a: number, r: number, y: number, w: number, h: number, d: number, c: string) => {
    const [x, z] = at(a, r);
    lit(b, box(d, h, w).rotateY(rotOf(a)), [x, y, z], [1, 1, 1], c);
  };
  // Normal de la fachada hacia el centro de la plaza (el arco abre hacia la calle)
  const inward = (a: number) => (s > 0 ? Math.PI - a : a);

  // ---- Edificio en semicírculo ----
  const N = 22;
  const A0 = -1.3;
  const A1 = 1.3;
  for (let i = 0; i < N; i++) {
    const a = A0 + ((i + 0.5) / N) * (A1 - A0);
    const w = ((A1 - A0) / N) * R + 0.05;
    seg(a, R + 1.2, 4.2, w, 8.4, 3.4, brick, 0.05); // cuerpo
    // Galería: arcos de medio punto en planta baja con luz cálida dentro
    const [gx, gz] = at(a, R - 0.5);
    lit(b, box(0.6, 2.6, w * 0.55).rotateY(rotOf(a)), [gx + s * Math.cos(a) * 0.9, 1.3, gz + Math.sin(a) * 0.9], [1, 1, 1], "#ffcf7a");
    archOn(b, gx, 0, gz, inward(a), w * 0.62, 3.0, 0.4, "#3a2216");
    seg(a, R - 0.55, 3.3, w, 0.35, 0.35, marble, 0.02); // imposta
    // Planta noble: ventana con balcón y recercado de mármol
    const [wx, wz] = at(a, R - 0.48);
    archOn(b, wx, 4.4, wz, inward(a), w * 0.42, 1.9, 0.1, marble);
    archOn(b, wx - s * Math.cos(a) * 0.02, 4.5, wz - Math.sin(a) * 0.02, inward(a), w * 0.3, 1.6, 0.1, rnd() < 0.5 ? "#ffcf7a" : "#3a4a6b", false, true);
    seg(a, R - 0.8, 4.35, w * 0.5, 0.12, 0.7, marble, 0.02);
    // Segunda planta: óculo
    const [ox, oz] = at(a, R - 0.45);
    b.shape(cyl(0.35, 0.35, 0.1, 12).rotateZ(Math.PI / 2).rotateY(rotOf(a)), [ox, 7.0, oz], [1, 1, 1], marble, 0.02);
    // Pilastras de ladrillo entre vanos
    const ap = A0 + (i / N) * (A1 - A0);
    seg(ap, R - 0.5, 4.2, 0.35, 8.4, 0.35, brickDk, 0.02);
    // Cornisa, balaustrada y tejado
    seg(a, R + 1.2, 8.55, w + 0.02, 0.3, 3.9, marble, 0.03);
    seg(a, R - 0.35, 9.05, w, 0.7, 0.2, marble, 0);
    seg(a, R + 1.5, 9.0, w, 0.9, 2.6, "#b8483e", 0.03);
  }
  // Cuerpo central más alto con la gran portada
  {
    const a = 0;
    const [x, z] = at(a, R + 1.2);
    b.box([3.6, 11.5, 6], [x, 5.75, z], brick, 0.08);
    b.box([3.8, 0.4, 6.4], [x, 11.6, z], marble, 0.04);
    b.box([1.6, 1.4, 2.4], [x, 12.5, z], marble, 0.04); // remate con escudo
    b.shape(ball, [x - s * 0.8, 12.6, z], [0.5, 0.6, 0.12], ochreOr(), 0.02);
    const [px, pz] = at(a, R - 0.5);
    archOn(b, px, 0, pz, inward(a), 2.6, 5.2, 0.4, marble);
    lit(b, box(0.4, 4.0, 1.9), [px + s * 0.5, 2.0, pz], [1, 1, 1], "#ffcf7a");
    archOn(b, px - s * 0.05, 6.4, pz, inward(a), 1.4, 2.6, 0.2, marble);
    lit(b, box(0.2, 2.0, 0.9), [px + s * 0.1, 7.4, pz], [1, 1, 1], "#ffcf7a");
  }
  // ---- Torres barrocas en los extremos ----
  for (const d of [-1, 1]) {
    const a = 1.45 * d;
    const [x, z] = at(a, R + 1.0);
    b.box([3.4, 14, 3.4], [x, 7, z], brick, 0.08);
    for (let y = 2; y < 13; y += 3.2) {
      for (const [fx, fz, ang] of [[1, 0, 0], [-1, 0, Math.PI], [0, 1, Math.PI / 2], [0, -1, -Math.PI / 2]] as const) {
        archOn(b, x + fx * 1.72, y, z + fz * 1.72, ang, 0.7, 1.6, 0.08, y > 8 ? "#ffcf7a" : marble, false, y > 8);
      }
    }
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.box([0.4, 14, 0.4], [x + dx * 1.6, 7, z + dz * 1.6], marble, 0.03);
    // Cuerpos superiores: campanario, linterna y chapitel de cerámica azul y blanca
    b.box([3.8, 0.4, 3.8], [x, 14.2, z], marble, 0.05);
    b.box([2.6, 2.8, 2.6], [x, 15.8, z], brick, 0.06);
    for (const [fx, fz, ang] of [[1, 0, 0], [-1, 0, Math.PI], [0, 1, Math.PI / 2], [0, -1, -Math.PI / 2]] as const)
      archOn(b, x + fx * 1.32, 14.7, z + fz * 1.32, ang, 1.2, 2.2, 0.08, "#ffd27a", false, true);
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.shape(ball, [x + dx * 1.5, 17.5, z + dz * 1.5], [0.25, 0.32, 0.25], marble, 0.02);
    b.box([2.9, 0.3, 2.9], [x, 17.35, z], marble, 0.04);
    b.shape(prism(1.0, 1.8, 8), [x, 18.4, z], [1, 1, 1], marble, 0.05);
    b.shape(new THREE.SphereGeometry(1.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), [x, 19.3, z], [1, 1.1, 1], blue, 0.04);
    b.shape(cone, [x, 21.2, z], [0.35, 2.4, 0.35], blue, 0.03);
    b.shape(ball, [x, 22.5, z], [0.15, 0.15, 0.15], "#f2c14e", 0.02);
  }

  // ---- Canal en semicírculo con barandilla de cerámica, puentes y barcas ----
  const rc = R - 4.6;
  const M = 34;
  for (let i = 0; i < M; i++) {
    const a = -1.32 + ((i + 0.5) / M) * 2.64;
    const w = (2.64 / M) * rc + 0.06;
    seg(a, rc, 0.0, w, 0.06, 2.2, "#1e4f8a", 0); // agua
    lit(b, box(0.05, 0.01, w * 0.6).rotateY(rotOf(a)), [at(a, rc + (rnd() - 0.5))[0], 0.05, at(a, rc)[1]], [1, 1, 1], "#8fc6ff");
    for (const side2 of [-1, 1]) {
      const rr = rc + side2 * 1.25;
      seg(a, rr, 0.2, w, 0.4, 0.3, marble, 0.02); // pretil
      // Balaustres de cerámica azul y blanca
      const [bx, bz] = at(a, rr);
      b.shape(cyl(0.07, 0.07, 0.55, 6), [bx, 0.65, bz], [1, 1, 1], i % 2 ? blue : "#f4f1ea", 0);
      seg(a, rr, 0.95, w, 0.1, 0.3, marble, 0.01);
    }
  }
  // Cuatro puentes con barandas de cerámica
  for (const a of [-0.85, -0.28, 0.28, 0.85]) {
    const [x, z] = at(a, rc);
    const g = box(3.0, 0.35, 2.0).rotateY(rotOf(a));
    b.shape(g, [x, 0.7, z], [1, 1, 1], marble, 0.04);
    archOn(b, x, 0, z, inward(a) + Math.PI / 2, 1.2, 0.6, 2.0, "#1a2a44");
    for (const dd of [-0.95, 0.95]) {
      const ox = Math.cos(a + Math.PI / 2) * dd * s;
      const oz = Math.sin(a + Math.PI / 2) * dd;
      b.shape(box(3.0, 0.6, 0.18).rotateY(rotOf(a)), [x + ox, 1.15, z + oz], [1, 1, 1], tiles[(Math.round(a * 10) + 20) % tiles.length], 0.02);
      b.shape(box(3.1, 0.1, 0.24).rotateY(rotOf(a)), [x + ox, 1.5, z + oz], [1, 1, 1], marble, 0.01);
      // Farolas de los puentes
      for (const e of [-1.5, 1.5]) {
        const lx = x + ox + Math.cos(a) * e * s;
        const lz = z + oz + Math.sin(a) * e;
        b.shape(cyl(0.05, 0.07, 1.4, 6), [lx, 2.2, lz], [1, 1, 1], "#26232e", 0);
        lit(b, ball, [lx, 3.0, lz], [0.18, 0.22, 0.18]);
      }
    }
  }
  // Barcas de remos en el canal
  for (const a of [-1.05, 0.55]) {
    const [x, z] = at(a, rc);
    const g = box(0.9, 0.35, 2.0).rotateY(rotOf(a) + Math.PI / 2);
    b.shape(g, [x, 0.18, z], [1, 1, 1], a < 0 ? "#2d5c9e" : "#c8553d", 0.03);
  }
  // ---- Bancos de las provincias: azulejo de colores con mapa y escena ----
  const NB = 12;
  for (let i = 0; i < NB; i++) {
    const a = -1.2 + (i / (NB - 1)) * 2.4;
    const r = R - 2.4;
    const w = 1.7;
    // Respaldo de azulejo con un panel central (la escena de cada provincia)
    seg(a, r, 0.6, w, 1.2, 0.22, marble, 0.02);
    seg(a, r - 0.02, 0.72, w - 0.2, 0.8, 0.24, tiles[i % tiles.length], 0);
    seg(a, r - 0.03, 0.74, 0.7, 0.5, 0.25, tiles[(i + 2) % tiles.length], 0);
    seg(a, r - 0.4, 0.4, w, 0.14, 0.6, marble, 0.02); // asiento
    for (const e of [-0.85, 0.85]) {
      const [ex, ez] = at(a + e / r, r - 0.3);
      b.shape(box(0.6, 0.9, 0.18).rotateY(rotOf(a)), [ex, 0.45, ez], [1, 1, 1], blue, 0.02);
    }
  }
  // ---- Fuente central de Vicente Traver ----
  const fx = cx - s * 2;
  b.shape(cyl(2.6, 2.8, 0.6, 24), [fx, 0.3, mid], [1, 1, 1], marble, 0.05);
  b.shape(cyl(2.3, 2.3, 0.15, 24), [fx, 0.62, mid], [1, 1, 1], "#2a6aa8", 0);
  lit(b, cyl(2.0, 2.0, 0.02, 24), [fx, 0.71, mid], [1, 1, 1], "#6ab8ff");
  b.shape(cyl(1.0, 1.2, 0.8, 16), [fx, 1.0, mid], [1, 1, 1], marble, 0.04);
  b.shape(cyl(0.3, 0.4, 1.6, 10), [fx, 2.2, mid], [1, 1, 1], marble, 0.03);
  b.shape(cyl(0.8, 0.5, 0.25, 14), [fx, 3.1, mid], [1, 1, 1], marble, 0.03);
  lit(b, cone, [fx, 3.9, mid], [0.25, 1.4, 0.25], "#cfe8ff");
  // Farolas de la plaza
  for (const a of [-1.0, -0.5, 0.5, 1.0]) {
    const [x, z] = at(a, R - 7.8);
    b.shape(cyl(0.08, 0.12, 3.2, 6), [x, 1.6, z], [1, 1, 1], "#26232e", 0.02);
    for (const e of [-0.4, 0.4]) lit(b, ball, [x, 3.3, z + e], [0.2, 0.25, 0.2]);
  }
}
const ochreOr = () => "#e9b949";
