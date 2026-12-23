import { blockadeZ, levelStart } from "./rideConfig";
import { cityTheme, monumentZone } from "./cityThemes";
import { playerDodge } from "@/lib/stores/playerPositionRef";
import { BODY_R, playerBump } from "./solidMap";
import { CROSS_MID, CROSS_Z0, CROSS_Z1, sideStreetSeg } from "./CityLevel1";

// Cómo se mueven los paseantes de Santiago (1) y Barcelona (3): un mapa con el tamaño real de lo que hay en la acera,
// una búsqueda de camino corta (unos 9 metros) que rodea obstáculos y personas, y un cuerpo que
// gira poco a poco y anda hacia donde mira. No depende de React para poder simularlo aparte.

const SEG = 30;
type Box = [x0: number, x1: number, z0: number, z1: number];
type Disc = [x: number, z: number, r: number];
type Solids = { boxes: Box[]; discs: Disc[] };
export type Body = { x: number; z: number; vx: number; vz: number; r: number };

// ---------- Mapa ----------
type Trees = { x: number; z: number }[];
let treesOf: (k: number) => Trees = () => [];
const solidCache = new Map<number, Solids>();
const rowCache = new Map<number, Float32Array>();
const mod = (a: number, n: number) => ((a % n) + n) % n;
// Datos de la ciudad en la que estamos
function cityOf(level: number) {
  const zone = monumentZone(level) ?? { x: 99, z: -999, r: 0 };
  return { level, bcn: level === 3, zone, plazaK: Math.floor(zone.z / SEG), plazaSide: Math.sign(zone.x), end: blockadeZ(level) - 5 }; // hasta la barricada del final
}
let city = cityOf(1);
export function setStreetTrees(level: number, f: (k: number) => Trees) {
  treesOf = f;
  city = cityOf(level);
  solidCache.clear();
  rowCache.clear();
}
// En la plaza no se paran a descansar (en Barcelona la rotonda abre las dos aceras)
const inPlaza = (x: number, z: number) => (city.bcn || Math.sign(x) === city.plazaSide) && z > city.plazaK * SEG + 3.4 && z < city.plazaK * SEG + 26.6;

// ---------- Calles laterales de Barcelona ----------
// Tramo de calle lateral que toca este z (o null) y los coches que hay en ellas (los pone SideTraffic)
const streetAt = (z: number, margin = 0) => {
  const k = Math.floor(z / SEG), o = k * SEG;
  return city.bcn && z > o + CROSS_Z0 - margin && z < o + CROSS_Z1 + margin && sideStreetSeg(city.level, k) ? o : null;
};
export type SideCarInfo = { on: boolean; x: number; z: number; base: number; mx: number; v: number; turning: boolean };
export const sideCars: SideCarInfo[] = [];
export const CAR_L = 2.3;
// Peatones que hay ahora en la calzada de una lateral: los coches les ceden el paso
export const crossers: { x: number; z: number; hz: number; base: number; hold: boolean }[] = [];
// Metros que le quedan al coche hasta pararse delante de alguien en x, y si le da tiempo
export const roomToStop = (carX: number, mx: number, x: number) => (x - carX) * mx - CAR_L - 0.9;
export const canStop = (room: number, v: number) => room > (v * v) / 22 + 0.3;
// Ya cruzando, a punto de pisar el carril de un coche que no puede parar (o que está encima del paso)
function mustHold(x: number, z: number, hz: number, base: number) {
  return sideCars.some((c) => {
    if (!c.on || c.turning || c.base !== base) return false;
    const dz = Math.abs(c.z - z), room = roomToStop(c.x, c.mx, x);
    return (c.z - z) * hz > 0 && dz > 1.45 && dz < 2.5 && room > -CAR_L * 2 - 1.8 && !canStop(room, c.v);
  });
}
// ¿Hay un coche tan encima del paso que ya no le da tiempo a parar?
function carTooClose(x: number, base: number) {
  return sideCars.some((c) => {
    if (!c.on || c.turning || c.base !== base) return false;
    const d = (x - c.x) * c.mx; // lo que le falta para llegar a mi altura
    return d > -CAR_L - 1.2 && d < 13;
  });
}

// Lo que ocupa cada tramo de 30 m (medidas de CityLevel1, StreetProps y Terraces)
function solids(k: number): Solids {
  let s = solidCache.get(k);
  if (s) return s;
  const { bcn } = city;
  const o = k * SEG, plaza = k === city.plazaK, i = mod(k, 4);
  const boxes: Box[] = [], discs: Disc[] = [];
  for (const t of treesOf(k)) discs.push([t.x, o + t.z, 0.45]); // el tronco se inclina
  for (const side of [-1, 1]) {
    const box = (a: number, b: number, z0: number, z1: number) => boxes.push([Math.min(side * a, side * b), Math.max(side * a, side * b), o + z0, o + z1]);
    const cathedral = plaza && side === city.plazaSide;
    // Fachadas (en la plaza se abren) y papeleras y bolardos
    if (cathedral) {
      box(19.95, 40, 0, 3);
      box(19.95, 40, 27, 30);
      box(12.88, 26, 11.2, 14.7); // torre, hasta el mismo bordillo
      box(13.6, 25, 7.5, 11.3); // escalinata
      box(16, 40, 11.3, 25.4); // nave
      for (const z of [5, 25]) box(16.3, 16.9, z - 1.2, z + 1.2);
    } else {
      if (bcn && plaza) {
        box(19.95, 40, 0, 5.5);
        box(19.95, 40, 24.5, 30);
      } else if (streetAt(o + CROSS_MID) !== null) {
        box(19.95, 40, 0, 3.4);
        box(19.95, 40, 12.6, 30);
      } else box(19.95, 40, 0, 30);
      if (mod(k, 2) === (side > 0 ? 0 : 1)) {
        box(16.95, 40, 11.95, 18.1); // terraza
        discs.push([side * 17.65, o + 11.8, 0.42]); // pizarra
      }
    }
    if (!bcn) {
      for (const z of [2.5, 17.5]) discs.push([side * 13.8, o + z, 0.36]);
      for (let z = 5.5; z <= 10.5; z += 1.25) discs.push([side * 13.5, o + z, 0.17]);
    } else {
      if (side > 0 && streetAt(o + CROSS_MID) !== null) box(15.55, 40, 20.9, 24.1); // quiosco de flores
      // Bajos que sobresalen: columnas de la Casa Batlló y curvas de la Pedrera
      const lm = landmarkAt(k);
      if (lm?.side === side) lm.kind === "batllo" ? box(18.95, 40, 8, 20) : box(18.65, 40, 6, 22);
    }
    // Farolas cada 20 m en z = -10, 10, 30...
    for (let z = Math.ceil((o - 10) / 20) * 20 + 10; z < o + SEG; z += 20)
      if (z >= o && !(side === city.plazaSide && Math.abs(z - city.zone.z) < 12) && streetAt(z, 2) === null) discs.push([side * 15, z, 0.2]);
  }
  if (!plaza && i === 1 && (!bcn || streetAt(o + CROSS_MID) !== null)) {
    boxes.push([-18.4, -16.4, o + 20.5, o + 24.5]); // marquesina
    discs.push([-13.9, o + 20.5, 0.12]);
  }
  if (!plaza && !bcn && i === 2) boxes.push([-19.55, -17.65, o + 11.55, o + 13.45]); // cruceiro
  // Coches aparcados
  for (let z = Math.ceil((o - 5) / 40) * 40 - 5; z < o + SEG + 3; z += 40) if (z > o - 3 && streetAt(z, 3.5) === null) boxes.push([10.3, 12.75, z - 2.4, z + 2.4]);
  solidCache.set(k, (s = { boxes, discs }));
  return s;
}
const landmarkAt = (k: number) => cityTheme(city.level)?.landmarks?.find((l) => Math.floor((levelStart(city.level) + l.at) / SEG) === k);
const near = (z: number) => [solids(Math.floor((z - 2) / SEG)), solids(Math.floor((z + 2) / SEG))];

// Distancia hasta lo más cercano (negativa si está dentro)
export function clearance(x: number, z: number) {
  let d = Math.min(3, city.end - z, Math.abs(x) - 10.6);
  const [a, b] = near(z);
  for (const s of a === b ? [a] : [a, b]) {
    for (const [cx, cz, r] of s.discs) d = Math.min(d, Math.hypot(x - cx, z - cz) - r);
    for (const [x0, x1, z0, z1] of s.boxes) {
      const dx = Math.max(x0 - x, x - x1), dz = Math.max(z0 - z, z - z1);
      d = Math.min(d, dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz));
    }
  }
  return d;
}
// Rejilla de distancias, por filas y ya calculadas para siempre
const C = 0.3, NX = 39, X0 = 10.9;
function row(side: number, iz: number) {
  const key = iz * 2 + (side > 0 ? 1 : 0);
  let r = rowCache.get(key);
  if (!r) {
    r = new Float32Array(NX);
    for (let i = 0; i < NX; i++) r[i] = clearance(side * (X0 + i * C), iz * C);
    rowCache.set(key, r);
  }
  return r;
}
// Tope físico: si algo empuja a alguien contra un obstáculo, lo deja fuera
function pushOut(w: { x: number; z: number }, r: number) {
  for (let n = 0; n < 4; n++) {
    let moved = false;
    const [a, b] = near(w.z);
    for (const s of a === b ? [a] : [a, b]) {
      for (const [cx, cz, cr] of s.discs) {
        const dx = w.x - cx, dz = w.z - cz, d = Math.hypot(dx, dz), m = cr + r - d;
        if (m > 0) {
          w.x += (d ? dx / d : 1) * m;
          w.z += (d ? dz / d : 0) * m;
          moved = true;
        }
      }
      for (const [x0, x1, z0, z1] of s.boxes) {
        const px = Math.min(Math.max(w.x, x0), x1), pz = Math.min(Math.max(w.z, z0), z1);
        const dx = w.x - px, dz = w.z - pz, d = Math.hypot(dx, dz);
        if (d >= r) continue;
        moved = true;
        if (d > 0) {
          w.x += (dx / d) * (r - d);
          w.z += (dz / d) * (r - d);
        } else {
          const e = [w.x - x0, x1 - w.x, w.z - z0, z1 - w.z], m = Math.min(...e), i = e.indexOf(m);
          if (i < 2) w.x += (i ? 1 : -1) * (m + r);
          else w.z += (i > 2 ? 1 : -1) * (m + r);
        }
      }
    }
    if (!moved) return;
  }
}

// ---------- Paseantes ----------
export type Stroller = {
  x: number; z: number; baseX: number; dir: 1 | -1; speed: number; kind: string; state: "walk" | "pause" | "cheer" | "flee"; t: number; cheered: boolean; blend: number;
  yaw?: number; step?: number; run?: number; nav?: Nav;
};
type Nav = { v: number; path: { x: number; z: number }[]; plan: number; goal: { x: number; z: number; face: number; visit: boolean; left: number } | null; stuck: number; ox: number; oz: number; r: number; statue?: number; hit?: number; hx?: number; hz?: number; hs?: number };

const R_PLAN = 0.42; // holgura con la que se busca el camino
const R_HARD = 0.3;
const FLEE = 4.8;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

const ROWS = 46, BACK = 12, AHEAD = 28;
const cost = new Float32Array(NX * ROWS), len = new Float32Array(NX * ROWS), from = new Int32Array(NX * ROWS), done = new Uint8Array(NX * ROWS);
let heapK: number[] = [], heapV: number[] = [];
function push(k: number, v: number) {
  let i = heapK.length;
  heapK.push(k);
  heapV.push(v);
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heapK[p] <= k) break;
    heapK[i] = heapK[p];
    heapV[i] = heapV[p];
    i = p;
  }
  heapK[i] = k;
  heapV[i] = v;
}
function pop() {
  const top = heapV[0], k = heapK.pop()!, v = heapV.pop()!, n = heapK.length;
  if (n) {
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= n) break;
      if (c + 1 < n && heapK[c + 1] < heapK[c]) c++;
      if (heapK[c] >= k) break;
      heapK[i] = heapK[c];
      heapV[i] = heapV[c];
      i = c;
    }
    heapK[i] = k;
    heapV[i] = v;
  }
  return top;
}

// Camino más cómodo hasta unos metros más allá (o hasta el sitio donde quiere pararse)
function findPath(w: Stroller, bodies: Body[], self: Body, speed: number): { x: number; z: number }[] | null {
  const side = Math.sign(w.baseX), dir = w.dir, goal = w.nav!.goal;
  const iz0 = Math.round(w.z / C), ix0 = Math.min(NX - 1, Math.max(0, Math.round((w.x * side - X0) / C)));
  const base = Math.abs(w.baseX);
  const zebra = Array.from({ length: ROWS }, (_, j) => streetAt((iz0 + dir * (j - BACK)) * C) !== null);
  const rows = Array.from({ length: ROWS }, (_, j) => row(side, iz0 + dir * (j - BACK)));
  let gi = -1;
  if (goal) {
    const gj = Math.round((goal.z / C - iz0) * dir) + BACK;
    if (gj < 0 || gj >= ROWS) return null;
    gi = gj * NX + Math.min(NX - 1, Math.max(0, Math.round((goal.x * side - X0) / C)));
  }
  const close = bodies.filter((b) => b !== self && Math.abs(b.z - w.z) < 14 && Math.abs(b.x - w.x) < 12);
  cost.fill(1e9);
  done.fill(0);
  heapK = [];
  heapV = [];
  const start = BACK * NX + ix0;
  cost[start] = 0;
  len[start] = 0;
  from[start] = -1;
  push(0, start);
  let end = -1;
  while (heapK.length) {
    const n = pop();
    if (done[n]) continue;
    done[n] = 1;
    const j = Math.floor(n / NX), i = n - j * NX;
    if (gi >= 0 ? n === gi : j >= BACK + AHEAD) {
      end = n;
      break;
    }
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const a = i + di, b = j + dj;
        if ((!di && !dj) || a < 0 || a >= NX || b < 0 || b >= ROWS) continue;
        const m = b * NX + a;
        if (done[m]) continue;
        const free = rows[b][a] - R_PLAN;
        // Si arranca pegado a algo se le deja salir, pero nunca entrar más
        if (free < 0 && !(len[n] < 0.7 && rows[b][a] > rows[j][i])) continue;
        const d = di && dj ? C * 1.414 : C;
        const x = X0 + a * C;
        let k = 1 + (free < 0.3 ? (0.3 - free) * 2.5 : 0) + (x < 13.2 ? 3.2 : 0) + (zebra[b] && (x < 17.3 || x > 19.1) ? 4 : 0);
        if (gi < 0 && !zebra[b]) k += Math.abs(x - base) * 0.22;
        const T = Math.min(3, (len[n] + d) / speed);
        const wz = (iz0 + dir * (b - BACK)) * C;
        for (const o of close) {
          const e = Math.hypot(o.x + o.vx * T - x * side, o.z + o.vz * T - wz), rr = o.r + self.r + 0.3;
          if (e < rr) k += 5 + 16 * (1 - e / rr);
        }
        const c = cost[n] + d * k;
        if (c < cost[m]) {
          cost[m] = c;
          len[m] = len[n] + d;
          from[m] = n;
          push(c, m);
        }
      }
  }
  if (end < 0) return null;
  const out: { x: number; z: number }[] = [];
  for (let n = end; n >= 0 && n !== start; n = from[n]) {
    const j = Math.floor(n / NX);
    out.push({ x: side * (X0 + (n - j * NX) * C), z: (iz0 + dir * (j - BACK)) * C });
  }
  out.reverse();
  if (goal) out.push({ x: goal.x, z: goal.z });
  return out;
}
function clearLine(ax: number, az: number, bx: number, bz: number) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25);
  for (let i = 1; i <= n; i++) if (clearance(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n) < 0.36) return false;
  return true;
}

// Coloca a alguien en un sitio libre de la acera cerca de z
function place(w: Stroller, z: number, all: Stroller[]) {
  const side = Math.sign(w.baseX);
  for (let n = 0; n < 40; n++) {
    const zz = z + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.5;
    for (let k = 0; k < 14; k++) {
      const x = Math.abs(w.baseX) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.3;
      if (x < 13.6 || x > 19.3 || clearance(side * x, zz) < 0.5 || streetAt(zz, 1.2) !== null) continue;
      if (all.some((o) => o !== w && Math.hypot(o.x - side * x, o.z - zz) < 1.4)) continue;
      w.x = side * x;
      w.z = zz;
      w.yaw = w.dir > 0 ? 0 : Math.PI;
      w.blend = 1;
      if (w.state !== "flee") w.state = "walk";
      if (w.nav) Object.assign(w.nav, { path: [], plan: 0, goal: null, stuck: 0, v: w.speed, ox: w.x, oz: w.z });
      return true;
    }
  }
  return false;
}

// Dónde pararse: pegado a la fachada, con sitio de sobra y sin estorbar
function pickStop(w: Stroller, all: Stroller[]) {
  const side = Math.sign(w.baseX);
  for (let n = 0; n < 10; n++) {
    const x = side * rand(18.7, 19.3), z = w.z + w.dir * rand(2.5, 7);
    if (inPlaza(x, z) || clearance(x, z) < 0.6 || streetAt(z, 1.5) !== null) continue;
    if (all.some((o) => o !== w && Math.hypot((o.nav?.goal?.x ?? o.x) - x, (o.nav?.goal?.z ?? o.z) - z) < 1.8)) continue;
    return { x, z, face: -side * (Math.PI / 2) + rand(-0.6, 0.6), visit: false, left: 14 };
  }
  return null;
}

// fixed: cosas quietas que cambian de sitio con la partida (la estatua humana)
export type Env = { pz: number; player: Body; others: Body[]; fixed?: Body[]; threat: (x: number, z: number) => number | null; shove?: boolean };
const HIT = 1.5; // segundos del empujón: traspié, se rehace y te mira

// El soldado se lleva a alguien por delante: sale hacia un lado dando un traspié
function shoved(w: Stroller, me: Body, p: Body, dt: number) {
  const nav = w.nav!;
  const pv = Math.hypot(p.vx, p.vz), R = me.r + BODY_R;
  const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz);
  nav.hit = Math.max(0, (nav.hit ?? 0) - dt);
  if (d < R && pv > 2 && (dx * p.vx + dz * p.vz) / pv > -0.25) {
    const fx = p.vx / pv, fz = p.vz / pv, lat = dx * fz - dz * fx;
    // Hacia el lado en el que ya está; si viene de frente, hacia donde haya más sitio
    const room = (s: number) => clearance(w.x + fz * s * 1.1, w.z - fx * s * 1.1);
    let side = nav.hit > HIT - 0.4 ? nav.hs! : Math.abs(lat) > 0.3 ? Math.sign(lat) : room(1) >= room(-1) ? 1 : -1;
    if (nav.hit <= HIT - 0.4) {
      if (room(side) < 0.32 && room(-side) > 0.45 && Math.abs(lat) < 0.5) side = -side;
      const power = playerDodge.active ? 7.5 : 5;
      nav.hs = side;
      nav.hx = (fz * side * 0.9 + fx * 0.45) * power;
      nav.hz = (-fx * side * 0.9 + fz * 0.45) * power;
      nav.hit = HIT;
      nav.goal = null;
      nav.path = [];
      nav.plan = 0;
      nav.v = 0;
      if (w.state !== "flee") {
        w.state = "pause";
        w.t = HIT;
      }
      if (!playerDodge.active) playerBump.slow = 0.22;
      playerBump.twist = side * (fz >= 0 ? 0.55 : -0.55);
    }
    // Y no se quedan uno dentro del otro
    const ux = (d ? dx / d : 0) + fz * side * 0.8, uz = (d ? dz / d : 0) - fx * side * 0.8, u = Math.hypot(ux, uz) || 1;
    w.x += (ux / u) * (R - d) * 1.15;
    w.z += (uz / u) * (R - d) * 1.15;
  }
  if (nav.hit > 0) {
    const k = Math.exp(-(HIT - nav.hit) * 5);
    w.x += nav.hx! * k * dt;
    w.z += nav.hz! * k * dt;
  }
}
// Para la postura: cuánto hace del empujón (s) y hacia dónde fue; null si no lo hay
export function hitOf(w: Stroller) {
  const n = w.nav;
  return n?.hit ? { t: HIT - n.hit, x: n.hx!, z: n.hz! } : null;
}

export function stepWalkers(all: Stroller[], dt: number, env: Env) {
  const bodies: Body[] = all.map((w) => {
    if (!w.nav) {
      w.nav = { v: w.speed, path: [], plan: 0, goal: null, stuck: 0, ox: w.x, oz: w.z, r: w.kind === "umbrella" ? 0.42 : 0.3 };
      w.step = 0;
      w.run = 0;
      place(w, w.z, all);
    }
    const y = w.yaw ?? 0;
    return { x: w.x, z: w.z, vx: Math.sin(y) * w.nav.v, vz: Math.cos(y) * w.nav.v, r: w.nav.r };
  });
  const fixed = env.fixed ?? [];
  const seen = [...bodies, env.player, ...fixed, ...env.others];
  // Se busca un solo camino por fotograma, el del que más lleva esperando, para no dar tirones
  let turnOf: Stroller | null = null;
  for (const w of all) if (w.nav!.plan - dt <= 0 && (w.state === "walk" || w.state === "flee") && (!turnOf || w.nav!.plan < turnOf.nav!.plan)) turnOf = w;
  crossers.length = 0;
  if (env.shove) playerBump.jammed.length = 0;
  all.forEach((w, i) => {
    const nav = w.nav!, me = bodies[i], side = Math.sign(w.baseX);
    // Los que quedan lejos se reciclan delante o detrás, siempre fuera de la vista y en hueco libre
    if (w.z < env.pz - 16 && w.z + 66 < city.end - 4) {
      w.cheered = false;
      if (Math.random() < 0.6) w.dir = -1; // la mayoría viene de cara
      place(w, w.z + 66, all);
    } else if (w.z > env.pz + 54) {
      w.dir = 1;
      place(w, w.z - 68, all);
    }

    w.t -= dt;
    const tz = w.state === "flee" ? null : env.threat(w.x, w.z);
    if (tz !== null) {
      w.state = "flee";
      w.t = 2.8;
      w.dir = w.z >= tz ? 1 : -1;
      nav.goal = null;
      nav.plan = 0;
    }
    if (w.state === "flee" && w.t <= 0) {
      w.state = "walk";
      w.t = rand(6, 12);
    } else if (w.state === "cheer" && w.t <= 0) {
      w.state = "walk";
      w.t = rand(8, 14);
      nav.goal = null;
      nav.plan = 0;
    } else if (w.state === "pause" && w.t <= 0) {
      const visit = nav.goal?.visit;
      const cheer = visit && w.kind === "pilgrim";
      w.state = cheer ? "cheer" : "walk";
      w.t = cheer ? 2.6 : rand(7, 15);
      if (!cheer) nav.goal = null;
      nav.plan = 0;
    } else if (w.state === "walk" && !nav.goal) {
      const pz = city.plazaK * SEG;
      const free = (x: number, z: number, m: number) => clearance(x, z) > 0.6 && streetAt(z, 1) === null && !all.some((o) => o !== w && Math.hypot((o.nav?.goal?.x ?? o.x) - x, (o.nav?.goal?.z ?? o.z) - z) < m);
      const arriving = w.dir > 0 ? w.z > pz - 3 && w.z < pz + 6 : w.z < pz + 11 && w.z > pz + 4;
      const st = w.kind === "tourist" ? fixed.find((f) => Math.sign(f.x) === side && (f.z - w.z) * w.dir > 1 && (f.z - w.z) * w.dir < 8) : undefined;
      if (w.kind === "pilgrim" && !w.cheered && side === city.plazaSide && arriving) {
        // El peregrino que llega a la plaza entra a ver la catedral
        for (let n = 0; n < 8 && !nav.goal; n++) {
          const g = { x: side * rand(17.6, 21), z: pz + rand(4.3, 6.2) };
          if (free(g.x, g.z, 1.4)) nav.goal = { ...g, face: rand(-0.15, 0.15), visit: true, left: 20 };
        }
        if (nav.goal) w.cheered = true;
        nav.plan = 0;
      } else if (w.kind === "tourist" && !w.cheered && Math.abs(w.z - city.zone.z) < 13) {
        // El turista se planta junto a la rotonda y le hace la foto a la Sagrada Familia
        for (let n = 0; n < 8 && !nav.goal; n++) {
          const x = side * rand(13.9, 16.4), z = w.z + w.dir * rand(1.5, 7);
          if (Math.abs(z - city.zone.z) < 12 && free(x, z, 1.4)) nav.goal = { x, z, face: Math.atan2(city.zone.x - x, city.zone.z - z), visit: true, left: 16 };
        }
        w.cheered = true;
        nav.plan = 0;
      } else if (st && nav.statue !== st.z && !all.some((o) => o.nav?.goal && Math.hypot(o.nav.goal.x - st.x, o.nav.goal.z - st.z) < 3)) {
        // ...o se para delante de la estatua humana
        nav.statue = st.z;
        const x = st.x - side * 2.1, z = st.z + rand(-0.5, 0.5);
        if (free(x, z, 1.2)) nav.goal = { x, z, face: Math.atan2(st.x - x, st.z - z), visit: true, left: 14 };
        nav.plan = 0;
      } else if (w.t <= 0) {
        nav.goal = pickStop(w, all);
        nav.plan = 0;
        if (!nav.goal) w.t = 1.5;
      }
    }

    const moving = w.state === "walk" || w.state === "flee";
    // En la calzada de una lateral: si viene coche, aligera
    const street = moving ? streetAt(w.z) : null;
    const hurry = street !== null && sideCars.some((c) => c.on && !c.turning && c.base === street + CROSS_MID && (w.x - c.x) * c.mx > -2 && (w.x - c.x) * c.mx < 34);
    const cruise = w.state === "flee" ? FLEE : hurry ? Math.max(2.3, w.speed * 1.6) : w.speed;
    // En el bordillo: si el coche ya está encima del paso, espera
    let wait = false;
    if (moving && street === null) {
      const edge = streetAt(w.z + w.dir * (w.state === "flee" ? 1.9 : 0.75));
      wait = edge !== null && carTooClose(w.x, edge + CROSS_MID);
    }
    let want = 0, face = w.yaw!;
    if (moving) {
      nav.plan -= dt;
      if (w === turnOf) {
        nav.plan = w.state === "flee" ? 0.18 : 0.4;
        let path = findPath(w, seen, me, cruise);
        if (!path && nav.goal) {
          nav.goal = null;
          path = findPath(w, seen, me, cruise);
        }
        if (!path) {
          w.dir = -w.dir as 1 | -1; // no hay paso: media vuelta
          path = findPath(w, seen, me, cruise);
        }
        nav.path = path ?? [];
      }
      const look = w.state === "flee" ? 1.8 : 1.3;
      while (nav.path.length > 1 && Math.hypot(nav.path[0].x - w.x, nav.path[0].z - w.z) < 0.3) nav.path.shift();
      let aim = nav.path[0];
      for (const p of nav.path) {
        if (Math.hypot(p.x - w.x, p.z - w.z) > look || !clearLine(w.x, w.z, p.x, p.z)) break;
        aim = p;
      }
      if (aim) {
        face = Math.atan2(aim.x - w.x, aim.z - w.z);
        const off = Math.abs(wrap(face - w.yaw!));
        want = cruise * (off > 1.3 ? 0.12 : Math.max(0.3, Math.cos(off)));
        // Con alguien justo delante afloja el paso
        const fx = Math.sin(face), fz = Math.cos(face);
        for (const o of seen) {
          if (o === me) continue;
          const dx = o.x - w.x, dz = o.z - w.z, ahead = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx), gap = ahead - o.r - me.r;
          if (ahead > 0 && gap < 0.8 && lat < o.r + me.r) want = Math.min(want, Math.max(0, Math.max(0, o.vx * fx + o.vz * fz) + gap * 1.6));
        }
      }
      if (nav.goal) {
        const d = Math.hypot(nav.goal.x - w.x, nav.goal.z - w.z);
        nav.goal.left -= dt;
        want = Math.min(want, 0.25 + d * 1.6);
        if (d < 0.3) {
          w.state = "pause";
          w.t = nav.goal.visit ? (w.kind === "pilgrim" ? 2.2 : rand(3.5, 5.5)) : rand(3, 6.5);
        } else if (nav.goal.left < 0) {
          nav.goal = null;
          w.t = rand(5, 10);
        }
      }
    } else if (nav.goal) face = nav.goal.face;
    else if ((nav.hit ?? 0) > 0 && nav.hit! < HIT - 0.45) face = Math.atan2(env.player.x - w.x, env.player.z - w.z); // se vuelve a mirarte
    const hold = street !== null && mustHold(w.x, w.z, Math.cos(w.yaw!), street + CROSS_MID);
    if (hold) {
      nav.v = Math.min(nav.v, 0.4);
      want = 0;
      nav.stuck = 0;
    }
    if (wait) {
      want = 0;
      nav.stuck = 0;
      face = w.dir > 0 ? 0 : Math.PI;
    }
    nav.v += Math.max(-dt * 7, Math.min(dt * (w.state === "flee" ? 9 : hurry ? 5 : 2.6), want - nav.v));
    // Gira el cuerpo poco a poco y anda hacia donde mira
    const turn = wrap(face - w.yaw!), rate = (w.state === "flee" ? 8 : 3.4) * dt;
    w.yaw = wrap(w.yaw! + Math.max(-rate, Math.min(rate, turn * Math.min(1, dt * 9))));
    const px = w.x, pzz = w.z;
    if (env.shove) shoved(w, me, env.player, dt);
    w.x += Math.sin(w.yaw) * nav.v * dt;
    w.z += Math.cos(w.yaw) * nav.v * dt;
    // Nadie se mete dentro de nadie: se apartan los dos (y del jugador se aparta el paseante)
    for (const o of seen) {
      if (o === me || env.others.includes(o) || (env.shove && o === env.player && (nav.hit ?? 0) > HIT - 0.5)) continue;
      const dx = w.x - o.x, dz = w.z - o.z, d = Math.hypot(dx, dz), m = o.r + me.r - d;
      if (m <= 0) continue;
      const q = fixed.includes(o) ? m : Math.min(m, dt * (o === env.player ? 3.2 : 1.6));
      w.x += (d ? dx / d : side) * q;
      w.z += (d ? dz / d : 0) * q;
    }
    pushOut(w, R_HARD);
    if (env.shove) {
      // Contra la pared y sin sitio: es él quien frena al soldado
      const d = Math.hypot(w.x - env.player.x, w.z - env.player.z);
      if (d < me.r + BODY_R - 0.12) playerBump.jammed.push({ x: w.x, z: w.z, r: me.r - 0.12 });
    }
    me.x = w.x;
    me.z = w.z;
    // Atascado (dos que no se deciden): nuevo intento, y si no, media vuelta
    if (moving && !nav.goal) {
      if (Math.hypot(w.x - nav.ox, w.z - nav.oz) > 0.5) {
        nav.ox = w.x;
        nav.oz = w.z;
        nav.stuck = 0;
      } else if ((nav.stuck += dt) > 3) {
        w.dir = -w.dir as 1 | -1;
        nav.stuck = 0;
        nav.plan = 0;
      }
    } else nav.stuck = 0;
    const on = streetAt(w.z, 0.3);
    if (on !== null) crossers.push({ x: w.x, z: w.z, hz: Math.cos(w.yaw!), base: on + CROSS_MID, hold });
    // El paso va con lo que de verdad ha avanzado
    const went = Math.hypot(w.x - px, w.z - pzz);
    w.run! += ((nav.v > 2.6 ? 1 : 0) - w.run!) * Math.min(1, dt * 6);
    w.step! += Math.min(went, 0.4) * (4.1 - w.run! * 1.8);
    const g = Math.min(1, went / dt / (w.speed * 0.8));
    w.blend += (g - w.blend) * Math.min(1, dt * 7);
  });
}
