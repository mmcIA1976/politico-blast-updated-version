import { useArcadeGame, type Enemy } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerSafe } from "@/lib/stores/playerPositionRef";
import { sfxExplosion, sfxScene } from "@/lib/retroSfx";
import { say } from "@/lib/voices";
import { CZ, RING, feel, plaza } from "./plaza";
import type { JefaClip, JefaGesture } from "./JefaViva";
import { vfx } from "./Vfx";

// La jefa final (nivel 7). Dispara siempre; además tiene tres fases según la vida que le queda:
//  1 mitin: suelta su discurso, te señala y lanza abanicos de balas
//  2 ciempiés: repta a tu alrededor y da coletazos girando sobre sí misma
//  3 furia: embiste; si no te alcanza, se estrella contra la barrera y queda aturdida
// Todo se esquiva rodando. Este archivo decide; JefaViva la dibuja y PlazaStage pinta los avisos.
export const JEFA = {
  hp: 45, dist: 12, body: 2, bullet: 2.1,
  tail: { wind: 0.85, spin: 0.75, reach: 8.2, near: 6 },
  charge: { wind: 1, lock: 0.7, speed: 27, hit: 2.3, stun: 3 },
};
type Mode = "mitin" | "lanza" | "ruge" | "repta" | "acerca" | "avisa" | "giro" | "apunta" | "embiste" | "aturdida";
export const jefa = {
  id: "", x: 0, z: CZ + 20, yaw: Math.PI, phase: 1, mode: "mitin" as Mode, t: 0, next: 4, turn: 0, a0: 0, a1: 0, dx: 0, dz: 0, done: false, was: 0, hurtAt: -9,
  clip: "Reposo" as JefaClip, time: null as number | null, gesture: "discurso" as JefaGesture, k: 0, laugh: 0, rage: 0,
  ring: 0, lane: 0, // avisos en la arena: 0 no hay, hasta 1 a punto de atacar
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const jefaBusy = () => jefa.mode !== "mitin" && jefa.mode !== "repta";
export function resetJefa(id: string) {
  Object.assign(jefa, { id, x: 0, z: CZ + 20, yaw: Math.PI, phase: 1, mode: "mitin", t: 0, next: 4, turn: 0, clip: "Reposo", time: null, gesture: "discurso", k: 0, laugh: 0, rage: 0, ring: 0, lane: 0, hurtAt: -9 });
}
const go = (m: Mode) => {
  Object.assign(jefa, { mode: m, t: 0, done: false, time: null, k: 0, ring: 0, lane: 0 });
};
function hurt(px: number, pz: number, now: number) {
  if (playerSafe() || now - jefa.hurtAt < 1.2) return;
  jefa.hurtAt = now;
  jefa.laugh = 1.6;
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
  // Se coloca delante de ti, a distancia, balanceándose de lado a lado
  const hover = (dist: number, speed: number) => {
    const age = now - e.spawnTime;
    let tx = px * 0.75 + Math.sin(age * 0.9) * 6, tz = Math.min(pz + dist, CZ + RING - 7);
    // Si se ha quedado detrás de ti, vuelve dando un rodeo, sin pasarte por encima
    if (j.z < pz + 5) {
      tx = px + (j.x >= px ? 1 : -1) * 9;
      if (Math.abs(j.x - px) < 6) tz = j.z;
    }
    const mx = tx - j.x, mz = tz - j.z, m = Math.hypot(mx, mz), v = Math.min(m * 1.6, j.z < pz + 5 ? speed + 5 : speed);
    if (m > 0.01) (j.x += (mx / m) * v * dt), (j.z += (mz / m) * v * dt);
    return v;
  };
  const rush = j.phase === 3 ? 0.75 : 1;
  switch (j.mode) {
    case "mitin": {
      const v = hover(JEFA.dist, 6 + j.phase);
      face(5);
      j.clip = v > 4.2 ? "Reptar" : "Reposo";
      const g = Math.floor(now / 2.6) % 4;
      j.gesture = e.enraged ? "rugir" : j.laugh > 0 ? "jarras" : j.phase === 1 ? (["discurso", "senalar", "discurso", "aplaudir"] as const)[g] : j.phase === 2 ? (["senalar", "discurso", "punos", "senalar"] as const)[g] : "punos";
      if (j.next <= 0 && !e.enraged) {
        j.turn++;
        if (j.phase === 1) go("lanza");
        else if (j.phase === 2) go(j.turn % 2 ? "repta" : "acerca");
        else go(j.turn % 3 === 2 ? "acerca" : "apunta");
        if (j.phase === 2 && j.turn % 2) {
          // Rodeo: pasa de un lado a otro de ti sin ponerse detrás
          j.a0 = Math.atan2(j.x - px, j.z - pz);
          j.a1 = (j.a0 > 0 ? -1 : 1) * 1.15;
        }
      }
      break;
    }
    case "lanza": {
      hover(JEFA.dist, 3);
      face(6);
      j.clip = "Reposo";
      j.gesture = "lanzar";
      j.k = Math.min(1, j.t / 0.9);
      if (j.k > 0.6 && !j.done) (j.done = true), (fan = 5);
      if (j.t > 1.25) go("mitin"), (j.next = 3.6);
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
      const u = Math.min(1, j.t / 2.4), a = j.a0 + (j.a1 - j.a0) * u * u * (3 - 2 * u), r = JEFA.dist - 1;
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
      if (me > j.was && me <= a + 0.2 && d < JEFA.tail.reach) hurt(px, pz, now);
      j.was = a;
      if (u >= 1) (j.yaw = wrap(j.yaw)), go("mitin"), (j.next = j.phase === 3 ? 2 : 3.2);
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
      const v = JEFA.charge.speed * Math.min(1, 0.3 + j.t * 4);
      j.x += j.dx * v * dt;
      j.z += j.dz * v * dt;
      if (Math.random() < dt * 25) vfx("hitEnemy", j.x - j.dx * 2, 0.3, j.z - j.dz * 2);
      if (d < JEFA.charge.hit) hurt(px, pz, now);
      if (keep(RING - 4.5)) {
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
      if (j.t > JEFA.charge.stun) go("mitin"), (j.next = 2.6);
      break;
    }
  }
  keep(RING - 4.4);
  j.rage += ((j.phase === 3 || e.enraged || j.mode === "ruge" ? 1 : 0) - j.rage) * Math.min(1, dt * 5);
  return { x: j.x, z: j.z, shoot: j.mode !== "aturdida" && j.mode !== "embiste" && j.mode !== "giro", fan };
}

// El cuerpo es sólido: no se puede atravesar (salvo cuando embiste, que te arrolla)
export function pushJefa(p: { x: number; z: number }) {
  if (jefa.mode === "embiste" || !useArcadeGame.getState().enemies.some((e) => e.type === "boss" && !e.dying)) return false;
  const dx = p.x - jefa.x, dz = p.z - jefa.z, d = Math.hypot(dx, dz);
  if (d >= JEFA.body) return false;
  const k = d > 0.01 ? JEFA.body / d : 0;
  p.x = jefa.x + (k ? dx * k : 0);
  p.z = jefa.z + (k ? dz * k : -JEFA.body);
  return true;
}
