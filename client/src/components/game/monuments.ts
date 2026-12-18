import * as THREE from "three";

// Monumentos de cómic, construidos con piezas sencillas que se juntan en una sola malla.
// (x, z) es el centro del solar; side indica hacia qué lado queda la calle (-1 o 1).
type V3 = [number, number, number];
export type Builder = {
  box(size: V3, pos: V3, color: string, outline?: number): void;
  shape(geometry: THREE.BufferGeometry, pos: V3, scale: V3, color: string, outline?: number): void;
  piece?(name: string, pos: V3, rotY: number, scale: V3, rc?: import("./kenney").Recolor, outline?: number): void;
  glow?(geometry: THREE.BufferGeometry, pos: V3, scale: V3, color: string): void;
};

// Envuelve un constructor para levantar el monumento a escala alrededor de (cx, 0, cz)
export function scaled(b: Builder, cx: number, cz: number, k: number, ky = k, base = 0): Builder {
  const at = (p: V3): V3 => [cx + (p[0] - cx) * k, base + p[1] * ky, cz + (p[2] - cz) * k];
  return {
    box: (size, pos, color, outline) => b.box([size[0] * k, size[1] * ky, size[2] * k], at(pos), color, outline),
    // El contorno de las piezas redondeadas es relativo a su tamaño: se reduce con la escala
    shape: (geo, pos, scale, color, outline) => b.shape(geo, at(pos), [scale[0] * k, scale[1] * ky, scale[2] * k], color, outline ? outline * Math.min(k, ky) * 0.6 : 0),
    glow: b.glow ? (geo, pos, scale, color) => b.glow!(geo, at(pos), [scale[0] * k, scale[1] * ky, scale[2] * k], color) : undefined,
    piece: b.piece ? (name, pos, rotY, scale, rc, outline) => b.piece!(name, at(pos), rotY, [scale[0] * k, scale[1] * ky, scale[2] * k], rc, outline !== undefined ? outline * Math.min(k, ky) * 1.6 : undefined) : undefined,
  };
}

const cyl8 = (rt: number, rb: number, h: number) => new THREE.CylinderGeometry(rt, rb, h, 8);
const cone = new THREE.ConeGeometry(1, 1, 8);
const ball = new THREE.IcosahedronGeometry(1, 1);

// ---------- Sagrada Familia (Barcelona) ----------
export function sagradaFamilia(b: Builder, x: number, z: number) {
  const stone = "#d8b98c";
  const stoneDark = "#b8956a";
  const mosaic = ["#ffcc2e", "#e8392f", "#ffffff", "#3cb371", "#ff8a1a"];

  // Nave con tejado escalonado
  b.box([11, 9, 20], [x, 4.5, z], stone, 0.15);
  b.box([9, 3, 18], [x, 10.5, z], stoneDark, 0.12);
  b.box([6, 2.5, 16], [x, 13.2, z], stone, 0.1);
  // Ventanales
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) b.box([0.15, 4, 1.2], [x + s * 5.55, 5, z + i * 2.6], "#5b6fa8", 0.05);

  // Torres de las fachadas: cuatro delante (hacia el jugador) y cuatro detrás
  const tower = (tx: number, tz: number, h: number, i: number) => {
    b.shape(cyl8(0.55, 1.25, h), [tx, h / 2, tz], [1, 1, 1], stone, 0.1);
    for (let y = 3; y < h - 3; y += 2.2) b.box([0.25, 1.2, 0.25], [tx, y, tz - 1.0 + y * 0.02], "#4a3b30", 0);
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) b.box([0.18, h * 0.8, 0.18], [tx + Math.cos(a) * 0.95, h * 0.42, tz + Math.sin(a) * 0.95], stoneDark, 0);
    b.shape(ball, [tx, h + 0.7, tz], [0.75, 1.1, 0.75], mosaic[i % mosaic.length], 0.06);
    b.shape(ball, [tx, h + 1.6, tz], [0.4, 0.4, 0.4], mosaic[(i + 2) % mosaic.length], 0.05);
    b.box([0.12, 0.9, 0.12], [tx, h + 2.3, tz], "#ffffff", 0.03);
  };
  [-4.2, -1.5, 1.5, 4.2].forEach((dx, i) => tower(x + dx, z - 10.5, i === 1 || i === 2 ? 24 : 21, i));
  [-4.2, -1.5, 1.5, 4.2].forEach((dx, i) => tower(x + dx, z + 10.5, i === 1 || i === 2 ? 20 : 17.5, i + 1));
  // Portada con pórtico
  b.box([7, 6, 1.2], [x, 3, z - 10.6], stoneDark, 0.1);
  for (const dx of [-2.2, 0, 2.2]) {
    b.box([1.4, 3.6, 0.3], [x + dx, 1.8, z - 11.25], "#4a3b30", 0.05);
    b.shape(cone, [x + dx, 7, z - 11.2], [1.1, 3.4, 0.5], stoneDark, 0.06);
  }
  // El ciprés verde de la fachada del Nacimiento, con palomas blancas
  b.shape(cone, [x, 9.5, z - 11.4], [1.2, 5, 1.2], "#2f7a3a", 0.07);
  for (const [dx, dy] of [[-0.6, 8.6], [0.5, 9.8], [-0.2, 11]]) b.shape(ball, [x + dx, dy, z - 12.3], [0.25, 0.2, 0.25], "#ffffff", 0.04);

  // Torre central, la más alta, con la estrella
  b.shape(cyl8(0.8, 2.2, 32), [x, 16, z], [1, 1, 1], stone, 0.12);
  b.shape(cone, [x, 33.5, z], [1.1, 3, 1.1], "#f2e6d0", 0.08);
  b.shape(ball, [x, 35.6, z], [0.8, 0.8, 0.8], "#ffffff", 0.06);
  // Cuatro torres de los evangelistas alrededor
  [[-3, -3], [3, -3], [-3, 3], [3, 3]].forEach(([dx, dz], i) => {
    b.shape(cyl8(0.6, 1.4, 25), [x + dx, 12.5, z + dz], [1, 1, 1], stone, 0.1);
    b.shape(ball, [x + dx, 26, z + dz], [0.9, 1.2, 0.9], mosaic[(i + 1) % mosaic.length], 0.06);
  });

  // Grúa: la Sagrada Familia siempre está en obras
  const cx = x + 8.5;
  const cz = z - 2;
  for (let y = 0; y < 34; y += 2) {
    b.box([0.9, 2, 0.08], [cx, y + 1, cz - 0.45], "#f2b01e", 0.03);
    b.box([0.9, 2, 0.08], [cx, y + 1, cz + 0.45], "#f2b01e", 0.03);
    b.box([0.08, 2, 0.9], [cx - 0.45, y + 1, cz], "#f2b01e", 0.03);
  }
  b.box([20, 0.7, 0.7], [cx - 6, 34.3, cz], "#f2b01e", 0.06);
  b.box([2.2, 1.8, 1.4], [cx + 3.5, 33.6, cz], "#5b5f6b", 0.06);
  b.box([1.6, 1.4, 1.4], [cx, 35.3, cz], "#e8392f", 0.06);
  b.box([0.06, 14, 0.06], [cx - 12, 27, cz], "#222222", 0);
  b.box([0.8, 0.5, 0.8], [cx - 12, 19.8, cz], "#5b5f6b", 0.04);
}

// ---------- La Giralda y la catedral (Sevilla) ----------
export function giralda(b: Builder, x: number, z: number) {
  const brick = "#d98a52";
  const brickLight = "#f1c08a";
  const white = "#f7efdc";
  const yellow = "#f2c14e";
  const gx = x - 3;
  const gz = z - 7;

  // Catedral: bloque gótico con contrafuertes y pináculos
  b.box([12, 10, 16], [x + 2.5, 5, z + 3], "#e8d7b0", 0.15);
  b.box([8, 4, 14], [x + 2.5, 12, z + 3], "#dcc79a", 0.12);
  for (let mz = z - 4.5; mz <= z + 10.5; mz += 1.5) for (const s of [-1, 1]) b.box([0.6, 0.7, 0.6], [x + 2.5 + s * 5.8, 10.35, mz], "#e8d7b0", 0.04);
  b.shape(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 16).rotateX(Math.PI / 2), [x + 2.5, 7, z - 5.1], [1, 1, 1], "#5b6fa8", 0.02);
  b.box([2.4, 4, 0.4], [x + 2.5, 2, z - 5.05], "#4a2f25", 0.05);
  for (let i = 0; i < 5; i++) {
    for (const s of [-1, 1]) {
      const bx = x + 2.5 + s * 6.4;
      const bz = z - 3.5 + i * 3.2;
      b.box([0.9, 8, 0.9], [bx, 4, bz], "#dcc79a", 0.06);
      b.shape(cone, [bx, 9.3, bz], [0.45, 2.6, 0.45], "#e8d7b0", 0.05);
    }
  }

  // Caña de la Giralda (ladrillo con paños de sebka y ventanas)
  const H = 22;
  b.box([4.4, H, 4.4], [gx, H / 2, gz], brick, 0.15);
  for (let y = 3; y < H - 2; y += 4.5) {
    for (const [dx, dz, w, d] of [[-2.22, 0, 0.1, 2.6], [2.22, 0, 0.1, 2.6], [0, -2.22, 2.6, 0.1], [0, 2.22, 2.6, 0.1]] as const) {
      b.box([w, 3.2, d], [gx + dx, y + 1.6, gz + dz], brickLight, 0);
      b.box([w === 0.1 ? 0.14 : 0.7, 1.4, d === 0.1 ? 0.14 : 0.7], [gx + dx * 1.01, y + 1.4, gz + dz * 1.01], "#4a2f25", 0);
    }
  }
  // Campanario blanco con arcos
  b.box([4.8, 0.5, 4.8], [gx, H + 0.25, gz], white, 0.08);
  b.box([4.2, 4.5, 4.2], [gx, H + 2.75, gz], white, 0.1);
  for (const [dx, dz, w, d] of [[-2.12, 0, 0.1, 1.2], [2.12, 0, 0.1, 1.2], [0, -2.12, 1.2, 0.1], [0, 2.12, 1.2, 0.1]] as const) {
    for (const off of [-1.1, 1.1]) b.box([w === 0.1 ? 0.12 : 0.9, 2.4, d === 0.1 ? 0.12 : 0.9], [gx + dx + (d === 0.1 ? off : 0), H + 2.6, gz + dz + (w === 0.1 ? off : 0)], "#3a2a22", 0);
  }
  b.box([4.6, 0.4, 4.6], [gx, H + 5.2, gz], yellow, 0.06);
  b.box([3.2, 3, 3.2], [gx, H + 6.9, gz], white, 0.08);
  b.box([3.4, 0.3, 3.4], [gx, H + 8.5, gz], yellow, 0.05);
  b.box([2.2, 2.2, 2.2], [gx, H + 9.75, gz], white, 0.07);
  b.shape(ball, [gx, H + 11.3, gz], [1.1, 0.8, 1.1], yellow, 0.06);
  // El Giraldillo: figura con su escudo-veleta
  b.box([0.12, 1.6, 0.12], [gx, H + 12.6, gz], "#6b5a3a", 0.03);
  b.shape(ball, [gx, H + 13.6, gz], [0.35, 0.6, 0.35], "#7a6a3a", 0.04);
  b.box([0.08, 0.9, 0.7], [gx + 0.35, H + 13.8, gz], "#7a6a3a", 0.03);
}

// ---------- Catedral de Santiago, fachada del Obradoiro (Santiago de Compostela) ----------
// Granito con líquenes dorados, escalinata doble, gran ventanal entre columnas, frontón con el
// apóstol y dos torres barrocas de pisos con arcos de campanas, balaustradas y pináculos.
// Con piezas de Kenney (arcos, columnas, escaleras) donde las hay; si no, cajas.
export function santiago(b: Builder, x: number, z: number) {
  const granite = "#aaa492";
  const graniteDark = "#8d8879";
  const lichen = "#b9a467";
  const moss = "#7f8a62";
  const dark = "#2c2826";
  const glass = "#5b6fa8";
  const f = z - 6; // línea de la fachada (mira hacia el jugador, hacia -z)
  const stone = { stone: granite, wood: graniteDark, roof: moss, red: lichen };
  const FACE = Math.PI / 2; // la cara exterior de las piezas de pared mira a -z

  // Columna (pieza de Kenney o cilindro si no hay piezas)
  const column = (cx: number, y: number, cz: number, h: number, r = 0.32) => {
    if (b.piece) b.piece("pillar-stone", [cx, y, cz], 0, [r / 0.08, h, r / 0.08], stone, 0.03);
    else b.shape(cyl8(r, r, h), [cx, y + h / 2, cz], [1, 1, 1], granite, 0.04);
  };
  // Arco de medio punto en la fachada a la altura y; hueco oscuro detrás
  const arch = (cx: number, y: number, zf: number, w: number, h: number, depth = 0.6) => {
    if (b.piece) {
      // Fondo oscuro dentro del grosor de la pieza: solo se ve por el hueco del arco
      b.box([w * 0.96, h * 0.98, 0.02], [cx, y + h / 2, zf - 0.02], dark, 0);
      b.piece("wall-arch-top-detail", [cx - w / 4, y, zf - 0.05 + depth / 2], FACE, [depth, h, -w / 2], stone, 0.04);
      b.piece("wall-arch-top-detail", [cx + w / 4, y, zf - 0.05 + depth / 2], FACE, [depth, h, w / 2], stone, 0.04);
    } else {
      b.box([w * 0.92, h, 0.3], [cx, y + h / 2, zf - 0.1], dark, 0);
      b.box([w, h * 0.25, 0.4], [cx, y + h * 0.88, zf], granite, 0.05);
    }
  };
  // Balaustrada: pasamanos, zócalo y balaustres
  const balustrade = (cx: number, y: number, cz: number, w: number, d = 0.5) => {
    b.box([w, 0.22, d], [cx, y + 0.11, cz], granite, 0.04);
    b.box([w + 0.1, 0.2, d + 0.1], [cx, y + 0.95, cz], "#c9c2b0", 0.04);
    const n = Math.max(2, Math.round(w / 0.55));
    for (let i = 0; i < n; i++) b.box([0.16, 0.65, 0.16], [cx - w / 2 + (i + 0.5) * (w / n), y + 0.55, cz - d / 2 + 0.1], graniteDark, 0);
  };
  // Pináculo: pirámide con bola, típico del barroco compostelano
  const pinnacle = (cx: number, y: number, cz: number, h = 1.6) => {
    b.box([0.45, 0.35, 0.45], [cx, y + 0.17, cz], granite, 0.03);
    b.shape(cone, [cx, y + 0.35 + h / 2, cz], [0.28, h, 0.28], moss, 0.04);
    b.shape(ball, [cx, y + 0.45 + h, cz], [0.2, 0.2, 0.2], lichen, 0.03);
  };
  // Manchas de liquen dorado sobre la piedra
  const lichenAt = (cx: number, cy: number, zf: number, w: number) => {
    b.box([w * 0.7, w * 0.3, 0.06], [cx, cy, zf - 0.03], lichen, 0);
    b.box([w * 0.35, w * 0.25, 0.06], [cx + w * 0.3, cy - w * 0.22, zf - 0.03], lichen, 0);
  };

  // ----- Escalinata doble y plataforma -----
  b.box([18, 2.6, 4.2], [x, 1.3, f - 2.1], graniteDark, 0.1);
  balustrade(x, 2.6, f - 4.0, 9);
  for (const sx of [-1, 1]) {
    // Tramos que suben de frente a cada lado de la plataforma
    const stx = x + sx * 6.8;
    const run = 1.05;
    if (b.piece) for (let k = 0; k < 3; k++) b.piece("stairs-wide-stone-handrail", [stx, k * 0.867, f - 4.2 - run / 2 - (2 - k) * run], -Math.PI / 2, [run, 0.867, 3.4], stone, 0.03);
    else for (let k = 0; k < 4; k++) b.box([3.4, 0.65, 1.1], [stx, 0.32 + k * 0.65, f - 7 + k * 1.1], k % 2 ? granite : graniteDark, 0.05);
    balustrade(x + sx * 3.3, 2.6, f - 4.0, 2.8);
    pinnacle(x + sx * 8.6, 2.6, f - 3.9, 1.2);
  }

  // ----- Nave y cimborrio detrás -----
  b.box([10, 15, 18], [x, 7.5, z + 7], granite, 0.15);
  b.box([8, 2.5, 17], [x, 16.2, z + 7], graniteDark, 0.1);
  b.shape(cyl8(2.8, 3, 6), [x, 20.5, z + 6], [1, 1, 1], granite, 0.1);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pinnacle(x + Math.cos(a) * 3, 23.5, z + 6 + Math.sin(a) * 3, 1);
  }
  b.shape(ball, [x, 24.5, z + 6], [2.5, 1.9, 2.5], moss, 0.08);
  b.box([0.25, 2, 0.25], [x, 27, z + 6], "#f2e6d0", 0.04);

  // ----- Cuerpo central -----
  b.box([10.4, 26, 6], [x, 13, f + 3], granite, 0.15);
  // Pórtico de entrada (arco grande) entre columnas
  arch(x, 2.6, f, 3.6, 5.2);
  for (const sx of [-1, 1]) for (const o of [2.4, 3.3]) column(x + sx * o, 2.6, f - 0.45, 6.2);
  b.box([10.6, 0.5, 1.2], [x, 9.05, f - 0.3], "#c9c2b0", 0.06);
  // El gran ventanal (el "espejo" de la catedral) con parteluces
  b.box([5.4, 10, 0.3], [x, 15, f - 0.02], glass, 0.08);
  for (const dx of [-1.8, -0.6, 0.6, 1.8]) b.box([0.2, 10, 0.35], [x + dx, 15, f - 0.08], graniteDark, 0);
  for (const y of [12, 15, 18]) b.box([5.4, 0.2, 0.35], [x, y, f - 0.08], graniteDark, 0);
  b.box([6.2, 0.6, 0.5], [x, 20.2, f - 0.2], granite, 0.05);
  for (const sx of [-1, 1]) for (const o of [3.4, 4.4]) column(x + sx * o, 9.3, f - 0.45, 11);
  balustrade(x, 20.5, f - 0.2, 10.4, 0.8);
  // Frontón escalonado con el apóstol peregrino
  b.box([7.4, 5, 4.6], [x, 23.5, f + 3], granite, 0.12);
  arch(x, 21.4, f, 2.6, 3.8, 0.5);
  for (const sx of [-1, 1]) arch(x + sx * 3.4, 22, f, 1.2, 2.4, 0.4);
  for (const sx of [-1, 1]) pinnacle(x + sx * 3.4, 26, f + 1, 1.8);
  b.box([4.2, 3.6, 4], [x, 27.8, f + 3], graniteDark, 0.1);
  b.box([1.6, 0.5, 1.2], [x, 29.85, f + 1.6], granite, 0.05);
  // Santiago: túnica, capa, sombrero de peregrino y bordón
  b.shape(cone, [x, 31.2, f + 1.6], [0.75, 2.4, 0.6], "#cfc7b4", 0.05);
  b.shape(ball, [x, 32.7, f + 1.6], [0.35, 0.38, 0.35], "#d8d0bc", 0.04);
  b.shape(cyl8(0.75, 0.75, 0.1), [x, 33, f + 1.6], [1, 1, 1], "#bfb7a2", 0.03);
  b.box([0.1, 3, 0.1], [x + 0.75, 31.5, f + 1.4], "#bfb7a2", 0.02);
  for (const [dx, dy] of [[-4.2, 7], [3.9, 11], [-3.6, 19], [3.1, 23], [-4.6, 14], [2.2, 4]] as const) lichenAt(x + dx, dy, f, 1.2);

  // ----- Las dos torres barrocas -----
  for (const sx of [-1, 1]) {
    const tx = x + sx * 7.6;
    const tz = f + 1.8;
    // Base cuadrada con puerta y ventanas
    const baseW = 5.2;
    b.box([baseW, 20, baseW], [tx, 10, tz], granite, 0.12);
    for (const o of [-1, 1]) column(tx + o * (baseW / 2 - 0.2), 0, tz - baseW / 2 - 0.25, 20, 0.36);
    arch(tx, 12, tz - baseW / 2, 1.8, 3.6, 0.4);
    arch(tx, 3.2, tz - baseW / 2, 1.6, 3.4, 0.4);
    b.box([baseW + 0.3, 0.35, 0.5], [tx, 9.5, tz - baseW / 2 - 0.1], "#c9c2b0", 0.04);
    lichenAt(tx - sx * 1.2, 16, tz - baseW / 2, 1.4);
    // Pisos de campanas cada vez más estrechos
    const tiers: [number, number][] = [[4.6, 7], [3.9, 6], [3.1, 5]];
    let y = 20;
    tiers.forEach(([w, h], i) => {
      b.box([w + 0.8, 0.45, w + 0.8], [tx, y + 0.22, tz], "#c9c2b0", 0.06);
      balustrade(tx, y + 0.45, tz - w / 2 - 0.35, w + 0.6, 0.4);
      for (const cx of [-1, 1]) for (const cz of [-1, 1]) pinnacle(tx + cx * (w / 2 + 0.25), y + 0.45, tz + cz * (w / 2 + 0.25), 1.4 - i * 0.2);
      y += 0.45;
      b.box([w, h, w], [tx, y + h / 2, tz], i % 2 ? graniteDark : granite, 0.1);
      // Arco de campanas en la cara que mira al jugador y en la de fuera, con columnas
      arch(tx, y + h * 0.18, tz - w / 2, w * 0.5, h * 0.66, 0.35);
      for (const o of [-1, 1]) column(tx + o * (w / 2 - 0.15), y, tz - w / 2 - 0.15, h, 0.22);
      b.box([0.3, h * 0.5, w * 0.4], [tx + sx * (w / 2 + 0.02), y + h * 0.5, tz], dark, 0);
      y += h;
    });
    // Linterna octogonal, cúpula y cruz
    b.box([2.8, 0.4, 2.8], [tx, y + 0.2, tz], "#c9c2b0", 0.05);
    b.shape(cyl8(1, 1.1, 2.4), [tx, y + 1.6, tz], [1, 1, 1], granite, 0.06);
    b.box([0.6, 1.4, 0.2], [tx, y + 1.6, tz - 1.05], dark, 0);
    b.shape(ball, [tx, y + 3.3, tz], [1.15, 1.2, 1.15], moss, 0.06);
    b.shape(ball, [tx, y + 4.6, tz], [0.32, 0.32, 0.32], lichen, 0.03);
    b.box([0.2, 1.6, 0.2], [tx, y + 5.6, tz], "#f2e6d0", 0.03);
    b.box([0.8, 0.2, 0.2], [tx, y + 5.9, tz], "#f2e6d0", 0.03);
  }
}

// ---------- Puerta de Alcalá (Madrid) ----------
export function puertaAlcala(b: Builder, x: number, z: number) {
  // Puerta de Alcalá: cinco vanos (tres arcos de medio punto y dos puertas adinteladas),
  // columnas jónicas, almohadillado en los extremos, cornisa con dentículos, ático con
  // frontón y escudo, trofeos militares y figuras de niños. Las dos caras iguales.
  const stone = "#f1e8d4";
  const stone2 = "#e4d9c1";
  const granite = "#bdb5a3";
  const dark = "#2e2924";
  const D = 3; // fondo del cuerpo
  const tri = new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(-Math.PI / 2).translate(0, 0.5, 0); // prisma triangular (base en y=0)
  const archFill = new THREE.CylinderGeometry(1, 1, 1, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2);
  const ring = (r: number, t: number) => new THREE.TorusGeometry(r, t, 5, 18, Math.PI);
  const col = new THREE.CylinderGeometry(1, 1, 1, 14);

  // Basamento de granito y cuerpo
  b.box([17.2, 0.5, D + 1.4], [x, 0.25, z], granite, 0.08);
  b.box([16.6, 1.3, D + 0.6], [x, 1.0, z], granite, 0.1);
  b.box([16, 7.4, D], [x, 5.35, z], stone, 0.14);

  for (const sd of [-1, 1]) {
    const f = z + (sd * D) / 2; // plano de la cara
    const o = (d: number) => f + sd * d; // hacia fuera

    // Calles extremas almohadilladas con puerta adintelada
    for (const ex of [-6.6, 6.6]) {
      for (let y = 2.0; y < 8.8; y += 0.62) b.box([2.9, 0.06, 0.06], [x + ex, y, o(0.02)], granite, 0);
      b.box([1.6, 3.3, 0.3], [x + ex, 3.3, o(0.02)], dark, 0.04);
      b.box([2.2, 0.36, 0.34], [x + ex, 5.1, o(0.1)], stone2, 0.04); // dintel
      b.box([2.6, 0.24, 0.6], [x + ex, 5.55, o(0.2)], stone2, 0.04); // cornisilla
      b.box([1.4, 1.2, 0.18], [x + ex, 6.6, o(0.06)], stone2, 0.03); // relieve
      b.shape(ball, [x + ex, 6.6, o(0.18)], [0.32, 0.32, 0.14], "#d8cbb0", 0.02);
    }

    // Tres arcos de medio punto con rosca, clave con cabeza de león e impostas
    for (const dx of [-3.75, 0, 3.75]) {
      const w = dx === 0 ? 2.9 : 2.3;
      const r = w / 2;
      const spring = dx === 0 ? 4.6 : 4.3;
      b.box([w, spring - 1.6, 0.3], [x + dx, 1.6 + (spring - 1.6) / 2, o(0.02)], dark, 0.04);
      b.shape(archFill, [x + dx, spring, o(0.02)], [r, r, 0.3], dark, 0);
      b.shape(ring(r + 0.18, 0.16), [x + dx, spring, o(0.08)], [1, 1, 1], stone2, 0.02);
      for (const k of [-1, 1]) b.box([0.5, 0.26, 0.4], [x + dx + k * (r + 0.15), spring - 0.1, o(0.12)], stone2, 0.03); // impostas
      b.box([0.5, 0.75, 0.42], [x + dx, spring + r + 0.15, o(0.14)], stone2, 0.03); // clave
      b.shape(ball, [x + dx, spring + r + 0.2, o(0.4)], [0.3, 0.3, 0.2], "#d6c59f", 0.02); // cabeza de león
      for (const k of [-0.1, 0.1]) b.box([0.06, 0.06, 0.04], [x + dx + k, spring + r + 0.26, o(0.6)], dark, 0);
    }

    // Columnas jónicas (con basa y capitel de volutas) entre los vanos
    for (const dx of [-5.2, -1.95, 1.95, 5.2]) {
      const cz = o(0.45);
      b.box([0.95, 0.4, 0.95], [x + dx, 1.85, cz], stone2, 0.03);
      b.shape(col, [x + dx, 5.2, cz], [0.36, 6.3, 0.36], "#fbf6ea", 0.03);
      b.box([0.95, 0.18, 0.7], [x + dx, 8.45, cz], stone2, 0.02);
      for (const k of [-1, 1]) b.shape(new THREE.CylinderGeometry(0.17, 0.17, 0.65, 10).rotateX(Math.PI / 2), [x + dx + k * 0.42, 8.3, cz], [1, 1, 1], stone2, 0.02);
    }

    // Entablamento: arquitrabe, friso y cornisa con dentículos
    b.box([16.4, 0.45, 0.35], [x, 8.8, o(0.32)], stone2, 0.04);
    b.box([16.4, 0.6, 0.15], [x, 9.3, o(0.1)], stone, 0.02);
    for (let k = -8; k <= 8.01; k += 0.4) b.box([0.18, 0.18, 0.4], [x + k, 9.65, o(0.3)], stone2, 0);
  }
  b.box([17.2, 0.5, D + 1.4], [x, 9.98, z], granite, 0.08); // cornisa
  b.box([16.4, 0.7, D - 0.2], [x, 10.55, z], stone, 0.08); // pretil

  // Ático central con inscripción y frontón con el escudo real y dos figuras
  b.box([7.4, 2.6, D - 0.4], [x, 12.2, z], stone, 0.1);
  b.box([7.8, 0.35, D], [x, 13.6, z], granite, 0.05);
  b.shape(tri, [x, 13.78, z], [4.6, 1.3, D - 0.2], stone2, 0.06);
  for (const sd of [-1, 1]) {
    const f = z + sd * ((D - 0.4) / 2);
    // Cartela con dos líneas de "letras" (sin texto real)
    b.box([5.6, 1.3, 0.12], [x, 12.0, f + sd * 0.05], "#faf5e8", 0.03);
    for (const y of [12.25, 11.8]) for (let k = -2.4; k <= 2.4; k += 0.3) b.box([0.16, 0.22, 0.04], [x + k, y, f + sd * 0.12], "#6d6455", 0);
    // Escudo con corona, sostenido por dos figuras sentadas
    const fz = z + sd * ((D - 0.2) / 2 + 0.25);
    b.box([1.2, 1.3, 0.4], [x, 15.0, fz], "#f6efe0", 0.04);
    b.shape(ball, [x, 14.4, fz], [0.6, 0.45, 0.2], "#f6efe0", 0.02);
    b.box([0.04, 1.1, 0.05], [x, 15.0, fz + sd * 0.22], granite, 0);
    b.box([1.0, 0.04, 0.05], [x, 15.05, fz + sd * 0.22], granite, 0);
    b.box([1.0, 0.35, 0.36], [x, 15.85, fz], "#d6b75a", 0.03); // corona
    for (const k of [-0.32, 0, 0.32]) b.shape(ball, [x + k, 16.1, fz], [0.11, 0.14, 0.11], "#d6b75a", 0);
    for (const k of [-1, 1]) {
      b.shape(ball, [x + k * 1.5, 14.75, fz], [0.42, 0.5, 0.36], "#ece2cc", 0.03);
      b.shape(ball, [x + k * 1.55, 15.4, fz], [0.24, 0.26, 0.24], "#ece2cc", 0.02);
    }
  }
  // Niños en las esquinas del ático
  for (const k of [-1, 1]) {
    b.box([0.9, 0.5, 0.9], [x + k * 3.4, 14.05, z], granite, 0.03);
    b.shape(ball, [x + k * 3.4, 14.7, z], [0.36, 0.48, 0.36], "#ece2cc", 0.03);
    b.shape(ball, [x + k * 3.4, 15.3, z], [0.22, 0.24, 0.22], "#ece2cc", 0.02);
  }
  // Trofeos militares sobre las calles laterales: peana, coraza, yelmo y banderas cruzadas
  for (const ex of [-6.2, -4.3, 4.3, 6.2]) {
    b.box([1.1, 0.7, 1.1], [x + ex, 11.25, z], granite, 0.04);
    for (const r of [-0.5, 0.5]) b.shape(rotZ(r), [x + ex, 12.6, z], [0.07, 2.2, 0.07], "#8a7f6a", 0);
    b.shape(ball, [x + ex, 12.2, z], [0.48, 0.62, 0.4], "#ece2cc", 0.03);
    b.shape(ball, [x + ex, 13.0, z], [0.3, 0.3, 0.3], "#ece2cc", 0.03);
    b.box([0.12, 0.35, 0.12], [x + ex, 13.4, z], "#ece2cc", 0);
  }
}

const rotZ = (a: number) => new THREE.BoxGeometry(1, 1, 1).rotateZ(a);

// ---------- Torres de Serranos (Valencia) ----------
export function torresSerranos(b: Builder, x: number, z: number) {
  const stone = "#d8c49a";
  const stoneDark = "#bfa97c";
  const dark = "#3a3026";
  const f = z - 3;
  const merlons = (cx: number, cz: number, w: number, d: number, y: number) => {
    for (let i = -w / 2 + 0.4; i <= w / 2 - 0.3; i += 0.9) {
      b.box([0.5, 0.7, 0.5], [cx + i, y, cz - d / 2], stone, 0.03);
      b.box([0.5, 0.7, 0.5], [cx + i, y, cz + d / 2], stone, 0.03);
    }
    for (let k = -d / 2 + 0.4; k <= d / 2 - 0.3; k += 0.9) {
      b.box([0.5, 0.7, 0.5], [cx - w / 2, y, cz + k], stone, 0.03);
      b.box([0.5, 0.7, 0.5], [cx + w / 2, y, cz + k], stone, 0.03);
    }
  };
  // Las dos torres
  for (const s of [-1, 1]) {
    const tx = x + s * 5.5;
    b.box([6, 15, 6], [tx, 7.5, z], stone, 0.14);
    for (const y of [4, 7.5, 11]) b.box([0.4, 1.4, 0.2], [tx, y, f - 0.05], dark, 0);
    b.box([6.4, 0.4, 6.4], [tx, 15.2, z], stoneDark, 0.06);
    merlons(tx, z, 6, 6, 15.75);
  }
  // Puerta central con arco apuntado y galería gótica encima
  b.box([5, 12, 5], [x, 6, z], stone, 0.12);
  b.box([3, 5, 0.4], [x, 2.5, f + 0.45], dark, 0.05);
  b.shape(new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4), [x, 5.7, f + 0.45], [1.6, 1.6, 0.3], dark, 0);
  b.box([5.2, 2.2, 0.4], [x, 9.6, f + 0.4], "#e8d9b4", 0.05);
  for (let i = -1.8; i <= 1.8; i += 0.9) b.box([0.5, 1.4, 0.45], [x + i, 9.6, f + 0.35], dark, 0);
  merlons(x, z, 5, 5, 12.35);
  // Bandera de Valencia
  b.box([0.12, 2.5, 0.12], [x + 5.5, 17.5, z], "#4a3b30", 0.03);
  b.box([1.6, 1, 0.05], [x + 6.3, 18.2, z], "#ffcc00", 0.03);
  b.box([0.5, 1, 0.06], [x + 5.75, 18.2, z], "#2d5c9e", 0);
  for (let i = 0; i < 4; i++) b.box([1.1, 0.12, 0.06], [x + 6.55, 17.85 + i * 0.22, z], "#d4101f", 0);
}

// ---------- Puente de Vizcaya (Bilbao): puente transbordador sobre la ría ----------
// Va a lo largo del eje z, con una torre en cada orilla.
export function puenteVizcaya(b: Builder, x: number, z: number) {
  const iron = "#8b2c2c";
  const ironDark = "#5a1d1d";
  const H = 19;
  for (const tz of [z - 10, z + 10]) {
    // Torre de celosía: cuatro patas que se estrechan y travesaños
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      for (let y = 0; y < H; y += 1) {
        const w = 1.8 - (y / H) * 1.1;
        b.box([0.3, 1.02, 0.3], [x + dx * w, y + 0.5, tz + dz * w], iron, 0.03);
      }
    }
    for (let y = 1.5; y < H; y += 3) {
      const w = 1.8 - (y / H) * 1.1;
      b.box([w * 2, 0.2, 0.2], [x, y, tz - w], ironDark, 0);
      b.box([w * 2, 0.2, 0.2], [x, y, tz + w], ironDark, 0);
      b.box([0.2, 0.2, w * 2], [x - w, y, tz], ironDark, 0);
      b.box([0.2, 0.2, w * 2], [x + w, y, tz], ironDark, 0);
    }
    b.box([2, 1, 2], [x, H + 0.5, tz], iron, 0.06);
    b.box([1.2, 0.6, 1.2], [x, 0.3, tz], "#8c8c99", 0.05);
  }
  // Viga superior de celosía
  b.box([1.6, 0.3, 22], [x, H + 1.3, z], iron, 0.05);
  b.box([1.6, 0.3, 22], [x, H - 0.2, z], iron, 0.05);
  for (let k = -10; k <= 10; k += 1.2) b.box([1.6, 1.5, 0.15], [x, H + 0.55, z + k], ironDark, 0);
  // Barquilla colgada sobre la ría
  for (const o of [-0.9, 0.9]) b.box([0.05, H - 4.2, 0.05], [x + o, (H + 3.6) / 2 + 0.6, z], "#222222", 0);
  b.box([3.4, 0.25, 3.4], [x, 3.1, z], "#ffffff", 0.05);
  b.box([3, 1.4, 3], [x, 2.2, z], "#2d5c9e", 0.06);
  b.box([3.2, 0.5, 3.2], [x, 1.3, z], "#f2f2f2", 0.05);
}

// ---------- Monumento a Alfonso XII en el estanque del Retiro ----------
// La columnata en semicírculo se abre hacia el estanque (+x local); "x, z" es el centro.
export function alfonsoXII(b: Builder, x: number, z: number, side: number) {
  const stone = "#e8dcc4";
  const stoneDark = "#cfc2a6";
  const bronze = "#5f7a5a";
  // Plataforma con escalinata hacia el agua
  b.box([12, 1, 20], [x, 0.5, z], stoneDark, 0.1);
  for (let i = 0; i < 3; i++) b.box([1.2, 0.5, 8], [x - side * (6.6 + i * 1.1), 0.25 + (2 - i) * 0.25, z], stone, 0.05);
  // Columnata en semicírculo
  const R = 8;
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI / 2 + (i / 12) * Math.PI;
    const cx = x + side * Math.cos(a) * R * -1 + side * 2;
    const cz = z + Math.sin(a) * R;
    b.box([0.6, 6, 0.6], [cx, 4, cz], stone, 0.05);
    b.box([1.2, 0.5, 1.2], [cx, 7.25, cz], stoneDark, 0.04);
  }
  for (let i = 0; i < 12; i++) {
    const a = Math.PI / 2 + ((i + 0.5) / 12) * Math.PI;
    b.box([1.4, 0.6, 1.4], [x + side * Math.cos(a) * R * -1 + side * 2, 7.8, z + Math.sin(a) * R], stone, 0.04);
  }
  // Pedestal escalonado y columna con la estatua ecuestre
  b.box([5, 2, 5], [x, 2, z], stone, 0.1);
  b.box([3.6, 3, 3.6], [x, 4.5, z], stoneDark, 0.08);
  b.shape(new THREE.CylinderGeometry(1, 1.15, 7, 12), [x, 9.5, z], [1, 1, 1], stone, 0.08);
  b.box([2.6, 0.6, 2.6], [x, 13.3, z], stoneDark, 0.05);
  // Caballo y jinete en bronce
  b.shape(ball, [x, 14.6, z], [1.3, 0.7, 0.6], bronze, 0.06);
  for (const [dx, dz] of [[-0.8, -0.3], [-0.8, 0.3], [0.8, -0.3], [0.8, 0.3]]) b.box([0.22, 0.9, 0.22], [x + dx, 13.9, z + dz], bronze, 0.03);
  b.shape(ball, [x + 1.4, 15.2, z], [0.45, 0.6, 0.35], bronze, 0.05);
  b.shape(ball, [x, 15.6, z], [0.35, 0.6, 0.35], bronze, 0.05);
  b.shape(ball, [x, 16.4, z], [0.25, 0.25, 0.25], bronze, 0.04);
  // Leones a los lados de la escalinata
  for (const dz of [-3.6, 3.6]) {
    b.box([1.6, 0.6, 1], [x - side * 3.2, 1.3, z + dz], stoneDark, 0.05);
    b.shape(ball, [x - side * 3.2, 2.1, z + dz], [0.9, 0.55, 0.45], bronze, 0.05);
    b.shape(ball, [x - side * 3.9, 2.5, z + dz], [0.45, 0.45, 0.4], bronze, 0.04);
  }
}
