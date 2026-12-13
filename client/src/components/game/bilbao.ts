import * as THREE from "three";
import type { Builder } from "./monuments";

// Bilbao en clave de cómic: Guggenheim con el Puppy, la pasarela Zubizuri, la grúa Carola
// y el muelle de la ría.
type Rnd = () => number;
const ball = new THREE.IcosahedronGeometry(1, 2);
const cyl = (rt: number, rb: number, h: number, n = 12) => new THREE.CylinderGeometry(rt, rb, h, n);

// ---------- Museo Guggenheim y el Puppy de flores ----------
// s: lado (la ciudad); mid: centro del tramo
export function guggenheim(b: Builder, rnd: Rnd, s: number, mid: number) {
  // Explanada de piedra
  b.box([30, 0.1, 30], [s * 30, -0.02, mid], "#d6d0c4");
  // Cuerpo de piedra caliza y muros de cristal
  b.box([10, 5, 14], [s * 33, 2.5, mid + 2], "#e2d6b8", 0.08);
  b.box([0.2, 4, 8], [s * 27.9, 2.2, mid + 2], "#7fb4d8", 0.04);
  // Escamas de titanio: volúmenes curvos plateados apilados y girados
  const ti = ["#c9ccd6", "#b8bcc8", "#d8dbe4", "#aab0bf"];
  const pieces: [number, number, number, number, number, number, number][] = [
    // x, y, z, sx, sy, sz, giro
    [30, 4.5, -6, 5.5, 3.5, 3.5, 0.4],
    [27, 3.5, -2, 4.0, 4.2, 2.6, -0.6],
    [34, 7, -1, 5.0, 3.0, 4.2, 0.9],
    [29, 6.5, 4, 4.4, 3.4, 3.0, -0.3],
    [36, 5, 6, 4.0, 4.6, 3.2, 0.5],
    [32, 9.5, 2, 3.2, 2.6, 2.8, 1.2],
    [26, 2.5, 8, 3.6, 2.4, 2.4, -0.9],
  ];
  pieces.forEach(([x, y, z, sx, sy, sz, rot], i) => {
    const g = new THREE.SphereGeometry(1, 18, 12).rotateY(rot).rotateZ(rot * 0.4);
    b.shape(g, [s * x, y, mid + z], [sx, sy, sz], ti[i % ti.length], 0.05);
    // Brillo de las placas: franjas claras
    for (let k = -1; k <= 1; k++) b.box([0.06, sy * 0.9, 0.08], [s * (x - sx * 0.95), y, mid + z + k * sz * 0.45], "#eef0f6", 0);
  });
  // Torre del puente de La Salve (detalle)
  b.box([1.2, 11, 1.2], [s * 38, 5.5, mid - 10], "#c8553d", 0.05);
  // Puppy: perro gigante cubierto de flores junto al paseo
  const px = s * 18;
  const pz = mid - 6;
  const flowers = ["#ff4d6d", "#ffd34d", "#ffffff", "#c06ad8", "#ff8a1a", "#e8392f", "#7ad0f0"];
  const blobs: [number, number, number, number, number, number][] = [
    [0, 2.2, 0, 1.9, 2.0, 2.6], // cuerpo
    [0, 4.6, 1.6, 1.4, 1.4, 1.5], // cabeza
    [0, 4.4, 2.9, 0.7, 0.6, 0.6], // hocico
    [0, 5.7, 1.0, 0.45, 0.7, 0.45], // oreja
    [0, 0.8, 1.5, 0.6, 0.9, 0.6], // pata
    [0, 0.8, -1.5, 0.6, 0.9, 0.6],
  ];
  for (const [x, y, z, sx, sy, sz] of blobs) {
    b.shape(ball, [px + x, y, pz + z], [sx, sy, sz], "#3f8a3f", 0.05);
    const n = Math.round(sx * sy * sz * 14);
    for (let i = 0; i < n; i++) {
      const u = rnd() * Math.PI * 2;
      const v = Math.acos(2 * rnd() - 1);
      const fx = Math.sin(v) * Math.cos(u);
      const fy = Math.cos(v);
      const fz = Math.sin(v) * Math.sin(u);
      b.shape(ball, [px + x + fx * sx, y + fy * sy, pz + z + fz * sz], [0.2, 0.2, 0.2], flowers[Math.floor(rnd() * flowers.length)], 0);
    }
  }
  for (const d of [-0.5, 0.5]) b.shape(ball, [px - s * 1.1, 4.8, pz + 1.9 + d * 0.3], [0.16, 0.18, 0.16], "#1e1b22", 0);
}

// ---------- Pasarela Zubizuri: tablero curvo y arco blanco inclinado sobre la ría ----------
export function zubizuri(b: Builder, s: number, mid: number, x0 = 14, x1 = 52) {
  const N = 22;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N;
    const x = s * (x0 + (x1 - x0) * t);
    const z = mid + Math.sin(t * Math.PI) * 3; // tablero en curva
    const y = 1.2 + Math.sin(t * Math.PI) * 3.2; // alto sobre el agua para que pasen los barcos
    const len = (x1 - x0) / N + 0.1;
    b.box([len, 0.25, 3], [x, y, z], "#e8f4f8", 0.03); // pavés de cristal
    b.box([len, 0.5, 0.1], [x, y + 0.4, z - 1.5], "#ffffff", 0);
    b.box([len, 0.5, 0.1], [x, y + 0.4, z + 1.5], "#ffffff", 0);
    // Arco inclinado y tirantes
    const ay = y + 1 + Math.sin(t * Math.PI) * 9;
    b.box([len, 0.5, 0.5], [x, ay, z - 2.4 - Math.sin(t * Math.PI) * 1.2], "#ffffff", 0.04);
    if (i % 2 === 0) {
      const top = new THREE.Vector3(x, ay, z - 2.4 - Math.sin(t * Math.PI) * 1.2);
      const bot = new THREE.Vector3(x, y + 0.2, z - 1.4);
      const d = top.clone().sub(bot);
      const g = new THREE.CylinderGeometry(0.04, 0.04, d.length(), 4);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      b.shape(g, [(top.x + bot.x) / 2, (top.y + bot.y) / 2, (top.z + bot.z) / 2], [1, 1, 1], "#d8dbe4", 0);
    }
  }
}

// ---------- Grúa Carola: la grúa roja de los antiguos astilleros, sobre el muelle ----------
export function gruaCarola(b: Builder, s: number, mid: number) {
  const x = s * 17;
  const red = "#c4362f";
  // Pórtico sobre el muelle
  for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]] as const) b.box([0.4, 6, 0.4], [x + dx, 3, mid + dz], red, 0.04);
  for (let y = 1.5; y <= 6; y += 2.25) {
    b.box([3.4, 0.25, 0.25], [x, y, mid - 1.5], red, 0.02);
    b.box([3.4, 0.25, 0.25], [x, y, mid + 1.5], red, 0.02);
  }
  b.box([3.8, 0.6, 3.8], [x, 6.3, mid], red, 0.05);
  // Torre giratoria y cabina
  b.box([1.6, 6, 1.6], [x, 9.6, mid], red, 0.05);
  b.box([2.4, 1.8, 2.2], [x + s * 0.4, 13.2, mid], "#f2f2ee", 0.05);
  b.box([0.1, 0.9, 1.6], [x - s * 0.82, 13.3, mid], "#2f5a8a", 0);
  // Pluma larga sobre la ría y contrapeso
  for (let i = 0; i < 14; i++) b.box([1.25, 0.9, 0.9], [x + s * (2 + i * 1.2), 14.4 + i * 0.05, mid], i % 2 ? red : "#a82c26", 0.03);
  b.box([2.2, 1.4, 1.6], [x - s * 2.2, 14.2, mid], "#5a5a66", 0.05);
  for (let i = 0; i < 2; i++) b.box([0.04, 5 + i * 3, 0.04], [x + s * (14 + i * 3), 11.5 - i * 1.5, mid], "#222222", 0);
  b.box([0.8, 0.5, 0.8], [x + s * 17, 7.6, mid], "#ffc23a", 0.03); // gancho
}

// ---------- Muelle de la ría junto al paseo y orilla de enfrente ----------
export function riaQuay(b: Builder, rnd: Rnd, s: number, z0: number, z1: number, hills = true) {
  const L = z1 - z0;
  const zc = (z0 + z1) / 2;
  b.box([0.9, 1.1, L], [s * 13.7, -0.45, zc], "#a9a393", 0.04); // muro del muelle
  b.box([1.1, 0.18, L], [s * 13.7, 0.12, zc], "#c9c2b0", 0.03); // albardilla
  for (let z = z0 + 0.4; z < z1; z += 1.5) b.box([0.08, 1.0, 0.08], [s * 13.95, 0.7, z], "#2c3340", 0); // barandilla
  b.box([0.1, 0.1, L], [s * 13.95, 1.2, zc], "#2c3340", 0);
  b.box([0.08, 0.08, L], [s * 13.95, 0.75, zc], "#2c3340", 0);
  // Fondo de la ría (algo más oscuro que la superficie)
  b.box([40, 0.1, L], [s * 34, -1.3, zc], "#2f5f86");
  // Orilla de enfrente: muelle de piedra
  b.box([4, 1.4, L], [s * 52, -0.3, zc], "#a9a393", 0.05);
  b.box([10, 0.12, L], [s * 59, 0.4, zc], "#d8cfb8");
  // Montes verdes al fondo
  if (hills) {
    const hz = z0 + rnd() * L;
    b.shape(ball, [s * (85 + rnd() * 10), -6, hz], [26, 20, 22], rnd() < 0.5 ? "#4f8a4a" : "#5a9a52", 0.1);
  }
}
