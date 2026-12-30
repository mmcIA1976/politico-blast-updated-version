import { AHEAD, reveal } from "./reveal";
import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import * as THREE from "three";
import scoreFont from "@fontsource/inter/files/inter-latin-800-normal.woff?url";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerWorldPosition, playerSafe } from "@/lib/stores/playerPositionRef";
import { ComicCar } from "./ComicCar";
import { BCN_TRAFFIC, KenneyCar, KENNEY_CARS, SVQ_TRAFFIC } from "./KenneyCar";
import { Motorbike } from "./Motorbike";
import { Part, G, m } from "./CityLife";
import { cityTheme, monumentZone } from "./cityThemes";
import { hasRide, inEntry, parkedBike } from "./rideConfig";
import { furgoInfo } from "./furgoMoves";
import { downArrow } from "./BoothIndicator";
import { SIGHT, angryCars, calm, enrage, onCar, ploughEnemies, shiver, shotAt, stepRage, type Rage } from "./angry";
import { AngryMark } from "./AngryMark";

// Tráfico en las ciudades asfaltadas: unos pocos coches y motos circulan por la calle.
// Si les das un tiro se enfadan y vienen a por ti (angry.ts).
// Si te atropellan pierdes una vida (o una carga de armadura). Si chocan con un enemigo,
// el vehículo da un volantazo y sigue, pero el enemigo no muere.
const SLOTS = 3;
const ONCOMING = [4, 8]; // carriles que vienen de frente (a la izquierda de la pantalla)
const SAME_WAY = [-4, -8]; // carriles que van en tu sentido (te adelantan por detrás)
const WARN_TIME = 1.3;
const HIT_COOLDOWN = 1.6;
const COLORS = ["#e8392f", "#2f6fe8", "#ffc83a", "#f2f2ee", "#3cc46a", "#7a2fb8"];
const MODELS = ["sedan", "taxi", "van"] as const;
type Kind = "sedan" | "taxi" | "van" | "moto" | "carriage";

type Car = {
  on: boolean; kind: Kind; color: string; lane: number; x: number; z: number; dir: 1 | -1; speed: number;
  vx: number; yaw: number; bumpT: number; bonk: number; rage?: Rage | null;
};

const SIZE: Record<Kind, { w: number; l: number }> = {
  sedan: { w: 1.25, l: 2.2 },
  taxi: { w: 1.25, l: 2.2 },
  van: { w: 1.35, l: 2.3 },
  moto: { w: 0.5, l: 1.15 },
  carriage: { w: 0.9, l: 2.6 },
};

// Coche de caballos sevillano: caballo, calesa negra con ruedas amarillas y cochero
const CG = {
  ball: new THREE.SphereGeometry(1, 12, 10),
  leg: new THREE.CylinderGeometry(0.07, 0.06, 0.9, 6),
  wheel: new THREE.TorusGeometry(0.55, 0.06, 6, 18).rotateY(Math.PI / 2),
  spoke: new THREE.BoxGeometry(0.04, 1.05, 0.04),
  box: new THREE.BoxGeometry(1, 1, 1),
};
export function Carriage({ legs }: { legs: React.MutableRefObject<(THREE.Group | null)[]> }) {
  return (
    <group>
      {/* Caballo */}
      <Part geo={CG.ball} color="#8a5a32" at={[0, 1.25, 1.5]} scale={[0.35, 0.38, 0.8]} />
      <Part geo={CG.ball} color="#8a5a32" at={[0, 1.75, 2.25]} rot={[-0.6, 0, 0]} scale={[0.17, 0.4, 0.17]} />
      <Part geo={CG.ball} color="#8a5a32" at={[0, 2.05, 2.5]} scale={[0.15, 0.17, 0.32]} />
      <Part geo={CG.ball} color="#2a1d14" at={[0, 1.9, 2.2]} scale={[0.06, 0.3, 0.12]} line={0} />
      <Part geo={CG.ball} color="#e8392f" at={[0, 2.25, 2.4]} scale={[0.09, 0.09, 0.09]} line={0} />
      {[[-0.2, 1.9], [0.2, 1.9], [-0.2, 1.1], [0.2, 1.1]].map(([x, z], i) => (
        <group key={i} ref={(el) => (legs.current[i] = el)} position={[x, 1.0, z]}>
          <mesh geometry={CG.leg} material={m("#6b4430")} position={[0, -0.45, 0]} />
        </group>
      ))}
      {/* Varas y calesa */}
      {[-0.4, 0.4].map((x) => <mesh key={x} geometry={CG.box} material={m("#3a3a48")} position={[x, 0.95, 0.6]} scale={[0.05, 0.05, 1.6]} />)}
      <Part geo={CG.box} color="#1e1b22" at={[0, 1.05, -0.9]} scale={[1.2, 0.5, 1.4]} line={1.05} />
      <Part geo={CG.box} color="#c4362f" at={[0, 1.4, -1.1]} scale={[1.05, 0.25, 0.9]} line={1.05} />
      <Part geo={CG.box} color="#1e1b22" at={[0, 1.85, -1.5]} rot={[-0.3, 0, 0]} scale={[1.2, 0.8, 0.1]} line={1.05} />
      {[-0.65, 0.65].map((x) => (
        <group key={x} position={[x, 0.6, -1.0]}>
          <mesh geometry={CG.wheel} material={m("#f2c14e")} />
          <mesh geometry={CG.wheel} material={inkMat} scale={1.08} />
          <mesh geometry={CG.spoke} material={m("#f2c14e")} />
          <mesh geometry={CG.spoke} material={m("#f2c14e")} rotation={[Math.PI / 2, 0, 0]} />
        </group>
      ))}
      {/* Cochero con sombrero cordobés */}
      <Part geo={G.body} color="#2a2a30" at={[0, 1.75, -0.45]} scale={0.85} />
      <Part geo={G.head} color="#e0a77a" at={[0, 2.25, -0.45]} />
      <Part geo={G.brim} color="#1e1b22" at={[0, 2.38, -0.45]} line={1.06} />
      <Part geo={G.crown} color="#1e1b22" at={[0, 2.48, -0.45]} />
    </group>
  );
}

const warnMat = new THREE.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false });
const inkMat = reveal(new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }));

export function Rider({ jacket }: { jacket: string }) {
  return (
    <group position={[0, 0.95, -0.35]}>
      <Part geo={G.body} color={jacket} at={[0, 0.45, 0.05]} rot={[0.35, 0, 0]} />
      <Part geo={G.leg} color="#2c2c38" at={[-0.16, 0.25, 0.25]} rot={[1.3, 0, 0]} />
      <Part geo={G.leg} color="#2c2c38" at={[0.16, 0.25, 0.25]} rot={[1.3, 0, 0]} />
      <Part geo={G.leg} color={jacket} at={[-0.3, 0.78, 0.25]} rot={[1.2, 0, 0.2]} scale={0.85} />
      <Part geo={G.leg} color={jacket} at={[0.3, 0.78, 0.25]} rot={[1.2, 0, -0.2]} scale={0.85} />
      <Part geo={G.head} color="#f2f2ee" at={[0, 1.05, 0.15]} scale={1.25} />
      <mesh geometry={G.head} material={m("#1e1b22")} position={[0, 1.05, 0.3]} scale={[0.95, 0.5, 0.9]} />
    </group>
  );
}

export function Traffic() {
  const level = useArcadeGame((s) => s.level);
  const theme = cityTheme(level);
  const active = hasRide(level) && !!theme && !theme.park && !theme.bullring;
  const { playPlayerDamage, playHit } = useAudio();

  const cars = useRef<Car[]>(Array.from({ length: SLOTS }, () => ({ on: false, kind: "sedan", color: COLORS[0], lane: 4, x: 4, z: 0, dir: -1, speed: 9, vx: 0, yaw: 0, bumpT: -9, bonk: 0 })));
  const [looks, setLooks] = useState<{ kind: Kind; color: string }[]>(() => cars.current.map((c) => ({ kind: c.kind, color: c.color })));
  const groups = useRef<(THREE.Group | null)[]>([]);
  const yaws = useRef<(THREE.Group | null)[]>([]);
  const bonks = useRef<(THREE.Group | null)[]>([]);
  const wheels = useRef<THREE.Group[][]>(Array.from({ length: SLOTS }, () => []));
  const horseLegs = useRef<(THREE.Group | null)[][]>(Array.from({ length: SLOTS }, () => []));
  const carriages = theme?.style === "andalucia";
  const warn = useRef<THREE.Group>(null);
  const timer = useRef(4);
  const pending = useRef<{ t: number; lane: number; kind: Kind; color: string } | null>(null);
  const lastHit = useRef(-9);

  useEffect(() => () => cars.current.forEach((c) => calm(c.rage)), []);
  const spawn = (slot: number, c: Partial<Car>) => {
    const car = cars.current[slot];
    calm(car.rage);
    Object.assign(car, { on: true, rage: null, vx: 0, yaw: 0, bumpT: -9, bonk: 0 }, c);
    car.x = car.lane;
    setLooks((l) => l.map((v, i) => (i === slot ? { kind: car.kind, color: car.color } : v)));
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const st = useArcadeGame.getState();
    const t = state.clock.elapsedTime;
    const playing = active && st.phase === "playing" && !st.isLevelTransitioning && !st.launching;
    const px = playerWorldPosition.x;
    const pz = playerWorldPosition.z;
    const nearEnd = pz > parkedBike(level).z - 45;

    if (!playing) {
      cars.current.forEach((c, i) => {
        if (!active) c.on = false;
        if (groups.current[i]) groups.current[i]!.visible = c.on;
      });
      if (warn.current) warn.current.visible = false;
      return;
    }

    // Entrada a la ciudad: calle despejada
    if (inEntry(level, pz)) {
      cars.current.forEach((c, i) => {
        c.on = false;
        if (groups.current[i]) groups.current[i]!.visible = false;
      });
      if (warn.current) warn.current.visible = false;
      pending.current = null;
      timer.current = 1.5;
      return;
    }

    // ---- Aparición: de frente casi siempre; a veces por detrás, con aviso ----
    // Santiago (nivel 1): un 20 % más de tráfico y un 30 % más rápido
    const fast = level === 1 ? 1.3 : 1;
    timer.current -= dt;
    const free = cars.current.findIndex((c) => !c.on);
    if (pending.current) {
      pending.current.t -= dt;
      if (pending.current.t <= 0) {
        const p = pending.current;
        pending.current = null;
        if (free >= 0) spawn(free, { kind: p.kind === "carriage" ? "sedan" : p.kind, color: p.color, lane: p.lane, z: pz - 17, dir: 1, speed: (p.kind === "moto" ? 14 : 12.5) * fast });
      }
    } else if (timer.current <= 0 && free >= 0 && !nearEnd && !furgoInfo.active && !furgoInfo.soon) {
      timer.current = level === 1 ? (6.5 + Math.random() * 3) / 1.2 : 5 + Math.random() * 3;
      // En Sevilla también pasan coches de caballos, despacio y por el carril de fuera
      const roll = Math.random();
      const pickModel = () => MODELS[Math.floor(Math.random() * MODELS.length)];
      const kind: Kind = carriages ? (roll < 0.35 ? "carriage" : roll < 0.5 ? "moto" : pickModel()) : roll < 0.3 ? "moto" : pickModel();
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      if (Math.random() < 0.25) {
        pending.current = { t: WARN_TIME, lane: SAME_WAY[Math.floor(Math.random() * 2)], kind, color };
      } else if (pz + AHEAD < parkedBike(level).z - 9) {
        const lane = ONCOMING[Math.floor(Math.random() * 2)];
        spawn(free, { kind, color, lane: kind === "carriage" ? 8 : lane, z: pz + AHEAD, dir: -1, speed: (kind === "carriage" ? 4.2 : kind === "moto" ? 12 + Math.random() * 2 : 8 + Math.random() * 3) * fast });
      }
    }

    // Aviso de que viene uno por detrás
    if (warn.current) {
      const p = pending.current;
      warn.current.visible = !!p;
      if (p) {
        warn.current.position.set(p.lane, 0, pz - 2.5 + Math.sin(t * 12) * 0.3);
      }
    }

    // ---- Movimiento y choques ----
    const zone = monumentZone(level);
    const enemies = st.enemies;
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
      const size = SIZE[c.kind];
      // Un tiro tuyo: se enfada (una sola vez)
      const heading = c.rage ? c.rage.h : (c.dir > 0 ? 0 : Math.PI) + c.yaw;
      if (shotAt(c.x, c.z, heading, size.w, size.l) && !c.rage && c.z - pz < SIGHT)
        c.rage = enrage(c.kind === "moto" || c.kind === "carriage" ? c.kind : "car", c.x, c.z, heading, c.speed, size.w, size.l);
      const r = c.rage;
      if (r) {
        r.x = c.x;
        r.z = c.z;
        r.vx = c.vx;
        stepRage(r, px, pz, dt, level, level === 3 ? 8 : 9.2); // en Barcelona, sin pisar el carril bici
        c.x = r.x;
        c.z = r.z;
        c.vx = r.vx;
        if (ploughEnemies(r, dt) && t - c.bumpT > 0.5) {
          c.bumpT = t;
          playHit();
        }
      } else {
        c.z += c.dir * c.speed * dt;
        // Carril, rodeando la rotonda del monumento si la hay
        let target = c.lane;
        if (zone && zone.x === 0) {
          const dz = c.z - zone.z;
          const R = zone.r + 2.2;
          if (Math.abs(dz) < R) target = Math.sign(c.lane) * Math.max(Math.abs(c.lane), Math.sqrt(R * R - dz * dz));
        }
        c.x += (target - c.x) * Math.min(1, dt * 2.5) + c.vx * dt;
      }
      c.vx *= Math.pow(0.08, dt);
      c.yaw *= Math.pow(0.05, dt);
      c.bonk = Math.max(0, c.bonk - dt);

      // Contra un enemigo: volantazo, el enemigo sigue vivo
      if (!r && t - c.bumpT > 0.8) {
        for (const e of enemies) {
          if (e.dying || e.type === "booth" || e.type === "boss") continue;
          if (Math.abs(e.position.x - c.x) < size.w + 0.6 && Math.abs(e.position.z - c.z) < size.l + 0.5) {
            const side = Math.sign(c.x - e.position.x) || 1;
            c.vx = side * 7;
            c.yaw = side * 0.55 * c.dir;
            c.bumpT = t;
            c.bonk = 0.7;
            playHit();
            break;
          }
        }
      }

      // La furgoneta de Santiago los echa a un lado
      if (furgoInfo.active && t - c.bumpT > 0.8 && Math.abs(c.x - furgoInfo.x) < size.w + 1.5 && Math.abs(c.z - furgoInfo.z) < size.l + 3.4) {
        const side = Math.sign(c.x - furgoInfo.x) || 1;
        c.vx = side * 11;
        c.yaw = side * 0.7 * c.dir;
        c.bumpT = t;
        c.bonk = 0.7;
        playHit();
      }

      // Un vehículo enfadado aparta a los demás
      if (!r && t - c.bumpT > 0.8)
        angryCars.forEach((a) => {
          if (Math.abs(c.x - a.x) > size.w + a.w + 0.2 || Math.abs(c.z - a.z) > size.l + a.l + 0.4) return;
          const side = Math.sign(c.x - a.x) || 1;
          c.vx = side * 10;
          c.yaw = side * 0.6 * c.dir;
          c.bumpT = t;
          c.bonk = 0.7;
          playHit();
        });

      // Atropello
      if (!playerSafe() && t - lastHit.current > HIT_COOLDOWN && (r ? onCar(c.x, c.z, r.h, size.w, size.l, px, pz, 0.35) : Math.abs(px - c.x) < size.w + 0.4 && Math.abs(pz - c.z) < size.l + 0.4)) {
        lastHit.current = t;
        playPlayerDamage();
        if (!st.consumeArmorCharge()) st.loseLife();
        c.vx = (Math.sign(c.x - px) || 1) * 5;
        c.yaw = 0.4;
        c.bonk = 0.7;
        if (r) r.mode = "pass";
      }

      if (c.z < pz - 40 || c.z > pz + AHEAD + 8 || c.z > parkedBike(level).z - 8) c.on = false;

      if (g) {
        g.visible = c.on;
        g.position.set(c.x, 0, c.z);
        g.rotation.y = r ? r.h : (c.dir > 0 ? 0 : Math.PI) + c.yaw;
      }
      const y = yaws.current[i];
      if (y) y.rotation.z = c.kind === "moto" ? -c.vx * 0.04 : Math.sin(t * 40) * c.bonk * 0.05 + (r ? shiver(r) : 0);
      wheels.current[i].forEach((w) => w && (w.rotation.x += ((r ? r.v : c.speed) * dt) / 0.46));
      horseLegs.current[i].forEach((l, k) => l && (l.rotation.x = c.kind === "carriage" ? Math.sin(t * (r ? 17 : 8) + (k % 2 ? Math.PI : 0) + (k > 1 ? 1.5 : 0)) * 0.5 : 0));
      const b = bonks.current[i];
      if (b) {
        b.visible = c.bonk > 0;
        b.scale.setScalar(0.6 + (0.7 - c.bonk) * 1.2);
      }
    });
  });

  if (!active) return null;
  return (
    <>
      {looks.map((l, i) => (
        <group key={i} ref={(el) => (groups.current[i] = el)} visible={false}>
          <group ref={(el) => (yaws.current[i] = el)}>
            {l.kind === "carriage" ? (
              <Carriage legs={{ current: horseLegs.current[i] }} />
            ) : l.kind === "moto" ? (
              <>
                <Motorbike ref={{ current: wheels.current[i] }} color={l.color} />
                <Rider jacket={l.color === "#f2f2ee" ? "#2d5c9e" : "#3a3a48"} />
              </>
            ) : (
              level === 1 || level === 3 || level === 5 ? (
                <KenneyCar model={level === 3 ? BCN_TRAFFIC[(COLORS.indexOf(l.color) + i) % BCN_TRAFFIC.length] : level === 5 ? SVQ_TRAFFIC[(COLORS.indexOf(l.color) + i) % SVQ_TRAFFIC.length] : KENNEY_CARS[(COLORS.indexOf(l.color) + i) % KENNEY_CARS.length]} lights={level === 5} />
              ) : (
                <ComicCar position={[0, 0, 0]} color={l.color} model={l.kind} />
              )
            )}
          </group>
          <AngryMark of={() => cars.current[i].rage} moto={l.kind === "moto"} />
          <group ref={(el) => (bonks.current[i] = el)} visible={false}>
            <Billboard position={[0, 3.2, 0]}>
              <Text font={scoreFont} fontSize={0.8} color="#ffd23a" outlineWidth={0.08} outlineColor="#140d12" anchorX="center" anchorY="middle">
                ¡PUM!
              </Text>
            </Billboard>
          </group>
        </group>
      ))}
      {/* Aviso: viene un vehículo por detrás */}
      <group ref={warn} visible={false}>
        <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]} scale={1.1}>
          <mesh geometry={downArrow} material={warnMat} />
          <mesh geometry={downArrow} material={inkMat} scale={1.12} />
        </group>
        <Billboard position={[0, 2.2, 0]}>
          <Text font={scoreFont} fontSize={0.75} color="#ff2a2a" outlineWidth={0.08} outlineColor="#140d12" anchorX="center" anchorY="middle">
            ¡PIII!
          </Text>
        </Billboard>
      </group>
    </>
  );
}
