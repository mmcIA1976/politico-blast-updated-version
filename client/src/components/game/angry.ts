import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { sfxBeep, sfxClank } from "@/lib/retroSfx";
import { monumentZone } from "./cityThemes";
import { vfx } from "./Vfx";

// Vehículos enfadados: si una bala tuya le da a un coche o a una moto que circula, pita, se
// encara contigo y se lanza. Corrige el rumbo mientras está lejos; en los últimos metros va recto,
// así que se esquiva apartándose a tiempo o con la voltereta. Si falla, pasa de largo y se va.
export type Ride = "car" | "moto" | "carriage";
export type Rage = { mode: "react" | "rush" | "pass"; t: number; x: number; z: number; h: number; v: number; vx: number; lock: boolean; kind: Ride; w: number; l: number; street: number | null };

const REACT = 0.5; // segundos de aviso antes de arrancar
const TOP: Record<Ride, number> = { car: 22, moto: 27, carriage: 13 };
const TURN: Record<Ride, number> = { car: 1.7, moto: 2.6, carriage: 1.3 }; // cuánto corrige (rad/s)
const LOCK: Record<Ride, number> = { car: 9, moto: 9, carriage: 7 }; // desde aquí ya no corrige
const MAX = 2; // a la vez
export const SIGHT = 28; // metros por delante que se ven en pantalla: más lejos no se enfadan, no verías el aviso
const raging = new Set<Rage>();
export const angryCars: ReadonlySet<Rage> = raging;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));

// ¿Está el punto (px, pz) sobre el vehículo? Con su rumbo de verdad y un margen
export function onCar(x: number, z: number, h: number, w: number, l: number, px: number, pz: number, m: number) {
  const dx = px - x, dz = pz - z, s = Math.sin(h), c = Math.cos(h);
  return Math.abs(dx * c - dz * s) < w + m && Math.abs(dx * s + dz * c) < l + m;
}
// Para las balas del jugador que le dan. Devuelve true si alguna ha dado
export function shotAt(x: number, z: number, h: number, w: number, l: number) {
  const st = useArcadeGame.getState();
  let hit = false;
  for (const b of st.bullets) {
    if (!b.fromPlayer || !onCar(x, z, h, w, l, b.position.x, b.position.z, 0.2)) continue;
    st.removeBullet(b.id);
    vfx("hitEnemy", b.position.x, 1, b.position.z, -b.direction.x, -b.direction.z, 0.6);
    hit = true;
  }
  if (hit) sfxClank();
  return hit;
}
// street: z de su carril si sale de una calle lateral (primero sale de ella y luego te busca)
export function enrage(kind: Ride, x: number, z: number, h: number, v: number, w: number, l: number, street: number | null = null): Rage | null {
  let busy = 0;
  raging.forEach((r) => r.mode !== "pass" && busy++);
  if (busy >= MAX) return null;
  const r: Rage = { mode: "react", t: 0, x, z, h: wrap(h), v, vx: 0, lock: false, kind, w, l, street };
  raging.add(r);
  sfxBeep(kind === "moto");
  return r;
}
export const calm = (r: Rage | null | undefined) => void (r && raging.delete(r));

// Avanza un paso. road: hasta dónde llega la calzada, sin pisar la acera ni los coches aparcados
export function stepRage(r: Rage, px: number, pz: number, dt: number, level: number, road: number) {
  r.t += dt;
  const inStreet = r.street !== null && Math.abs(r.x) > 11;
  const tx = inStreet ? Math.sign(r.x) * 7 : px, tz = inStreet ? r.street! : pz;
  if (!inStreet && r.street !== null) {
    // Recién salido de la lateral: otro quiebro para encararse
    r.street = null;
    if (r.mode === "rush") {
      r.mode = "react";
      r.t = 0.9;
    }
  }
  const dx = tx - r.x, dz = tz - r.z, d = Math.hypot(dx, dz);
  const off = wrap(Math.atan2(dx, dz) - r.h);
  if (r.mode === "react") {
    // Frena derrapando y se encara: si iba en tu sentido, da media vuelta
    r.v += (2.5 - r.v) * Math.min(1, dt * 7);
    r.h = wrap(r.h + clamp(off, 7.5 * dt));
    if (r.t > REACT && (Math.abs(off) < 0.25 || r.t > 1.1)) r.mode = "rush";
  } else if (r.mode === "rush") {
    r.v = Math.min(TOP[r.kind], r.v + dt * 42);
    if (!inStreet && d < LOCK[r.kind]) r.lock = true;
    if (!r.lock) r.h = wrap(r.h + clamp(off, (inStreet ? 4 : TURN[r.kind]) * dt));
    if (!inStreet && (Math.abs(off) > 1.5 || r.t > 6)) r.mode = "pass";
  } else {
    // Ya ha pasado: endereza y se marcha calle abajo (o arriba, si iba hacia allí)
    r.v += ((r.kind === "carriage" ? 9 : 15) - r.v) * Math.min(1, dt * 2);
    r.h = wrap(r.h + clamp(wrap((Math.cos(r.h) > 0.2 ? 0 : Math.PI) - r.h), 2.4 * dt));
  }
  r.x += Math.sin(r.h) * r.v * dt + r.vx * dt;
  r.z += Math.cos(r.h) * r.v * dt;
  r.vx *= Math.pow(0.05, dt);
  // No sale de la calzada: resbala por el borde
  const zone = monumentZone(level);
  const ring = zone && zone.x === 0 ? zone.r + 1.6 : 0;
  const nearRing = ring > 0 && Math.abs(r.z - zone!.z) < ring;
  const lim = Math.max(nearRing ? 11.2 : road, r.street !== null && Math.abs(r.x) > road ? Math.abs(r.x) - (inStreet ? 0 : 6 * dt) : 0);
  if (Math.abs(r.x) > lim) {
    r.x = Math.sign(r.x) * lim;
    if (Math.sign(Math.sin(r.h)) === Math.sign(r.x)) r.h = wrap(r.h + clamp(wrap((Math.cos(r.h) > 0 ? 0 : Math.PI) - r.h), 5 * dt));
  }
  // Ni se mete en el jardín de la rotonda: la bordea
  if (ring) {
    const rx = r.x, rz = r.z - zone!.z, q = Math.hypot(rx, rz);
    if (q < ring) {
      const ux = q ? rx / q : 1, uz = q ? rz / q : 0;
      r.x = ux * ring;
      r.z = zone!.z + uz * ring;
      // rumbo de la tangente que más se parece al que llevaba
      const a = Math.atan2(-uz, ux), side = Math.cos(wrap(a - r.h)) >= 0 ? a : wrap(a + Math.PI);
      r.h = wrap(r.h + clamp(wrap(side - r.h), 9 * dt));
      r.lock = false;
    }
  }
}
// Aparta a los enemigos que pilla por el camino, sin matarlos. Devuelve si ha tocado a alguno
export function ploughEnemies(r: Rage, dt: number) {
  const st = useArcadeGame.getState();
  const skip = (e: (typeof st.enemies)[number]) => e.dying || e.type === "booth" || e.type === "boss" || e.position.y > 2.5 || !onCar(r.x, r.z, r.h, r.w, r.l, e.position.x, e.position.z, 0.8);
  if (st.enemies.every(skip)) return false;
  st.mutateEnemies((es) =>
    es.map((e) => {
      if (skip(e)) return e;
      const side = Math.sign((e.position.x - r.x) * Math.cos(r.h) - (e.position.z - r.z) * Math.sin(r.h)) || 1;
      const push = side * Math.sign(Math.cos(r.h) || 1) * 13 * dt;
      return { ...e, initialX: e.initialX + push, position: { ...e.position, x: e.position.x + push } };
    }),
  );
  return true;
}
// Cuánto hay que girar el dibujo para que se note el enfado (temblor del motor al encararse)
export const shiver = (r: Rage) => (r.mode === "react" ? Math.sin(r.t * 55) * 0.05 : 0);
