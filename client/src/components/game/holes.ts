import { playerFall } from "@/lib/stores/playerPositionRef";
import { gapHere } from "./solidMap";

// Alcantarillas que han dejado abiertas los pulpos. Se quedan abiertas: si pasas por encima, te
// caes, pierdes una vida y un par de segundos, y sales de un salto. La voltereta las salva.
export type Hole = { x: number; z: number; t0: number; spin: number };
export const HOLES: Hole[] = [];
export const LID_SHAKE = 0.6; // segundos que tiembla la tapa antes de saltar
const OPEN = 1.2; // desde aquí ya te puedes caer
const EDGE = 0.95; // a esta distancia del centro pierde pie
export const FALL = { slide: 0.2, down: 0.75, out: 1.75, end: 2.3 }; // tiempos de la caída

export function addHole(x: number, z: number, t0: number) {
  if (HOLES.some((h) => h.t0 === t0 && h.x === x && h.z === z)) return;
  HOLES.push({ x, z, t0, spin: Math.random() < 0.5 ? -1 : 1 });
}
export function clearHoles() {
  HOLES.length = 0;
  Object.assign(playerFall, { on: false, t: 0, safe: 0, hurt: false });
}
export const holeUnder = (x: number, z: number, now: number) => HOLES.find((h) => now - h.t0 > OPEN && Math.hypot(h.x - x, h.z - z) < EDGE);

type Box = { position: { x: number; z: number }; size: { x: number; z: number } };
export function startFall(h: Hole, x: number, z: number, obstacles: Box[], zMax: number) {
  // Sale hacia delante si puede; si no, por donde haya sitio
  const out = [[0, 1], [0.8, 0.6], [-0.8, 0.6], [1, 0], [-1, 0], [0, -1]].map(([a, b]) => [h.x + a * 2.4, h.z + b * 2.4]);
  const [tx, tz] = out.find(([a, b]) => b < zMax && gapHere(a, b, obstacles) > 0.45 && !HOLES.some((o) => Math.hypot(o.x - a, o.z - b) < 1.6)) ?? out[5];
  Object.assign(playerFall, { on: true, t: 0, hurt: false, fx: x, fz: z, hx: h.x, hz: h.z, tx, tz });
}
