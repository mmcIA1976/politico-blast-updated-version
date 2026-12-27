import { pushJefa } from "./jefa";
import { playerDodge, playerFall, playerGrab, playerSafe } from "@/lib/stores/playerPositionRef";
import { useArcadeGame, type Enemy } from "@/lib/stores/useArcadeGame";
import { roadX } from "./roadLimits";
import { gapHere } from "./solidMap";

// Pulpos y cangrejos te agarran: si te acercas se agachan, saltan y te caen encima; y si los tocas, te
// cogen al momento, siempre. Son sólidos: no se pueden atravesar. Hay 3 segundos para
// soltarse moviendo izquierda y derecha; si no, te lanza y pierdes una vida. Con la voltereta falla
// y se queda aturdido. El soldado llama a stepGrab en cada fotograma; GameManager coloca al pulpo.
export const GRAB = {
  near: 3, // a esta distancia salta
  touch: 1.45, // tocándolo: te coge sin más
  body: 1.3, // hasta aquí llega su cuerpo; no se puede pasar
  crouch: 0.1, // aviso, casi nada
  leap: 0.24,
  hold: 3,
  shakes: 8, // cambios de lado para soltarse
  leak: 0.07, // lo que se vacía la barra por segundo si paras
  catch: 1.45, // si cae más lejos que esto, falla
  miss: 1.1, // aturdido tras fallar
  free: 2, // aturdido tras soltarte (incluye el vuelo)
  spin: 0.6, // vueltas antes de lanzarte
  fly: 0.62,
  rest: 0.6, // descanso hasta el siguiente salto
  safe: 2, // parpadeo al levantarte
};
// Cómo te tiene: el pulpo se te sube (top) y queda un poco por delante; el cangrejo te levanta (up) con las pinzas
const HOLD = { pulpo: { top: 1, front: 0.6, up: 0 }, cangrejo: { top: 0, front: 1.45, up: 0.75 } };
const TOSS = 0.55; // vuelo del pulpo cuando lo sueltas
type Phase = "none" | "crouch" | "leap" | "hold" | "free" | "miss" | "fling";
export const grab = {
  phase: "none" as Phase, id: "", t: 0, cool: 0,
  x: 0, y: 0.5, z: 0, // el pulpo
  sx: 0, sz: 0, tx: 0, tz: 0, // de dónde a dónde va el salto (o el vuelo)
  meter: 0, side: 0, lean: 0, left: false, right: false, hurt: false,
  crab: false, by: 0.5, // cangrejo · altura desde la que empieza a cogerte
  zoom: 0, // cuánto se acerca la cámara
  done: new Set<string>(), // los que acaban de terminar: vuelven a andar desde donde están
};
// El que ha quedado aturdido, con sus estrellitas. Va aparte: mientras tanto, otro puede saltarte
export const dazed = { id: "", t: 0, left: 0, x: 0, z: 0 };
const wake = () => { if (dazed.id) grab.done.add(dazed.id); dazed.id = ""; };
function daze(secs: number) {
  wake();
  Object.assign(dazed, { id: grab.id, t: 0, left: secs, x: grab.x, z: grab.z });
  Object.assign(grab, { phase: "none", id: "", cool: GRAB.rest });
}
export const grabbing = (id: string) => grab.phase !== "none" && grab.id === id;
const go = (phase: Phase) => { grab.phase = phase; grab.t = 0; };
export function resetGrab() {
  Object.assign(grab, { phase: "none", id: "", t: 0, cool: 1, meter: 0, lean: 0 });
  grab.done.clear();
  dazed.id = "";
  playerGrab.on = false;
}
const end = () => { grab.done.add(grab.id); grab.phase = "none"; grab.id = ""; grab.cool = GRAB.rest; playerGrab.on = false; };

type Body = { x: number; y: number; z: number; spin: number; tilt: number };
type In = { dt: number; now: number; level: number; left: boolean; right: boolean; free: boolean; zMax: number };
type Fx = { grabbed: () => void; shake: () => void; loose: () => void; hurt: () => void };
function take(i: In, fx: Fx) {
  Object.assign(grab, { sx: grab.x, sz: grab.z, by: grab.y, left: i.left, right: i.right });
  go("hold");
  playerGrab.on = true;
  fx.grabbed();
}
const out: Body = { x: 0, y: 0.5, z: 0, spin: 0, tilt: 0 };

// ¿Está para tocarlo? (en el suelo, vivo y ya fuera del todo)
const solid = (e: Enemy, now: number, level: number) => e.type === "politician" && !e.dying && e.position.y < 1.1 && now - e.spawnTime > (level > 3 ? 1.5 : 1.15);
// Aparta al soldado de cualquier cuerpo en el que se haya metido
export function pushOut(p: { x: number; z: number }, now: number, level: number) {
  if (level === 7) return pushJefa(p, now);
  if (level > 6) return false;
  let any = false;
  for (const e of useArcadeGame.getState().enemies) {
    if (!solid(e, now, level)) continue;
    const x = grabbing(e.id) ? grab.x : e.position.x, z = grabbing(e.id) ? grab.z : e.position.z, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
    if (d >= GRAB.body || (grabbing(e.id) && grab.y > 1.1)) continue;
    const k = d > 0.01 ? GRAB.body / d : 0;
    p.x = x + (k ? dx * k : 0);
    p.z = z + (k ? dz * k : -GRAB.body);
    any = true;
  }
  return any;
}

// Devuelve la postura del soldado mientras lo tiene agarrado o va por el aire, o null si manda el jugador
export function stepGrab(p: { x: number; z: number }, i: In, fx: Fx): Body | null {
  const g = grab, { dt } = i, st = useArcadeGame.getState();
  g.cool = Math.max(0, g.cool - dt);
  const held = g.phase === "hold" || g.phase === "fling";
  g.zoom += ((g.phase === "hold" ? 1 : 0) - g.zoom) * (1 - Math.exp(-dt * 6));
  if (dazed.id) {
    dazed.t += dt;
    if ((dazed.left -= dt) <= 0) wake();
  }
  // Tocarlo es quedar agarrado, haya descanso o no, y aunque vengas rodando
  if (!held && g.phase !== "leap" && i.free && i.level <= 6 && !playerFall.on && playerFall.safe <= 0 && playerGrab.safe <= 0) {
    const flying = g.phase === "miss" || g.phase === "free" ? g.id : "";
    const e = st.enemies.find((q) => q.id !== flying && q.id !== dazed.id && solid(q, i.now, i.level) && Math.hypot(q.position.x - p.x, q.position.z - p.z) < GRAB.touch);
    if (e) {
      if (g.phase !== "none" && g.id !== e.id) end();
      Object.assign(g, { id: e.id, x: e.position.x, y: e.position.y, z: e.position.z, meter: 0, side: 0, lean: 0, hurt: false, crab: i.level > 3 });
      take(i, fx);
    }
  }
  if (g.phase === "none") {
    if (g.cool > 0 || !i.free || i.level > 6 || playerSafe()) return null;
    let best: Enemy | null = null, far = GRAB.near;
    for (const e of st.enemies) {
      if (e.type !== "politician" || e.dying || e.id === dazed.id || e.position.y > 0.7 || i.now - e.spawnTime < (i.level > 3 ? 1.5 : 1.15)) continue;
      const d = Math.hypot(e.position.x - p.x, e.position.z - p.z);
      if (d < far) { far = d; best = e; }
    }
    if (!best) return null;
    Object.assign(g, { id: best.id, x: best.position.x, y: 0.5, z: best.position.z, meter: 0, side: 0, lean: 0, hurt: false, crab: i.level > 3 });
    go("crouch");
    return null;
  }
  // Si muere o desaparece mientras tanto, te suelta
  const e = st.enemies.find((q) => q.id === g.id);
  if (!e || e.dying) {
    if (held) playerGrab.safe = 0.8;
    end();
    return null;
  }
  g.t += dt;
  switch (g.phase) {
    case "crouch":
      if (g.t < GRAB.crouch) return null;
      Object.assign(g, { sx: g.x, sz: g.z, tx: p.x, tz: p.z });
      go("leap");
      return null;
    case "leap": {
      const k = Math.min(1, g.t / GRAB.leap);
      // Te sigue casi todo el salto: solo la voltereta lo esquiva
      if (k < 0.8 && !playerDodge.active) { g.tx = p.x; g.tz = p.z; }
      const top = Math.min(1, k * 1.15);
      g.x = g.sx + (g.tx - g.sx) * top;
      g.z = g.sz + (g.tz - g.sz) * top;
      g.y = 0.5 + Math.sin(k * Math.PI * 0.72) * 2.3 * (1 - k * 0.35);
      if (k < 1) return null;
      if (i.free && !playerSafe() && Math.hypot(p.x - g.x, p.z - g.z) < GRAB.catch) {
        take(i, fx);
      } else {
        go("miss");
        return null;
      }
      break;
    }
    case "miss":
      g.y = Math.max(0.5, g.y - dt * 14);
      if (g.y <= 0.5) daze(GRAB.miss);
      return null;
    case "free": {
      const k = Math.min(1, g.t / TOSS);
      g.x = g.sx + (g.tx - g.sx) * k;
      g.z = g.sz + (g.tz - g.sz) * k;
      g.y = g.by + (0.5 - g.by) * k + Math.sin(k * Math.PI) * 1.6;
      if (k >= 1) daze(GRAB.free - TOSS);
      return null;
    }
  }

  if (g.phase === "hold") {
    // Cada cambio de lado cuenta; dejar pulsado un lado, no
    const l = i.left && !g.left, r = i.right && !g.right;
    g.left = i.left;
    g.right = i.right;
    const s = l ? 1 : r ? -1 : 0;
    if (s && s !== g.side) {
      g.side = s;
      g.meter += 1 / GRAB.shakes;
      fx.shake();
    }
    g.meter = Math.max(0, g.meter - dt * GRAB.leak * (g.meter < 1 ? 1 : 0));
    g.lean += (g.side - g.lean) * Math.min(1, dt * 16);
    const wob = Math.sin(g.t * 17) * 0.07;
    const h = g.crab ? HOLD.cangrejo : HOLD.pulpo, k = Math.min(1, g.t / 0.2), lift = h.up * k;
    g.x = g.sx + (p.x + g.lean * 0.3 - g.sx) * k;
    g.z = g.sz + (p.z + h.front - g.sz) * k;
    g.y = g.by + (0.5 + h.top + Math.abs(Math.sin(g.t * 11)) * 0.06 - g.by) * k;
    if (g.meter >= 0.999) {
      // Sale despedido hacia delante, a un lado
      const x = Math.max(-7, Math.min(7, p.x - g.side * 1.8));
      Object.assign(g, { sx: g.x, sz: g.z, by: g.y, tz: Math.min(i.zMax, p.z + 3.6), lean: 0 });
      g.tx = roadX("straight", x, x, g.tz, st.obstacles);
      go("free");
      playerGrab.on = false;
      playerGrab.safe = 0.7;
      fx.loose();
      return null;
    }
    if (g.t >= GRAB.hold) {
      // Te lanza hacia atrás, a donde haya sitio
      const c = [[0, -5], [2.6, -4.4], [-2.6, -4.4], [4.5, -2], [-4.5, -2], [0, 5]].map(([a, b]) => [Math.max(-16, Math.min(16, p.x + a)), p.z + b]);
      const spot = c.find(([a, b]) => b < i.zMax && gapHere(a, b, st.obstacles) > 0.45) ?? [p.x, p.z];
      Object.assign(g, { sx: g.x, sz: g.z, tx: spot[0], tz: spot[1], lean: 0 });
      go("fling");
    }
    return Object.assign(out, { x: p.x + g.lean * (0.12 + lift * 0.35), y: 0.5 + lift + Math.abs(Math.sin(g.t * 11)) * 0.05, z: p.z, spin: wob * 2, tilt: -g.lean * 0.3 + wob });
  }

  // Lanzamiento: te da vueltas por encima y te suelta
  const drop = Math.min(1, g.t / 0.2);
  g.x = g.sx;
  g.z = g.sz;
  g.y = 0.5 + (g.crab ? 0 : HOLD.pulpo.top) * (1 - drop);
  if (g.t < GRAB.spin) {
    const k = g.t / GRAB.spin, a = Math.PI + k * k * Math.PI * 4, rad = 1.5 * Math.min(1, k * 3);
    return Object.assign(out, { x: g.sx - Math.sin(a) * rad, y: 0.5 + 1.5 * Math.min(1, k * 2.5), z: g.sz + Math.cos(a) * rad, spin: -a, tilt: 1.35 * Math.min(1, k * 3) });
  }
  const k = Math.min(1, (g.t - GRAB.spin) / GRAB.fly), z0 = g.sz - 1.5;
  const b = Object.assign(out, { x: g.sx + (g.tx - g.sx) * k, y: 0.5 + 1.5 * (1 - k) + Math.sin(k * Math.PI) * 1.8, z: z0 + (g.tz - z0) * k, spin: 0, tilt: 1.35 + k * (Math.PI * 4 - 1.35) });
  if (k >= 1 && !g.hurt) {
    g.hurt = true;
    p.x = g.tx;
    p.z = g.tz;
    playerGrab.safe = GRAB.safe;
    fx.hurt();
    end();
    Object.assign(b, { y: 0.5, tilt: 0 });
  }
  return b;
}
