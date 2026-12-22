import { LONG_LEVEL, blockadeZ } from "./rideConfig";

// Cerebro de la furgoneta "Camarada Express" (Santiago): entra por el fondo, te busca con el
// volante mientras está lejos y, a la distancia de carga, fija el rumbo y acelera. A partir de ahí
// ya no corrige: si te apartas, pasa de largo derrapando.
export type Furgo = {
  on: boolean; mode: "come" | "charge" | "skid" | "dead"; x: number; z: number; vx: number; speed: number; yaw: number; steer: number;
  hp: number; hit: number; brake: number; t: number; dieT: number; hurt: boolean;
};
export const HP = 8;
export const SPAWN = 56; // sale más allá del borde de arriba de la pantalla
export const CHARGE = 20; // distancia a la que embiste
const COME = 15, RUSH = 25, ROAD = 9.2;
export const HALF_W = 1.25, HALF_L = 2.5;
export const newFurgo = (): Furgo => ({ on: false, mode: "come", x: 0, z: 0, vx: 0, speed: 0, yaw: 0, steer: 0, hp: HP, hit: 0, brake: 0, t: 0, dieT: 0, hurt: false });

// Lo que necesitan saber el tráfico y el patinador: que viene (o está a punto) y dónde está
export const furgoInfo = { active: false, soon: false, x: 0, z: 0 };

// Tres salidas, una por tercio del nivel, en un punto al azar de cada uno
export function rollSpots() {
  const at = (a: number, b: number) => LONG_LEVEL * (a + Math.random() * (b - a));
  return [at(0.13, 0.27), at(0.38, 0.54), at(0.64, 0.8)];
}
export function start(f: Furgo, px: number, pz: number) {
  Object.assign(f, newFurgo(), { on: true, x: Math.max(-7, Math.min(7, -px * 0.5 + (Math.random() - 0.5) * 8)), z: Math.min(pz + SPAWN, blockadeZ(1) - 8), speed: COME });
}
// Avanza un paso. Devuelve "charge" en el momento en que embiste
export function step(f: Furgo, px: number, pz: number, dt: number): "charge" | null {
  f.t += dt;
  f.hit = Math.max(0, f.hit - dt * 5);
  let ev: "charge" | null = null;
  const d = f.z - pz;
  if (f.mode === "come") {
    const want = Math.max(-4.5, Math.min(4.5, (px - f.x) * 1.3)) + Math.sin(f.t * 2.1) * 1.6;
    f.vx += (want - f.vx) * Math.min(1, dt * 3);
    f.speed += (COME - f.speed) * Math.min(1, dt * 2);
    if (d < CHARGE) {
      f.mode = "charge";
      f.vx = Math.max(-7, Math.min(7, ((px - f.x) / Math.max(4, d)) * RUSH)); // directa a donde estás ahora
      ev = "charge";
    }
  } else if (f.mode === "charge") {
    f.speed = Math.min(RUSH, f.speed + dt * 40);
    if (d < -3) f.mode = "skid";
  } else if (f.mode === "skid") {
    f.speed = Math.max(9, f.speed - dt * 16);
    f.brake += (1 - f.brake) * Math.min(1, dt * 6);
    f.vx += ((f.x > 0 ? -5 : 5) - f.vx) * Math.min(1, dt * 3);
  }
  f.x += f.vx * dt;
  if (Math.abs(f.x) > ROAD) {
    f.x = Math.sign(f.x) * ROAD;
    f.vx = 0;
  }
  f.z -= f.speed * dt;
  const lean = Math.atan2(f.vx, f.speed) * (f.mode === "skid" ? 1.7 : 1);
  f.steer += (Math.max(-1, Math.min(1, -f.vx * 0.13)) - f.steer) * Math.min(1, dt * 6);
  f.yaw = Math.PI - lean;
  return ev;
}
