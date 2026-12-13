import * as THREE from "three";

// Monumentos de cómic, construidos con piezas sencillas que se juntan en una sola malla.
// (x, z) es el centro del solar; side indica hacia qué lado queda la calle (-1 o 1).
type V3 = [number, number, number];
export type Builder = {
  box(size: V3, pos: V3, color: string, outline?: number): void;
  shape(geometry: THREE.BufferGeometry, pos: V3, scale: V3, color: string, outline?: number): void;
};

// Envuelve un constructor para levantar el monumento a escala alrededor de (cx, 0, cz)
export function scaled(b: Builder, cx: number, cz: number, k: number, ky = k, base = 0): Builder {
  const at = (p: V3): V3 => [cx + (p[0] - cx) * k, base + p[1] * ky, cz + (p[2] - cz) * k];
  return {
    box: (size, pos, color, outline) => b.box([size[0] * k, size[1] * ky, size[2] * k], at(pos), color, outline),
    // El contorno de las piezas redondeadas es relativo a su tamaño: se reduce con la escala
    shape: (geo, pos, scale, color, outline) => b.shape(geo, at(pos), [scale[0] * k, scale[1] * ky, scale[2] * k], color, outline ? outline * Math.min(k, ky) * 0.6 : 0),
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
export function santiago(b: Builder, x: number, z: number) {
  const granite = "#a9a393";
  const graniteDark = "#8f8a7c";
  const moss = "#7f8a62";
  const glass = "#5b6fa8";
  const f = z - 6; // línea de la fachada (mira hacia el jugador)

  // Escalinata del Obradoiro
  for (let i = 0; i < 4; i++) b.box([11 - i * 0.6, 0.6, 1.2], [x, 0.3 + i * 0.6, f - 4.6 + i * 1.2], i % 2 ? granite : graniteDark, 0.06);
  b.box([12, 2.4, 3], [x, 1.2, f - 1.2], graniteDark, 0.1);

  // Nave y cimborrio detrás
  b.box([9, 14, 16], [x, 7, z + 6], granite, 0.15);
  b.box([7, 2.5, 15], [x, 15.2, z + 6], graniteDark, 0.1);
  b.shape(new THREE.CylinderGeometry(2.6, 2.8, 6, 8), [x, 19, z + 5], [1, 1, 1], granite, 0.1);
  b.shape(ball, [x, 22.5, z + 5], [2.4, 1.8, 2.4], moss, 0.08);
  b.box([0.25, 2, 0.25], [x, 25, z + 5], "#f2e6d0", 0.04);

  // Cuerpo central con el gran ventanal
  b.box([10, 20, 6], [x, 10, f + 3], granite, 0.15);
  b.box([4.4, 11, 0.3], [x, 12, f], glass, 0.08);
  for (const dx of [-1.1, 0, 1.1]) b.box([0.18, 11, 0.35], [x + dx, 12, f - 0.05], graniteDark, 0);
  for (const y of [9, 13, 16]) b.box([4.4, 0.18, 0.35], [x, y, f - 0.05], graniteDark, 0);
  b.box([3, 3.6, 0.4], [x, 4.5, f - 0.1], "#3a3530", 0.06); // pórtico
  for (const [dx, dy] of [[-3.8, 6], [3.6, 9], [-3.2, 17], [2.9, 19], [-4.2, 13]]) b.box([1.4, 1, 0.12], [x + dx, dy, f - 0.02], "#c9a25b", 0);
  // Remate con frontón y el apóstol
  b.box([7, 5, 5], [x, 22.5, f + 3], granite, 0.12);
  b.box([4, 3.5, 4], [x, 26.7, f + 3], graniteDark, 0.1);
  b.shape(ball, [x, 29.2, f + 1.6], [0.7, 1.1, 0.7], "#cfc7b4", 0.05);
  b.box([0.2, 1.4, 0.2], [x, 30.6, f + 1.6], "#f2e6d0", 0.03);

  // Las dos torres barrocas, en pisos cada vez más estrechos
  for (const s of [-1, 1]) {
    const tx = x + s * 6.6;
    const tz = f + 1.5;
    const tiers: [number, number][] = [[4.4, 16], [3.8, 6], [3.2, 5], [2.5, 4], [1.8, 3]];
    let y = 0;
    tiers.forEach(([w, h], i) => {
      b.box([w, h, w], [tx, y + h / 2, tz], i % 2 ? graniteDark : granite, 0.1);
      // Balaustrada y pináculos en las esquinas de cada piso
      b.box([w + 0.5, 0.35, w + 0.5], [tx, y + h + 0.17, tz], "#c9c2b0", 0.05);
      if (i > 0) for (const cx of [-1, 1]) for (const cz of [-1, 1]) b.shape(cone, [tx + cx * w * 0.5, y + h + 0.9, tz + cz * w * 0.5], [0.22, 1.1, 0.22], moss, 0.04);
      // Huecos de campanas
      if (i > 0) b.box([w * 0.45, h * 0.55, 0.2], [tx, y + h * 0.5, tz - w / 2 - 0.05], "#3a3530", 0);
      y += h + 0.35;
    });
    b.shape(ball, [tx, y + 0.9, tz], [1.1, 1.3, 1.1], moss, 0.06);
    b.box([0.2, 1.6, 0.2], [tx, y + 2.6, tz], "#f2e6d0", 0.03);
    b.box([0.8, 0.2, 0.2], [tx, y + 2.9, tz], "#f2e6d0", 0.03);
  }
}
