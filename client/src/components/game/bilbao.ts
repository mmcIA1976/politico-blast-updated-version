import * as THREE from "three";
import type { Builder } from "./monuments";

// Bilbao en clave de cómic: Guggenheim con el Puppy, la pasarela Zubizuri, la grúa Carola
// y el muelle de la ría.
type Rnd = () => number;
const ball = new THREE.IcosahedronGeometry(1, 2);
const cyl = (rt: number, rb: number, h: number, n = 12) => new THREE.CylinderGeometry(rt, rb, h, n);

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
