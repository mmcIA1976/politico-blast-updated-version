import { AHEAD } from "./reveal";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerWorldPosition, playerSafe } from "@/lib/stores/playerPositionRef";
import { BCN_TRAFFIC, KenneyCar } from "./KenneyCar";
import { CROSS_MID, sideStreetSeg } from "./CityLevel1";
import { cityTheme } from "./cityThemes";
import { inEntry } from "./rideConfig";
import { SIGHT, angryCars, calm, enrage, onCar, ploughEnemies, shiver, shotAt, stepRage, type Rage } from "./angry";
import { AngryMark } from "./AngryMark";
import { CAR_L, canStop, crossers, roomToStop, sideCars } from "./walkers";

// Tráfico de las calles laterales del Eixample: coches que cruzan la calle principal de lado a
// lado y coches que salen de la lateral y se incorporan girando a la derecha (los de la derecha
// de la pantalla bajan hacia ti; los de la izquierda suben en tu sentido). Atropellan como el
// resto del tráfico.
const SLOTS = 4;
const SEG = 30;
const LANE = 1.8; // media calle lateral: cada sentido por su derecha
const START = 46; // de dónde salen (fuera de la calle principal)
const R = 4; // radio del giro
const JOIN = 8; // carril de la principal al que se incorporan
const L1 = START - (JOIN + R);
const ARC = (Math.PI / 2) * R;
const HIT_COOLDOWN = 1.6;
const W = 1.25, L = 2.2; // medio ancho y medio largo de un coche

export type SideCar = { on: boolean; kind: "cross" | "turn"; side: 1 | -1; base: number; s: number; speed: number; v: number; x: number; z: number; yaw: number; rage?: Rage | null; ox?: number; oz?: number };

// Velocidad a la que puede ir para no arrollar a un peatón que cruza ni al coche de delante
export function yieldSpeed(c: SideCar, all: SideCar[]) {
  let v = c.speed;
  const stopIn = (d: number) => {
    if (d < 16) v = Math.min(v, Math.sqrt(2 * 7 * Math.max(0, d)));
  };
  if (c.kind === "turn" && c.s > L1) return v; // ya ha doblado hacia la principal
  const lane = c.base - c.side * LANE, mx = -c.side;
  for (const p of crossers) {
    if (p.base !== c.base || (c.kind === "turn" && Math.sign(p.x) !== c.side)) continue;
    const dz = p.z - lane, room = roomToStop(c.x, mx, p.x), inLane = Math.abs(dz) < 1.45;
    if (room < -CAR_L - 0.9) continue; // ya lo he pasado
    if (!inLane && (p.hold || dz * p.hz >= 0 || Math.abs(dz) > 4.4 || !canStop(room, c.v))) continue; // no viene a mi carril, o me espera
    stopIn(room);
  }
  for (const o of all) if (o !== c && o.on && !o.rage && o.base === c.base && o.side === c.side && o.s > c.s) stopIn(o.s - c.s - CAR_L * 2 - 1);
  return v;
}

// Posición y rumbo a lo largo del recorrido
export function place(c: SideCar) {
  const sd = c.side;
  if (c.kind === "cross") {
    // Sale por el lado sd y cruza hasta el otro (rumbo -sd en x), por su carril
    const z0 = c.base - sd * LANE;
    c.x = sd * (START - c.s);
    c.z = z0;
    c.yaw = Math.atan2(-sd, 0);
    return;
  }
  const z0 = c.base - sd * LANE;
  if (c.s < L1) {
    c.x = sd * (START - c.s);
    c.z = z0;
    c.yaw = Math.atan2(-sd, 0);
  } else if (c.s < L1 + ARC) {
    const th = (c.s - L1) / R;
    const cx = sd * (JOIN + R);
    const cz = z0 - sd * R;
    c.x = cx - sd * R * Math.sin(th);
    c.z = cz + sd * R * Math.cos(th);
    c.yaw = Math.atan2(-sd * Math.cos(th), -sd * Math.sin(th));
  } else {
    const s2 = c.s - L1 - ARC;
    c.x = sd * JOIN;
    c.z = z0 - sd * R - sd * s2;
    c.yaw = Math.atan2(0, -sd);
  }
}

export function SideTraffic() {
  const level = useArcadeGame((s) => s.level);
  const ride = useArcadeGame((s) => s.ride);
  const active = cityTheme(level)?.style === "eixample" && !ride;
  const { playPlayerDamage } = useAudio();
  const cars = useRef<SideCar[]>(Array.from({ length: SLOTS }, () => ({ on: false, kind: "cross", side: 1, base: 0, s: 0, speed: 8, v: 8, x: 0, z: 0, yaw: 0 })));
  const groups = useRef<(THREE.Group | null)[]>([]);
  const timer = useRef(1.5);
  const lastHit = useRef(-9);
  const n = useRef(0);
  useEffect(() => () => cars.current.forEach((c) => calm(c.rage)), []);

  useFrame((state, delta) => {
    if (!active) return;
    const st = useArcadeGame.getState();
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const pz = playerWorldPosition.z;
    const px = playerWorldPosition.x;

    // Entrada a la ciudad: calle despejada
    if (inEntry(level, pz)) {
      cars.current.forEach((c, i) => {
        c.on = false;
        if (sideCars[i]) sideCars[i].on = false;
        if (groups.current[i]) groups.current[i]!.visible = false;
      });
      return;
    }

    // Salida de un coche nuevo en un cruce que tengas por delante
    timer.current -= dt;
    if (st.phase === "playing" && timer.current <= 0) {
      timer.current = 1.6 + Math.random() * 1.6;
      const slot = cars.current.find((c) => !c.on);
      if (slot) {
        const ks: number[] = [];
        for (let k = Math.floor((pz + 10) / SEG); k <= Math.floor((pz + 48) / SEG); k++) {
          const base = k * SEG + CROSS_MID;
          if (base > pz + 10 && base < pz + 48 && sideStreetSeg(level, k)) ks.push(k);
        }
        if (ks.length) {
          const k = ks[Math.floor(Math.random() * ks.length)];
          const side = (Math.random() < 0.5 ? 1 : -1) as 1 | -1;
          const kind = Math.random() < 0.55 ? "cross" : "turn";
          const busy = cars.current.some((c) => c.on && c.base === k * SEG + CROSS_MID && c.side === side && c.s < 22);
          if (!busy) Object.assign(slot, { on: true, rage: null, ox: 0, oz: 0, kind, side, base: k * SEG + CROSS_MID, s: 0, speed: 7.5 + Math.random() * 2.5, v: 8 });
          n.current++;
        }
      }
    }

    // Los peatones miran esto antes de cruzar
    cars.current.forEach((c, i) => {
      sideCars[i] = { on: c.on, x: c.x, z: c.z, base: c.base, mx: -c.side, v: c.v, turning: !!c.rage || (c.kind === "turn" && c.s > L1) };
    });
    cars.current.forEach((c, i) => {
      const g = groups.current[i];
      if (!c.on) {
        if (c.rage) {
          calm(c.rage);
          c.rage = null;
        }
        if (g) g.visible = false;
        return;
      }
      // Un tiro tuyo: se enfada (una sola vez). Fuera de la calzada no, que ahí cruzan peatones
      if (shotAt(c.x, c.z, c.yaw, W, L) && !c.rage && Math.abs(c.x) < 15.5 && c.z - pz < SIGHT)
        c.rage = enrage("car", c.x, c.z, c.yaw, c.v, W, L, Math.abs(c.x) > 9 ? c.z : null);
      const r = c.rage;
      if (r) {
        stepRage(r, px, pz, dt, level, 8);
        c.x = r.x;
        c.z = r.z;
        c.yaw = r.h;
        ploughEnemies(r, dt);
      } else {
        const v = yieldSpeed(c, cars.current);
        c.v = v < c.v ? Math.max(v, c.v - 11 * dt) : Math.min(v, c.v + 5 * dt);
        c.s += c.v * dt;
        place(c);
        // Si otro que viene enfadado lo embiste, se aparta y vuelve a su carril
        angryCars.forEach((a) => {
          const dx = c.x + c.ox! - a.x, dz = c.z + c.oz! - a.z, d = Math.hypot(dx, dz) || 1;
          if (d > 3.4 || Math.abs(c.x) > 11) return;
          c.ox! += (dx / d) * (3.4 - d) * Math.min(1, dt * 14);
          c.oz! += (dz / d) * (3.4 - d) * Math.min(1, dt * 14);
        });
        const back = Math.exp(-dt * 1.6);
        c.ox! *= back;
        c.oz! *= back;
        c.x += c.ox!;
        c.z += c.oz!;
      }
      const gone = r ? c.z > pz + AHEAD + 8 : c.kind === "cross" ? c.s > START * 2 : c.s > L1 + ARC && (c.z < pz - 20 || c.z > pz + AHEAD + 8);
      if (gone || c.z < pz - 25) {
        c.on = false;
        if (g) g.visible = false;
        return;
      }
      if (g) {
        g.visible = true;
        g.position.set(c.x, 0, c.z);
        g.rotation.set(0, c.yaw, r ? shiver(r) : 0);
      }
      // Atropello
      if (st.phase === "playing" && !playerSafe() && t - lastHit.current > HIT_COOLDOWN && (r ? onCar(c.x, c.z, r.h, W, L, px, pz, 0.35) : Math.hypot(px - c.x, pz - c.z) < 1.9)) {
        lastHit.current = t;
        if (r) r.mode = "pass";
        playPlayerDamage();
        if (!st.consumeArmorCharge()) st.loseLife();
      }
    });
  });

  if (!active) return null;
  return (
    <>
      {cars.current.map((_, i) => (
        <group key={i} ref={(el) => (groups.current[i] = el)} visible={false}>
          <KenneyCar model={BCN_TRAFFIC[(i * 2 + 1) % BCN_TRAFFIC.length]} />
          <AngryMark of={() => cars.current[i].rage} />
        </group>
      ))}
    </>
  );
}
