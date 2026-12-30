import { sfxClank, sfxEnemyHit, sfxPlayerHit, sfxSplash } from "@/lib/retroSfx";
import { BIKE_LIMIT, GAP_END, GAP_START, PACK_AT, RAMP_L, RAMP_W, rideLength } from "./rideConfig";
import { splash } from "./River";
import { vfx } from "./Vfx";

// Banda de patinadores de la transición Madrid → Barcelona: te alcanza por detrás y se pone a tu
// lado a empujones. Nadie muere del empujón: cae quien acaba contra una barricada, un bidón o el río.
export const PACK = { models: 7, total: 99, wind: 0.42, rest: 0.45, stun: 0.72, shove: 15, shoved: 11.5, reach: 3, cool: 0.45, points: 300 };
export const CUT = { end: 3.3, out: 0.3, slow: 0.5 }; // escena de cómic: segundos reales, salida y cámara lenta

export type Skater = {
  on: boolean; x: number; z: number; y: number; vy: number; air: boolean; vx: number; push: number; // vx: lo que se mueve de lado; push: impulso del empujón
  role: "pack" | "side"; side: -1 | 1; wind: number; lunge: number; lungeDir: number; next: number; stun: number; hit: number; tuck: boolean;
  down: number; how: "" | "wall" | "fire" | "water"; speed: number; phase: number;
};
export type Pack = {
  on: boolean; list: Skater[]; left: number; downs: number; cut: number; hint: number; view: number;
  lull: number; push: number; dash: number; cool: number; shoved: number; // el jugador: impulso, su propio empujón y cuánto hace del último recibido
};
export const newPack = (): Pack => ({
  on: false, left: PACK.total, downs: 0, cut: -1, hint: 0, view: 0, lull: 0, push: 0, dash: 0, cool: 0, shoved: 9,
  list: Array.from({ length: PACK.models }, (_, i): Skater => ({
    on: false, x: 0, z: 0, y: 0, vy: 0, air: false, vx: 0, push: 0, role: "pack", side: i % 2 ? -1 : 1, wind: 0, lunge: 0, lungeDir: 0, next: 0, stun: 0, hit: 0, tuck: false, down: 0, how: "", speed: 0, phase: i * 1.7,
  })),
});

type Run = {
  x: number; z: number; y: number; speed: number; air: boolean; pack: Pack;
  walls: { z: number; segs: [number, number][] }[]; barrels: { x: number; z: number; alive: boolean }[]; jumps: { x: number; z: number }[];
};
type Out = { blast: (x: number, y: number, z: number, s?: number) => void; score: (n: number) => void; whoosh: () => void };

// Formación en la escena y detrás de ti: [x, z]
const FORM: [number, number][] = [[-1.9, -3.6], [2.3, -4.2], [-4.6, -5.6], [0.3, -6.4], [4.9, -6.6], [-2.7, -8.6], [2.9, -9.2]];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function enter(s: Skater, r: Run, i: number, back: number) {
  const [fx, fz] = FORM[i];
  Object.assign(s, { on: true, x: fx, z: r.z + fz - back, y: 0, vy: 0, air: false, vx: 0, push: 0, role: "pack", wind: 0, lunge: 0, stun: 0, hit: 0, tuck: false, down: 0, how: "", speed: r.speed, next: 0 });
}
export function startPack(r: Run, cut: boolean) {
  const p = r.pack;
  p.on = true;
  p.left = PACK.total - p.list.length;
  p.list.forEach((s, i) => enter(s, r, i, cut ? 0 : 7));
  if (cut) p.cut = 0;
  else p.hint = 4;
}

// Hueco de una barricada en el que cabe x (o el más cercano)
function gapAt(segs: [number, number][], x: number): [number, number] {
  let a = -BIKE_LIMIT - 0.8, best: [number, number] = [-1, 1], bd = 1e9;
  for (const [x0, x1] of [...segs, [BIKE_LIMIT + 0.8, 99] as [number, number]]) {
    if (x0 - a > 1.8) {
      const d = x < a ? a - x : x > x0 ? x - x0 : 0;
      if (d < bd) (bd = d), (best = [a, x0]);
    }
    a = x1;
  }
  return best;
}

function fall(s: Skater, r: Run, o: Out, how: Skater["how"]) {
  s.down = 0.001;
  s.how = how;
  s.wind = s.lunge = 0;
  const p = r.pack;
  p.downs++;
  p.lull = 0.35; // enseguida se arrima otro
  o.score(PACK.points);
  if (how === "water") {
    Object.assign(splash, { t: 0, x: s.x, z: s.z + 0.8 });
    sfxSplash();
  } else if (how === "fire") o.blast(s.x, 0.8, s.z, 0.9);
  else {
    vfx("hitEnemy", s.x, 1.2, s.z, 0, -1, 1.8);
    sfxPlayerHit();
    sfxClank();
  }
}
function shoveSkater(s: Skater, dir: number, power: number) {
  s.push = dir * power;
  s.stun = PACK.stun;
  s.hit = 1;
  s.wind = s.lunge = 0;
  s.next = PACK.rest;
}

// El jugador empuja hacia dir (1 = izquierda de la pantalla)
export function playerShove(r: Run, dir: number, o: Out) {
  const p = r.pack;
  if (!p.on || p.cut >= 0 || p.cool > 0) return;
  p.cool = PACK.cool;
  p.dash = 0.32;
  p.push = dir * 6.5;
  o.whoosh();
  let hit: Skater | null = null, best = PACK.reach;
  for (const s of p.list) {
    const d = (s.x - r.x) * dir;
    if (s.on && !s.down && d > -0.3 && d < best && Math.abs(s.z - r.z) < 2.1 && Math.abs(s.y - r.y) < 1.2) (best = d), (hit = s);
  }
  if (!hit) return;
  shoveSkater(hit, dir, PACK.shove);
  sfxEnemyHit();
  vfx("hitEnemy", hit.x - dir * 0.5, 1.7, hit.z, dir, 0, 1.3);
}

export function stepPack(r: Run, dt: number, o: Out, crashed: boolean, remain: number) {
  const p = r.pack;
  if (!p.on) return;
  p.cool = Math.max(0, p.cool - dt);
  p.dash = Math.max(0, p.dash - dt);
  p.hint = Math.max(0, p.hint - dt);
  p.shoved += dt;
  p.lull = Math.max(0, p.lull - dt);
  const cut = p.cut >= 0, leaving = remain < 2.2;
  const alive = p.list.filter((s) => s.on && !s.down);
  // Te rodean por los dos lados: tres al principio y cuatro desde el tercero que cae. El de dentro de cada
  // lado empuja; el de fuera espera y ocupa su sitio en cuanto lo tiras o lo apartas
  const want = cut || leaving || crashed ? 0 : p.downs >= 3 ? 4 : 3;
  const sides = alive.filter((s) => s.role === "side");
  if (sides.length < want && p.lull <= 0) {
    const s = alive.filter((q) => q.role === "pack" && q.stun <= 0).sort((a, b) => b.z - a.z)[0];
    if (s) {
      s.role = "side";
      const L = sides.filter((q) => q.side > 0).length, R = sides.length - L;
      s.side = L !== R ? (L > R ? -1 : 1) : r.x > 3.5 ? -1 : r.x < -3.5 ? 1 : s.x > r.x ? 1 : -1;
      s.next = PACK.rest * 0.6;
    }
  }
  const inner = (side: number) => sides.filter((q) => q.side === side && q.stun <= 0).sort((a, b) => Math.abs(a.x - r.x) - Math.abs(b.x - r.x))[0];
  const near1 = inner(1), near2 = inner(-1);
  p.list.forEach((s, i) => {
    if (!s.on) return;
    const first = s === near1 || s === near2;
    s.phase += dt;
    s.hit = Math.max(0, s.hit - dt / 0.35);
    if (s.down) {
      // En el suelo: derrapa un poco y se queda atrás; si faltan, entra otro por detrás
      s.down += dt;
      s.speed *= Math.pow(s.how === "wall" ? 0.0005 : 0.05, dt);
      if (s.how !== "water") (s.z += s.speed * dt * (s.how === "wall" ? 0 : 1)), (s.x = clamp(s.x + s.push * 0.15 * dt, -8.6, 8.6));
      if (s.down > 1.3 && s.z < r.z - 10) {
        if (p.left > 0 && !leaving && !crashed) p.left--, enter(s, r, i, 9);
        else s.on = false;
      }
      return;
    }
    if (crashed) {
      s.speed *= Math.pow(0.12, dt);
      s.z += s.speed * dt;
      s.vx = 0;
      return;
    }
    const prevZ = s.z, stunned = s.stun > 0;
    s.stun = Math.max(0, s.stun - dt);
    // Lo que viene por delante
    const wall = r.walls.find((w) => w.z > s.z - 0.6 && w.z - s.z < 22);
    const jump = r.jumps.find((j) => j.z + GAP_END > s.z && j.z - s.z < 30);
    const [fx, fz] = FORM[i];
    let tx: number, tz: number;
    if (cut) (tx = fx + Math.sin(s.phase * 1.6) * 0.35), (tz = r.z + fz);
    else if (s.role === "side" && !leaving) (tx = r.x + s.side * (s.wind > 0 ? 2.15 : first ? 1.75 : 3.1)), (tz = r.z + (first ? 0.1 : -0.7));
    else (tx = r.x * 0.5 + fx * 0.8), (tz = r.z + fz - (leaving ? 9 : 0));
    s.tuck = false;
    if (!cut) {
      const tuck = () => {
        // Aquí no cabe a tu lado: se mete detrás de ti hasta que haya sitio
        s.tuck = s.role === "side";
        tz = Math.min(tz, r.z - 2.9);
      };
      if (jump && jump.z + RAMP_L > s.z) {
        tx = clamp(tx, jump.x - RAMP_W / 2 + 0.7, jump.x + RAMP_W / 2 - 0.7);
        if (Math.abs(tx - r.x) < 1.4) tuck();
      } else if (wall) {
        const g = gapAt(wall.segs, clamp(r.x, -BIKE_LIMIT, BIKE_LIMIT));
        tx = clamp(tx, g[0] + 0.85, g[1] - 0.85);
        if (Math.abs(tx - r.x) < 1.3) tuck();
      }
      for (const b of r.barrels)
        if (b.alive && b.z > s.z - 0.5 && b.z - s.z < 13 && Math.abs(tx - b.x) < 1.5) {
          tx = b.x + (s.x > b.x ? 1.6 : -1.6);
          if (Math.abs(tx - r.x) < 1.3) tuck();
        }
      tx = clamp(tx, -BIKE_LIMIT, BIKE_LIMIT);
    }
    // Avance: siempre a tu velocidad más lo que le falte para llegar a su sitio
    s.speed = Math.max(4, r.speed + clamp((tz - s.z) * 2.4, stunned ? -3 : -8, stunned ? 0 : 9));
    s.z += s.speed * dt;
    const steer = stunned || s.lunge > 0 || s.air ? 0 : clamp((tx - s.x) * 4.5, -8.5, 8.5);
    s.vx += (steer - s.vx) * Math.min(1, dt * 10);
    s.push *= Math.exp(-dt * 2.6);
    s.x += (s.vx + s.push) * dt;
    if (Math.abs(s.x) > 8.5) {
      // Rebota en el quitamiedos
      s.x = Math.sign(s.x) * 8.5;
      if (Math.abs(s.push) > 3) sfxClank(), vfx("hitEnemy", s.x, 1, s.z, 0, -1, 0.7);
      s.push *= -0.35;
    }

    // Rampa y río
    let ramp = false;
    for (const j of r.jumps) {
      const on = Math.abs(s.x - j.x) < RAMP_W / 2;
      if (!s.air && on && s.z >= j.z && s.z <= j.z + RAMP_L) (ramp = true), (s.y = ((s.z - j.z) / RAMP_L) * 1.1);
      else if (!s.air && on && prevZ <= j.z + RAMP_L && s.z > j.z + RAMP_L && s.y > 0.6) (s.air = true), (s.vy = 8.5), (s.y = 1.1);
    }
    if (s.air) {
      s.y += s.vy * dt;
      s.vy -= 24 * dt;
      if (s.y <= 0) (s.y = 0), (s.air = false);
    } else if (!ramp) s.y = 0;
    if (!s.air) {
      if (r.jumps.some((j) => s.z > j.z + GAP_START && s.z < j.z + GAP_END)) return fall(s, r, o, "water");
      for (const b of r.barrels)
        if (b.alive && Math.abs(b.z - s.z) < 0.9 && Math.abs(b.x - s.x) < 0.95) {
          b.alive = false;
          return fall(s, r, o, "fire");
        }
      for (const w of r.walls) if (prevZ <= w.z && s.z >= w.z - 0.7 && w.segs.some(([a, b]) => s.x > a - 0.35 && s.x < b + 0.35)) {
        s.z = w.z - 0.8;
        return fall(s, r, o, "wall");
      }
    }
    if (cut) return;

    const dx = r.x - s.x, dz = r.z - s.z, near = Math.abs(dz) < 1.7;
    // Su empujón: se echa hacia fuera (aviso) y se lanza. Nunca si no te daría tiempo a corregir
    if (s.role === "side" && !stunned && !s.air && !leaving) {
      const w = r.walls.find((q) => q.z > r.z), block = (w && w.z - r.z < 11) || (jump && jump.z - r.z < 24);
      if (s.wind > 0) {
        s.wind -= dt;
        if (s.wind <= 0) {
          s.lunge = 0.34;
          s.lungeDir = Math.sign(dx) || 1;
          s.push = s.lungeDir * 8;
          o.whoosh();
        }
      } else if (s.lunge <= 0 && near && Math.abs(dx) < 2.5 && first && p.shoved > 0.6 && !s.tuck && (s.next -= dt) <= 0 && !block) s.wind = PACK.wind;
    } else s.wind = 0;
    if (s.lunge > 0) {
      s.lunge -= dt;
      if (near && Math.abs(dx) < 1.35 && r.y < 0.55 && p.dash <= 0 && p.shoved > 0.45) {
        p.push = s.lungeDir * PACK.shoved;
        p.shoved = 0;
        s.push = -s.lungeDir * 2.5;
        s.lunge = 0;
        s.next = PACK.rest + Math.random() * 0.8;
        sfxPlayerHit();
        vfx("hitEnemy", r.x - s.lungeDir * 0.5, 1.7, r.z, s.lungeDir, 0, 1.3);
      } else if (s.lunge <= 0) (s.stun = 0.7), (s.next = PACK.rest); // ha fallado: se queda vendido
    }
    // Arrimarse: cuerpo con cuerpo, cada uno aparta al otro
    if (Math.abs(dz) < 1.4 && Math.abs(dx) < 1.15 && Math.abs(r.y - s.y) < 1) {
      const k = (1.15 - Math.abs(dx)) * (Math.sign(dx) || 1);
      s.x -= k * 0.75;
      r.x = clamp(r.x + k * 0.25, -BIKE_LIMIT, BIKE_LIMIT);
    }
  });
  // Entre ellos no se atraviesan; uno que sale despedido se lleva al que pilla
  for (let i = 0; i < alive.length; i++)
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], b = alive[j], dx = b.x - a.x;
      if (a.down || b.down || Math.abs(b.z - a.z) > 1.5 || Math.abs(dx) > 1.1) continue;
      const k = (1.1 - Math.abs(dx)) * (Math.sign(dx) || 1) * 0.5;
      a.x -= k;
      b.x += k;
      const [f, q] = Math.abs(a.push) > Math.abs(b.push) ? [a, b] : [b, a];
      if (Math.abs(f.push) > 7 && q.stun <= 0) shoveSkater(q, Math.sign(f.push), 6), (q.stun = 0.3), (f.push *= 0.6), sfxEnemyHit();
    }
}

export const packStart = (from: number) => rideLength(from) * PACK_AT;
