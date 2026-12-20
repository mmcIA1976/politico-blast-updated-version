import * as THREE from "three";
import type { Builder } from "./monuments";

// Bilbao, paso 3: monumentos rehechos con más detalle y más cerca del paseo para que se vean
// desde la cámara. s: lado (+1 ciudad, -1 ría); mid: centro del tramo.
type V3 = [number, number, number];
type Rnd = () => number;
const ball = new THREE.IcosahedronGeometry(1, 2);
const cylY = new THREE.CylinderGeometry(1, 1, 1, 12);

// Barra entre dos puntos (celosías, tirantes): geometría con su tamaño real
function bar(b: Builder, a: V3, c: V3, r: number, color: string, outline = 0.02) {
  const A = new THREE.Vector3(...a);
  const C = new THREE.Vector3(...c);
  const d = C.clone().sub(A);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  b.shape(g, [(A.x + C.x) / 2, (A.y + C.y) / 2, (A.z + C.z) / 2], [1, 1, 1], color, outline);
}

// ---------- Puente Colgante (de Vizcaya) ----------
// Torres de celosía de hierro rojo a los dos lados del canal (en z), viga superior con su
// celosía y tirantes hacia los anclajes. La barquilla va aparte (se mueve: BilbaoFx).
export const COLGANTE = { x: 16.5, H: 15, half: 8.5, beam: 15.8 };
export function puenteColgante(b: Builder, s: number, mid: number) {
  const red = "#a8322c";
  const dark = "#6e1f1c";
  const x = s * COLGANTE.x;
  const { H, half, beam } = COLGANTE;
  for (const tz of [mid - half, mid + half]) {
    const leg = (y: number) => 1.6 - (y / H) * 1.0;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    // Cuatro patas inclinadas
    for (const [dx, dz] of corners) bar(b, [x + dx * leg(0), 0, tz + dz * leg(0)], [x + dx * leg(H), H, tz + dz * leg(H)], 0.14, red);
    // Travesaños y cruces de San Andrés en cada cara
    for (let y = 0; y < H - 0.1; y += 2.5) {
      const y2 = Math.min(H, y + 2.5);
      for (let k = 0; k < 4; k++) {
        const [ax, az] = corners[k];
        const [cx2, cz2] = corners[(k + 1) % 4];
        const p = (cx: number, cz: number, yy: number): V3 => [x + cx * leg(yy), yy, tz + cz * leg(yy)];
        bar(b, p(ax, az, y2), p(cx2, cz2, y2), 0.07, dark, 0.015);
        bar(b, p(ax, az, y), p(cx2, cz2, y2), 0.05, red, 0.01);
        bar(b, p(cx2, cz2, y), p(ax, az, y2), 0.05, red, 0.01);
      }
    }
    // Zapata de piedra y remate
    b.box([3.8, 0.9, 3.8], [x, 0.45, tz], "#8c877c", 0.05);
    b.box([1.6, 0.8, 1.6], [x, H + 0.4, tz], dark, 0.05);
    // Tirante hacia el anclaje, por fuera
    const out = tz + (tz < mid ? -1 : 1) * 7;
    for (const dx of [-0.6, 0.6]) bar(b, [x + dx, H + 0.6, tz], [x + dx, 0.5, out], 0.05, "#2a2a2e", 0);
    b.box([1.8, 0.8, 1.2], [x, 0.4, out], "#8c877c", 0.04);
  }
  // Viga de celosía arriba, de torre a torre
  for (const dx of [-0.75, 0.75]) {
    bar(b, [x + dx, H + 1.4, mid - beam / 2], [x + dx, H + 1.4, mid + beam / 2], 0.12, red);
    bar(b, [x + dx, H + 0.2, mid - beam / 2], [x + dx, H + 0.2, mid + beam / 2], 0.12, red);
    for (let z = -beam / 2, k = 0; z < beam / 2; z += 1.2, k++) bar(b, [x + dx, H + (k % 2 ? 0.2 : 1.4), mid + z], [x + dx, H + (k % 2 ? 1.4 : 0.2), mid + z + 1.2], 0.05, dark, 0.01);
  }
  for (let z = -beam / 2; z <= beam / 2; z += 1.2) b.box([1.6, 0.08, 0.1], [x, H + 1.45, mid + z], dark, 0);
  // Carril del carro de la barquilla
  b.box([0.5, 0.18, beam], [x, H + 0.05, mid], "#3a3a40", 0.02);
}

// ---------- Museo Guggenheim ----------
// Volúmenes curvos de titanio con juntas de las placas, muro cortina de cristal, cuerpo de
// piedra caliza, explanada y una jardinera de flores original delante (no la escultura).
export function guggenheim2(b: Builder, rnd: Rnd, s: number, mid: number) {
  // El museo se aparta 4 m para dejar paso al tranvía, que cruza la explanada
  const X = (x: number) => s * (x >= 20 ? x + 4 : x);
  // Explanada de piedra hasta el paseo
  b.box([30, 0.12, 30], [X(29), 0.0, mid], "#d6d0c4");
  for (let z = -14; z <= 14; z += 2) b.box([30, 0.01, 0.06], [X(29), 0.065, mid + z], "#bdb6a8");
  // Cuerpo de piedra caliza (bloques ortogonales)
  b.box([8, 6, 10], [X(32), 3, mid + 7], "#e0d3b2", 0.08);
  b.box([6, 9, 6], [X(35), 4.5, mid - 8], "#e0d3b2", 0.08);
  for (let y = 1; y < 6; y += 1) b.box([8.02, 0.04, 10.02], [X(32), y, mid + 7], "#c9bc9a", 0);
  // Atrio de cristal con montantes
  b.box([0.3, 7, 9], [X(22.5), 3.5, mid + 1], "#8fb4d0", 0.05);
  for (let k = -4; k <= 4; k += 1) b.box([0.4, 7.1, 0.08], [X(22.3), 3.55, mid + 1 + k], "#dfe3ea", 0);
  for (let y = 1; y < 7; y += 1.4) b.box([0.4, 0.08, 9.1], [X(22.3), y, mid + 1], "#dfe3ea", 0);
  // Escamas de titanio: cascos curvos apilados y girados, con juntas
  const ti = ["#aeb4bf", "#9fa6b3", "#bcc1cb", "#959cab"];
  const pieces: [number, number, number, number, number, number, number, number][] = [
    // x, y, z, radio x, alto, radio z, giro, inclinación
    [26, 5.0, -5, 4.2, 4.8, 2.6, 0.5, 0.25],
    [24, 3.6, 5.5, 3.2, 3.6, 2.2, -0.7, -0.2],
    [29, 8.0, -1, 4.6, 4.0, 3.4, 0.9, 0.3],
    [27, 9.0, 4.5, 3.4, 4.4, 2.6, -0.3, -0.35],
    [31, 12.0, 1.5, 3.0, 3.2, 2.4, 1.3, 0.2],
    [33, 6.5, -6, 4.0, 5.0, 3.0, 0.2, -0.25],
    [22.8, 2.4, -9, 2.6, 2.4, 2.0, -1.0, 0.15],
  ];
  pieces.forEach(([x, y, z, rx, ry, rz, rot, tilt], i) => {
    const g = new THREE.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.78).rotateZ(tilt).rotateY(rot);
    b.shape(g, [X(x), y, mid + z], [rx, ry, rz], ti[i % ti.length], 0.035);
    // Juntas de las placas: anillos finos superpuestos
    for (let k = 0; k < 3; k++) {
      const yy = y + ry * (-0.4 + k * 0.35);
      const rr = Math.sqrt(Math.max(0.05, 1 - ((yy - y) / ry) ** 2));
      const ring = new THREE.TorusGeometry(1, 0.012, 4, 28).rotateX(Math.PI / 2).rotateZ(tilt).rotateY(rot);
      b.shape(ring, [X(x), yy, mid + z], [rx * rr * 1.01, 1, rz * rr * 1.01], "#9aa1ae", 0);
    }
    // Brillos verticales
    for (let k = -1; k <= 1; k++) b.box([0.05, ry * 0.9, 0.08], [X(x - rx * 0.92), y, mid + z + k * rz * 0.4], "#f4f6fb", 0);
  });
  // Torre de piedra junto al puente (detalle, sin la obra de arte del arco)
  b.box([2.2, 16, 2.2], [X(38), 8, mid - 12], "#cfc4a6", 0.06);
  // Jardinera de flores original: tres anillos escalonados de flores junto al paseo
  const fx = s * 15.9;
  const fz = mid - 5;
  const flowers = ["#ff4d6d", "#ffd34d", "#ffffff", "#c06ad8", "#ff8a1a", "#7ad0f0"];
  for (let tier = 0; tier < 3; tier++) {
    const r = 2.6 - tier * 0.8;
    const y = 0.4 + tier * 0.7;
    b.shape(cylY, [fx, y, fz], [r, 0.7, r], "#8f8a80", 0.04);
    b.shape(cylY, [fx, y + 0.38, fz], [r - 0.12, 0.08, r - 0.12], "#3a6b35", 0);
    const n = Math.round(r * 9);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      b.shape(ball, [fx + Math.cos(a) * (r - 0.35), y + 0.5, fz + Math.sin(a) * (r - 0.35)], [0.24, 0.22, 0.24], flowers[Math.floor(rnd() * flowers.length)], 0);
    }
  }
  b.shape(ball, [fx, 2.9, fz], [0.6, 0.6, 0.6], "#3f8a3f", 0.04);
}

// ---------- Pasarela Zubizuri ----------
// Tablero curvo de pavés de cristal, arco blanco tubular inclinado y abanico de tirantes
export function zubizuri2(b: Builder, s: number, mid: number, x0 = 13.8, x1 = 50) {
  const N = 40;
  const deck = (t: number): V3 => [s * (x0 + (x1 - x0) * t), 1.4 + Math.sin(t * Math.PI) * 3.0, mid + Math.sin(t * Math.PI) * 3.2];
  const arch = (t: number): V3 => {
    const d = deck(t);
    return [d[0], d[1] + 0.6 + Math.sin(t * Math.PI) * 8.5, d[2] - 2.2 - Math.sin(t * Math.PI) * 2.0];
  };
  // Arco tubular
  const pts = Array.from({ length: 30 }, (_, i) => new THREE.Vector3(...arch(i / 29)));
  b.shape(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.38, 10), [0, 0, 0], [1, 1, 1], "#f6f6f2", 0.004);
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N;
    const p = deck(t);
    const q = deck(t + 1 / N);
    const len = Math.hypot(q[0] - p[0], q[2] - p[2]) + 0.12;
    const ang = Math.atan2(q[2] - p[2], q[0] - p[0]);
    const g = new THREE.BoxGeometry(len, 0.22, 3).rotateY(-ang);
    b.shape(g, p, [1, 1, 1], i % 2 ? "#e2f1f6" : "#d4eaf2", 0.01); // pavés de cristal
    // Barandillas blancas
    for (const e of [-1.5, 1.5]) {
      const gr = new THREE.BoxGeometry(len, 0.08, 0.08).rotateY(-ang);
      b.shape(gr, [p[0], p[1] + 1.0, p[2] + e], [1, 1, 1], "#ffffff", 0);
      if (i % 2 === 0) b.box([0.06, 1.0, 0.06], [p[0], p[1] + 0.5, p[2] + e], "#ffffff", 0);
    }
    // Tirantes del arco al borde del tablero
    if (i % 2 === 0) bar(b, arch(t), [p[0], p[1] + 0.1, p[2] - 1.5], 0.03, "#c9ccd4", 0);
  }
  // Rampa de bajada en el muelle y pie del arco
  b.box([2.2, 1.4, 3.2], [s * (x0 + 0.6), 0.7, mid], "#d9d4c8", 0.05);
  b.shape(cylY, [s * (x0 + 0.4), 1.0, mid - 2.2], [0.6, 2.0, 0.6], "#f6f6f2", 0.04);
}

// ---------- Grúa Carola ----------
// Pórtico de celosía sobre el muelle, torre, cabina con ventanas y pluma de celosía triangular
export function carola2(b: Builder, s: number, mid: number) {
  const red = "#c23a2f";
  const dark = "#8e2620";
  const x = s * 16.5;
  const P = 6.5;
  // Pórtico: cuatro patas con riostras en X
  const legs = [[-1.8, -1.8], [1.8, -1.8], [1.8, 1.8], [-1.8, 1.8]] as const;
  for (const [dx, dz] of legs) bar(b, [x + dx, 0, mid + dz], [x + dx * 0.7, P, mid + dz * 0.7], 0.18, red);
  for (let k = 0; k < 4; k++) {
    const [ax, az] = legs[k];
    const [cx, cz] = legs[(k + 1) % 4];
    bar(b, [x + ax, 0.3, mid + az], [x + cx * 0.85, P * 0.5, mid + cz * 0.85], 0.07, dark, 0.01);
    bar(b, [x + cx, 0.3, mid + cz], [x + ax * 0.85, P * 0.5, mid + az * 0.85], 0.07, dark, 0.01);
    bar(b, [x + ax * 0.85, P * 0.5, mid + az * 0.85], [x + cx * 0.7, P, mid + cz * 0.7], 0.07, dark, 0.01);
    bar(b, [x + cx * 0.85, P * 0.5, mid + cz * 0.85], [x + ax * 0.7, P, mid + az * 0.7], 0.07, dark, 0.01);
  }
  for (const [dx, dz] of legs) b.box([0.8, 0.5, 0.8], [x + dx, 0.25, mid + dz], "#3a3a40", 0.03); // ruedas sobre el carril
  b.box([4.2, 0.6, 4.2], [x, P + 0.3, mid], red, 0.05);
  // Torre y corona giratoria
  b.shape(cylY, [x, P + 2.6, mid], [1.0, 4.0, 1.0], red, 0.04);
  b.shape(cylY, [x, P + 4.8, mid], [1.6, 0.4, 1.6], dark, 0.04);
  // Cabina con ventanas
  const cy = P + 6.2;
  b.box([2.8, 2.2, 2.6], [x + s * 0.2, cy, mid], "#f2f2ee", 0.05);
  b.box([0.08, 0.9, 2.0], [x + s * 1.62, cy + 0.2, mid], "#5d86b0", 0);
  for (const e of [-1.32, 1.32]) b.box([1.8, 0.8, 0.06], [x + s * 0.1, cy + 0.2, mid + e], "#5d86b0", 0);
  b.box([3.0, 0.2, 2.8], [x + s * 0.2, cy + 1.2, mid], red, 0.03);
  // Pluma de celosía triangular sobre la ría
  const B0 = 1.4, B1 = 22, by = cy + 0.4;
  const top = (u: number): V3 => [x + s * (B0 + (B1 - B0) * u), by + 1.3 - u * 0.9, mid];
  const low = (u: number, e: number): V3 => [x + s * (B0 + (B1 - B0) * u), by - u * 0.3, mid + e * (0.8 - u * 0.4)];
  bar(b, top(0), top(1), 0.12, red);
  for (const e of [-1, 1]) bar(b, low(0, e), low(1, e), 0.12, red);
  for (let k = 0; k < 14; k++) {
    const u = k / 14, u2 = (k + 1) / 14;
    for (const e of [-1, 1]) bar(b, low(u, e), top(u2), 0.05, dark, 0.01);
    bar(b, low(u2, -1), low(u2, 1), 0.04, dark, 0);
  }
  // Contrapeso y tirantes hacia la punta
  b.box([2.4, 1.6, 2.0], [x - s * 2.8, by, mid], "#55565e", 0.05);
  bar(b, [x, by + 3.2, mid], top(1), 0.04, "#2a2a2e", 0);
  bar(b, [x, by + 3.2, mid], [x - s * 2.8, by + 0.8, mid], 0.05, "#2a2a2e", 0);
  bar(b, [x, P + 4.8, mid], [x, by + 3.2, mid], 0.1, red);
  // Cable y gancho amarillo
  const tip = top(1);
  bar(b, tip, [tip[0], 6.2, mid], 0.03, "#1e1e1e", 0);
  b.box([0.7, 0.6, 0.7], [tip[0], 5.8, mid], "#f2c23a", 0.03);
}
