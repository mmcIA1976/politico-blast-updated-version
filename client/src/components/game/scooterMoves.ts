import type { Enemy } from "@/lib/stores/useArcadeGame";

// Cómo se mueve el del patinete. Siempre avanza hacia donde mira y gira en curva, así que nunca
// se desplaza de lado ni cambia de golpe. Entra en pantalla, se coloca delante y hace uno de
// cuatro ataques, sin repetir el anterior; si te pasa de largo, vuelve a adelantarte desde atrás.
export type SkateMove = "charge" | "zigzag" | "circle" | "pass";
export type Skate = {
  phase: "behind" | "ahead" | "turn" | "place" | "aim" | SkateMove;
  t: number; // tiempo en la fase
  h: number; // rumbo
  v: number; // velocidad
  side: number; // lado de la calle por el que va
  last?: SkateMove;
  next?: SkateMove;
  shots: number;
  a: number; // ángulo recorrido en el rodeo
};
export const SCOOTER_FAR = 54; // de aquí para allá la niebla lo tapa
const ENTRY = 20, PLACE = 15, CHARGE = 19; // el jugador anda a unos 11 (14 con el turbo)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const MOVES: SkateMove[] = ["charge", "zigzag", "circle", "pass"];

export const newSkate = (fromAhead: boolean, side: number): Skate => ({ phase: fromAhead ? "ahead" : "behind", t: 0, h: fromAhead ? Math.PI : 0, v: ENTRY, side, shots: 0, a: 0 });

type World = { px: number; pz: number; pv: number; // jugador y lo rápido que avanza calle arriba
  dt: number; time: number; zMax: number; monument: { x: number; z: number; r: number } | null };

export function skateStep(e: Enemy, w: World): { x: number; z: number; skate: Skate; shoot: boolean } {
  const s: Skate = { ...(e.skate ?? newSkate(false, 1)) };
  let x = e.position.x, z = e.position.z;
  const { px, pz, dt } = w;
  s.t += dt;
  const go = (phase: Skate["phase"]) => {
    s.phase = phase;
    s.t = 0;
    s.shots = 0;
    s.a = 0;
  };
  const steer = (tx: number, tz: number, rate: number) => {
    const d = wrap(Math.atan2(tx - x, tz - z) - s.h);
    s.h += Math.max(-rate * dt, Math.min(rate * dt, d));
    return Math.abs(d);
  };
  const speed = (v: number, k = 4) => (s.v += (v - s.v) * Math.min(1, dt * k));
  const ahead = z - pz;
  const run = Math.max(0, Math.min(16, w.pv)); // siempre más rápido que tú: se suma a lo tuyo
  const near = Math.hypot(x - px, z - pz);
  const tight = w.zMax - pz < 9; // junto a la barricada no hay sitio por delante: ataca de costado
  let shoot = false;
  // Dispara en los momentos `at` (segundos dentro de la fase)
  const fire = (...at: number[]) => {
    if (s.shots < at.length && s.t >= at[s.shots]) {
      s.shots++;
      shoot = true;
    }
  };
  // Carril para adelantarte o para bajar, rodeando la plaza si está en medio
  const lane = (dz: number) => {
    let tx = s.side * 7 + Math.sin(w.time * 4.2) * 2;
    const m = w.monument;
    if (m && Math.abs(m.x) < 1 && Math.abs(z + dz - m.z) < m.r + 5) tx = s.side * (m.r + 2);
    return tx;
  };

  switch (s.phase) {
    case "behind":
      speed(ENTRY + run * 0.45);
      steer(lane(7), z + 7, 2.6);
      if (ahead > 13 || z > w.zMax - 5) go("turn");
      break;
    case "ahead":
      speed(ENTRY - 2);
      steer(lane(-7), z - 7, 2.6);
      if (ahead < 13) go("place");
      break;
    case "turn":
      speed(12 + run * 0.4);
      if (steer(px * 0.4, pz + 6, 4.4) < 0.4 || s.t > 2.5) go("place");
      break;
    case "place": {
      // Se coloca delante de ti, a unos 11 metros, patinando de lado a lado
      speed(PLACE + run * 0.65);
      if (tight) steer((px > 0 ? -1 : 1) * 9 + Math.sin(s.t * 3) * 2, w.zMax - 3 + Math.cos(s.t * 3) * 3, 5);
      else steer(px * 0.4 + Math.sin(s.t * 3.2 + s.side) * 6, pz + 11 + run * 0.35, 4.6);
      if (!tight && s.t > 1.5 && ahead < 2) {
        s.side = px > 0 ? -1 : 1;
        go("behind"); // te has escapado: vuelve a adelantarte
      } else if (s.t > 0.9 && Math.abs(x) < 13 && (tight ? near > 6 : ahead > 4)) {
        const far = Math.abs(px) > 8 || Math.abs(ahead) > 16; // pegado a la fachada no hay sitio para rodearte
        const pick = tight ? (["charge"] as SkateMove[]) : MOVES.filter((m) => m !== s.last && !(far && m === "circle"));
        s.next = pick[Math.floor(Math.random() * pick.length)];
        s.last = s.next;
        if (s.next === "pass") {
          s.side = x > 0 ? 1 : -1;
          go("pass");
        } else go("aim");
      }
      break;
    }
    case "aim":
      // Se agacha y te encara antes de lanzarse: es el aviso para esquivarlo
      speed(8, 6);
      if ((steer(px, pz, 6) < 0.12 && s.t > 0.35) || s.t > 1.2) go(s.next ?? "charge");
      break;
    case "charge":
      speed(CHARGE, 6); // recto, sin corregir
      break;
    case "zigzag": {
      speed(CHARGE - 2, 6);
      // Culebrea hacia ti; al llegar a tu altura ya sigue recto
      if (ahead > 2.5) steer(px + Math.sin(s.t * 6.5 + (s.side > 0 ? 0 : Math.PI)) * Math.min(6, Math.max(0, ahead - 2.5) * 0.9), Math.max(pz - 2, z - 6), 6.5);
      fire(0.45);
      break;
    }
    case "circle": {
      // Una vuelta completa a tu alrededor, disparando, y se lanza
      speed(17 + run * 0.6);
      const a = Math.atan2(x - px, z - pz), dir = s.side > 0 ? 1 : -1;
      const n = a + dir * 0.75;
      steer(px + Math.sin(n) * 6.5, pz + Math.cos(n) * 6.5 + run * 0.3, 6);
      const r = Math.max(2, Math.hypot(x - px, z - pz));
      s.a += (s.v * dt) / r;
      fire(0.6, 1.5, 2.4);
      if (s.a > Math.PI * 2 || s.t > 4.5) {
        s.next = "charge";
        go("aim");
      }
      break;
    }
    case "pass": {
      // Primero se abre a un lado y luego cruza la calle por delante de ti, disparando
      speed((s.a === 0 ? PLACE : 18) + run * 0.5, 5);
      const tz = Math.min(pz + 9 + run * 0.4, w.zMax - 2);
      if (s.a === 0) {
        steer(s.side * 11, tz + 2, 5);
        if (Math.abs(x) > 9.5 || s.t > 1.6) {
          s.a = 1;
          s.t = 0;
        }
      } else {
        steer(-s.side * 14, tz, 5.5);
        fire(0.35, 0.85);
        if (x * s.side < -9 || s.t > 2.2) {
          s.side *= -1;
          go("place");
        }
      }
      break;
    }
  }
  x += Math.sin(s.h) * s.v * dt;
  z += Math.cos(s.h) * s.v * dt;
  // Te ha pasado de largo: vuelve a adelantarte por el lado más despejado
  const away = (x - px) * Math.sin(s.h) + (z - pz) * Math.cos(s.h) > 0;
  if ((s.phase === "charge" || s.phase === "zigzag") && ((away && Math.hypot(x - px, z - pz) > (Math.cos(s.h) < -0.6 ? 13.5 : 10)) || Math.abs(x) > 17 || s.t > 3)) {
    s.side = px > 0 ? -1 : 1;
    if (tight) go("place");
    else if (z < pz - 11) {
      // Ya no se ve: se da la vuelta y coge carril fuera de la pantalla
      x = s.side * 7;
      z = Math.min(z, pz - 14);
      s.h = 0;
      go("behind");
    } else if (z < pz + 2) go("behind");
    else go("place");
  }
  // Ni atraviesa la plaza ni la barricada del final
  const m = w.monument;
  if (m) {
    const mx = x - m.x, mz = z - m.z, md = Math.hypot(mx, mz);
    if (md < m.r + 0.6 && md > 0.01) {
      x = m.x + (mx / md) * (m.r + 0.6);
      z = m.z + (mz / md) * (m.r + 0.6);
    }
  }
  if (s.phase !== "ahead") z = Math.min(z, w.zMax);
  return { x, z, skate: s, shoot };
}
