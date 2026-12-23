import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerDodge } from "@/lib/stores/playerPositionRef";
import { BODY_R, gapHere, moveBody, movingSolids, playerBody, playerBump } from "./solidMap";

// Contacto del soldado con la gente: a los que van a pie los aparta de un empujón, a los
// ciclistas les hace dar un bandazo. Nadie acaba dentro de una pared
export const HIT = 1.5; // segundos del empujón: traspié, se rehace y te mira
export type Hit = { hit?: number; hx?: number; hz?: number; hs?: number };
type Body = { x: number; z: number; vx: number; vz: number };

// Empuja a w si el soldado se lo lleva por delante. Devuelve true cuando el golpe es nuevo
export function shoved(w: { x: number; z: number }, h: Hit, r: number, p: Body, dt: number, room: (x: number, z: number) => number) {
  const pv = Math.hypot(p.vx, p.vz), R = r + BODY_R;
  const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz);
  let fresh = false;
  h.hit = Math.max(0, (h.hit ?? 0) - dt);
  if (d < R && pv > 2 && (dx * p.vx + dz * p.vz) / pv > -0.25) {
    const fx = p.vx / pv, fz = p.vz / pv, lat = dx * fz - dz * fx;
    // Hacia el lado en el que ya está; si viene de frente, hacia donde haya más sitio
    const at = (s: number) => room(w.x + fz * s * 1.1, w.z - fx * s * 1.1);
    let side = h.hit > HIT - 0.4 ? h.hs! : Math.abs(lat) > 0.3 ? Math.sign(lat) : at(1) >= at(-1) ? 1 : -1;
    if (h.hit <= HIT - 0.4) {
      if (at(side) < 0.32 && at(-side) > 0.45 && Math.abs(lat) < 0.5) side = -side;
      const power = playerDodge.active ? 7.5 : 5;
      h.hs = side;
      h.hx = (fz * side * 0.9 + fx * 0.45) * power;
      h.hz = (-fx * side * 0.9 + fz * 0.45) * power;
      h.hit = HIT;
      fresh = true;
      bump(side * (fz >= 0 ? 1 : -1));
    }
    // Y no se quedan uno dentro del otro
    const ux = (d ? dx / d : 0) + fz * side * 0.8, uz = (d ? dz / d : 0) - fx * side * 0.8, u = Math.hypot(ux, uz) || 1;
    w.x += (ux / u) * (R - d) * 1.15;
    w.z += (uz / u) * (R - d) * 1.15;
  }
  if (h.hit > 0) {
    const k = Math.exp(-(HIT - h.hit) * 5);
    w.x += h.hx! * k * dt;
    w.z += h.hz! * k * dt;
  }
  return fresh;
}
function bump(side: number) {
  if (!playerDodge.active) playerBump.slow = 0.22;
  playerBump.twist = side * 0.55;
}
// Para la postura: cuánto hace del empujón (s) y hacia dónde fue; null si no lo hay
export function hitOf(w: { nav?: Hit; push?: Hit }) {
  const n = w.nav ?? w.push;
  return n?.hit ? { t: HIT - n.hit, x: n.hx!, z: n.hz! } : null;
}
// Contra la pared y sin sitio: es él quien frena al soldado
export function jam(x: number, z: number, r: number) {
  if (Math.hypot(x - playerBody.x, z - playerBody.z) < r + BODY_R - 0.12) playerBump.jammed.push({ x, z, r: r - 0.12 });
}

// ---------- Los que pasean por un carril fijo (parques, Sevilla, corredores de Bilbao) ----------
export type LaneWalker = { x: number; z: number; dir: 1 | -1; kind: string; yaw?: number; push?: Hit & { stuck?: number; px?: number; pz?: number } };
const R = 0.3;
const me = { x: 0, z: 0, r: 0.36 };
const discs = [me];
// Avanza a v (con signo) hacia su carril, rodeando lo que haya. dog: dónde lleva al perro.
// Devuelve true mientras se rehace de un empujón
export function stepLane(w: LaneWalker, lane: number, v: number, dt: number, dog?: { x: number; z: number }) {
  const h = (w.push ??= {});
  const obstacles = useArcadeGame.getState().obstacles;
  const ox = w.x, oz = w.z;
  const room = (x: number, z: number) => gapHere(x, z, obstacles);
  shoved(w, h, R, playerBody, dt, room);
  if (dog && h.hit! <= HIT - 0.4) {
    // Tropezar con el perro también se lleva al dueño
    const yaw = w.yaw ?? 0, c = Math.cos(yaw), s = Math.sin(yaw);
    const q = { x: w.x + dog.x * c + dog.z * s, z: w.z - dog.x * s + dog.z * c };
    const qx = q.x, qz = q.z;
    const t = h.hit!;
    h.hit = t + dt;
    shoved(q, h, R, playerBody, dt, room);
    if (h.hit > t) {
      w.x += q.x - qx;
      w.z += q.z - qz;
    } else h.hit = t;
  }
  const mx = w.x - ox, mz = w.z - oz;
  w.x = ox;
  w.z = oz;
  if (mx || mz) moveBody(w, mx, mz, obstacles, [], R, 0);
  // Los corredores no se paran a mirar: se rehacen y siguen
  if (w.kind === "jogger" && h.hit! > 0 && h.hit! < HIT - 0.7) h.hit = 0;
  const down = h.hit! > 0;
  let face = w.yaw ?? (w.dir > 0 ? 0 : Math.PI);
  if (!down && v) {
    me.x = playerBody.x;
    me.z = playerBody.z;
    const bx = w.x, bz = w.z, side = (0.6 + Math.abs(v) * 0.25) * dt;
    moveBody(w, Math.max(-side, Math.min(side, lane - w.x)), v * dt, obstacles, discs, R, 26);
    const gx = w.x - bx, gz = w.z - bz;
    if (Math.hypot(gx, gz) > Math.abs(v) * dt * 0.3) face = Math.atan2(gx, gz);
    // Sin poder pasar: media vuelta
    h.stuck = gz * Math.sign(v) < Math.abs(v) * dt * 0.15 ? (h.stuck ?? 0) + dt : 0;
    if (h.stuck > 1.2) {
      w.dir = -w.dir as 1 | -1;
      h.stuck = 0;
    }
  } else if (down && !dog && h.hit! < HIT - 0.45) face = Math.atan2(playerBody.x - w.x, playerBody.z - w.z);
  jam(w.x, w.z, R);
  const turn = Math.atan2(Math.sin(face - (w.yaw ?? face)), Math.cos(face - (w.yaw ?? face)));
  w.yaw = (w.yaw ?? face) + Math.max(-7 * dt, Math.min(7 * dt, turn));
  return down;
}
// Al reaparecer más allá, en un sitio donde quepa
export function placeLane(w: LaneWalker, z: number) {
  const obstacles = useArcadeGame.getState().obstacles;
  for (let n = 0; n < 12 && gapHere(w.x, z, obstacles) < R + 0.05; n++) z += 0.5;
  w.z = z;
  if (w.push) w.push.hit = w.push.stuck = 0;
}

// ---------- Ciclistas ----------
export type Bike = { z: number; dir: number; speed: number; off?: number; hit?: number; hv?: number; lean?: number };
const LONG = 0.7, WIDE = 0.28;
// Avanza por su carril (lane). Si estás delante se abre para no llevarte; si os tocáis, bandazo.
// Deja en b.off lo que se aparta del carril y en b.lean cuánto se inclina
export function stepBike(b: Bike, lane: number, dt: number) {
  const p = playerBody, obstacles = useArcadeGame.getState().obstacles;
  b.z += b.dir * b.speed * (b.hit && b.hit > 0.5 ? 0.45 : 1) * dt;
  let off = b.off ?? 0;
  const was = off, inward = lane > 0 ? -1 : 1;
  const free = (o: number) => gapHere(lane + o, b.z, obstacles) > WIDE && gapHere(lane + o, b.z + b.dir * 1.2, obstacles) > WIDE;
  b.hit = Math.max(0, (b.hit ?? 0) - dt);
  const cz = Math.max(b.z - LONG, Math.min(b.z + LONG, p.z)), dz = p.z - cz, R2 = WIDE + BODY_R;
  const dx = lane + off - p.x;
  if (Math.hypot(dx, dz) < R2) {
    let side = Math.sign(dx) || inward;
    const need = Math.sqrt(R2 * R2 - dz * dz);
    if (!free(p.x + side * need - lane)) side = Math.abs(dx) < 0.25 ? -side : side;
    const to = p.x + side * need - lane;
    if (free(to)) off += Math.max(-25 * dt, Math.min(25 * dt, to - off));
    if (!b.hit) {
      b.hit = 1;
      b.hv = side * (Math.hypot(p.vx, p.vz) > 2 ? 3 : 1.2);
      bump(side);
    }
  } else if (!b.hit) {
    const ahead = (p.z - b.z) * b.dir;
    let to = 0;
    if (ahead > -1.2 && ahead < 8 && Math.abs(p.x - lane) < 1.05) {
      // Por el lado con más hueco: el de fuera si cabe, y si no hacia la calzada
      const a = p.x + (Math.sign(lane - p.x) || inward) * 1.05 - lane, c = p.x - (Math.sign(lane - p.x) || inward) * 1.05 - lane;
      to = free(a) ? a : c;
    }
    off += Math.max(-2.4 * dt, Math.min(2.4 * dt, to - off));
  }
  if (b.hit > 0) {
    const next = off + (b.hv ?? 0) * Math.exp(-(1 - b.hit) * 5) * dt;
    if (free(next)) off = next;
  }
  if (Math.hypot(lane + off - p.x, dz) < R2 - 0.12) playerBump.jammed.push({ x: lane + off, z: cz, r: WIDE - 0.1 });
  b.off = Math.max(-2, Math.min(2, off));
  const wob = b.hit > 0 ? Math.sin((1 - b.hit) * 17) * 0.28 * b.hit : 0;
  const want = Math.max(-0.35, Math.min(0.35, (-(b.off - was) / dt) * 0.09)) + wob;
  b.lean = (b.lean ?? 0) + (want - (b.lean ?? 0)) * Math.min(1, dt * 14);
}

// ---------- Puestos y corrillos ----------
// Cosas que se recolocan por el camino y también frenan. set() deja su caja en el suelo
export function solidSlots(key: string, sizes: [number, number][]) {
  const list = sizes.map(([x, z]) => ({ position: { x: 0, z: -999 }, size: { x, z } }));
  return {
    set: (i: number, x: number, z: number) => {
      list[i].position.x = x;
      list[i].position.z = z;
    },
    mount: () => {
      movingSolids.set(key, list);
      return () => {
        movingSolids.delete(key);
      };
    },
  };
}
