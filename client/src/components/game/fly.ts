import { playerFly, playerGrab } from "@/lib/stores/playerPositionRef";
import { sfxBottom } from "@/lib/retroSfx";
import { CZ, RING, plaza } from "./plaza";
import { vfx } from "./Vfx";

// Salir volando de un golpe: sube dando vueltas, cae rodando, rebota, queda un momento en el suelo y se
// levanta. Mientras tanto no se controla al soldado, y nada más le hace daño
const G = 25, LIE = 0.3, RISE = 0.25, MAX = RING - 2;

// (dx, dz): hacia dónde · speed: metros por segundo · up: lo alto que sube · turns: vueltas en el aire
export function throwPlayer(dx: number, dz: number, speed: number, up = 13.5, turns = 2) {
  const d = Math.hypot(dx, dz) || 1;
  Object.assign(playerFly, { on: true, dead: false, t: 0, y: 0, vx: (dx / d) * speed, vz: (dz / d) * speed, vy: up, up, turns, ax: dz / d, az: -dx / d, ang: 0, hops: 0, down: 0, low: 0 });
}

const land = (x: number, z: number, k: number) => {
  sfxBottom();
  plaza.shake = Math.max(plaza.shake, 0.8 * k);
  for (let i = 0; i < 3; i++) vfx("hitEnemy", x + (i - 1) * 0.7, 0.2, z, i - 1, 0.4);
};

// Mueve al soldado un fotograma; al terminar apaga playerFly.on
export function stepFly(p: { x: number; z: number }, dt: number) {
  const f = playerFly;
  f.t += dt;
  if (f.hops < 2) {
    f.vy -= G * dt;
    f.y += f.vy * dt;
    p.x += f.vx * dt;
    p.z += f.vz * dt;
    // Da vueltas en el aire y llega tumbado; en el rebote ya no gira
    if (f.hops === 0) f.ang = Math.min(1, f.t / ((2 * f.up) / G)) * Math.PI * (f.turns * 2 + 0.5);
    f.low = f.hops === 0 ? Math.max(0, f.t / ((2 * f.up) / G) - 0.8) * 5 : 1;
    // Choca con la barrera y sale rebotado
    const d = Math.hypot(p.x, p.z - CZ);
    if (d > MAX) {
      const nx = p.x / d, nz = (p.z - CZ) / d, out = f.vx * nx + f.vz * nz;
      p.x = nx * MAX;
      p.z = CZ + nz * MAX;
      if (out > 0) {
        f.vx = (f.vx - 2 * out * nx) * 0.4;
        f.vz = (f.vz - 2 * out * nz) * 0.4;
        if (out > 3) land(p.x, p.z, 1);
      }
    }
    if (f.y <= 0 && f.vy < 0) {
      f.y = 0;
      f.ang = Math.PI * (f.turns * 2 + 0.5);
      f.low = 1;
      f.hops++;
      land(p.x, p.z, f.hops === 1 ? 1 : 0.4);
      f.vy = 5;
      f.vx *= 0.4;
      f.vz *= 0.4;
    }
    return;
  }
  // En el suelo; luego se levanta
  f.down += dt;
  if (f.dead) return; // sin vidas: ahí se queda
  const k = Math.min(1, Math.max(0, f.down - LIE) / RISE);
  f.ang = Math.PI * (f.turns * 2 + 0.5 - 0.5 * k);
  f.low = 1 - k;
  if (k >= 1) {
    f.on = false;
    playerGrab.safe = 1.2;
  }
}
