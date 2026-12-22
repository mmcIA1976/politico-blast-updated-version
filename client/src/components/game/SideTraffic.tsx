import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerWorldPosition, playerDodge } from "@/lib/stores/playerPositionRef";
import { BCN_TRAFFIC, KenneyCar } from "./KenneyCar";
import { CROSS_MID, sideStreetSeg } from "./CityLevel1";
import { cityTheme } from "./cityThemes";
import { inEntry } from "./rideConfig";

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

type SideCar = { on: boolean; kind: "cross" | "turn"; side: 1 | -1; base: number; s: number; speed: number; x: number; z: number; yaw: number };

// Posición y rumbo a lo largo del recorrido
function place(c: SideCar) {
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
  const cars = useRef<SideCar[]>(Array.from({ length: SLOTS }, () => ({ on: false, kind: "cross", side: 1, base: 0, s: 0, speed: 8, x: 0, z: 0, yaw: 0 })));
  const groups = useRef<(THREE.Group | null)[]>([]);
  const timer = useRef(1.5);
  const lastHit = useRef(-9);
  const n = useRef(0);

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
          if (!busy) Object.assign(slot, { on: true, kind, side, base: k * SEG + CROSS_MID, s: 0, speed: 7.5 + Math.random() * 2.5 });
          n.current++;
        }
      }
    }

    cars.current.forEach((c, i) => {
      const g = groups.current[i];
      if (!c.on) {
        if (g) g.visible = false;
        return;
      }
      c.s += c.speed * dt;
      place(c);
      const gone = c.kind === "cross" ? c.s > START * 2 : c.s > L1 + ARC && (c.z < pz - 20 || c.z > pz + 70);
      if (gone || c.z < pz - 25) {
        c.on = false;
        if (g) g.visible = false;
        return;
      }
      if (g) {
        g.visible = true;
        g.position.set(c.x, 0, c.z);
        g.rotation.y = c.yaw;
      }
      // Atropello
      if (st.phase === "playing" && !playerDodge.active && t - lastHit.current > HIT_COOLDOWN && Math.hypot(px - c.x, pz - c.z) < 1.9) {
        lastHit.current = t;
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
        </group>
      ))}
    </>
  );
}
