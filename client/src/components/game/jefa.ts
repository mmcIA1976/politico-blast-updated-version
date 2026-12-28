import { useArcadeGame, type Enemy } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerSafe } from "@/lib/stores/playerPositionRef";
import { sfxExplosion, sfxScene } from "@/lib/retroSfx";
import { say } from "@/lib/voices";
import { CZ, RING, feel, plaza } from "./plaza";
import type { JefaClip, JefaGesture } from "./JefaViva";
import { vfx } from "./Vfx";
import { throwPlayer } from "./fly";

// La jefa final (nivel 7). Dispara siempre; además tiene tres fases según la vida que le queda:
//  1 mitin: suelta su discurso y te señala
//  2 ciempiés: repta a tu alrededor antes de barrer con la cola
//  3 furia: lo mismo, con menos descanso
// En todas embiste en línea recta (si se estrella contra la barrera queda aturdida), barre y lanza abanicos.
// Todo se esquiva rodando. Este archivo decide; JefaViva la dibuja y PlazaStage pinta los avisos.
export const JEFA = {
  hp: 45, dist: 15, body: 2, girth: 1.75, bullet: 2.1,
  tail: { wind: 1, spin: 0.75, reach: 11.6, near: 9.5 },
  charge: { wind: 0.8, lock: 0.62, speed: 38, hit: 2.6, stun: 2 },
};
// El orden de los ataques: dos embestidas y barrido, tres y barrido, una y barrido; entre medias, un abanico
// de balas. En la segunda fase llega al barrido reptando a tu alrededor
const plan = (sweep: "acerca" | "repta") => ["apunta", "apunta", sweep, "lanza", "apunta", "apunta", "apunta", sweep, "lanza", "apunta", sweep] as const;
const PLAN = [plan("acerca"), plan("repta"), plan("acerca")];
// Lo lejos que tiene que estar de ti para empezar cada ataque: si no, se aparta primero
const ROOM = { apunta: 13, lanza: 14, repta: 9.5, acerca: 9 };
type Mode = "aleja" | "mitin" | "lanza" | "ruge" | "repta" | "acerca" | "avisa" | "giro" | "apunta" | "embiste" | "aturdida";
export const jefa = {
  id: "", x: 0, z: CZ + 20, yaw: Math.PI, phase: 1, mode: "mitin" as Mode, t: 0, next: 4, turn: 0, a0: 0, a1: 0, dx: 0, dz: 0, done: false, was: 0, then: "apunta" as keyof typeof ROOM, away: 99, // away: distancia a ti
  hurtAt: -9,
  clip: "Reposo" as JefaClip, time: null as number | null, gesture: "discurso" as JefaGesture, k: 0, laugh: 0, rage: 0,
  ring: 0, lane: 0, // avisos en la arena: 0 no hay, hasta 1 a punto de atacar
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
// Ocupada con un ataque, o demasiado cerca para soltar una ráfaga especial
export const jefaBusy = () => (jefa.mode !== "mitin" && jefa.mode !== "repta") || jefa.away < 12;
export function resetJefa(id: string) {
  Object.assign(jefa, { id, x: 0, z: CZ + 20, yaw: Math.PI, phase: 1, mode: "mitin", t: 0, next: 3.5, turn: 0, clip: "Reposo", time: null, gesture: "discurso", k: 0, laugh: 0, rage: 0, ring: 0, lane: 0, hurtAt: -9 });
}
const go = (m: Mode) => {
  Object.assign(jefa, { mode: m, t: 0, done: false, time: null, k: 0, ring: 0, lane: 0 });
};
function hurt(px: number, pz: number, now: number, kx: number, kz: number, fly = false) {
  if (playerSafe() || now - jefa.hurtAt < 1.2) return;
  jefa.hurtAt = now;
  jefa.laugh = 1.6;
  const k = Math.hypot(kx, kz) || 1;
  if (fly) throwPlayer(kx, kz, 11), (plaza.shake = 1.2);
  else Object.assign(knock, { x: (kx / k) * 13, z: (kz / k) * 13, t: 0.28 });
  const st = useArcadeGame.getState();
  vfx("hitPlayer", px, 1, pz);
  useAudio.getState().playPlayerDamage();
  if (!st.consumeArmorCharge()) st.loseLife();
}
// No sale del ruedo
function keep(r: number) {
  const dz = jefa.z - CZ, d = Math.hypot(jefa.x, dz);
  if (d <= r) return false;
  jefa.x *= r / d;
  jefa.z = CZ + (dz * r) / d;
  return true;
}

export function stepJefa(e: Enemy, px: number, pz: number, dt: number, now: number): { x: number; z: number; shoot: boolean; fan: number } {
  const j = jefa;
  if (j.id !== e.id) resetJefa(e.id), (j.x = e.position.x), (j.z = e.position.z);
  j.t += dt;
  j.next -= dt;
  j.laugh = Math.max(0, j.laugh - dt);
  let fan = 0;
  const left = e.health / e.maxHealth, phase = left > 0.67 ? 1 : left > 0.34 ? 2 : 3;
  if (phase > j.phase && j.mode !== "embiste" && j.mode !== "giro") {
    j.phase = phase;
    go("ruge");
    plaza.shake = 1;
    sfxScene("rugido", 0.7);
    sfxScene("plazaSusto", 0.45);
    say(phase === 2 ? 33 : 39);
    feel("friend", "scare", 2.2);
    feel("foe", "cheer", 2.6);
  }
  const dx = px - j.x, dz = pz - j.z, d = Math.hypot(dx, dz) || 1, to = Math.atan2(dx, dz);
  const face = (speed: number) => void (j.yaw += wrap(to - j.yaw) * Math.min(1, dt * speed));
  j.away = d;
  // Se coloca a esa distancia, mejor por delante de ti y balanceándose; si ahí no hay plaza, busca el hueco más
  // cercano. Para cambiar de lado da un rodeo, sin pasarte por encima
  const hover = (dist: number, speed: number) => {
    const at = Math.atan2(j.x - px, j.z - pz), sway = Math.sin((now - e.spawnTime) * 0.7) * 0.35, side = at >= 0 ? 1 : -1;
    let want = sway;
    for (let k = 0; k <= 20; k++) {
      const a = sway + side * (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.31;
      if (Math.hypot(px + Math.sin(a) * dist, pz + Math.cos(a) * dist - CZ) > RING - 6) continue;
      want = a;
      break;
    }
    const a = at + Math.max(-0.7, Math.min(0.7, wrap(want - at)));
    const mx = px + Math.sin(a) * dist - j.x, mz = pz + Math.cos(a) * dist - j.z, m = Math.hypot(mx, mz), v = Math.min(m * 1.8, d < dist - 4 ? Math.max(speed, 14) : speed);
    if (m > 0.01) (j.x += (mx / m) * v * dt), (j.z += (mz / m) * v * dt);
    return v;
  };
  const rush = j.phase === 3 ? 0.75 : 1;
  switch (j.mode) {
    case "mitin": {
      const v = hover(JEFA.dist, 8 + j.phase);
      face(5);
      j.clip = v > 4.2 ? "Reptar" : "Reposo";
      const g = Math.floor(now / 2.6) % 4;
      j.gesture = e.enraged ? "rugir" : j.laugh > 0 ? "jarras" : j.phase === 1 ? (["discurso", "senalar", "discurso", "aplaudir"] as const)[g] : j.phase === 2 ? (["senalar", "discurso", "punos", "senalar"] as const)[g] : "punos";
      if (j.next <= 0 && !e.enraged) {
        j.turn++;
        const next = PLAN[j.phase - 1][(j.turn - 1) % PLAN[0].length];
        if (d < ROOM[next]) go("aleja"), (j.then = next);
        else go(next);
        if (next === "repta") {
          // Rodeo: pasa de un lado a otro de ti sin ponerse detrás
          j.a0 = Math.atan2(j.x - px, j.z - pz);
          j.a1 = (j.a0 > 0 ? -1 : 1) * 1.15;
        }
      }
      break;
    }
    case "aleja": {
      // Coge distancia antes de atacar. Si no lo consigue, lo deja para luego
      // Escapa hacia el lado del ruedo opuesto a ti, rodeándote si estás en medio
      const c = Math.hypot(px, pz - CZ) || 1, far = c < 3 ? 0 : (RING - 8) / c;
      let gx = (far ? -px * far : Math.sin(j.yaw) * -20) - j.x, gz = (far ? -(pz - CZ) * far : Math.cos(j.yaw) * -20) + CZ - j.z;
      const g = Math.hypot(gx, gz) || 1;
      (gx /= g), (gz /= g);
      const ahead = gx * dx + gz * dz, off = gx * dz - gz * dx;
      if (ahead > 0 && Math.abs(off) < 6 && d < 10) {
        // off > 0: quedas a un lado del camino; se desvía hacia el otro
        const k = (off >= 0 ? 1 : -1) * (1.8 - Math.abs(off) / 5), x = gx;
        gx += gz * k;
        gz -= x * k;
        const n = Math.hypot(gx, gz) || 1;
        (gx /= n), (gz /= n);
      }
      const v = 21 * Math.min(1, 0.4 + j.t * 2);
      j.x += gx * v * dt;
      j.z += gz * v * dt;
      face(6);
      j.clip = "Reptar";
      j.gesture = "senalar";
      if (d >= ROOM[j.then]) {
        go(j.then);
        if (j.then === "repta") {
          j.a0 = Math.atan2(j.x - px, j.z - pz);
          j.a1 = (j.a0 > 0 ? -1 : 1) * 1.15;
        }
      } else if (j.t > 3) go("mitin"), j.turn--, (j.next = 0.8);
      break;
    }
    case "lanza": {
      hover(JEFA.dist, 3);
      face(6);
      j.clip = "Reposo";
      j.gesture = "lanzar";
      j.k = Math.min(1, j.t / 0.9);
      if (j.k > 0.6 && !j.done) (j.done = true), (fan = 5);
      if (j.t > 1.25) go("mitin"), (j.next = 3.2);
      break;
    }
    case "ruge": {
      face(6);
      j.clip = "Reposo";
      j.gesture = "rugir";
      if (j.t > 1.7) go("mitin"), (j.next = 1.2);
      break;
    }
    case "repta": {
      const u = Math.min(1, j.t / 2.4), a = j.a0 + (j.a1 - j.a0) * u * u * (3 - 2 * u), r = JEFA.dist - 2;
      const tx = px + Math.sin(a) * r, tz = pz + Math.cos(a) * r, k = Math.min(1, dt * 5);
      j.x += (tx - j.x) * k;
      j.z += (tz - j.z) * k;
      keep(RING - 6);
      face(4);
      j.clip = "Reptar";
      j.gesture = "senalar";
      if (u >= 1) go("acerca");
      break;
    }
    case "acerca": {
      // Se acerca para que la cola llegue
      const v = 11 * Math.min(1, (d - JEFA.tail.near) / 2);
      if (d > JEFA.tail.near) (j.x += (dx / d) * v * dt), (j.z += (dz / d) * v * dt);
      face(8);
      j.clip = "Reptar";
      j.gesture = "punos";
      if (d < JEFA.tail.near + 1 || j.t > 1.6) go("avisa"), sfxScene("caparazon", 0.5);
      break;
    }
    case "avisa": {
      const w = JEFA.tail.wind * rush;
      j.clip = "Coletazo";
      j.time = Math.min(0.6, (j.t / w) * 0.6);
      j.gesture = "rugir";
      j.ring = Math.min(1, j.t / w);
      face(3);
      if (j.t >= w) go("giro"), (j.a0 = j.yaw), (j.was = 0), sfxScene("salto", 0.4, 0.8);
      break;
    }
    case "giro": {
      // Una vuelta entera con la cola estirada: te da al pasar por donde estás
      const u = Math.min(1, j.t / JEFA.tail.spin), a = u * u * (3 - 2 * u) * Math.PI * 2, tail = Math.PI;
      j.clip = "Reptar";
      j.gesture = "rugir";
      j.ring = 1;
      j.yaw = j.a0 + a;
      const me = ((to - j.a0 - tail) % (Math.PI * 2) + Math.PI * 4) % (Math.PI * 2);
      if (d < JEFA.tail.reach && ((me > j.was && me <= a + 0.2) || tailHits(px, pz))) hurt(px, pz, now, dx * 0.7 + dz * 0.75, dz * 0.7 - dx * 0.75, true); // hacia fuera y en el sentido en que barre
      j.was = a;
      if (u >= 1) (j.yaw = wrap(j.yaw)), go("mitin"), (j.next = j.phase === 3 ? 2.4 : 3.4);
      break;
    }
    case "apunta": {
      const w = JEFA.charge.wind;
      j.clip = "Embestida";
      j.time = Math.min(0.5, (j.t / w) * 0.5);
      j.gesture = "punos";
      if (j.t < JEFA.charge.lock) face(10);
      j.lane = Math.min(1, j.t / w);
      if (j.t >= w) {
        go("embiste");
        j.dx = Math.sin(j.yaw);
        j.dz = Math.cos(j.yaw);
        sfxScene("rugido", 0.5, 1.25);
      }
      break;
    }
    case "embiste": {
      j.clip = "Embestida";
      j.time = Math.min(1.05, 0.5 + j.t * 2.4);
      j.gesture = "rugir";
      const v = JEFA.charge.speed * Math.min(1, 0.5 + j.t * 5);
      j.x += j.dx * v * dt;
      j.z += j.dz * v * dt;
      if (Math.random() < dt * 25) vfx("hitEnemy", j.x - j.dx * 2, 0.3, j.z - j.dz * 2);
      // Alcanza con todo lo que lleva por delante, no solo donde pisa: si no, junto a la barrera se librarían
      const ahead = Math.max(0, Math.min(2.2, dx * j.dx + dz * j.dz));
      if (Math.hypot(dx - j.dx * ahead, dz - j.dz * ahead) < JEFA.charge.hit) {
        const side = dx * j.dz - dz * j.dx >= 0 ? 1 : -1;
        hurt(px, pz, now, j.dz * side, -j.dx * side);
      }
      // Se estrella si va contra la barrera; si solo la roza, resbala por ella y sigue
      const out = (j.x * j.dx + (j.z - CZ) * j.dz) / (Math.hypot(j.x, j.z - CZ) || 1);
      if (keep(RING - 4.5) && (out > 0.45 || j.t > 2.5)) {
        go("aturdida");
        plaza.shake = 1.4;
        sfxExplosion(0.8);
        for (let i = -1; i < 2; i++) vfx("hitEnemy", j.x + j.dx * 2 + i, 1 + Math.abs(i), j.z + j.dz * 2);
        feel("friend", "cheer", 2.8);
        feel("foe", "scare", 2.6);
        sfxScene("plazaOle", 0.55);
      }
      break;
    }
    case "aturdida": {
      j.clip = "Golpe_recibido";
      j.time = 0.22 + Math.sin(j.t * 5) * 0.06;
      j.gesture = "susto";
      if (j.t > JEFA.charge.stun) go("mitin"), (j.next = j.phase === 3 ? 2.4 : 3.6);
      break;
    }
  }
  keep(RING - 4.4);
  j.rage += ((j.phase === 3 || e.enraged || j.mode === "ruge" ? 1 : 0) - j.rage) * Math.min(1, dt * 5);
  return { x: j.x, z: j.z, shoot: j.mode !== "aturdida" && j.mode !== "embiste" && j.mode !== "giro" && d > 8, fan };
}

// Su cuerpo de verdad, de la cabeza a la punta de la cola: puntos medidos desde ella (f hacia delante, s de
// lado). Los pone JefaViva en cada fotograma según el esqueleto, así el choque coincide con lo que se ve
export const jefaBody: { f: number; s: number; r: number }[] = [];
const knock = { x: 0, z: 0, t: 0 };
let last = 0;
const MAX = RING - 2; // hasta donde llega el soldado
// El cuerpo entero es sólido: no se puede atravesar, ni andando ni rodando. Dos excepciones para que se
// pueda esquivar: la cola pasa por encima cuando la barre en redondo, y al embestir te echa a un lado
export function pushJefa(p: { x: number; z: number }, now: number) {
  const dt = Math.min(0.1, Math.max(0, now - last)), x0 = p.x, z0 = p.z;
  last = now;
  if (!useArcadeGame.getState().enemies.some((e) => e.type === "boss")) return (knock.t = 0), false;
  if (knock.t > 0) {
    // El golpe te lanza
    const k = Math.min(dt, knock.t);
    p.x += knock.x * k;
    p.z += knock.z * k;
    knock.t -= dt;
  }
  const c = Math.cos(jefa.yaw), s = Math.sin(jefa.yaw), charge = jefa.mode === "embiste";
  const side = (p.x - jefa.x) * jefa.dz - (p.z - jefa.z) * jefa.dx >= 0 ? 1 : -1;
  for (let n = 0; n < 5; n++) {
    // Aparta del trozo en el que más se ha metido
    let deep = 0.005, bx = 0, bz = 0;
    for (const q of jefaBody) {
      if (jefa.mode === "giro" && q.f < -2.2) continue;
      const x = jefa.x + q.f * s + q.s * c, z = jefa.z + q.f * c - q.s * s, d = q.r - Math.hypot(p.x - x, p.z - z);
      if (d > deep) (deep = d), (bx = x), (bz = z);
    }
    if (deep > 0.005) {
      let dx = p.x - bx, dz = p.z - bz;
      if (charge) {
        dx = jefa.dz * side;
        dz = -jefa.dx * side;
      }
      const d = Math.hypot(dx, dz);
      p.x += d > 0.01 ? (dx / d) * deep : 0;
      p.z += d > 0.01 ? (dz / d) * deep : -deep;
    }
    const d = Math.hypot(p.x, p.z - CZ);
    if (d > MAX) (p.x *= MAX / d), (p.z = CZ + ((p.z - CZ) * MAX) / d);
    else if (deep <= 0.005) break;
  }
  // Al embestir va tan rápida que te aparta en varios fotogramas, sin dar un salto de golpe
  const gone = Math.hypot(p.x - x0, p.z - z0), lim = 40 * dt;
  if (charge && gone > lim && gone > 0) (p.x = x0 + ((p.x - x0) * lim) / gone), (p.z = z0 + ((p.z - z0) * lim) / gone);
  return gone > 0;
}
// ¿Toca la cola a ese punto?
const tailHits = (px: number, pz: number) => {
  const c = Math.cos(jefa.yaw), s = Math.sin(jefa.yaw);
  return jefaBody.some((q) => q.f < -2.2 && Math.hypot(px - jefa.x - q.f * s - q.s * c, pz - jefa.z - q.f * c + q.s * s) < q.r);
};
