import { roadX } from "./roadLimits";

// Entradas de los pulpos (Santiago, Madrid y Barcelona): salen en grupos de uno a tres, cada vez de una manera.
// El director baraja las entradas (nunca dos iguales seguidas) y decide cuántos y cuándo;
// entranceStep los mueve mientras dura su entrada. Después cada uno sigue por su cuenta.
export type EntranceKind = "lluvia" | "pinza" | "fila" | "cuna" | "rebote" | "tapa" | "solo";
export type EntranceFx = "drop" | "leap" | "bounce" | "manhole"; // cómo se dibuja al aparecer
export type Entrance = { kind: EntranceKind; i: number; side: number; hop?: number; hx?: number; open?: number };
export type EntranceSpawn = { x: number; z: number; fx: EntranceFx; pattern: "straight" | "zigzag" | "formation"; ent?: Entrance; shoot: number };

type Box = { position: { x: number; z: number }; size: { x: number; z: number } };
type Ctx = { dt: number; px: number; pz: number; alive: number; left: number; progress: number; alone: boolean; end: number; holes: boolean; avoid?: { x: number; z: number; r: number } | null; obstacles: Box[]; taken: { x: number; z: number }[] };

export const MAX_TOGETHER = 3;
const SIZE: Record<EntranceKind, [number, number]> = { lluvia: [2, 3], pinza: [2, 2], fila: [2, 3], cuna: [3, 3], rebote: [1, 1], tapa: [1, 2], solo: [1, 1] };
const FROM_TOP = new Set<EntranceKind>(["fila", "cuna", "solo"]); // entran andando desde arriba
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];
const smooth = (k: number) => {
  const c = Math.max(0, Math.min(1, k));
  return c * c * (3 - 2 * c);
};

export type Director = { bag: EntranceKind[]; last: EntranceKind | null; wait: number; late: number; queue: { in: number; make: (c: Ctx) => EntranceSpawn }[]; lastShot: number };
export const newDirector = (): Director => ({ bag: [], last: null, wait: 0.4, late: 0, queue: [], lastShot: 0 });

function refill(d: Director) {
  const l: EntranceKind[] = ["lluvia", "pinza", "fila", "cuna", "rebote", "tapa", "solo", "solo"];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  d.bag.push(...l);
}
// Un sitio libre en la calzada, separado de los demás y nunca encima del jugador
function spot(c: Ctx, near: number, far: number, wide = 10.5): { x: number; z: number } {
  let best = { x: 0, z: c.pz + far }, score = -1;
  for (let n = 0; n < 14; n++) {
    const z = Math.min(c.end - 5, c.pz + rnd(near, far)), x0 = rnd(-wide, wide);
    const x = roadX("straight", x0, x0, z, c.obstacles);
    if (c.avoid && Math.hypot(x - c.avoid.x, z - c.avoid.z) < c.avoid.r + 1) continue; // ni dentro del monumento
    let d = Math.hypot(x - c.px, z - c.pz);
    for (const t of c.taken) d = Math.min(d, Math.hypot(x - t.x, z - t.z) * 1.6);
    if (d > score) {
      score = d;
      best = { x, z };
    }
    if (d > 8 && n > 2) break;
  }
  return best;
}
const pattern = () => pick(["straight", "zigzag", "formation"] as const);

function plan(kind: EntranceKind, n: number): Director["queue"] {
  const side = Math.random() < 0.5 ? -1 : 1, line = rnd(-6, 6);
  return Array.from({ length: n }, (_, i) => {
    const shoot = 0.6 + i * 0.6 + Math.random() * 0.3; // en grupo, cada uno a su turno
    switch (kind) {
      case "lluvia":
        return { in: i * rnd(0.3, 0.55), make: (c: Ctx) => ({ ...spot(c, 12, 23), fx: "drop" as const, pattern: pattern(), shoot: shoot + 0.6 }) };
      case "pinza":
        // Saltan desde los balcones, uno de cada acera, y se cruzan
        return { in: i * 0.18, make: (c: Ctx) => {
          const s = i ? -side : side, z = Math.min(c.end - 5, c.pz + 20 + i * 3.4);
          return { x: roadX("straight", s * 9.5, s * 9.5, z, c.obstacles), z, fx: "leap" as const, pattern: pattern(), shoot: shoot + 1, ent: { kind, i, side: s } };
        } };
      case "fila":
        return { in: 0, make: (c: Ctx) => ({ x: line, z: c.pz + 44 + i * 3.4, fx: "drop" as const, pattern: "straight" as const, shoot: shoot + 0.6, ent: { kind, i, side } }) };
      case "cuna":
        return { in: 0, make: (c: Ctx) => ({ x: line * 0.6, z: c.pz + 44 + (i ? 2.8 : 0), fx: "drop" as const, pattern: "straight" as const, shoot: shoot + 0.6, ent: { kind, i, side: i === 0 ? 0 : i === 1 ? -1 : 1 } }) };
      case "rebote":
        return { in: 0, make: (c: Ctx) => ({ ...spot(c, 27, 30, 8), fx: "bounce" as const, pattern: pattern(), shoot: 1.4, ent: { kind, i, side, hop: 0, hx: 0 } }) };
      case "tapa":
        return { in: i * 0.5, make: (c: Ctx) => ({ ...spot(c, 14, 21, 9), fx: "manhole" as const, pattern: pattern(), shoot: 1.7 + i * 0.5, ent: { kind, i, side } }) };
      default:
        return { in: 0, make: (c: Ctx) => {
          const x = rnd(-10, 10);
          return { x, z: c.pz + 48, fx: "drop" as const, pattern: pattern(), shoot };
        } };
    }
  });
}

// Llamar en cada fotograma; devuelve los que aparecen ahora
export function direct(d: Director, c: Ctx): EntranceSpawn[] {
  const out: EntranceSpawn[] = [];
  if (d.queue.length) {
    d.queue = d.queue.filter((q) => {
      q.in -= c.dt;
      if (q.in > 0) return true;
      const s = q.make(c);
      c.taken.push(s);
      out.push(s);
      return false;
    });
    return out;
  }
  d.wait -= c.dt;
  if (d.wait > 0 || c.left <= 0 || c.pz > c.end - 22) return out; // y ninguno pegado a la barricada
  const room = Math.min(MAX_TOGETHER - c.alive, c.left, c.alone ? 1 : c.progress < 0.15 ? 2 : 3);
  if (room <= 0) return out;
  const top = c.pz + 52 < c.end; // cerca de la barricada ya no pueden entrar desde arriba
  if (d.bag.length < 8) refill(d);
  if (!c.holes) d.bag = d.bag.filter((k) => k !== "tapa");
  const fits = (k: EntranceKind) => k !== d.last && SIZE[k][0] <= room && (top || !FROM_TOP.has(k));
  let at = 0;
  if (!fits(d.bag[0])) {
    // Espera un poco a que haya sitio para la que toca; si no, pasa la primera que quepa
    d.late += c.dt;
    if (d.late < 1.1 && d.bag[0] !== d.last && !c.alone) return out;
    at = d.bag.findIndex(fits);
    if (at < 0) {
      if (c.alone || c.left < 2 || !top) at = d.bag.findIndex((k) => SIZE[k][0] <= room && (top || !FROM_TOP.has(k)));
      if (at < 0) return out;
    }
  }
  d.late = 0;
  const kind = d.bag.splice(at, 1)[0];
  const [lo, hi] = SIZE[kind];
  const most = Math.min(hi, room);
  // Las tapas dobles, solo en la segunda mitad
  const n = kind === "tapa" ? (most > 1 && c.progress > 0.5 && Math.random() < 0.5 ? 2 : 1) : most > lo && Math.random() < 0.3 ? most - 1 : most;
  d.last = kind;
  d.queue = plan(kind, n);
  d.wait = 0.25 + n * 0.65 + Math.random() * 1.1; // unas veces seguido y otras con respiro
  return direct(d, { ...c, dt: 0 });
}

type Mover = { position: { x: number; y: number; z: number }; initialX: number; spawnTime: number; ent?: Entrance };
const HOP = 0.72, REST = 0.3, LAND = 0.95; // rebote: vuelo, pausa y primera caída
export const HOLD = 1.25; // la tapa: lo que tarda en asomar del todo
// Mueve al pulpo mientras dura su entrada. over: ya puede seguir por su cuenta
export function entranceStep(e: Mover, time: number, dt: number, px: number, pz: number): { x: number; y: number; z: number; over: boolean; quiet: boolean } {
  const n = e.ent!, a = time - e.spawnTime;
  let { x, z } = e.position;
  let y = 0.5, over = false, quiet = false;
  const far = z - pz > 25;
  switch (n.kind) {
    case "pinza": {
      const t = a - 1.1; // salto y rebote al caer
      if (t < 0) quiet = true;
      else {
        x = e.initialX - n.side * 19 * smooth(t / 2.3);
        z -= 2.4 * dt;
        over = t > 2.3;
      }
      break;
    }
    case "fila":
      // La serpiente: todos hacen la misma curva, cada uno un poco más tarde
      z -= (far ? 8 : 3.3) * dt;
      x = e.initialX + Math.sin(a * 2.3 - n.i * 0.85) * 4.8;
      break;
    case "cuna":
      z -= (far ? 8 : 3) * dt;
      if (z - pz < 19) n.open = Math.min(1, (n.open ?? 0) + dt / 1.3);
      x = e.initialX + n.side * (2.7 + 4.6 * smooth(n.open ?? 0));
      break;
    case "rebote": {
      const t = a - LAND - n.hop! * (HOP + REST);
      if (t < 0) break;
      if (t < HOP) {
        if (!n.hx) n.hx = Math.max(-4.5, Math.min(4.5, px - x + rnd(-1.5, 1.5))) || 0.01;
        x += (n.hx / HOP) * dt;
        z -= (6 / HOP) * dt;
        y = 0.5 + Math.sin((t / HOP) * Math.PI) * 3.4;
        quiet = true;
      } else if (t >= HOP + REST) {
        n.hop!++;
        n.hx = 0;
        over = n.hop! >= 3 || z - pz < 11;
      }
      break;
    }
    case "tapa":
      quiet = a < HOLD;
      over = a > HOLD + 0.35;
      break;
    default:
      over = true;
  }
  return { x, y, z, over, quiet };
}
