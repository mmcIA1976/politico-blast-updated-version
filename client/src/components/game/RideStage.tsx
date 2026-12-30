import { startArrival } from "./arrival";
import { sfxGrenade, sfxSplash } from "@/lib/retroSfx";
import { Fire } from "./FireFx";
import { ModelMesh, archModel, signModel } from "./Police";
import { RoadDetail } from "./RoadDetail";
import { GROUND, Landscape } from "./Landscape";
import { River, Splash, WATER_Y, splash } from "./River";
import { sfxPlayerShot } from "@/lib/retroSfx";
import { vfx } from "./Vfx";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Text, useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";
import scoreFont from "@fontsource/inter/files/inter-latin-800-normal.woff?url";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerDodge, updatePlayerWorldPosition } from "@/lib/stores/playerPositionRef";
import { toonRamp } from "./comic";
import { cityTheme } from "./cityThemes";
import { TILE, asphaltTexture, grassTexture, waterTexture } from "./parkTextures";
import { Soldier, rideFx } from "./Soldier";
import { Motorbike } from "./Motorbike";
import { ElectricScooter } from "./ElectricScooter";
import { Bomber, Fighter, HeavyTank, MissileKit } from "./PlaneParts";
import { BRIDGE_UNDER, Mountains, TankShell, Helicopter, MissileMesh, PoliceHeli, Overpass, SamLauncher, Tank, type HeliRefs } from "./HeliParts";
import { CarSunroof, KenneyCar } from "./KenneyCar";
import { SpikeStrip } from "./RideProps";
import { GrenadeModel } from "./Grenades";
import { curtain, speedFx } from "./SpeedTransition";
import { entryZ,
  courseLength, rideLength, heliCorridor, HELI_LIMIT, PLANE_LIMIT, PLANE_OZ, PLANE_Y, BIKE_LIMIT, GAP_END, GAP_START, PUNK_X, RAIL_X, RAMP_L, RAMP_W, RIDES, RIDE_SPEED, ROAD_HALF,
  buildCourse, buildPackCourse, buildHeliCourse, buildPlaneCourse, rideNames, type RideEvent, POLICE_AFTER_GAP, COP_SHOT_SPEED,
} from "./rideConfig";
import { BarricadeRun, Cop, FireBarrel, FirePuddle, Molotov, PoliceCar, Punk, posePunk, Ramp, TargetMark, RG, ink, tm, type CopRefs, type PunkRefs } from "./RideProps";
import { sfxEnemyShot, startSiren, type SirenVoice } from "@/lib/retroSfx";
import { EnemyOrb, type OrbHandle } from "./Bullets";
import { CUT, newPack, packStart, playerShove, startPack, stepPack } from "./skatePack";
import { SkatePack } from "./SkatePack";

// Estado compartido con el marcador de la minifase (lo lee RideHUD)
export const rideAmmo = { missiles: 0 }; // misiles del avión (para el marcador)
const missileReq = { n: 0 }; // tecla Z pulsada
export const rideInfo = { progress: 0, phase: "intro" as "intro" | "go" | "crash" | "done", attempt: 1, crash: "", startedAt: 0, remain: 99, penalty: "", warn: "", cut: -1, hint: 0 }; // remain: segundos hasta el final

const PENALTIES: Record<number, { part: number; text: string }> = { 5: { part: 0.5, text: "la mitad de tus puntos" }, 10: { part: 1, text: "todos tus puntos" } };
const RAMP_H = 1.1;
export const RIDER_Y = 0.42;
const GRAVITY = 24;
const LAUNCH = 8.5;
const MAX_BULLETS = 24;
const MAX_MOLOTOVS = 8;
const MAX_PUDDLES = 8;
const MAX_BLASTS = 5;

enum Controls {
  forward = "forward",
  back = "back",
  left = "left",
  right = "right",
  shoot = "shoot",
  grenade = "grenade",
}

const seeded = (seed: number) => {
  let r = seed * 7919 + 13;
  return () => ((r = (r * 16807) % 2147483647) / 2147483647);
};

// Ajusta la v de la textura al largo real del tramo
const scaleV = (g: THREE.BufferGeometry, k: number) => {
  if (g.userData.scaled) return;
  g.userData.scaled = true;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * k);
};

// ---------- Escenario fijo: campo, carretera, quitamiedos, árboles, ríos y carteles ----------
const RideWorld = memo(function RideWorld({ from, course }: { from: number; course: RideEvent[] }) {
  const theme = cityTheme(from);
  const { to } = rideNames(from);
  const jumps = course.filter((e): e is Extract<RideEvent, { kind: "jump" }> => e.kind === "jump");
  const gaps = jumps.map((j) => [j.z + GAP_START, j.z + GAP_END] as [number, number]);
  const inGap = (z: number, pad = 0) => gaps.some(([a, b]) => z > a - pad && z < b + pad);
  const RIDE_LENGTH = rideLength(from);
  const total = RIDE_LENGTH + 140;
  const vehicle = RIDES[from]?.vehicle;
  const road3d = vehicle !== "heli" && vehicle !== "avion"; // desde el aire, solo las marcas del suelo

  const grass = useMemo(() => {
    const t = grassTexture(...(GROUND[from] ?? GROUND[1])).clone();
    t.needsUpdate = true;
    t.repeat.set(240 / TILE, total / TILE);
    return new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp });
  }, [total]);
  const road = useMemo(() => {
    const t = asphaltTexture(theme?.road ?? "#55566a").clone();
    t.needsUpdate = true;
    t.repeat.set((ROAD_HALF * 2 + 1.4) / TILE, total / TILE);
    return new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp });
  }, [theme, total]);
  const water = useMemo(() => {
    const t = waterTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(240 / TILE, (GAP_END - GAP_START) / TILE);
    return new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp });
  }, []);
  useFrame((_, d) => {
    if (water.map) water.map.offset.x += d * 0.05;
  });

  // Tramos de carretera entre ríos (las líneas y quitamiedos se cortan en los huecos)
  const pieces = useMemo(() => {
    const out: [number, number][] = [];
    let a = -60;
    for (const [g0, g1] of gaps) {
      out.push([a, g0]);
      a = g1;
    }
    out.push([a, RIDE_LENGTH + 80]);
    return out;
  }, [gaps]);

  // La hierba también se corta en los ríos, para que el agua quede de verdad más abajo
  const grassPieces = useMemo(() => {
    const z0 = RIDE_LENGTH / 2 - total / 2, z1 = RIDE_LENGTH / 2 + total / 2;
    const cuts = [z0, ...gaps.flat(), z1];
    const out: THREE.BufferGeometry[] = [];
    for (let i = 0; i < cuts.length; i += 2) {
      const [a, b] = [cuts[i], cuts[i + 1]];
      const g = new THREE.PlaneGeometry(240, b - a).rotateX(-Math.PI / 2).translate(0, -0.02, (a + b) / 2);
      const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) uv.setY(k, (z1 - p.getZ(k)) / total);
      out.push(g);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course]);

  const dashes = useMemo(() => {
    const mesh = new THREE.InstancedMesh(RG.box, tm("#f4f1e6"), 400);
    const mtx = new THREE.Matrix4();
    let n = 0;
    for (let z = -50; z < RIDE_LENGTH + 70; z += 7) {
      if (inGap(z, 2)) continue;
      for (const x of [-ROAD_HALF / 2, ROAD_HALF / 2]) {
        if (n >= 400) break;
        mtx.compose(new THREE.Vector3(x, 0.025, z), new THREE.Quaternion(), new THREE.Vector3(0.18, 0.02, 3));
        mesh.setMatrixAt(n++, mtx);
      }
    }
    mesh.count = n;
    return mesh;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course]);

  const posts = useMemo(() => {
    const mesh = new THREE.InstancedMesh(RG.box, tm("#8a8d99"), 500);
    const mtx = new THREE.Matrix4();
    let n = 0;
    for (let z = -50; z < RIDE_LENGTH + 70; z += 3.5) {
      if (inGap(z, 0.5)) continue;
      for (const s of [-1, 1]) {
        if (n >= 500) break;
        mtx.compose(new THREE.Vector3(s * RAIL_X, 0.4, z), new THREE.Quaternion(), new THREE.Vector3(0.14, 0.8, 0.14));
        mesh.setMatrixAt(n++, mtx);
      }
    }
    mesh.count = n;
    return mesh;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course]);

  const signs = [
    { z: 70, km: 30 },
    { z: Math.round(RIDE_LENGTH * 0.45), km: 15 },
    { z: Math.round(RIDE_LENGTH * 0.8), km: 4 },
  ];

  return (
    <group>
      {grassPieces.map((g, i) => (
        <mesh key={`g${i}`} geometry={g} material={grass} receiveShadow />
      ))}
      {pieces.map(([a, b], i) => (
        <group key={i}>
          <mesh material={road} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, (a + b) / 2]} receiveShadow>
            <planeGeometry args={[ROAD_HALF * 2 + 1.4, b - a]} onUpdate={(g: THREE.BufferGeometry) => scaleV(g, (b - a) / total)} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh geometry={RG.box} material={tm("#f4f1e6")} position={[s * (ROAD_HALF - 0.1), 0.02, (a + b) / 2]} scale={[0.2, 0.02, b - a]} />
              <mesh geometry={RG.box} material={tm("#ffc928")} position={[s * 0.14, 0.02, (a + b) / 2]} scale={[0.14, 0.02, b - a]} />
              {/* Quitamiedos */}
              <mesh geometry={RG.box} material={tm("#c9ccd6")} position={[s * RAIL_X, 0.72, (a + b) / 2]} scale={[0.1, 0.32, b - a - 0.4]} castShadow />
              <mesh geometry={RG.box} material={ink} position={[s * RAIL_X, 0.72, (a + b) / 2]} scale={[0.16, 0.38, b - a - 0.36]} />
            </group>
          ))}
        </group>
      ))}
      <primitive object={dashes} />
      <RoadDetail course={course} length={RIDE_LENGTH} seed={from * 3 + 1} verge={road3d} />
      <primitive object={posts} />
      <Landscape from={from} course={course} length={RIDE_LENGTH} />

      {/* Ríos con el puente roto */}
      {jumps.map((j, i) => {
        const a = j.z + GAP_START;
        return (
          <group key={i}>
            <group position={[0, 0, a]}>
              <River x={j.x} seed={i * 13 + from} water={water} />
            </group>
            {/* Flecha pintada que lleva a la rampa */}
            <mesh geometry={ARROW} material={tm("#ffc928")} position={[j.x, 0.03, j.z - 9]} rotation={[-Math.PI / 2, 0, 0]} />
            <mesh geometry={ARROW} material={tm("#ffc928")} position={[j.x, 0.03, j.z - 5]} rotation={[-Math.PI / 2, 0, 0]} />
          </group>
        );
      })}

      {/* Carteles de carretera */}
      {signs.map((s) => (
        <group key={s.z} position={[RAIL_X + 3.4, 0, s.z]}>
          <ModelMesh g={signModel()} shadow={false} />
          <Text font={scoreFont} fontSize={0.62} color="#ffffff" maxWidth={4.4} position={[0, 3.62, -0.1]} rotation={[0, Math.PI, 0]} anchorX="center" anchorY="middle">
            {to.toUpperCase()}
          </Text>
          <Text font={scoreFont} fontSize={0.5} color="#ffe27a" position={[0, 2.88, -0.1]} rotation={[0, Math.PI, 0]} anchorX="center" anchorY="middle">
            {`${s.km} km`}
          </Text>
        </group>
      ))}

      {/* Arco de llegada */}
      <group position={[0, 0, RIDE_LENGTH - 12]}>
        <ModelMesh g={archModel(ROAD_HALF)} shadow={false} />
        <Text font={scoreFont} fontSize={0.95} color="#140d12" position={[0, 5.6, -0.2]} rotation={[0, Math.PI, 0]} anchorX="center" anchorY="middle">
          {`¡BIENVENIDO A ${to.toUpperCase()}!`}
        </Text>
      </group>
    </group>
  );
});

const ARROW = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -1.2);
  s.lineTo(0.5, -1.2);
  s.lineTo(0.5, 0.2);
  s.lineTo(1.1, 0.2);
  s.lineTo(0, 1.4);
  s.lineTo(-1.1, 0.2);
  s.lineTo(-0.5, 0.2);
  s.closePath();
  // En el plano XY apuntando a +y; al tumbarlo (-90º en X) apunta a -z, así que lo giramos
  return new THREE.ShapeGeometry(s).rotateZ(Math.PI);
})();

// ---------- Estado de la carrera ----------
type Punkster = { x: number; z: number; side: -1 | 1; alive: boolean; throws: number; next: number; anim: number; dieT: number; refs: { current: PunkRefs } };
type Barrel = { x: number; z: number; alive: boolean; ref: { current: THREE.Group | null } };
type Molo = { on: boolean; x0: number; z0: number; x1: number; z1: number; t: number; T: number };
type Puddle = { on: boolean; x: number; z: number; life: number };
type Shot = { on: boolean; x: number; y: number; z: number; dx: number; dz: number; life: number; dy?: number };
type Blast = { on: boolean; x: number; y: number; z: number; p: number; scale: number };
type CopState = { x: number; z: number; ramp: number; idx: number; alive: boolean; next: number; aim: number; shots: number; flashT: number; dieT: number; refs: { current: CopRefs } };
type PoliceCarState = { x: number; z: number; rot: number };
type CopShot = { on: boolean; x: number; z: number; dx: number; dz: number; life: number; rel: number; ox: number; oz: number; h?: number };
const MAX_COP_SHOTS = 24;
const COP_MAX_SHOTS = 2; // disparos de cada agente por puesto
const COP_INTERVAL = 2.2; // segundos entre disparos de un mismo agente
const COP_AIM = 0.5; // tiempo apuntando antes de disparar (aviso)

// Policía de arcén que tira una cadena de pinchos de lado a lado de la calzada
type Spiker = {
  x: number; z: number; side: -1 | 1; full: boolean; alive: boolean;
  anim: number; thrown: boolean; strip: number; dieT: number;
  refs: React.MutableRefObject<CopRefs>; stripRef: React.MutableRefObject<THREE.Group | null>;
};
const STRIP_FULL = ROAD_HALF * 2;
const STRIP_GAP = 3.4; // hueco que deja en el lado contrario cuando no cruza entera
const STRIP_UNROLL = 0.45;
const SCOOTER_JUMP = 7.6; // velocidad vertical del salto del patinete
const stripLen = (s: Spiker) => (s.full ? STRIP_FULL : STRIP_FULL - STRIP_GAP);
// Tramo de x que cubre la cadena ahora mismo (se despliega desde su arcén)
const stripSpan = (s: Spiker): [number, number] => {
  const cur = stripLen(s) * Math.min(1, s.strip / STRIP_UNROLL);
  return s.side > 0 ? [ROAD_HALF - cur, ROAD_HALF] : [-ROAD_HALF, -ROAD_HALF + cur];
};

// Patrulla de persecución: llega por detrás, te adelanta, se pone delante y dispara hacia atrás
type Chaser = {
  on: boolean; x: number; z: number; vx: number; hp: number; phase: "overtake" | "ahead" | "dead" | "stopped"; speed: number; next: number; aim: number; dieT: number; lane: number; hitT: number;
  // Ante el río: o salta por la rampa o derrapa y frena antes del agua
  plan: "jump" | "skid" | null; planJ: number; y: number; vy: number; air: boolean; skid: number;
  ref: React.MutableRefObject<THREE.Group | null>; wreck: React.MutableRefObject<THREE.Group | null>;
};
const MAX_CHASERS = 4;
const CHASE_HP = 5;
const CHASE_EVERY = 6.5;
// La sirena se oye 1 s antes de que la patrulla asome por abajo de la pantalla. Desde que sale
// (14 m por detrás) hasta que se ve pasan ~0,4 s, así que suena 0,6 s antes de que salga.
const SIREN_LEAD = 0.6;
const CHASE_BACK = 14; // sale esta distancia por detrás de ti, ya fuera de la pantalla
const CHASE_CLEAR = CHASE_BACK + 4; // lo que hay que dejar atrás el obstáculo para que no nazca con él delante
const CHASE_FREE = 95; // metros libres entre obstáculos: sitio para salir, adelantarte y colocarse
const CHASE_AIM = 0.45;
const CAR_HALF_W = 0.95; // medio ancho del coche del jugador (choques)

// Helicóptero de la policía (final de la huida en moto): sale por detrás, te adelanta por el lado contrario y por encima, se
// da la vuelta delante de ti y dispara ráfagas de dos. Cada CHOPPER_JINK impactos da un quiebro al otro lado de la carretera. Cae a los CHOPPER_HP disparos
type Chopper = {
  phase: "wait" | "siren" | "pass" | "ahead" | "fall" | "wreck" | "leave" | "gone";
  from: number; x: number; y: number; z: number; vx: number; vy: number; side: number; yaw: number; hp: number; hitT: number; t: number; aim: number; next: number; left: number; smoke: number; low: number; jink: number; stay: number;
};
const CHOPPER_HP = 20;
const CHOPPER_JINK = 2;
const CHOPPER_AIM = 0.5; // aviso antes de cada ráfaga
const CHOPPER_EVERY = 1.15; // descanso entre ráfagas
const CHOPPER_LEAD = 0.25; // cuánto adivina la puntería automática hacia dónde va (1: del todo)
const CHOPPER_GAP = 17; // metros por delante de ti
const VIEW_LOW = THREE.MathUtils.degToRad(10); // lo que baja la cámara durante el combate

// ---- Helicóptero: tanques, baterías lanzamisiles, misiles y puentes ----
type Tank = { burst?: number; tph?: number; tur?: number; tt?: number; x: number; z: number; hp: number; alive: boolean; aim: number; next: number; dieT: number; hitT: number; turret: React.MutableRefObject<THREE.Group | null>; root: React.MutableRefObject<THREE.Group | null>; wreck: React.MutableRefObject<THREE.Group | null> };
type Sam = { x: number; z: number; side: -1 | 1; hp: number; alive: boolean; aim: number; next: number; fired: number; dieT: number; hitT: number; rack: React.MutableRefObject<THREE.Group | null>; root: React.MutableRefObject<THREE.Group | null>; wreck: React.MutableRefObject<THREE.Group | null> };
type Missile = { on: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; rel: number };
// Balas trazadoras de los aviones y helicópteros enemigos
const tracerHead = new THREE.MeshBasicMaterial({ color: "#fff0a0", toneMapped: false });
const tracerTail = new THREE.MeshBasicMaterial({ color: "#ff8a2a", transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });

// Llamas del vehículo cuando te alcanza un cóctel molotov
const FLAMES: [number, number, number, number, boolean][] = [
  [0, 0.7, 0, 1.3, true], [0.4, 0.3, 0.6, 0.9, false], [-0.4, 0.4, 0.4, 0.95, false], [0.35, 0.3, -0.7, 0.9, false], [-0.35, 0.2, -0.8, 0.85, false],
];
const TANK_HP = 4;
const SAM_HP = 3;
const MAX_MISSILES = 14;
const MISSILE_SPEED = 13;
const HELI_HIGH = 3.4;
const HELI_LOW = 0.85;
const ROLL_T = 0.45;
const ROLL_CD = 0.55;
const ROLL_SPEED = 11;
const DOUBLE_TAP = 0.3;
const heliTap = { req: 0 as number };

// ---- Avión: escuadrillas, helicópteros enemigos y sus balas ----
type PlaneEv = Extract<RideEvent, { kind: "pwave" | "eheli" }> & { done: boolean };
// Cada avión enemigo vuela con un rumbo y una velocidad en la pantalla (sx, sy: posición en la
// vista) y su maniobra decide hacia dónde gira: así las trayectorias son curvas naturales
type EKind = "dive" | "behind" | "arc" | "loop" | "stalker" | "scissor" | "bomber";
type EPlane = { on: boolean; kind: EKind; x: number; z: number; sx: number; sy: number; hd: number; spd: number; t: number; ph: number; hp: number; hitT: number; side: number; acc: number; next: number; shots: number; bank: number; aux: number; big: boolean };
type EHeli = { on: boolean; x: number; z: number; hz: number; t: number; hp: number; next: number; burst: number; hitT: number; leave: boolean };
type PMissile = { on: boolean; x: number; z: number; vx: number; vz: number; age: number };
type MKit = { x: number; z: number; taken: boolean };
const PM_MAX = 6;
type EShot = { on: boolean; x: number; z: number; vx: number; vz: number; life: number };
const EP_MAX = 12;
const EB_MAX = 2;
const EH_MAX = 3;
const ES_MAX = 40;
const EP_HP = 2;
const EB_HP = 16;
const EH_HP = 8;
const ESHOT_V = 18.7; // -15% // respecto a la vista: claramente más rápidas que el avión que las dispara

const newEPlane = (big: boolean): EPlane => ({ on: false, kind: "dive", x: 0, z: 0, sx: 0, sy: 0, hd: Math.PI, spd: 10, t: 0, ph: 0, hp: EP_HP, hitT: 0, side: 1, acc: 0, next: 0, shots: 0, bank: 0, aux: 0, big });
const wrapA = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

function makeRun(course: RideEvent[], police = false) {
  const planeEvents: PlaneEv[] = [];
  const kits: MKit[] = [];
  rideAmmo.missiles = 0; // cada intento empieza sin misiles
  missileReq.n = 0;
  const tanks: Tank[] = [];
  const sams: Sam[] = [];
  const bridges: number[] = [];
  const spikers: Spiker[] = [];
  const punks: Punkster[] = [];
  const barrels: Barrel[] = [];
  const walls: { z: number; segs: [number, number][] }[] = [];
  const jumps: { z: number; x: number }[] = [];
  let v = 0;
  for (const e of course) {
    if (e.kind === "punks") for (const side of e.sides) punks.push({ x: side * PUNK_X, z: e.z, side, alive: true, throws: 0, next: 0, anim: 0, dieT: 0, refs: { current: { root: null, arm: null, bottle: null } } });
    else if (e.kind === "barrels") for (const x of e.xs) barrels.push({ x, z: e.z + (v++ % 3) * 1.4, alive: true, ref: { current: null } });
    else if (e.kind === "jump") jumps.push({ z: e.z, x: e.x });
    else if (e.kind === "spikes")
      spikers.push({ x: e.side * PUNK_X, z: e.z, side: e.side, full: e.full, alive: true, anim: 0, thrown: false, strip: 0, dieT: 0, refs: { current: { root: null, arm: null, flash: null } }, stripRef: { current: null } });
    else if (e.kind === "tank") tanks.push({ x: e.x, z: e.z, hp: e.hp ?? TANK_HP, alive: true, aim: 0, next: -1, dieT: 0, hitT: 0, turret: { current: null }, root: { current: null }, wreck: { current: null } });
    else if (e.kind === "sam") sams.push({ x: e.x, z: e.z, side: e.x < 0 ? -1 : 1, hp: SAM_HP, alive: true, aim: 0, next: -1, fired: 0, dieT: 0, hitT: 0, rack: { current: null }, root: { current: null }, wreck: { current: null } });
    else if (e.kind === "bridge") bridges.push(e.z);
    else if (e.kind === "pwave" || e.kind === "eheli") planeEvents.push({ ...e, done: false });
    else if (e.kind === "mkit") kits.push({ x: e.x, z: e.z, taken: false });
    else if (e.kind === "barricade") {
      const gaps = [...e.gaps].sort((a, b) => a.x - b.x);
      const segs: [number, number][] = [];
      let a = -RAIL_X + 0.2;
      for (const g of gaps) {
        segs.push([a, g.x - g.w / 2]);
        a = g.x + g.w / 2;
      }
      segs.push([a, RAIL_X - 0.2]);
      walls.push({ z: e.z, segs: segs.filter(([x0, x1]) => x1 - x0 > 0.4) });
    }
  }
  // Patrullas al otro lado de cada río
  const cops: CopState[] = [];
  const cars: PoliceCarState[] = [];
  if (police)
    for (const j of jumps) {
      const pz = j.z + GAP_END + POLICE_AFTER_GAP;
      cars.push({ x: -5.4, z: pz, rot: Math.PI + 0.45 }, { x: 5.4, z: pz + 1.2, rot: Math.PI - 0.45 });
      [-3.2, -7.6, 3.2, 7.6].forEach((x, k) =>
        cops.push({ x, z: pz + (x > 0 ? 1.2 : 0) + 0.4, ramp: j.z, idx: k, alive: true, next: -1, aim: 0, shots: 0, flashT: 0, dieT: 0, refs: { current: { root: null, arm: null, flash: null } } }),
      );
    }
  return {
    x: 0, y: 0, z: 0, vy: 0, vx: 0, air: false, onRamp: false, speed: 0, t: 0, crashT: 0, spin: 0, squash: 0, burning: false, spawnLog: [] as number[], cz: 0, oz: -3, voz: 0,
    lastShot: 0,
    punks, barrels, walls, jumps, cops, cars, spikers, jumpHeld: false,
    tanks, sams, bridges, planeEvents, kits,
    pm: Array.from({ length: PM_MAX }, (): PMissile => ({ on: false, x: 0, z: 0, vx: 0, vz: 0, age: 0 })),
    grPrev: false,
    ep: Array.from({ length: EP_MAX }, (): EPlane => newEPlane(false)),
    eb: Array.from({ length: EB_MAX }, (): EPlane => newEPlane(true)),
    eh: Array.from({ length: EH_MAX }, (): EHeli => ({ on: false, x: 0, z: 0, hz: 10, t: 0, hp: EH_HP, next: 0, burst: 0, hitT: 0, leave: false })),
    es: Array.from({ length: ES_MAX }, (): EShot => ({ on: false, x: 0, z: 0, vx: 0, vz: 0, life: 0 })),
    ts: Array.from({ length: 6 }, (): EShot => ({ on: false, x: 0, z: 0, vx: 0, vz: 0, life: 0 })), // obuses de los tanques (avión)
    missiles: Array.from({ length: MAX_MISSILES }, (): Missile => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, rel: 99 })),
    roll: 0, rollDir: 0, rollCd: 0, tapL: -9, tapR: -9, prevL: false, prevR: false,
    chasers: Array.from({ length: MAX_CHASERS }, (): Chaser => ({ on: false, x: 0, z: 0, vx: 0, hp: CHASE_HP, phase: "overtake", speed: 0, next: 0, aim: 0, dieT: 0, lane: 0, hitT: 0, plan: null, planJ: 0, y: 0, vy: 0, air: false, skid: 0, ref: { current: null }, wreck: { current: null } })),
    nextChase: 3.5,
    wet: false, // ha caído al agua
    pack: newPack(),
    chopper: {
      phase: "wait", from: Math.max(0, ...course.map((e) => e.z + (e.kind === "jump" ? GAP_END + POLICE_AFTER_GAP : 0))) + 10,
      x: 0, y: 0, z: 0, vx: 0, vy: 0, side: 1, yaw: 0, hp: CHOPPER_HP, hitT: 0, t: 0, aim: 0, next: 0, left: 0, smoke: 0, low: 0, jink: 0, stay: 0,
    } as Chopper,
    chasePending: true,
    sirenT: -1, // cuenta atrás de la patrulla anunciada (-1: ninguna)
    sirenNext: null as SirenVoice | null, // sirena de la patrulla anunciada
    sirens: [] as (SirenVoice | null)[], // sirena de cada patrulla en marcha
    copShots: Array.from({ length: MAX_COP_SHOTS }, (): CopShot => ({ on: false, x: 0, z: 0, dx: 0, dz: -1, life: 0, rel: 99, ox: 0, oz: 0 })),
    molos: Array.from({ length: MAX_MOLOTOVS }, (): Molo => ({ on: false, x0: 0, z0: 0, x1: 0, z1: 0, t: 0, T: 1 })),
    puddles: Array.from({ length: MAX_PUDDLES }, (): Puddle => ({ on: false, x: 0, z: 0, life: 0 })),
    shots: Array.from({ length: MAX_BULLETS }, (): Shot => ({ on: false, x: 0, y: 0, z: 0, dx: 0, dz: 1, life: 0 })),
    blasts: Array.from({ length: MAX_BLASTS }, (): Blast => ({ on: false, x: 0, y: 0, z: 0, p: 0, scale: 1 })),
  };
}

const shotCore = new THREE.MeshBasicMaterial({ color: "#fff3b0", toneMapped: false });
const shotGlow = new THREE.MeshBasicMaterial({ color: "#ffb21e", toneMapped: false, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });

// ---------- La minifase ----------
export function RideStage() {
  // Se fija al montar: al terminar, el estado ya no tiene "ride" pero aún se pinta un instante
  const from = useRef(useArcadeGame.getState().ride?.from ?? 1).current;
  const heli = RIDES[from]?.vehicle === "heli";
  const plane = RIDES[from]?.vehicle === "avion";
  const RIDE_LENGTH = rideLength(from);
  // Los obuses de los tanques van un 20 % más rápido que las balas de la policía
  const SHOT_V = heli ? COP_SHOT_SPEED * 1.2 : COP_SHOT_SPEED;
  const course = useMemo(
    () => (RIDES[from]?.vehicle === "avion" ? buildPlaneCourse(RIDES[from]!.seed, rideLength(from)) : RIDES[from]?.vehicle === "heli" ? buildHeliCourse(RIDES[from]!.seed, rideLength(from)) : RIDES[from]?.pack ? buildPackCourse(RIDES[from]!.seed, rideLength(from)) : buildCourse(RIDES[from]?.seed ?? from, !!RIDES[from]?.spikes, RIDES[from]?.vehicle === "coche", courseLength(from), 1, RIDES[from]?.chase ? CHASE_FREE : 0)),
    [from],
  );
  const scooter = RIDES[from]?.vehicle === "patin";
  const carRide = RIDES[from]?.vehicle === "coche";
  const chase = !!RIDES[from]?.chase, chopper = !!RIDES[from]?.chopper, pack = !!RIDES[from]?.pack;
  const cutSeen = useRef(false); // la escena de los patinadores, solo la primera vez
  const [attempt, setAttempt] = useState(1);
  const run = useMemo(() => makeRun(course, !!RIDES[from]?.police), [course, attempt, from]); // nuevo estado en cada intento
  const startScore = useRef(useArcadeGame.getState().score);
  const { camera } = useThree();
  const [, getKeys] = useKeyboardControls<Controls>();
  const { playHit, playGrenadeExplosion, playPlayerDamage, playDodge, playPowerUpPickup } = useAudio();
  const finished = useRef(false);

  const bike = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const flames = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Group[]>([]);
  const shadow = useRef<THREE.Mesh>(null);
  const rotors = useRef<HeliRefs>({ main: null, tail: null });
  const chopRef = useRef<THREE.Group>(null), chopFire = useRef<THREE.Group>(null), chopRotors = useRef<HeliRefs>({ main: null, tail: null });
  const prop = useRef<THREE.Group>(null);
  const epRefs = useRef<(THREE.Group | null)[]>([]);
  const ebRefs = useRef<(THREE.Group | null)[]>([]);
  const ehRefs = useRef<(THREE.Group | null)[]>([]);
  const ehRotors = useRef<HeliRefs[]>(Array.from({ length: EH_MAX }, () => ({ main: null, tail: null })));
  const esRefs = useRef<(THREE.Group | null)[]>([]);
  const tsRefs = useRef<(THREE.Group | null)[]>([]);
  // La vista cenital del avión cambia el "arriba" de la cámara: se deja como estaba al salir
  useEffect(() => () => void camera.up.set(0, 1, 0), [camera]);
  // Doble toque ←/→ (o A/D) para el alabeo del helicóptero
  useEffect(() => {
    if (!heli && !plane && !pack) return;
    heliTap.req = 0;
    const last = { l: -9999, r: -9999 };
    const onKey = (e: KeyboardEvent) => {

      if (e.repeat) return;
      if (plane && e.code === "KeyZ") missileReq.n++;
      const now = performance.now();
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        if (now - last.l < DOUBLE_TAP * 1000) {
          heliTap.req = 1;
          last.l = -9999;
        } else last.l = now;
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        if (now - last.r < DOUBLE_TAP * 1000) {
          heliTap.req = -1;
          last.r = -9999;
        } else last.r = now;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [heli, plane, pack]);
  const missileRefs = useRef<(THREE.Group | null)[]>([]);
  const pmRefs = useRef<(THREE.Group | null)[]>([]);
  const kitRefs = useRef<(THREE.Group | null)[]>([]);
  const shotRefs = useRef<(THREE.Group | null)[]>([]);
  const copShotRefs = useRef<(OrbHandle | null)[]>([]);
  const shellRefs = useRef<(THREE.Group | null)[]>([]);
  const moloRefs = useRef<(THREE.Group | null)[]>([]);
  const markRefs = useRef<(THREE.Group | null)[]>([]);
  const puddleRefs = useRef<(THREE.Group | null)[]>([]);
  const camPos = useRef(new THREE.Vector3(0, 15, -11));
  const camLook = useRef(new THREE.Vector3(0, 0, 6));

  useEffect(() => {
    rideInfo.progress = 0;
    rideInfo.remain = 99;
    rideInfo.phase = "intro";
    rideInfo.attempt = attempt;
    rideInfo.crash = rideInfo.penalty = "";
    rideInfo.cut = -1;
    rideInfo.hint = 0;
    rideInfo.warn = startScore.current > 0 && PENALTIES[attempt] ? `Si fallas este intento, pierdes ${PENALTIES[attempt].text}` : "";
    rideInfo.startedAt = performance.now();
    useArcadeGame.getState().setScore(startScore.current);
    camPos.current.set(0, 15, -11);
    camLook.current.set(0, 0, 6);
  }, [attempt]);

  const blast = (x: number, y: number, z: number, scale = 1) => {
    const b = run.blasts.find((q) => !q.on) ?? run.blasts[0];
    Object.assign(b, { on: true, x, y, z, p: 0, scale });
    vfx("explosion", x, y + 0.4, z, 0, 1, scale);
    sfxGrenade(true);
  };

  const stopSirens = () => {
    run.sirenNext?.stop();
    run.sirenNext = null;
    run.sirens.forEach((s) => s?.stop());
    run.sirens.length = 0;
  };
  useEffect(() => stopSirens, [run]); // al reintentar o salir de la transición

  const crash = (msg: string, burn = false, wet = false) => {
    if (rideInfo.phase === "crash" || run.pack.cut >= 0) return;
    if ((window as unknown as { __rideGod?: boolean }).__rideGod) return; // solo para pruebas
    rideInfo.phase = "crash";
    rideInfo.crash = msg;
    // Repetir la huida no sale gratis: a los 5 intentos fallidos, la mitad de los puntos; a los 10, todos
    const p = PENALTIES[attempt];
    if (p && startScore.current > 0) {
      const lost = Math.ceil(startScore.current * p.part);
      startScore.current -= lost;
      rideInfo.penalty = `${attempt} intentos: pierdes ${p.text} (−${lost})`;
      useArcadeGame.getState().setScore(startScore.current);
    }
    run.crashT = 0;
    run.burning = burn;
    stopSirens();
    run.wet = wet;
    if (wet) {
      // Al río: salpicadura en vez de explosión
      Object.assign(splash, { t: 0, x: run.x, z: run.z + 1.2 });
      sfxSplash();
    } else blast(run.x, run.y + 0.6, run.z, 1.2);
    playPlayerDamage();
  };

  // Solo para pruebas: saltar a un punto del recorrido
  (window as unknown as { __rideSkip?: (z: number, clear?: boolean) => void }).__rideSkip = (z: number, clear = false) => {
    run.z = z;
    run.cz = z - run.oz;
    if (clear) {
      // Solo pruebas: deja únicamente las cadenas de pinchos
      run.barrels.forEach((b) => (b.alive = false));
      run.walls.length = 0;
      run.punks.forEach((p) => (p.alive = false));
      run.jumps.length = 0;
    }
  };
  // Solo para pruebas: arder como si te hubiera alcanzado un cóctel
  (window as unknown as { __rideBurn?: () => void }).__rideBurn = () => crash("¡TE HAS QUEMADO!", true);
  (window as unknown as { __rideKill?: () => void }).__rideKill = () => {
    const c = run.chasers.find((q) => q.on && q.phase !== "dead");
    if (c) {
      c.phase = "dead";
      c.dieT = 0;
      blast(c.x, 0.9, c.z, 1.6);
    }
  };
  (window as unknown as { __rideDbg?: () => unknown }).__rideDbg = () => ({ phase: rideInfo.phase, crash: rideInfo.crash, chop: { ...run.chopper }, muro: run.walls.find((w) => w.z > run.z)?.z, muros: run.walls, pack: { cut: run.pack.cut, left: run.pack.left, downs: run.pack.downs, shoved: run.pack.shoved, list: run.pack.list.map((q) => ({ ...q })) }, px: run.x, pz: run.z, balas: run.copShots.filter((s) => s.on).length, chasers: run.chasers.filter((c) => c.on && c.phase !== "dead").length, cl: run.chasers.map((c) => [c.on, c.phase, Math.round(c.x), Math.round(c.z)]), ep: run.ep.filter((e) => e.on).length, ammo: rideAmmo.missiles, pm: run.pm.filter((m) => m.on).length, epl: [...run.ep, ...run.eb].filter((e) => e.on).map((e) => [e.kind, Math.round(e.sx), Math.round(e.sy), e.ph]), spd: run.speed, eh: run.eh.filter((h) => h.on).length, es: run.es.filter((q) => q.on).length, ms: run.missiles.filter((m) => m.on).length, spawns: run.spawnLog, walls: run.walls.map((w) => Math.round(w.z)), jumps: run.jumps.map((q) => Math.round(q.z)), shots: run.cops.reduce((a, c) => a + c.shots, 0), z: run.z, y: run.y, x: run.x, heli: { tanks: run.tanks.map((k) => [Math.round(k.z), k.hp]), sams: run.sams.map((k) => [Math.round(k.z), k.hp, k.fired]), missiles: run.missiles.filter((m) => m.on).length, roll: run.roll }, spikes: run.spikers.map((q) => [Math.round(q.z), q.side, q.full, q.strip > 0]) });

  const stepChopper = (dt: number) => {
    const r = run, c = r.chopper;
    if (c.phase === "gone") return;
    c.t += dt;
    c.hitT = Math.max(0, c.hitT - dt);
    const siren = r.sirens[0];
    if (c.phase === "wait") {
      if (r.z > c.from && rideInfo.phase === "go") {
        Object.assign(c, { phase: "siren", t: 0 });
        r.sirens[0] = startSiren();
      }
      return;
    }
    if (c.phase === "siren") {
      siren?.set(0.1 + 0.2 * Math.min(1, c.t / 1.1), 0, 1.04);
      if (c.t > 1.1) {
        const side = r.x > 0 ? -1 : 1; // por el lado contrario al tuyo
        Object.assign(c, { phase: "pass", t: 0, side, x: side * 5.5, y: 5.6, z: r.z - 19, vx: 0, yaw: 0 });
      }
      return;
    }
    if (c.phase === "fall" || c.phase === "wreck") {
      c.smoke -= dt;
      if (c.phase === "fall") {
        // Cae girando hacia el arcén, sin estorbar en la carretera
        c.vy -= 11 * dt;
        c.y += c.vy * dt;
        c.yaw += dt * 7;
        c.z += r.speed * 0.8 * dt;
        c.x += (c.side * 13.5 - c.x) * Math.min(1, dt * 2.6);
        if (c.smoke <= 0) {
          c.smoke = 0.13;
          vfx("hitEnemy", c.x, c.y + 0.8, c.z, 0, -1, 1.2);
        }
        if (c.y <= 0.2) {
          c.y = 0;
          c.phase = "wreck";
          blast(c.x, 0.9, c.z, 2.2);
        }
      } else if (c.z < r.z - 18) c.phase = "gone";
      return;
    }
    const bob = Math.sin(r.t * 1.8) * 0.35;
    if (c.phase === "leave") {
      // Se acaba la carretera: se va hacia arriba
      c.vy += 9 * dt;
      c.y += c.vy * dt;
      c.z += (r.speed + 6) * dt;
      siren?.set(Math.max(0, 0.2 - c.t * 0.15), 0, 0.98);
      if (c.y > 26) c.phase = "gone";
      return;
    }
    const d = Math.hypot(c.x - r.x, c.z - r.z);
    siren?.set(0.1 + 0.26 / (1 + (d / 8) ** 2), (c.x - r.x) / 14, c.z < r.z ? 1.04 : 0.98);
    let tx: number;
    if (c.phase === "pass") {
      c.z += (r.speed + 13) * dt;
      tx = c.side * 6; // siempre por su lado; tú vas por debajo
      c.y += (5.6 + bob - c.y) * Math.min(1, dt * 3);
      if (c.z > r.z + CHOPPER_GAP - 1) Object.assign(c, { phase: "ahead", t: 0, next: 0.8, aim: 0, left: 0 });
    } else {
      c.yaw += (Math.PI - c.yaw) * Math.min(1, dt * 3.2);
      const want = r.z + CHOPPER_GAP + Math.sin(c.t * 0.8) * 2;
      c.z += r.speed * dt + (want - c.z) * Math.min(1, dt * 1.8);
      // Se mece en su lado; con un quiebro (o cada poco) se pasa al otro
      c.jink = Math.max(0, c.jink - dt);
      if ((c.stay += dt) > 3.2) Object.assign(c, { stay: 0, side: -c.side });
      tx = c.side * 4 + Math.sin(c.t * 2.1) * 1.7;
      c.y += (3.4 + bob - c.y) * Math.min(1, dt * 1.6);
      if (rideInfo.remain < 1.7) {
        Object.assign(c, { phase: "leave", t: 0, vy: 0 });
        return;
      }
      c.next -= dt;
      let fire = false;
      if (c.left > 0) fire = c.next <= 0;
      else if (c.aim > 0) {
        c.aim -= dt;
        fire = c.aim <= 0;
      } else if (c.next <= 0) c.aim = CHOPPER_AIM;
      if (fire) {
        // Ráfaga de dos; cada bala va a donde estás en ese momento: moviéndote de lado se esquiva
        const sh = r.copShots.find((q) => !q.on);
        const ox = c.x, oz = c.z - 2.3, h = c.y + 0.7;
        if (sh) {
          let zm = r.z, dx = 0, dz = -1, m = 1;
          for (let k = 0; k < 3; k++) {
            dx = r.x - ox;
            dz = zm - oz;
            m = Math.hypot(dx, dz) || 1;
            zm = r.z + (r.speed * (oz - r.z)) / (COP_SHOT_SPEED * (-dz / m) + r.speed);
          }
          Object.assign(sh, { on: true, x: ox, z: oz, dx: dx / m, dz: dz / m, life: 4, rel: oz - r.z, ox, oz, h });
          sfxEnemyShot();
          vfx("muzzle", ox, h, oz, dx / m, dz / m, 0.9);
        }
        c.left = c.left > 0 ? c.left - 1 : 1;
        c.next = c.left > 0 ? 0.24 : CHOPPER_EVERY;
        c.aim = 0;
      }
    }
    c.vx += (Math.max(-13, Math.min(13, (tx - c.x) * (c.jink > 0 ? 4 : 2.4))) - c.vx) * Math.min(1, dt * (c.jink > 0 ? 9 : 5));
    c.x += c.vx * dt;
  };

  const packOut = { blast, score: (n: number) => useArcadeGame.getState().addScore(n), whoosh: playDodge };

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    rideInfo.phase = "done";
    stopSirens();
    curtain.value = curtain.target = 1; // telón echado mientras se monta el nivel
    const st = useArcadeGame.getState();
    const z = entryZ(from + 1);
    st.clearBattlefield();
    st.setPlayerPosition({ x: 0, y: 0.5, z });
    st.setScrollPosition(z);
    updatePlayerWorldPosition(0, 0.5, z);
    st.setLevel(from + 1);
    st.setRide(null);
    startArrival(from + 1);
  };

  useFrame((state, delta) => {
    if (finished.current) return; // ya hemos llegado: solo falta que se desmonte
    let dt = Math.min(delta, 0.05);
    const st = useArcadeGame.getState();
    if (st.phase !== "playing") {
      run.sirenNext?.set(0, 0, 1); // en pausa no suenan
      run.sirens.forEach((s) => s?.set(0, 0, 1));
      return;
    }
    const keys = getKeys();
    const tc = st.touchControls;
    const r = run;
    const t = state.clock.elapsedTime;

    // Patinadores: la escena de cómic corre a cámara lenta por un tramo sin obstáculos, y conduce sola
    const pk = r.pack, cut = pk.cut >= 0;
    if (pack && !pk.on && rideInfo.phase === "go" && r.z >= packStart(from) && !r.air) {
      startPack(r, !cutSeen.current);
      cutSeen.current = true;
      r.molos.forEach((m) => (m.on = false));
      r.puddles.forEach((m) => (m.on = false));
    }
    if (cut) {
      pk.cut += dt;
      if (rideInfo.cut < 0 && pk.cut > 0.1) pk.cut = Math.max(pk.cut, CUT.end - CUT.out); // se la ha saltado
      if (pk.cut >= CUT.end) (pk.cut = -1), (pk.hint = 5);
      dt *= CUT.slow;
    }
    rideInfo.cut = pk.cut >= CUT.end - CUT.out ? -1 : pk.cut;
    rideInfo.hint = pk.hint;
    if (pack) stepPack(r, dt, packOut, rideInfo.phase === "crash", rideInfo.remain);

    if (rideInfo.phase === "crash") {
      r.crashT += dt;
      r.speed *= Math.pow(0.02, dt);
      r.z += r.speed * dt;
      if (scooter && !r.wet) r.y = Math.max(0, r.y - dt * 6);
      if (r.wet) {
        // Se hunde hasta quedarse flotando, sin atravesar la otra orilla
        const j = r.jumps.find((q) => r.z > q.z && r.z < q.z + GAP_END + 6);
        if (j) r.z = Math.min(r.z, j.z + GAP_END - 3);
        r.y = Math.max(WATER_Y - 0.45 + Math.sin(r.crashT * 7) * 0.08, r.y - dt * 5);
        r.spin += dt * 1.6;
      } else r.spin += dt * 9;
      if (r.crashT > (rideInfo.penalty ? 4 : r.burning ? 2.6 : 1.9)) setAttempt((a) => a + 1);
    } else if (rideInfo.phase !== "done") {
      if (rideInfo.phase === "intro" && performance.now() - rideInfo.startedAt > 1200) rideInfo.phase = "go";
      r.t += dt;
      const up = !!(keys.forward || tc.forward);
      const boost = up && !scooter && !heli && !plane ? 3.5 : 0;
      // Patinete: ↑ salta (una vez por pulsación y solo con las ruedas en el suelo)
      if (scooter && up && !cut && !r.jumpHeld && !r.air && !r.onRamp && rideInfo.phase === "go") {
        r.air = true;
        r.vy = SCOOTER_JUMP;
        r.y = 0.02;
        playDodge();
      }
      r.jumpHeld = up;
      const brake = (keys.back || tc.back) && !plane ? -5 : 0;
      const target = (plane ? RIDE_SPEED * 0.55 : RIDE_SPEED) + boost + brake; // el avión avanza más despacio
      r.speed += (Math.min(target, (plane ? RIDE_SPEED * 0.55 : RIDE_SPEED) * Math.min(1, 0.25 + r.t * 0.8)) - r.speed) * Math.min(1, dt * 3);
      let steer = (keys.left || tc.left ? 1 : 0) - (keys.right || tc.right ? 1 : 0);
      if ((window as unknown as { __rideAuto?: boolean }).__rideAuto) {
        // Piloto automático para las pruebas: va hacia la rampa o el hueco siguiente
        const j = r.jumps.find((q) => q.z + RAMP_L > r.z && q.z - r.z < 30);
        const w = r.walls.find((q) => q.z > r.z && q.z - r.z < 25);
        let tx = 0;
        if (j) tx = j.x;
        else if (w && w.segs.length > 1) {
          const gaps = w.segs.slice(1).map((sg, i) => (w.segs[i][1] + sg[0]) / 2);
          tx = gaps.reduce((a, b) => (Math.abs(b - r.x) < Math.abs(a - r.x) ? b : a));
        }
        steer = Math.abs(tx - r.x) < 0.3 ? 0 : Math.sign(tx - r.x);
      }
      if (cut) steer = Math.abs(r.x) < 0.3 ? 0 : -Math.sign(r.x) * 0.6;
      if (pack) {
        // Doble toque a un lado: empujón con el hombro
        const L = !!tc.left, R = !!tc.right;
        let req = heliTap.req || playerDodge.request;
        heliTap.req = 0;
        playerDodge.request = 0;
        if (L && !r.prevL) (req = t - r.tapL < DOUBLE_TAP ? 1 : req), (r.tapL = t);
        if (R && !r.prevR) (req = t - r.tapR < DOUBLE_TAP ? -1 : req), (r.tapR = t);
        r.prevL = L;
        r.prevR = R;
        if (req && rideInfo.phase === "go") playerShove(r, req, packOut);
        // Mientras dura un empujón recibido se manda menos en la dirección
        if (pk.shoved < 0.35) steer *= 0.45;
        pk.push *= Math.exp(-dt * 3.4);
        r.x += pk.push * dt;
      }
      r.vx += (steer * (plane ? 18.2 : heli ? 14 : 11) - r.vx) * Math.min(1, dt * (r.air ? 2 : 8));
      // Avión: puede llegar a los bordes de la pantalla, sea cual sea su anchura
      const planeLim = Math.max(PLANE_LIMIT, 30 * Math.tan(THREE.MathUtils.degToRad(30)) * (camera as THREE.PerspectiveCamera).aspect - 3);
      const XL = plane ? planeLim : heli ? HELI_LIMIT : BIKE_LIMIT;
      r.x = Math.max(-XL, Math.min(XL, r.x + r.vx * dt));
      const prevZ = r.z;
      if (plane) {
        // La vista avanza sola; el avión se mueve por la pantalla, también adelante y atrás
        const fw = (keys.forward || tc.forward ? 1 : 0) - (keys.back || tc.back ? 1 : 0);
        r.voz += (fw * 15.6 - r.voz) * Math.min(1, dt * 8);
        r.oz = Math.max(PLANE_OZ[0], Math.min(PLANE_OZ[1], r.oz + r.voz * dt));
        r.cz += r.speed * dt;
        r.z = r.cz + r.oz;
      } else r.z += r.speed * dt;

      // Helicóptero: altura de crucero; con ↑ baja a vuelo raso. Doble toque a un lado: alabeo
      // (el avión usa el mismo doble toque para el tonel)
      if (heli || plane) {
        // Teclado: lo detecta el listener de teclas (abajo); aquí sólo los botones táctiles
        const L = !!tc.left;
        const R = !!tc.right;
        let req = heliTap.req || playerDodge.request;
        heliTap.req = 0;
        playerDodge.request = 0;
        if (L && !r.prevL) {
          if (t - r.tapL < DOUBLE_TAP) req = 1;
          r.tapL = t;
        }
        if (R && !r.prevR) {
          if (t - r.tapR < DOUBLE_TAP) req = -1;
          r.tapR = t;
        }
        r.prevL = L;
        r.prevR = R;
        r.rollCd = Math.max(0, r.rollCd - dt);
        if (req && r.roll <= 0 && r.rollCd <= 0 && rideInfo.phase === "go") {
          r.roll = ROLL_T;
          r.rollDir = req;
          r.rollCd = ROLL_T + ROLL_CD;
          playDodge();
        }
        if (r.roll > 0) {
          // Desplazamiento lateral brusco: arranca muy rápido y frena al final
          const k = r.roll / ROLL_T;
          r.roll -= dt;
          const LIM = plane ? planeLim : HELI_LIMIT;
          r.x = Math.max(-LIM, Math.min(LIM, r.x + r.rollDir * ROLL_SPEED * 2 * k * dt));
        }
      }
      if (plane) r.y += ((rideInfo.phase === "intro" ? 3 : PLANE_Y) - r.y) * Math.min(1, dt * 3);
      if (heli) {
        let low = up;
        if ((window as unknown as { __rideAuto?: boolean }).__rideAuto) low = r.bridges.some((bz) => bz - r.z < 14 && bz - r.z > -3);
        const targetY = rideInfo.phase === "intro" ? 1.5 : low ? HELI_LOW : HELI_HIGH;
        r.y += (targetY - r.y) * Math.min(1, dt * 4.5);
        // Montañas: fuera del pasillo libre se choca
        if (Math.abs(r.x) > heliCorridor(r.z, r.bridges) + 0.6) crash("¡CONTRA LA MONTAÑA!");
        // Puentes: hay que pasar por debajo (comprobando el tramo recorrido en el fotograma)
        for (const bz of r.bridges) if (prevZ <= bz + 1.8 && r.z >= bz - 1.8 && r.y > 1.45) crash("¡CONTRA EL PUENTE!");
        // En vuelo raso, chocar con un tanque
        if (r.y < 1.5) for (const k of r.tanks) if (k.alive && Math.abs(r.x - k.x) < 2.2 && Math.abs(r.z - k.z) < 2.6) crash("¡CATACRAC!");
      }

      // Rampas y vuelo
      r.onRamp = false;
      if (!r.air && !heli && !plane) {
        for (const j of r.jumps) {
          if (Math.abs(r.x - j.x) < RAMP_W / 2 && r.z >= j.z && r.z <= j.z + RAMP_L) {
            r.onRamp = true;
            r.y = ((r.z - j.z) / RAMP_L) * RAMP_H;
          } else if (Math.abs(r.x - j.x) < RAMP_W / 2 && prevZ <= j.z + RAMP_L && r.z > j.z + RAMP_L && r.y > RAMP_H * 0.6) {
            r.air = true;
            r.vy = LAUNCH;
            r.y = RAMP_H;
          }
        }
        if (!r.onRamp && !r.air) r.y = 0;
      }
      if (r.air) {
        r.y += r.vy * dt;
        r.vy -= GRAVITY * dt;
        if (r.y <= 0) {
          r.y = 0;
          r.air = false;
          r.squash = 1;
        }
      }
      r.squash = Math.max(0, r.squash - dt * 4);

      // Patín: el salto solo da para las cadenas de pinchos y los empujones; barricadas y bidones no se saltan
      if (scooter && r.air && r.y < 1.9) {
        const hurt = r.pack.on && r.pack.shoved < 1 ? "¡TE HAN EMPUJADO!" : "¡CATACRAC!";
        for (const b of r.barrels) if (b.alive && Math.abs(r.z - b.z) < 0.9 && Math.abs(r.x - b.x) < 0.95) crash(hurt);
        for (const w of r.walls) if (Math.abs(r.z - w.z) < 0.55) for (const [x0, x1] of w.segs) if (r.x > x0 - 0.45 && r.x < x1 + 0.45) crash(hurt);
      }
      // Choques (en el aire se pasa por encima de todo)
      if (!r.air) {
        for (const j of r.jumps) if (r.z > j.z + GAP_START && r.z < j.z + GAP_END) crash("¡AL AGUA!", false, true);
        const pw = carRide ? CAR_HALF_W : 0;
        const hurt = r.pack.on && r.pack.shoved < 1 ? "¡TE HAN EMPUJADO!" : "¡CATACRAC!";
        for (const b of r.barrels) if (b.alive && Math.abs(r.z - b.z) < 0.9 + pw * 0.8 && Math.abs(r.x - b.x) < 0.95 + pw) crash(hurt);
        for (const w of r.walls)
          if (Math.abs(r.z - w.z) < 0.55 + pw) for (const [x0, x1] of w.segs) if (r.x > x0 - 0.45 - pw && r.x < x1 + 0.45 + pw) crash(hurt);
        for (const p of r.puddles) if (p.on && p.life > 0.15 && (r.x - p.x) ** 2 + (r.z - p.z) ** 2 < 1.5 * 1.5) crash("¡TE HAS QUEMADO!", true);
        for (const c of r.cars) if (Math.abs(r.x - c.x) < 1.5 && Math.abs(r.z - c.z) < 2.3) crash("¡CONTRA LA PATRULLA!");
        for (const c of r.cops) if (c.alive && Math.abs(r.x - c.x) < 0.6 && Math.abs(r.z - c.z) < 0.6) crash("¡DETENIDO!");
      }
      // Cadenas de pinchos: solo pinchan con las ruedas en el suelo (comprobando el tramo
      // recorrido en el fotograma, que a esta velocidad se avanza mucho)
      if (r.y < 0.25)
        for (const sp of r.spikers) {
          if (sp.strip <= 0) continue;
          const sz = sp.z - 1.2;
          if (prevZ <= sz + 0.5 && r.z >= sz - 0.5) {
            const [x0, x1] = stripSpan(sp);
            if (r.x > x0 - 0.25 && r.x < x1 + 0.25) crash("¡PINCHAZO!");
          }
        }

      // Policías de arcén: levantan el brazo (aviso) y tiran la cadena delante de ti
      for (const sp of r.spikers) {
        if (!sp.alive) sp.dieT += dt;
        if (sp.thrown) {
          sp.strip += dt;
          continue;
        }
        if (!sp.alive) continue;
        const ahead = sp.z - r.z;
        if (sp.anim > 0) {
          sp.anim -= dt;
          if (sp.anim <= 0) {
            sp.thrown = true;
            sfxEnemyShot();
          }
        } else if (ahead < 30 && ahead > 12) sp.anim = 0.4;
      }

      // Disparo con autopuntería suave hacia el blanco más cercano por delante
      if ((keys.shoot || tc.shooting) && !cut && t - r.lastShot > 0.16 && rideInfo.phase === "go") {
        r.lastShot = t;
        let dx = 0;
        let dz = 1;
        let best = 1e9;
        const consider = (x: number, z: number) => {
          const ddz = z - r.z;
          const ddx = x - r.x;
          if (ddz < 2 || ddz > 34 || Math.abs(ddx) > ddz * 0.8) return;
          const d = ddz + Math.abs(ddx) * 0.5;
          if (d < best) {
            best = d;
            const l = Math.hypot(ddx, ddz);
            dx = ddx / l;
            dz = ddz / l;
          }
        };
        r.punks.forEach((p) => p.alive && consider(p.x, p.z));
        r.spikers.forEach((p) => p.alive && consider(p.x, p.z));
        r.chasers.forEach((c) => c.on && c.phase !== "dead" && consider(c.x, c.z));
        r.tanks.forEach((k) => k.alive && consider(k.x, k.z));
        if (!plane) r.sams.forEach((k) => k.alive && consider(k.x, k.z)); // en avión, las baterías hay que apuntarlas a mano
        r.missiles.forEach((m) => m.on && consider(m.x, m.z));
        r.ep.forEach((e) => e.on && consider(e.x, e.z));
        r.eb.forEach((e) => e.on && consider(e.x, e.z));
        r.eh.forEach((h) => h.on && consider(h.x, h.z));
        r.barrels.forEach((b) => b.alive && consider(b.x, b.z));
        // Al helicóptero se le apunta casi donde está, no a donde va: si se mueve rápido, falla. Y hacia arriba
        const ch = r.chopper;
        let dy = 0;
        if (ch.phase === "ahead") {
          const before = best;
          const T = (ch.z - r.z) / (46 - r.speed);
          consider(ch.x + ch.vx * T * CHOPPER_LEAD, ch.z + r.speed * T);
          if (best < before) dy = (ch.y + 0.8 - 1.15) / Math.max(0.1, T);
        }
        const s = r.shots.find((q) => !q.on);
        if (plane) {
          // En avión el disparo va recto hacia delante, como en los juegos de aviones
          if (s) Object.assign(s, { on: true, x: r.x, y: r.y + 0.2, z: r.z + 1.4, dx: 0, dz: 1, dy: 0, life: 1.1 });
        } else if (s) Object.assign(s, { on: true, x: r.x + 0.25, y: r.y + 1.15, z: r.z + 1.3, dx, dz, dy, life: 1.1 });
        rideFx.shot++;
        sfxPlayerShot(heli || plane ? "air" : "rapid");
      }

      // Punkis: se asoman, apuntan y lanzan el cóctel por delante de la moto
      for (const p of r.punks) {
        if (!p.alive) {
          p.dieT += dt;
          continue;
        }
        const ahead = p.z - r.z;
        if (p.anim > 0) {
          p.anim -= dt;
          if (p.anim <= 0) {
            const m = r.molos.find((q) => !q.on);
            if (m) {
              const T = 1.05;
              const tz = r.z + r.speed * T + (Math.random() - 0.5) * 2;
              const tx = Math.max(-BIKE_LIMIT, Math.min(BIKE_LIMIT, r.x + r.vx * T * 0.5 + (Math.random() - 0.5) * 2.4));
              Object.assign(m, { on: true, x0: p.x - p.side * 0.4, z0: p.z, x1: tx, z1: tz, t: 0, T });
            }
            p.throws++;
            p.next = t + 1.3;
          }
        } else if (p.throws < 2 && ahead < 30 && ahead > 7 && t > p.next) {
          p.anim = 0.35;
        }
      }

      // Policías: cuando te acercas al río empiezan a disparar desde el otro lado, por turnos.
      // Antes de cada disparo levantan la pistola un momento (aviso) y apuntan a donde estás,
      // sin adelantarse: moviéndote de lado o saltando la rampa se esquivan.
      for (const c of r.cops) {
        if (!c.alive) {
          c.dieT += dt;
          continue;
        }
        c.flashT = Math.max(0, c.flashT - dt);
        const ahead = c.z - r.z;
        // Solo disparan mientras vienes hacia la rampa: la bala se cruza contigo antes de
        // saltar, nunca en el aire ni justo al aterrizar
        const inRange = ahead < 75 && r.z < c.ramp - 9;
        if (c.aim > 0) {
          c.aim -= dt;
          if (c.aim <= 0) {
            const s = r.copShots.find((q) => !q.on);
            if (s && r.z < c.ramp - 6) {
              // Apunta a donde estás ahora (en x) pero al punto donde se cruzarán (en z):
              // si sigues recto te da; si te apartas de lado o saltas, falla
              const tx = r.x + (Math.random() - 0.5) * 1.0;
              const ox = c.x;
              const oz = c.z - 0.6;
              let zm = r.z;
              let dx = 0;
              let dz = -1;
              let m = 1;
              for (let k = 0; k < 3; k++) {
                dx = tx - ox;
                dz = zm - oz;
                m = Math.hypot(dx, dz) || 1;
                const T = (oz - r.z) / (COP_SHOT_SPEED * (-dz / m) + r.speed);
                zm = r.z + r.speed * T;
              }
              Object.assign(s, { on: true, x: ox, z: oz, dx: dx / m, dz: dz / m, life: 5, rel: oz - r.z, ox, oz, h: 0 });
              sfxEnemyShot();
              vfx("muzzle", ox, 1.25, oz, dx / m, dz / m, 0.7);
            }
            c.shots++;
            c.flashT = 0.09;
            c.next = r.t + COP_INTERVAL;
          }
        } else if (inRange && c.shots < COP_MAX_SHOTS) {
          if (c.next < 0) c.next = r.t + 0.35 + c.idx * 0.55; // turnos escalonados
          if (r.t > c.next) c.aim = COP_AIM;
        }
      }
      for (const s of r.copShots) {
        if (!s.on) continue;
        s.life -= dt;
        s.x += s.dx * SHOT_V * dt;
        s.z += s.dz * SHOT_V * dt;
        if (s.life <= 0 || s.z < r.z - 10) {
          s.on = false;
          continue;
        }
        // En el aire (saltando la rampa) las balas pasan por debajo. Se comprueba el tramo
        // recorrido en el fotograma (bala y moto se cruzan muy deprisa)
        const prev = s.rel;
        s.rel = s.z - r.z;
        if ((heli ? r.roll <= 0 : r.y < 1.0) && Math.abs(s.x - r.x) < (carRide ? 1.05 : heli ? 0.8 : 0.55) && Math.min(prev, s.rel) < (carRide ? 2 : 0.8) && Math.max(prev, s.rel) > (carRide ? -2 : -0.8)) {
          s.on = false;
          vfx("hitPlayer", r.x, 1.2, r.z, s.dx, s.dz);
          crash("¡TE HAN DADO!");
        }
      }

      // ---- Avión: cajas de misiles y misiles propios (Z o el botón de granadas) ----
      if (plane) {
        for (const k of r.kits)
          if (!k.taken && rideInfo.phase === "go" && Math.abs(k.x - r.x) < 2.4 && Math.abs(k.z - r.z) < 2.4) {
            k.taken = true;
            rideAmmo.missiles += 3;
            playPowerUpPickup();
            vfx("hitEnemy", k.x, PLANE_Y, k.z);
          }
        const gr = !!tc.throwingGrenade || !!keys.grenade;
        if (gr && !r.grPrev) missileReq.n++;
        r.grPrev = gr;
        if (missileReq.n > 0) {
          missileReq.n = 0;
          const m = r.pm.find((q) => !q.on);
          if (m && rideAmmo.missiles > 0 && rideInfo.phase === "go") {
            rideAmmo.missiles--;
            Object.assign(m, { on: true, x: r.x, z: r.z + 1.6, vx: 0, vz: r.speed + 14, age: 0 });
            sfxPlayerShot("power");
          }
        }
        for (const m of r.pm) {
          if (!m.on) continue;
          m.age += dt;
          // Busca el enemigo más cercano por delante y gira hacia él
          let tx = 0, tz = 0, best = 1e9;
          const look = (x: number, z: number) => {
            const dz = z - m.z;
            if (dz < -2 || dz > 45) return;
            const d = Math.hypot(x - m.x, dz);
            if (d < best) {
              best = d;
              tx = x;
              tz = z;
            }
          };
          r.ep.forEach((e) => e.on && look(e.x, e.z));
          r.eb.forEach((e) => e.on && look(e.x, e.z));
          r.eh.forEach((h) => h.on && look(h.x, h.z));
          r.sams.forEach((k) => k.alive && look(k.x, k.z));
          r.tanks.forEach((k) => k.alive && look(k.x, k.z));
          const sp = 30; // respecto a la vista
          let rvx = m.vx, rvz = m.vz - r.speed;
          const cur = Math.atan2(rvx, rvz);
          let want = cur;
          if (best < 1e9 && m.age > 0.12) want = Math.atan2(tx - m.x, tz - m.z);
          const d = wrapA(want - cur);
          const a = cur + Math.max(-5 * dt, Math.min(5 * dt, d));
          const v = Math.min(sp, Math.hypot(rvx, rvz) + 40 * dt);
          rvx = Math.sin(a) * v;
          rvz = Math.cos(a) * v;
          m.vx = rvx;
          m.vz = rvz + r.speed;
          m.x += m.vx * dt;
          m.z += m.vz * dt;
          if (m.age > 2.6 || Math.abs(m.z - r.cz) > 40) m.on = false;
          const boom = () => {
            m.on = false;
            blast(m.x, PLANE_Y - 0.5, m.z, 1.5);
          };
          for (const e of [...r.ep, ...r.eb])
            if (m.on && e.on && Math.abs(m.x - e.x) < (e.big ? 3.4 : 1.8) && Math.abs(m.z - e.z) < (e.big ? 2.6 : 1.8)) {
              boom();
              e.hp -= e.big ? 8 : 99;
              e.hitT = 0.12;
              if (e.hp <= 0) {
                e.on = false;
                st.addScore(e.big ? 1000 : 150);
                blast(e.x, PLANE_Y - 1, e.z, e.big ? 2 : 1.1);
              }
            }
          for (const h of r.eh)
            if (m.on && h.on && Math.abs(m.x - h.x) < 2.4 && Math.abs(m.z - h.z) < 2.6) {
              boom();
              h.on = false;
              st.addScore(500);
              blast(h.x, PLANE_Y - 1, h.z, 1.6);
            }
          for (const k of r.tanks)
            if (m.on && k.alive && Math.abs(m.x - k.x) < 2.2 && Math.abs(m.z - k.z) < 2.8) {
              boom();
              k.alive = false;
              k.dieT = 0;
              st.addScore(400);
              blast(k.x, 1.0, k.z, 1.7);
            }
          for (const k of r.sams)
            if (m.on && k.alive && Math.abs(m.x - k.x) < 2.2 && Math.abs(m.z - k.z) < 2.8) {
              boom();
              k.alive = false;
              k.dieT = 0;
              st.addScore(300);
              blast(k.x, 1.0, k.z, 1.6);
            }
        }
      }
      // ---- Avión: enemigos que entran por arriba de la pantalla ----
      if (plane) {
        const top = r.cz + 23; // un poco por encima del borde superior de la vista
        const fireAt = (x: number, z: number, lead = true) => {
          const sh = r.es.find((q) => !q.on);
          if (!sh) return;
          // Apunta a donde estará el avión (en coordenadas de la vista, que avanza con él)
          const rx = r.x + (lead ? r.vx * 0.35 : 0) - x;
          const rz = r.z - z;
          const l = Math.hypot(rx, rz) || 1;
          Object.assign(sh, { on: true, x, z, vx: (rx / l) * ESHOT_V, vz: (rz / l) * ESHOT_V, life: 4 });
          sfxEnemyShot();
        };
        for (const ev of r.planeEvents) {
          if (ev.done || top < ev.z) continue;
          ev.done = true;
          if (ev.kind === "eheli") {
            const h = r.eb.some((q) => q.on) ? undefined : r.eh.find((q) => !q.on); // nunca a la vez que un bombardero
            if (h) Object.assign(h, { on: true, x: ev.x, z: top + 4, hz: 9 + Math.random() * 4, t: 0, hp: EH_HP, next: 1.2, burst: 0, hitT: 0, leave: false });
          } else {
            const k = ev.pattern;
            const pool = k === "bomber" ? r.eb : r.ep;
            const n = k === "scissor" ? 2 : 1;
            const sd0 = Math.random() < 0.5 ? -1 : 1;
            for (let i = 0; i < n; i++) {
              const e = pool.find((q) => !q.on);
              if (!e) break;
              const side = k === "scissor" ? (i === 0 ? sd0 : -sd0) : sd0;
              Object.assign(e, { on: true, kind: k, t: 0, ph: 0, hp: k === "bomber" ? EB_HP : EP_HP, hitT: 0, side, acc: 0, next: 0, shots: 0, bank: 0, aux: 0 });
              const clampX = (v: number) => Math.max(-16, Math.min(16, v));
              if (k === "dive") Object.assign(e, { sx: clampX(r.x + (Math.random() - 0.5) * 8), sy: 19, hd: Math.PI, spd: 9, shots: 1, next: 0.7 });
              else if (k === "behind") Object.assign(e, { sx: clampX(r.x + side * (5 + Math.random() * 6)), sy: -17, hd: 0, spd: 10 }); // sube despacio para dar tiempo a verlo
              else if (k === "arc") Object.assign(e, { sx: side * 28, sy: 6 + Math.random() * 7, hd: -side * Math.PI / 2, spd: 13, shots: 2, next: 1.0 });
              else if (k === "loop") Object.assign(e, { sx: clampX(r.x + (Math.random() - 0.5) * 16), sy: 19, hd: Math.PI, spd: 12, shots: 2, next: 0.6, aux: 6 + Math.random() * 4 });
              else if (k === "stalker") Object.assign(e, { sx: clampX((Math.random() - 0.5) * 24), sy: 19, hd: Math.PI, spd: 13 });
              else if (k === "scissor") {
                const sx = side * 22, sy = 19 + (i ? 2.5 : 0);
                Object.assign(e, { sx, sy, hd: Math.atan2(r.x - sx, r.oz + 7 - sy), spd: 15, shots: 1, next: 0.6 + i * 0.3 });
              } else Object.assign(e, { sx: (Math.random() - 0.5) * 16, sy: 23, hd: Math.PI, spd: 4.5, next: 1.5 });
              e.x = e.sx;
              e.z = r.cz + e.sy;
            }
          }
        }
        for (const e of [...r.ep, ...r.eb]) {
          if (!e.on) continue;
          e.t += dt;
          e.hitT = Math.max(0, e.hitT - dt);
          const hd0 = e.hd;
          const px = r.x, py = r.oz; // el jugador en la vista
          const steer = (want: number, rate: number) => {
            const d = wrapA(want - e.hd);
            e.hd = wrapA(e.hd + Math.max(-rate * dt, Math.min(rate * dt, d)));
          };
          // Un avión solo dispara hacia donde apunta el morro: si el jugador no está en un cono
          // por delante, no dispara (devuelve false para reintentar enseguida)
          const fireNose = (spread = 0) => {
            const want = Math.atan2(px - e.sx, py - e.sy);
            const d = wrapA(want - e.hd);
            if (Math.abs(d) > 0.6) return false;
            const a = e.hd + Math.max(-0.22, Math.min(0.22, d)) + spread;
            const sh = r.es.find((q) => !q.on);
            if (!sh) return true;
            const nx = e.sx + Math.sin(e.hd) * (e.big ? 3 : 1.4), ny = e.sy + Math.cos(e.hd) * (e.big ? 3 : 1.4);
            Object.assign(sh, { on: true, x: nx, z: r.cz + ny, vx: Math.sin(a) * ESHOT_V, vz: Math.cos(a) * ESHOT_V, life: 4 });
            return true;
          };
          let posMode = false;
          const inView = e.sy < 15 && e.sy > -10 && e.sy > py + 2;
          switch (e.kind) {
            case "dive": // picado directo hacia ti, acelerando; se aparta en el último momento
              if (e.ph === 0) {
                steer(Math.atan2(px - e.sx, py - e.sy), 1.0);
                e.spd = Math.min(20, e.spd + 7 * dt);
                if (Math.hypot(px - e.sx, py - e.sy) < 7 || e.sy < py + 3.5) {
                  e.ph = 1;
                  e.side = Math.sign(e.sx - px) || e.side;
                }
              } else steer(e.side * Math.PI * 0.6, 3.6);
              break;
            case "behind": // te adelanta desde abajo, da media vuelta arriba y baja disparando
              if (e.ph === 0) {
                if (e.sy > 10) e.ph = 1;
              } else if (e.ph === 1) {
                e.hd = wrapA(e.hd + e.side * 3.0 * dt);
                e.acc += 3.0 * dt;
                e.spd += (11 - e.spd) * Math.min(1, dt * 2);
                if (e.acc >= Math.PI) {
                  e.ph = 2;
                  e.shots = 6;
                  e.next = e.t + 0.15;
                }
              } else {
                if (e.sy > py + 4) steer(Math.atan2(px - e.sx, py - e.sy), 0.6); // tras pasarte sigue recto
                if (e.shots > 0 && e.t > e.next && inView && fireNose()) {
                  sfxEnemyShot();
                  e.shots--;
                  e.next = e.t + (e.shots === 3 ? 1.2 : 0.22); // dos ráfagas de tres
                }
              }
              break;
            case "arc": // entra por un lado y cruza en una curva amplia hacia abajo
              e.hd = wrapA(e.hd - e.side * 0.45 * dt);
              break;
            case "loop": // entra por arriba y da un rizo completo en mitad de la pantalla
              if (e.ph === 0 && e.sy < e.aux) e.ph = 1;
              else if (e.ph === 1) {
                e.hd = wrapA(e.hd + e.side * 2.6 * dt);
                e.acc += 2.6 * dt;
                if (e.acc >= Math.PI * 2) {
                  e.ph = 2;
                  e.hd = Math.PI;
                }
              }
              break;
            case "stalker": // se coloca encima de ti, te sigue disparando ráfagas y se va
              if (e.ph === 0 && e.sy < 11) {
                e.ph = 1;
                e.acc = e.t; // cuándo empezó a acosarte
                e.next = e.t + 0.6;
              }
              if (e.ph === 1) {
                posMode = true;
                const ox = e.sx;
                e.sx += (Math.max(-18, Math.min(18, px)) - e.sx) * Math.min(1, dt * 1.3);
                e.sy += (10 + Math.sin(e.t * 1.3) - e.sy) * Math.min(1, dt * 2);
                const vx = (e.sx - ox) / Math.max(dt, 1e-3);
                e.hd = Math.PI - Math.max(-0.5, Math.min(0.5, vx * 0.05));
                e.bank += (Math.max(-0.8, Math.min(0.8, -vx * 0.08)) - e.bank) * Math.min(1, dt * 6);
                if (e.t > e.next && inView && fireNose()) {
                  sfxEnemyShot();
                  e.aux++;
                  e.next = e.t + (e.aux % 3 === 0 ? 1.4 : 0.2);
                }
                if (e.aux >= 9 || e.t - e.acc > 6) {
                  e.ph = 2;
                  e.spd = 12;
                  e.side = e.sx > 0 ? 1 : -1;
                }
              } else if (e.ph === 2) {
                steer(e.side * Math.PI * 0.15, 2.2);
                e.spd = Math.min(18, e.spd + 6 * dt);
              }
              break;
            case "scissor": // dos aviones desde las esquinas que se cruzan en X delante de ti
              e.hd = wrapA(e.hd + e.side * 0.12 * dt);
              break;
            case "bomber": // bombardero grande y lento que dispara en abanico
              e.hd = Math.PI + Math.sin(e.t * 0.5) * 0.15;
              if (e.t > e.next && inView && fireNose(0)) {
                fireNose(-0.3);
                fireNose(0.3);
                sfxEnemyShot();
                e.next = e.t + 1.8;
              }
              break;
          }
          if (!posMode) {
            e.sx += Math.sin(e.hd) * e.spd * dt;
            e.sy += Math.cos(e.hd) * e.spd * dt;
            const turn = wrapA(e.hd - hd0) / Math.max(dt, 1e-3);
            e.bank += (Math.max(-0.9, Math.min(0.9, -turn * 0.35)) - e.bank) * Math.min(1, dt * 6);
          }
          // Disparo sencillo de los que lo tienen programado (no "behind", que dispara por su cuenta)
          if (e.kind !== "behind" && e.kind !== "stalker" && e.kind !== "bomber" && e.shots > 0 && e.t > e.next && inView && fireNose()) {
            sfxEnemyShot();
            e.shots--;
            e.next = e.t + 1.2;
          }
          e.x = e.sx;
          e.z = r.cz + e.sy;
          const cr = e.big ? 3.0 : 1.45;
          if (r.roll <= 0 && Math.abs(e.x - r.x) < cr && Math.abs(e.z - r.z) < cr) {
            if (!e.big) e.on = false;
            blast(r.x, PLANE_Y, r.z, 1.2);
            crash("¡CHOQUE EN EL AIRE!");
          }
          if (e.t > 1.2 && (e.sy < -20 || e.sy > 28 || Math.abs(e.sx) > 34)) e.on = false;
        }
        for (const h of r.eh) {
          if (!h.on) continue;
          h.t += dt;
          h.hitT = Math.max(0, h.hitT - dt);
          if (h.t > 8) h.leave = true;
          // Entra, se queda en lo alto de la pantalla moviéndose de lado y luego se va
          const want = h.leave ? r.cz + 40 : r.cz + h.hz;
          h.z += (want - h.z) * Math.min(1, dt * (h.leave ? 0.8 : 1.6));
          h.x += (Math.sin(h.t * 0.7) * 10 - h.x) * Math.min(1, dt * 0.8);
          if (!h.leave && h.t > h.next && h.z - r.z > 4) {
            fireAt(h.x, h.z - 1.5, false);
            h.burst++;
            h.next = h.t + (h.burst % 3 === 0 ? 1.8 : 0.2);
          }
          if (h.leave && h.z > r.cz + 34) h.on = false;
        }
        // Baterías antiaéreas: con el avión encima, lanzan misiles que suben y te persiguen
        for (const b of r.sams) {
          b.hitT = Math.max(0, b.hitT - dt);
          if (!b.alive) {
            b.dieT += dt;
            continue;
          }
          const rel = b.z - r.cz;
          if (b.aim > 0) {
            b.aim -= dt;
            if (b.aim <= 0) {
              const m = r.missiles.find((q) => !q.on);
              if (m) {
                Object.assign(m, { on: true, x: b.x, y: 0.8, z: b.z, vx: 0, vy: 0, vz: 0, age: 0, rel: 0 });
                sfxEnemyShot();
                vfx("muzzle", b.x, 1.6, b.z, 0, 1, 1.2);
              }
              b.fired++;
              b.next = r.t + 2.8;
            }
          } else if (b.fired < 2 && rel > -6 && rel < 24) {
            if (b.next < 0) b.next = r.t + 0.2 + Math.random() * 0.5;
            if (r.t > b.next) b.aim = 0.55;
          }
        }
        for (const m of r.missiles) {
          if (!m.on) continue;
          m.age += dt;
          // Sube hasta la altura del avión y le sigue un momento (el tonel le despista)
          m.y += (PLANE_Y - m.y) * Math.min(1, dt * 2.2);
          if (m.age < 1.4 && r.roll <= 0) {
            const dx = r.x - m.x;
            const dz = r.z - m.z;
            const l = Math.hypot(dx, dz) || 1;
            m.vx += ((dx / l) * 12 - m.vx) * Math.min(1, dt * 2.2);
            m.vz += ((dz / l) * 12 - m.vz) * Math.min(1, dt * 2.2);
          }
          const px = m.x;
          const pz = m.z;
          m.x += m.vx * dt;
          m.z += (m.vz + r.speed) * dt;
          const sx = m.x - px;
          const sz = m.z - pz;
          const L2 = sx * sx + sz * sz || 1;
          const kk = Math.max(0, Math.min(1, ((r.x - px) * sx + (r.z - pz) * sz) / L2));
          if (m.age > 6 || m.z < r.cz - 22) {
            m.on = false;
            continue;
          }
          if (r.roll <= 0 && m.y > PLANE_Y - 1.6 && Math.hypot(r.x - (px + sx * kk), r.z - (pz + sz * kk)) < 1.0) {
            m.on = false;
            blast(m.x, m.y, m.z, 0.9);
            crash("¡MISIL!");
          }
        }
        // Tanques parados en la carretera: si te pones en la línea de su cañón, avisan con un
        // fogonazo y disparan un obús recto hacia abajo de la pantalla
        for (const k of r.tanks) {
          k.hitT = Math.max(0, k.hitT - dt);
          if (!k.alive) {
            k.dieT += dt;
            continue;
          }
          const rel = k.z - r.cz;
          const onScreen = rel < 15 && rel > -8;
          const fire = (dx: number, dz: number) => {
            const sh = r.ts.find((q) => !q.on);
            if (!sh) return;
            const l = Math.hypot(dx, dz) || 1;
            const ux = dx / l, uz = dz / l;
            const bx = k.x + ux * 4.4, bz = k.z + uz * 4.4; // boca del cañón
            Object.assign(sh, { on: true, x: bx, z: bz, vx: ux * ESHOT_V, vz: uz * ESHOT_V, life: 4 });
            sfxEnemyShot();
            vfx("muzzle", bx, 2.0, bz, ux, uz, 1.4);
          };
          const ph = k.tph ?? 0;
          if (ph === 0) {
            // Nada más asomar por arriba: dos obuses casi seguidos, recto hacia abajo
            if (onScreen) {
              k.tph = 1;
              k.burst = 2;
              k.aim = 0.15;
              k.tur = 0;
            }
          } else if (ph === 1) {
            k.aim -= dt;
            if (k.aim <= 0) {
              fire(0, -1);
              k.burst = (k.burst ?? 1) - 1;
              if (k.burst > 0) k.aim = 0.32;
              else {
                k.tph = 2;
                k.tt = 0;
              }
            }
          } else if (ph === 2) {
            // Te sigue por la carretera mientras gira la torreta hacia ti; luego un disparo
            k.tt = (k.tt ?? 0) + dt;
            k.z += r.speed * 0.85 * dt;
            k.x += Math.max(-3 * dt, Math.min(3 * dt, r.x - k.x));
            k.x = Math.max(-5, Math.min(5, k.x));
            const want = Math.atan2(-(r.x - k.x), -(r.z - k.z));
            k.tur = (k.tur ?? 0) + wrapA(want - (k.tur ?? 0)) * Math.min(1, dt * 2.5);
            if (k.tt > 1.6) {
              // El cañón apunta según la torreta (dirección -z girada)
              fire(-Math.sin(k.tur), -Math.cos(k.tur));
              k.tph = 3;
            }
          }
          // ph 3: se queda parado en la carretera
        }
        for (const sh of r.ts) {
          if (!sh.on) continue;
          sh.life -= dt;
          const px0 = sh.x, pz = sh.z;
          sh.x += sh.vx * dt;
          sh.z += (sh.vz + r.speed) * dt;
          if (sh.life <= 0 || sh.z < r.cz - 22 || sh.z > r.cz + 30) {
            sh.on = false;
            continue;
          }
          const ax = sh.x - px0, az = sh.z - pz;
          const L2 = ax * ax + az * az || 1;
          const kk = Math.max(0, Math.min(1, ((r.x - px0) * ax + (r.z - pz) * az) / L2));
          if (r.roll <= 0 && Math.hypot(r.x - (px0 + ax * kk), r.z - (pz + az * kk)) < 0.9) {
            sh.on = false;
            vfx("hitPlayer", r.x, PLANE_Y, r.z, 0, -1);
            crash("¡TE HA DADO UN OBÚS!");
          }
        }
        for (const sh of r.es) {
          if (!sh.on) continue;
          sh.life -= dt;
          const px = sh.x;
          const pz = sh.z;
          sh.x += sh.vx * dt;
          sh.z += (sh.vz + r.speed) * dt;
          if (sh.life <= 0 || sh.z < r.cz - 22) {
            sh.on = false;
            continue;
          }
          const sx = sh.x - px;
          const sz = sh.z - pz;
          const L2 = sx * sx + sz * sz || 1;
          const kk = Math.max(0, Math.min(1, ((r.x - px) * sx + (r.z - pz) * sz) / L2));
          if (r.roll <= 0 && Math.hypot(r.x - (px + sx * kk), r.z - (pz + sz * kk)) < 0.75) {
            sh.on = false;
            vfx("hitPlayer", r.x, PLANE_Y, r.z, sh.vx, sh.vz);
            crash("¡TE HAN DADO!");
          }
        }
      }

      // Tanques: giran la torreta hacia el helicóptero, avisan y disparan un obús
      if (heli) {
        for (const k of r.tanks) {
          k.hitT = Math.max(0, k.hitT - dt);
          if (!k.alive) {
            k.dieT += dt;
            continue;
          }
          const ahead = k.z - r.z;
          if (k.aim > 0) {
            k.aim -= dt;
            if (k.aim <= 0) {
              const s = r.copShots.find((q) => !q.on);
              // Sólo dispara si el helicóptero está delante de él, nunca de lado al pasarle
              if (s && ahead > 10 && Math.abs(k.x - r.x) < ahead * 0.6) {
                const ox = k.x;
                const oz = k.z - 2.4;
                let zm = r.z;
                let dx = 0;
                let dz = -1;
                let m = 1;
                const tx = r.x + (Math.random() - 0.5) * 0.8;
                for (let q = 0; q < 3; q++) {
                  dx = tx - ox;
                  dz = zm - oz;
                  m = Math.hypot(dx, dz) || 1;
                  const T = (oz - r.z) / (SHOT_V * (-dz / m) + r.speed);
                  zm = r.z + r.speed * T;
                }
                Object.assign(s, { on: true, x: ox, z: oz, dx: dx / m, dz: dz / m, life: 5, rel: oz - r.z, ox, oz, h: 0 });
                sfxEnemyShot();
                vfx("muzzle", ox, 2.0, oz, dx / m, dz / m, 1.2);
              }
              k.next = r.t + 0.85 + Math.random() * 0.35;
            }
          } else if (ahead > 14 && ahead < 64 && Math.abs(k.x - r.x) < ahead * 0.6) {
            if (k.next < 0) k.next = r.t + 0.05 + Math.random() * 0.3;
            if (r.t > k.next) k.aim = 0.45;
          }
        }
        // Baterías: lanzan misiles que siguen un momento al helicóptero
        for (const b of r.sams) {
          b.hitT = Math.max(0, b.hitT - dt);
          if (!b.alive) {
            b.dieT += dt;
            continue;
          }
          const ahead = b.z - r.z;
          if (b.aim > 0) {
            b.aim -= dt;
            if (b.aim <= 0) {
              const m = r.missiles.find((q) => !q.on);
              if (m) {
                const dx = r.x - b.x;
                const dz = r.z + r.speed * 1.2 - b.z;
                const l = Math.hypot(dx, dz) || 1;
                Object.assign(m, { on: true, x: b.x - b.side * 0.4, y: 2.8, z: b.z - 1.2, vx: (dx / l) * MISSILE_SPEED, vy: 0, vz: (dz / l) * MISSILE_SPEED, age: 0, rel: b.z - r.z });
                sfxEnemyShot();
                vfx("muzzle", b.x, 2.8, b.z - 1.2, dx / l, dz / l, 1.4);
              }
              b.fired++;
              b.next = r.t + 2.8;
            }
          } else if (b.fired < 2 && ahead > 16 && ahead < 60) {
            if (b.next < 0) b.next = r.t + 0.3 + Math.random() * 1.0;
            if (r.t > b.next) b.aim = 0.6;
          }
        }
        for (const m of r.missiles) {
          if (!m.on) continue;
          m.age += dt;
          // Guiado el primer segundo; luego sigue recto (con el alabeo se le despista)
          if (m.age < 1.0 && r.roll <= 0) {
            const dx = r.x - m.x;
            const dz = r.z - m.z;
            const want = Math.atan2(dx, dz);
            let cur = Math.atan2(m.vx, m.vz);
            let d = want - cur;
            while (d > Math.PI) d -= Math.PI * 2;
            while (d < -Math.PI) d += Math.PI * 2;
            cur += Math.max(-1.1 * dt, Math.min(1.1 * dt, d));
            m.vx = Math.sin(cur) * MISSILE_SPEED;
            m.vz = Math.cos(cur) * MISSILE_SPEED;
          }
          m.y += ((r.y + 1.0) - m.y) * Math.min(1, dt * 2);
          m.x += m.vx * dt;
          m.z += m.vz * dt;
          if (m.age > 5 || m.z < r.z - 12) {
            m.on = false;
            continue;
          }
          const prev = m.rel;
          m.rel = m.z - r.z;
          if (r.roll <= 0 && Math.abs(m.x - r.x) < 0.85 && Math.min(prev, m.rel) < 1.6 && Math.max(prev, m.rel) > -1.6) {
            m.on = false;
            blast(m.x, m.y, m.z, 0.9);
            crash("¡MISIL!");
          }
        }
      }

      // Patrullas de persecución (transición en coche)
      if (chase) {
        // Las patrullas salen cuando ya has dejado atrás una barricada o un río (y una al empezar),
        // para que nazcan pasado el obstáculo y no se estrellen contra él nada más salir
        // Se decide SIREN_LEAD segundos antes, mirando dónde estarás entonces: primero suena la
        // sirena y al acabar la cuenta sale la patrulla (una vez anunciada, sale siempre)
        const lead = r.speed * SIREN_LEAD;
        const zs = r.z + lead;
        const prevZs = prevZ + lead;
        for (const w of r.walls) if (prevZs < w.z + CHASE_CLEAR && zs >= w.z + CHASE_CLEAR) r.chasePending = true;
        for (const q of r.jumps) if (prevZs < q.z + GAP_END + CHASE_CLEAR && zs >= q.z + GAP_END + CHASE_CLEAR) r.chasePending = true;
        if (r.sirenT < 0 && r.chasePending && r.t > 2 - SIREN_LEAD && zs < RIDE_LENGTH - 70 && rideInfo.phase === "go") {
          const nextObs = Math.min(...r.walls.filter((w) => w.z > zs).map((w) => w.z - zs), ...r.jumps.filter((q) => q.z > zs).map((q) => q.z - zs), 1e9);
          const alive = r.chasers.filter((c) => c.on && c.phase !== "dead").length;
          if (nextObs < 60) r.chasePending = false; // ya no da tiempo: espera a la siguiente
          else if (alive < 2 && r.chasers.some((c) => !c.on)) {
            r.chasePending = false;
            r.sirenT = SIREN_LEAD;
            r.sirenNext = startSiren();
          }
        }
        if (r.sirenT >= 0 && rideInfo.phase === "go") {
          r.sirenT -= dt;
          r.sirenNext?.set(0.16 + 0.14 * (1 - Math.max(0, r.sirenT) / SIREN_LEAD), 0, 1.04);
          const k = r.sirenT < 0 ? r.chasers.findIndex((c) => !c.on) : -1;
          if (k >= 0) {
            const lane = r.x > 0 ? -3.5 - Math.random() * 2.5 : 3.5 + Math.random() * 2.5; // adelanta por el otro lado
            Object.assign(r.chasers[k], { on: true, x: lane, z: r.z - CHASE_BACK, vx: 0, hp: CHASE_HP, phase: "overtake", speed: r.speed + 9, next: 0, aim: 0, dieT: 0, lane, hitT: 0, plan: null, planJ: 0, y: 0, vy: 0, air: false, skid: 0 });
            r.sirens[k]?.stop();
            r.sirens[k] = r.sirenNext;
            r.sirenNext = null;
            r.spawnLog.push(Math.round(r.z));
          }
        }
        // Sirenas: más fuertes cuando pasan a tu lado, por el altavoz de su lado; delante bajan
        // para no tapar la música, y si revientas la patrulla se desinflan
        r.chasers.forEach((c, k) => {
          const s = r.sirens[k];
          if (!s) return;
          if (!c.on || c.phase === "dead" || rideInfo.remain < 1) {
            s.stop(c.on && c.phase === "dead");
            r.sirens[k] = null;
            return;
          }
          const d = Math.hypot(c.x - r.x, c.z - r.z);
          s.set(0.14 + 0.36 / (1 + (d / 7) ** 2), (c.x - r.x) / 14, c.z < r.z ? 1.04 : 0.98);
        });
        for (const c of r.chasers) {
          if (!c.on) continue;
          c.hitT = Math.max(0, c.hitT - dt);
          if (c.phase === "dead") {
            // Ardiendo, frena hasta quedarse cruzado en la calzada (hay que esquivarlo)
            c.dieT += dt;
            c.speed = Math.max(0, c.speed - 22 * dt);
            c.z += c.speed * dt;
            // Si arde cerca de una rampa o de una barricada, el golpe lo saca hacia un lado
            {
              const jr = r.jumps.find((q) => q.z - c.z < 22 && q.z + GAP_START > c.z);
              const wl = r.walls.find((w) => w.z - c.z < 16 && w.z > c.z - 1);
              let tx: number | null = null;
              if (jr && Math.abs(c.x - jr.x) < RAMP_W / 2 + 2.2) tx = Math.max(-7, Math.min(7, jr.x + (c.x >= jr.x ? 1 : -1) * (RAMP_W / 2 + 3)));
              else if (wl && wl.segs.length) {
                const seg = wl.segs.reduce((a, b) => (Math.abs((b[0] + b[1]) / 2 - c.x) < Math.abs((a[0] + a[1]) / 2 - c.x) ? b : a));
                if (c.x < seg[0] || c.x > seg[1]) tx = (seg[0] + seg[1]) / 2;
              }
              if (tx !== null && c.dieT < 1.6) c.x += (tx - c.x) * Math.min(1, dt * 2.5);
            }
            for (const j of r.jumps) if (c.z > j.z + GAP_START - 3 && c.z < j.z + GAP_START) c.z = Math.min(c.z, j.z + GAP_START - 3);
            if (c.z < r.z - 16) c.on = false;
            continue;
          }
          if (c.phase === "stopped") {
            // Derrapó y se quedó parada en la orilla
            if (c.z < r.z - 16) c.on = false;
            if (!r.air && Math.abs(r.x - c.x) < 1.0 + CAR_HALF_W && Math.abs(r.z - c.z) < 4.3) crash("¡CONTRA LA PATRULLA!");
            continue;
          }
          const z0 = c.z;
          // ¿Viene un río? Decide: saltar por la rampa o frenar derrapando antes del agua
          const j = r.jumps.find((q) => q.z + GAP_END > c.z && q.z - c.z < 26);
          if (j && (c.plan === null || c.planJ !== j.z) && c.z < j.z) {
            // Solo salta si va bien por delante; si no, se aparta y frena para no tapar la rampa
            c.plan = c.z > r.z + 12 && Math.random() < 0.5 ? "jump" : "skid";
            c.planJ = j.z;
          }
          if (j && c.plan === "jump" && c.z < j.z + RAMP_L) {
            c.lane = j.x;
            // Si no llega alineada con la rampa, mejor frenar
            if (!c.air && c.z > j.z - 3 && Math.abs(c.x - j.x) > RAMP_W / 2 - 0.4) c.plan = "skid";
          }
          // La que frena se aparta de la rampa para no taparla
          if (j && c.plan === "skid") c.lane = Math.max(-7, Math.min(7, j.x + (j.x > 0 ? -6.5 : 6.5)));
          if (j && c.plan === "skid" && !c.air && c.z > j.z - 12 && c.z < j.z + GAP_START) {
            // Frenazo con derrape: cruza el morro y se para antes del agua
            c.skid = Math.min(1, c.skid + dt * 1.6);
            const stopAt = j.z + GAP_START - 2.6;
            const dist = Math.max(0.01, stopAt - c.z);
            c.speed = Math.min(c.speed, Math.sqrt(2 * 30 * dist));
            c.z += c.speed * dt;
            if (dist < 0.3 || c.speed < 0.5) {
              c.z = Math.min(c.z, stopAt);
              c.phase = "stopped";
              c.speed = 0;
            }
            c.x += c.vx * dt;
            continue;
          }
          if (c.phase === "overtake") {
            c.z += c.speed * dt;
            if (c.z > r.z + 15) {
              c.phase = "ahead";
              c.next = r.t + 0.8;
            }
          } else {
            // Delante: mantiene la distancia, zigzaguea y dispara hacia atrás
            const want = r.z + 16 + Math.sin(r.t * 0.7 + c.lane) * 3;
            c.speed = r.speed + (want - c.z) * 1.5;
            c.z += c.speed * dt;
            c.lane = Math.max(-6, Math.min(6, c.lane + Math.sin(r.t * 0.9 + c.hp) * dt * 2.5));
            if (c.aim > 0) {
              c.aim -= dt;
              if (c.aim <= 0) {
                const sh = r.copShots.find((q) => !q.on);
                if (sh) {
                  const ox = c.x;
                  const oz = c.z - 2.4;
                  const dx0 = r.x - ox;
                  const dz0 = r.z - oz;
                  const m = Math.hypot(dx0, dz0) || 1;
                  Object.assign(sh, { on: true, x: ox, z: oz, dx: dx0 / m, dz: dz0 / m, life: 4, rel: oz - r.z, ox, oz, h: 0 });
                  sfxEnemyShot();
                  vfx("muzzle", ox, 1.3, oz, dx0 / m, dz0 / m, 0.8);
                }
                c.next = r.t + 1.5 + Math.random() * 0.7;
              }
            } else if (r.t > c.next) c.aim = CHASE_AIM;
          }
          // Barricada delante: busca el hueco más cercano y se mete por él
          const wall = r.walls.find((w) => w.z > c.z - 0.5 && w.z - c.z < 24);
          if (wall && !c.air) {
            const gaps: number[] = [];
            if (wall.segs.length && wall.segs[0][0] > -ROAD_HALF + 2) gaps.push((-ROAD_HALF + wall.segs[0][0]) / 2);
            for (let k = 1; k < wall.segs.length; k++) gaps.push((wall.segs[k - 1][1] + wall.segs[k][0]) / 2);
            const last = wall.segs[wall.segs.length - 1];
            if (last && last[1] < ROAD_HALF - 2) gaps.push((last[1] + ROAD_HALF) / 2);
            // Deja libre el hueco del jugador: va por el que más lejos le quede de él
            if (gaps.length) c.lane = gaps.reduce((a, b) => (Math.abs(b - r.x) > Math.abs(a - r.x) ? b : a));
          }
          c.vx += (c.lane - c.x) * dt * (wall ? 5 : j && c.plan === "jump" ? 9 : 2); // hacia la rampa gira con más decisión
          if (j && c.plan === "jump") c.vx *= Math.pow(0.05, dt);
          c.vx *= Math.pow(0.2, dt);
          c.x += c.vx * dt;
          // Si al llegar a la barricada no ha podido meterse por el hueco, se estrella contra ella
          if (wall && !c.air && z0 < wall.z && c.z >= wall.z - 2.2 && wall.segs.some(([a, b]) => c.x > a - 0.95 && c.x < b + 0.95)) {
            c.z = wall.z - 2.3;
            {
              const seg = wall.segs.find(([a, b]) => c.x > a - 0.95 && c.x < b + 0.95)!;
              c.x = Math.max(seg[0] + 0.6, Math.min(seg[1] - 0.6, c.x));
            }
            c.phase = "dead";
            c.dieT = 0;
            c.speed = 0;
            blast(c.x, 0.9, c.z + 1.6, 1.4);
            continue;
          }
          // Los bidones en llamas revientan al embestirlos
          for (const b of r.barrels) if (b.alive && Math.abs(b.z - c.z) < 2.3 && Math.abs(b.x - c.x) < 1.4) {
            b.alive = false;
            blast(b.x, 0.8, b.z, 0.9);
          }
          // Salto por la rampa del río
          if (!c.air && j && c.plan === "jump") {
            if (Math.abs(c.x - j.x) < RAMP_W / 2 && c.z >= j.z && c.z <= j.z + RAMP_L) c.y = ((c.z - j.z) / RAMP_L) * RAMP_H;
            else if (c.z > j.z + RAMP_L && c.y > RAMP_H * 0.5) {
              c.air = true;
              c.vy = LAUNCH;
            } else c.y = 0;
          }
          if (c.air) {
            c.y += c.vy * dt;
            c.vy -= GRAVITY * dt;
            if (c.y <= 0) {
              c.y = 0;
              c.air = false;
            }
          }
          // Choque con la patrulla (viva o ardiendo)
          if (!r.air && !c.air && Math.abs(r.x - c.x) < 1.0 + (carRide ? CAR_HALF_W : 0.3) && Math.abs(r.z - c.z) < 2.3 + (carRide ? 2 : 0.5)) crash("¡CONTRA LA PATRULLA!");
        }
        for (const c of r.chasers) if (c.on && c.phase === "dead" && !r.air && Math.abs(r.x - c.x) < 1.0 + CAR_HALF_W && Math.abs(r.z - c.z) < 4.3) crash("¡CATACRAC!");
      }

      if (chopper) stepChopper(dt);

      // Cócteles en vuelo
      for (const m of r.molos) {
        if (!m.on) continue;
        m.t += dt;
        if (m.t >= m.T) {
          m.on = false;
          const pd = r.puddles.find((q) => !q.on) ?? r.puddles[0];
          Object.assign(pd, { on: true, x: m.x1, z: m.z1, life: 0 });
          blast(m.x1, 0.3, m.z1, 0.55);
          // Impacto directo: el cóctel revienta encima y sales ardiendo
          if (rideInfo.phase === "go" && r.y < 1.2 && (r.x - m.x1) ** 2 + (r.z - m.z1) ** 2 < 1.4 * 1.4) crash("¡TE HAS QUEMADO!", true);
        }
      }
      for (const pd of r.puddles) {
        if (!pd.on) continue;
        pd.life += dt;
        if (pd.life > 3.4 || pd.z < r.z - 14) pd.on = false;
      }

      // Balas
      for (const s of r.shots) {
        if (!s.on) continue;
        s.life -= dt;
        s.x += s.dx * 46 * dt;
        s.z += s.dz * 46 * dt;
        s.y += (s.dy ?? 0) * dt;
        if (s.life <= 0) {
          s.on = false;
          continue;
        }
        for (const p of r.punks) {
          if (p.alive && (s.x - p.x) ** 2 + (s.z - p.z) ** 2 < 1.3 * 1.3) {
            p.alive = false;
            s.on = false;
            st.addScore(200);
            blast(p.x, 1.2, p.z, 0.5);
          }
        }
        for (const c of r.cops) {
          if (s.on && c.alive && (s.x - c.x) ** 2 + (s.z - c.z) ** 2 < 1.0 * 1.0) {
            c.alive = false;
            s.on = false;
            st.addScore(250);
            vfx("hitEnemy", c.x, 1.2, c.z);
          }
        }
        for (const e of [...r.ep, ...r.eb])
          if (s.on && e.on && Math.abs(s.x - e.x) < (e.big ? 3.4 : 1.35) && Math.abs(s.z - e.z) < (e.big ? 2.4 : 1.25)) {
            s.on = false;
            e.hp--;
            e.hitT = 0.1;
            vfx("hitEnemy", s.x, PLANE_Y, s.z);
            playHit();
            if (e.hp <= 0) {
              e.on = false;
              st.addScore(e.big ? 1000 : 150);
              blast(e.x, PLANE_Y - 1, e.z, e.big ? 2 : 1.1);
            }
          }
        for (const h of r.eh)
          if (s.on && h.on && Math.abs(s.x - h.x) < 2.0 && Math.abs(s.z - h.z) < 2.4) {
            s.on = false;
            h.hp--;
            h.hitT = 0.1;
            vfx("hitEnemy", s.x, PLANE_Y, s.z);
            playHit();
            if (h.hp <= 0) {
              h.on = false;
              st.addScore(500);
              blast(h.x, PLANE_Y - 1, h.z, 1.6);
            }
          }
        for (const k of r.tanks)
          if (s.on && k.alive && Math.abs(s.x - k.x) < 1.6 && Math.abs(s.z - k.z) < 2.4) {
            s.on = false;
            k.hp--;
            k.hitT = 0.12;
            vfx("hitEnemy", s.x, 1.4, s.z);
            playHit();
            if (k.hp <= 0) {
              k.alive = false;
              k.dieT = 0;
              st.addScore(400);
              blast(k.x, 1.0, k.z, 1.7);
            }
          }
        for (const k of r.sams)
          if (s.on && k.alive && Math.abs(s.x - k.x) < 1.6 && Math.abs(s.z - k.z) < 2.6) {
            s.on = false;
            k.hp--;
            k.hitT = 0.12;
            vfx("hitEnemy", s.x, 1.4, s.z);
            playHit();
            if (k.hp <= 0) {
              k.alive = false;
              k.dieT = 0;
              st.addScore(300);
              blast(k.x, 1.0, k.z, 1.6);
            }
          }
        for (const m of r.missiles)
          if (s.on && m.on && Math.abs(s.x - m.x) < 0.9 && Math.abs(s.z - m.z) < 1.4) {
            s.on = false;
            m.on = false;
            st.addScore(100);
            blast(m.x, m.y, m.z, 0.8);
          }
        for (const c of r.chasers) {
          if (s.on && c.on && c.phase !== "dead" && Math.abs(s.x - c.x) < 1.2 && Math.abs(s.z - c.z) < 2.3) {
            s.on = false;
            c.hp--;
            c.hitT = 0.12;
            vfx("hitEnemy", s.x, 1.1, s.z);
            playHit();
            if (c.hp <= 0) {
              c.phase = "dead";
              c.dieT = 0;
              st.addScore(500);
              blast(c.x, 0.9, c.z, 1.6);
            }
          }
        }
        const ch = r.chopper;
        if (s.on && ch.phase === "ahead" && Math.abs(s.x - ch.x) < 2.2 && Math.abs(s.z - ch.z) < 2.6) {
          s.on = false;
          ch.hp--;
          ch.hitT = 0.12;
          if (ch.hp % CHOPPER_JINK === 0 && ch.jink <= 0) Object.assign(ch, { jink: 1.05, side: -ch.side, stay: 0 });
          vfx("hitEnemy", s.x, ch.y + 0.8, s.z);
          playHit();
          if (ch.hp <= 0) {
            Object.assign(ch, { phase: "fall", t: 0, vy: 2.2, smoke: 0, side: ch.x >= 0 ? 1 : -1 });
            st.addScore(1000);
            blast(ch.x, ch.y, ch.z, 1.4);
            r.sirens[0]?.stop(true);
            r.sirens[0] = null;
          }
        }
        for (const c of r.spikers) {
          if (s.on && c.alive && (s.x - c.x) ** 2 + (s.z - c.z) ** 2 < 1.3 * 1.3) {
            c.alive = false;
            s.on = false;
            st.addScore(250);
            vfx("hitEnemy", c.x, 1.2, c.z);
          }
        }
        for (const c of r.cars) if (s.on && Math.abs(s.x - c.x) < 1.2 && Math.abs(s.z - c.z) < 2.2) s.on = false;
        for (const b of r.barrels) {
          if (s.on && b.alive && (s.x - b.x) ** 2 + (s.z - b.z) ** 2 < 0.8 * 0.8) {
            b.alive = false;
            s.on = false;
            st.addScore(100);
            blast(b.x, 0.8, b.z, 0.9);
          }
        }
        for (const w of r.walls) if (s.on && Math.abs(s.z - w.z) < 0.5 && w.segs.some(([x0, x1]) => s.x > x0 && s.x < x1)) s.on = false;
      }

      rideInfo.progress = Math.min(1, r.z / RIDE_LENGTH);
      rideInfo.remain = (RIDE_LENGTH - r.z) / Math.max(1, r.speed);
      if (r.z >= RIDE_LENGTH) {
        finish();
        return; // el jugador ya está en la ciudad: no volver a ponerlo al final de la carretera
      }
    }

    // ---- Dibujo ----
    updatePlayerWorldPosition(r.x, 0.5 + r.y, r.z);
    if (bike.current) {
      bike.current.position.set(r.x, r.y, r.z);
      bike.current.visible = rideInfo.phase !== "crash" || r.crashT < 0.25 || Math.floor(r.crashT * 10) % 2 === 0;
    }
    // En llamas: el fuego crece y parpadea sobre el vehículo y el soldado
    if (flames.current) {
      const on = run.burning && rideInfo.phase === "crash";
      flames.current.visible = on;
      if (on) {
        const grow = Math.min(1, run.crashT * 2.5);
        flames.current.children.forEach((f, k) => {
          const fl = 0.75 + Math.sin(t * (17 + k * 3) + k) * 0.25 + Math.sin(t * 31 + k * 2) * 0.12;
          f.scale.set(grow * (0.8 + fl * 0.3), grow * fl * (1 + (k % 3) * 0.25), grow * (0.8 + fl * 0.3));
          f.rotation.y = t * 2 + k;
        });
        if (Math.random() < dt * 14) vfx("explosion", run.x + (Math.random() - 0.5) * 1.2, run.y + 1.2 + Math.random(), run.z + (Math.random() - 0.5), 0, 1, 0.25);
      }
    }
    if (tilt.current) {
      const crashed = rideInfo.phase === "crash";
      const pitch = r.onRamp ? -Math.atan2(RAMP_H, RAMP_L) : r.air ? Math.max(-0.5, Math.min(0.35, -r.vy * 0.04)) : 0;
      if (plane) {
        // Se ladea al girar; con el doble toque da un tonel completo hacia ese lado
        const rollA = r.roll > 0 ? -r.rollDir * (1 - r.roll / ROLL_T) * Math.PI * 2 : 0;
        tilt.current.rotation.set(crashed ? -r.spin * 0.3 : 0, crashed ? r.spin : 0, crashed ? r.spin * 0.6 : -r.vx * 0.045 + rollA);
      } else if (heli) {
        // Morro algo bajado al avanzar, inclinación al girar y alabeo fuerte hacia el lado del quiebro
        const rollA = r.roll > 0 ? -r.rollDir * Math.sin((1 - r.roll / ROLL_T) * Math.PI) * 0.75 : 0;
        tilt.current.rotation.set(crashed ? -r.spin * 0.3 : 0.12, crashed ? r.spin : 0, crashed ? r.spin * 0.6 : -r.vx * 0.032 + rollA);
      } else tilt.current.rotation.set(crashed ? -r.spin * 0.3 : pitch, crashed ? r.spin : -r.vx * 0.02, crashed ? r.spin * 0.6 : -(r.vx + r.pack.push * 1.5) * (carRide ? 0.011 : 0.035)); // el coche bascula poco; la moto se tumba
      tilt.current.scale.set(1 + r.squash * 0.08, 1 - r.squash * 0.12, 1);
    }
    wheels.current.forEach((w) => w && (w.rotation.x += (r.speed * dt) / (scooter ? 0.21 : 0.46)));
    if (rotors.current.main) rotors.current.main.rotation.y += dt * 28;
    if (prop.current) prop.current.rotation.z += dt * 45;
    if (plane) {
      const placeE = (e: EPlane, g: THREE.Group | null | undefined) => {
        if (!g) return;
        g.visible = e.on;
        if (e.on) {
          g.position.set(e.x, PLANE_Y - 0.4 + (e.hitT > 0 ? 0.2 : 0), e.z);
          g.rotation.set(0, e.hd, e.bank);
        }
      };
      r.ep.forEach((e, i) => placeE(e, epRefs.current[i]));
      r.eb.forEach((e, i) => placeE(e, ebRefs.current[i]));
      r.eh.forEach((h, i) => {
        const g = ehRefs.current[i];
        if (!g) return;
        g.visible = h.on;
        if (h.on) {
          g.position.set(h.x, PLANE_Y - 1.2 + (h.hitT > 0 ? 0.2 : 0), h.z);
          g.rotation.set(-0.15, Math.PI, Math.cos(h.t * 0.7) * -0.12);
          const ro = ehRotors.current[i];
          if (ro.main) ro.main.rotation.y += dt * 28;
          if (ro.tail) ro.tail.rotation.x += dt * 40;
        }
      });
      r.ts.forEach((sh, i) => {
        const g = tsRefs.current[i];
        if (!g) return;
        g.visible = sh.on;
        if (sh.on) {
          g.position.set(sh.x, PLANE_Y - 0.5, sh.z);
          g.rotation.set(0, Math.atan2(sh.vx, sh.vz), 0);
        }
      });
      r.es.forEach((sh, i) => {
        const g = esRefs.current[i];
        if (!g) return;
        g.visible = sh.on;
        if (sh.on) {
          g.position.set(sh.x, PLANE_Y, sh.z);
          g.rotation.y = Math.atan2(sh.vx, sh.vz); // en pantalla se mueven con (vx, vz)
        }
      });
    }
    if (rotors.current.tail) rotors.current.tail.rotation.x += dt * 40;
    // Tanques, baterías y misiles
    for (const k of r.tanks) {
      if (plane) k.root.current?.parent?.position.set(k.x, 0, k.z); // en avión los tanques se mueven
      if (k.root.current) {
        k.root.current.visible = k.alive;
        k.root.current.position.y = k.hitT > 0 ? 0.1 : 0;
      }
      if (k.wreck.current) k.wreck.current.visible = !k.alive;
      if (k.turret.current && k.alive) {
        const want = plane ? (k.tur ?? 0) : Math.atan2(-(r.x - k.x), -(r.z - k.z)); // en avión, la torreta la mueve la lógica
        k.turret.current.rotation.y += (want - k.turret.current.rotation.y) * Math.min(1, dt * 4);
        k.turret.current.position.y = 1.2 + (k.aim > 0 ? Math.sin(t * 60) * 0.03 : 0);
      }
    }
    for (const b of r.sams) {
      if (b.root.current) {
        b.root.current.visible = b.alive;
        b.root.current.position.y = b.hitT > 0 ? 0.1 : 0;
      }
      if (b.wreck.current) b.wreck.current.visible = !b.alive;
      if (b.rack.current && b.alive) b.rack.current.rotation.y = Math.atan2(-(r.x - b.x), -(r.z - b.z)) + Math.PI;
    }
    r.pm.forEach((m, i) => {
      const g = pmRefs.current[i];
      if (!g) return;
      g.visible = m.on;
      if (m.on) {
        g.position.set(m.x, PLANE_Y - 0.3, m.z);
        g.rotation.set(0, Math.atan2(m.vx, m.vz - r.speed), 0);
      }
    });
    r.kits.forEach((k, i) => {
      const g = kitRefs.current[i];
      if (!g) return;
      g.visible = !k.taken;
      if (!k.taken) {
        g.position.set(k.x + Math.sin(t * 1.3 + i) * 0.4, PLANE_Y - 1 + Math.sin(t * 2 + i) * 0.15, k.z);
        g.rotation.y = Math.sin(t * 0.9 + i) * 0.4;
      }
    });
    r.missiles.forEach((m, i) => {
      const g = missileRefs.current[i];
      if (!g) return;
      g.visible = m.on;
      if (m.on) {
        g.position.set(m.x, m.y, m.z);
        g.rotation.set(0, Math.atan2(m.vx, m.vz), 0);
      }
    });
    if (shadow.current) {
      shadow.current.position.set(r.x, 0.04, r.z);
      shadow.current.scale.setScalar(Math.max(0.4, 1 - r.y * 0.12));
    }
    r.shots.forEach((s, i) => {
      const g = shotRefs.current[i];
      if (!g) return;
      g.visible = s.on;
      if (s.on) {
        g.position.set(s.x, s.y, s.z);
        g.rotation.y = Math.atan2(s.dx, s.dz);
      }
    });
    r.molos.forEach((m, i) => {
      const g = moloRefs.current[i];
      const k = markRefs.current[i];
      if (g) {
        g.visible = m.on;
        if (m.on) {
          const u = m.t / m.T;
          g.position.set(m.x0 + (m.x1 - m.x0) * u, 2.0 * (1 - u) + Math.sin(Math.PI * u) * 3.5, m.z0 + (m.z1 - m.z0) * u);
          g.rotation.set(u * 9, 0, u * 6);
        }
      }
      if (k) {
        k.visible = m.on;
        if (m.on) {
          k.position.set(m.x1, 0, m.z1);
          k.scale.setScalar(0.8 + 0.25 * Math.sin(t * 14));
        }
      }
    });
    r.puddles.forEach((p, i) => {
      const g = puddleRefs.current[i];
      if (!g) return;
      g.visible = p.on;
      if (p.on) {
        g.position.set(p.x, 0, p.z);
        const k = p.life < 0.2 ? p.life / 0.2 : p.life > 2.9 ? Math.max(0.01, (3.4 - p.life) / 0.5) : 1;
        g.scale.setScalar(k);
      }
    });
    r.barrels.forEach((b) => b.ref.current && (b.ref.current.visible = b.alive));
    for (const p of r.punks) {
      const pr = p.refs.current;
      if (!pr.root) continue;
      if (!p.alive) {
        pr.root.rotation.x = -Math.min(1.5, p.dieT * 5);
        pr.root.position.y = Math.min(0, -(p.dieT - 0.6) * 1.5);
        pr.root.visible = p.dieT < 1.6;
        continue;
      }
      pr.root.rotation.y = Math.atan2(r.x - p.x, r.z - p.z);
      // Provoca, prende la mecha antes de tirar y lanza con todo el cuerpo
      const lit = p.throws < 2 && (p.anim > 0 || t > p.next - 0.9);
      posePunk(pr, p.anim > 0 ? "throw" : lit && p.z - r.z < 42 ? "light" : "taunt", t, p.z + p.x, p.anim > 0 ? 1 - p.anim / 0.35 : 0);
      if (pr.bottle) pr.bottle.visible = lit;
    }

    for (const c of r.cops) {
      const cr = c.refs.current;
      if (!cr.root) continue;
      if (!c.alive) {
        cr.root.rotation.x = -Math.min(1.5, c.dieT * 5);
        cr.root.visible = c.dieT < 1.6;
        continue;
      }
      cr.root.rotation.y = Math.atan2(r.x - c.x, r.z - c.z);
      // Brazo: abajo en reposo, al frente mientras apunta y con retroceso al disparar
      const target = c.aim > 0 ? -1.55 : c.flashT > 0 ? -1.85 : -0.35;
      if (cr.arm) cr.arm.rotation.x += (target - cr.arm.rotation.x) * Math.min(1, dt * 14);
      if (cr.flash) cr.flash.visible = c.flashT > 0;
    }
    for (const c of r.chasers) {
      const g = c.ref.current;
      const w = c.wreck.current;
      const dead = c.phase === "dead";
      if (g) {
        g.visible = c.on && !dead;
        if (c.on) {
          g.position.set(c.x, c.y + (c.hitT > 0 ? 0.12 : 0), c.z);
          const pitch = c.air ? Math.max(-0.4, Math.min(0.3, -c.vy * 0.04)) : 0;
          g.rotation.set(pitch, c.vx * 0.06 + c.skid * 0.9 * (c.lane >= 0 ? 1 : -1), c.hitT > 0 ? 0.08 : 0);
        }
      }
      if (w) {
        w.visible = c.on && dead;
        if (c.on && dead) {
          w.position.set(c.x, 0, c.z);
          w.rotation.set(0, Math.min(0.9, c.dieT * 1.2), Math.min(0.18, c.dieT * 0.3));
        }
      }
    }
    for (const sp of r.spikers) {
      const cr = sp.refs.current;
      const g = sp.stripRef.current;
      if (g) {
        g.visible = sp.strip > 0;
        g.scale.x = Math.max(0.001, (stripLen(sp) / STRIP_FULL) * Math.min(1, sp.strip / STRIP_UNROLL));
      }
      if (!cr.root) continue;
      if (!sp.alive) {
        cr.root.rotation.x = -Math.min(1.5, sp.dieT * 5);
        cr.root.visible = sp.dieT < 1.6;
        continue;
      }
      cr.root.rotation.y = Math.atan2(r.x - sp.x, r.z - sp.z);
      // Brazo: arriba y atrás al preparar el lanzamiento, barrido hacia la calzada al tirar
      const target = sp.anim > 0 ? -2.6 : sp.thrown && sp.strip < 0.35 ? -1.2 : -0.35;
      if (cr.arm) cr.arm.rotation.x += (target - cr.arm.rotation.x) * Math.min(1, dt * 14);
      if (cr.flash) cr.flash.visible = false;
    }
    // Las balas de la policía son el mismo proyectil que el de los enemigos de la calle
    r.copShots.forEach((s, i) => {
      if (heli) {
        const g = shellRefs.current[i];
        if (!g) return;
        g.visible = s.on;
        if (s.on) {
          const done = Math.hypot(s.x - s.ox, s.z - s.oz);
          const left = Math.hypot(s.x - r.x, s.z - r.z);
          g.position.set(s.x, 1.9 + (r.y + 0.9 - 1.9) * Math.min(1, done / Math.max(1, done + left)), s.z);
          g.rotation.set(0, Math.atan2(s.dx, s.dz), 0);
        }
        return;
      }
      const o = copShotRefs.current[i];
      if (!o) return;
      if (!s.on) o.hide();
      else o.place(s.x, heli ? 1.9 + (r.y + 0.9 - 1.9) * Math.min(1, Math.hypot(s.x - s.ox, s.z - s.oz) / Math.max(1, Math.hypot(s.x - s.ox, s.z - s.oz) + Math.hypot(s.x - r.x, s.z - r.z))) : s.h ? s.h + (1.15 - s.h) * Math.min(1, (s.oz - s.z) / Math.max(1, s.oz - r.z)) : 1.15, s.z, s.dx, s.dz, SHOT_V, Math.hypot(s.x - s.ox, s.z - s.oz), Math.hypot(s.x - r.x, s.z - r.z), t);
    });

    // Helicóptero de la policía
    if (chopRef.current) {
      const ch = r.chopper, g = chopRef.current, air = ch.phase === "pass" || ch.phase === "ahead" || ch.phase === "leave";
      g.visible = air || ch.phase === "fall";
      if (g.visible) {
        const shake = ch.hitT > 0 ? Math.sin(t * 90) * 0.09 : 0;
        g.position.set(ch.x + shake, ch.y, ch.z);
        // Va hacia delante aunque te mire: se inclina hacia el lado al que se mueve
        const face = Math.cos(ch.yaw);
        g.rotation.set(ch.phase === "pass" ? 0.16 : ch.phase === "ahead" ? 0.1 : ch.phase === "leave" ? 0.3 : 0.35, ch.yaw, Math.max(-0.4, Math.min(0.4, -ch.vx * 0.07)) * face + (ch.phase === "fall" ? Math.sin(ch.t * 6) * 0.3 : 0), "YXZ");
        if (chopRotors.current.main) chopRotors.current.main.rotation.y += dt * 26;
        if (chopRotors.current.tail) chopRotors.current.tail.rotation.x += dt * 38;
      }
      if (chopFire.current) {
        chopFire.current.visible = ch.phase === "wreck";
        chopFire.current.position.set(ch.x, 0, ch.z);
      }
    }

    // Final de la transición: en el último segundo vuelven las líneas de velocidad, un poco de
    // desenfoque y el telón de luz, que tapa el cambio al nivel
    if (rideInfo.phase === "go" && rideInfo.remain < 1.1) {
      const k = 1 - Math.max(0, rideInfo.remain) / 1.1;
      speedFx.lines = Math.max(speedFx.lines, k);
      speedFx.blur = Math.max(speedFx.blur, k * 6);
      if (rideInfo.remain < 0.45) curtain.target = 1;
    } else if (speedFx.blur > 0 || speedFx.lines > 0 || (camera as THREE.PerspectiveCamera).fov !== 60) {
      // Llegada desde la transición: se quita el desenfoque y el ángulo vuelve a su sitio
      speedFx.blur = Math.max(0, speedFx.blur - dt * 22);
      speedFx.lines = Math.max(0, speedFx.lines - dt * 1.6);
      const cam = camera as THREE.PerspectiveCamera;
      cam.fov = Math.abs(cam.fov - 60) < 0.2 ? 60 : cam.fov + (60 - cam.fov) * Math.min(1, dt * 3);
      cam.updateProjectionMatrix();
    }

    // Cámara: la misma vista del juego, siguiendo a la moto
    const f = 1 - Math.pow(0.002, dt);
    if (plane) {
      // Vista cenital, mirando recto hacia abajo, con lo de delante arriba de la pantalla
      camera.up.set(0, 0, 1);
      const cx = 0; // la vista no se mueve de lado: el avión recorre toda la pantalla
      const cz = (rideInfo.phase === "crash" ? r.z - r.oz : r.cz) + 2;
      camPos.current.lerp(new THREE.Vector3(cx, 30, cz), f);
      camLook.current.lerp(new THREE.Vector3(cx, 0, cz + 0.01), f);
      camera.position.copy(camPos.current);
      camera.lookAt(camLook.current);
      return;
    }
    const cf = heli ? 0.7 : 0.55;
    // Con el helicóptero, la cámara baja VIEW_LOW sin alejarse: se ve más fondo
    const ch = r.chopper, fighting = chopper && ch.phase !== "wait" && ch.phase !== "siren";
    ch.low += ((fighting ? 1 : 0) - ch.low) * (1 - Math.exp(-dt * 1.6));
    // Con los patinadores la vista se retrasa un poco, para ver a los que llegan por detrás
    pk.view += ((pk.on ? 1 : 0) - pk.view) * (1 - Math.exp(-dt * 1.6));
    const ahead = 7 - 3.2 * pk.view;
    const back = 17.5, tall = 15, far = Math.hypot(back, tall), pitch = Math.atan2(tall, back) - VIEW_LOW * ch.low;
    camPos.current.lerp(new THREE.Vector3(r.x * cf, Math.sin(pitch) * far, r.z + ahead - Math.cos(pitch) * far), f);
    camLook.current.lerp(new THREE.Vector3(r.x * cf, 0, r.z + ahead), f);
    camera.position.copy(camPos.current);
    camera.lookAt(camLook.current);
  });

  return (
    <group>
      <RideWorld from={from} course={course} />
      <group key={attempt}>
        {course.map((e, i) => {
          if (e.kind === "barricade") {
            const w = run.walls.find((q) => q.z === e.z)!;
            return (
              <group key={i} position={[0, 0, e.z]}>
                {w.segs.map(([x0, x1], k) => (
                  <BarricadeRun key={k} x0={x0} x1={x1} seed={i * 3 + k + from} />
                ))}
              </group>
            );
          }
          if (e.kind === "bridge")
            return (
              <group key={i} position={[0, 0, e.z]}>
                <Overpass />
                <Mountains bz={e.z} bridges={course.filter((q) => q.kind === "bridge").map((q) => q.z)} />
              </group>
            );
          if (e.kind === "jump")
            return (
              <group key={i} position={[e.x, 0, e.z]}>
                <Ramp w={RAMP_W} l={RAMP_L} h={RAMP_H} />
              </group>
            );
          return null;
        })}
        {chopper && (
          <>
            <group ref={chopRef} visible={false} scale={1.15}>
              <PoliceHeli ref={chopRotors} />
            </group>
            <group ref={chopFire} visible={false}>
              <group scale={1.15} rotation={[0.12, 0.7, 0.35]}>
                <Helicopter color="#1c1a1f" shade="#2b2830" />
              </group>
              <group position={[0, 1, 0]} scale={1.4}>
                <FirePuddle />
              </group>
            </group>
          </>
        )}
        {run.barrels.map((b, i) => (
          <group key={`b${i}`} ref={(el) => (b.ref.current = el)} position={[b.x, 0, b.z]}>
            <FireBarrel variant={i} />
          </group>
        ))}
        {run.cars.map((c, i) => (
          <group key={`pc${i}`} position={[c.x, 0, c.z]} rotation={[0, c.rot, 0]}>
            <PoliceCar phase={i * 0.37} />
          </group>
        ))}
        {run.cops.map((c, i) => (
          <group key={`cop${i}`} position={[c.x, 0, c.z]} scale={1.4}>
            <Cop ref={c.refs as React.MutableRefObject<CopRefs>} variant={i} />
          </group>
        ))}
        {run.tanks.map((k, i) => (
          <group key={`tk${i}`} position={[k.x, 0, k.z]}>
            <group ref={(el) => (k.root.current = el)}>
              {plane ? <HeavyTank ref={(el) => (k.turret.current = el)} /> : <Tank ref={(el) => (k.turret.current = el)} />}
            </group>
            <group ref={(el) => (k.wreck.current = el)} visible={false}>
              {plane ? <HeavyTank burnt /> : <Tank burnt />}
              <group position={[0, 1.6, 0]} scale={[0.9, 1.4, 1.4]}>
                <FirePuddle />
              </group>
            </group>
          </group>
        ))}
        {run.sams.map((b, i) => (
          <group key={`sm${i}`} position={[b.x, 0, b.z]}>
            <group ref={(el) => (b.root.current = el)}>
              <SamLauncher ref={(el) => (b.rack.current = el)} />
            </group>
            <group ref={(el) => (b.wreck.current = el)} visible={false}>
              <SamLauncher burnt />
              <group position={[0, 1.4, 0]} scale={[0.9, 1.3, 1.4]}>
                <FirePuddle />
              </group>
            </group>
          </group>
        ))}
        {plane &&
          run.ep.map((_, i) => (
            <group key={`ep${i}`} ref={(el) => (epRefs.current[i] = el)} visible={false} scale={0.61}>
              <Fighter color="#5b6672" />
            </group>
          ))}
        {plane && run.ts.map((_, i) => <TankShell key={`pts${i}`} ref={(el) => (tsRefs.current[i] = el)} />)}
        {plane &&
          run.pm.map((_, i) => (
            <group key={`pm${i}`} ref={(el) => (pmRefs.current[i] = el)} visible={false} scale={1.3}>
              <MissileMesh />
              <mesh position={[0, 0, -0.9]} rotation={[-Math.PI / 2, 0, 0]} material={tracerTail}>
                <coneGeometry args={[0.16, 1.1, 8]} />
              </mesh>
            </group>
          ))}
        {plane &&
          run.kits.map((_, i) => (
            <group key={`kit${i}`} ref={(el) => (kitRefs.current[i] = el)}>
              <MissileKit />
            </group>
          ))}
        {plane &&
          run.eb.map((_, i) => (
            <group key={`eb${i}`} ref={(el) => (ebRefs.current[i] = el)} visible={false} scale={0.8}>
              <Bomber />
            </group>
          ))}
        {plane &&
          run.eh.map((_, i) => (
            <group key={`eh${i}`} ref={(el) => (ehRefs.current[i] = el)} visible={false} scale={0.8}>
              <Helicopter ref={{ current: ehRotors.current[i] }} color="#4a4f57" shade="#33373d" />
            </group>
          ))}
        {plane &&
          run.es.map((_, i) => (
            <group key={`es${i}`} ref={(el) => (esRefs.current[i] = el)} visible={false}>
              <mesh material={tracerHead} scale={[0.13, 0.13, 0.3]}>
                <sphereGeometry args={[1, 8, 6]} />
              </mesh>
              <mesh material={tracerTail} position={[0, 0, -0.75]} rotation={[-Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.11, 1.4, 6]} />
              </mesh>
            </group>
          ))}
        {run.missiles.map((_, i) => (
          <group key={`ms${i}`} ref={(el) => (missileRefs.current[i] = el)} visible={false} scale={1.4}>
            <MissileMesh />
          </group>
        ))}
        {run.chasers.map((c, i) => (
          <group key={`ch${i}`}>
            <group ref={(el) => (c.ref.current = el)} visible={false}>
              <PoliceCar phase={i * 0.41} />
            </group>
            <group ref={(el) => (c.wreck.current = el)} visible={false}>
              <PoliceCar burnt />
              <group position={[0, 1.05, 0]} scale={[0.8, 1.3, 1.4]}>
                <FirePuddle />
              </group>
            </group>
          </group>
        ))}
        {run.spikers.map((c, i) => (
          <group key={`sp${i}`}>
            <group position={[c.x, 0, c.z]} scale={1.4}>
              <Cop ref={c.refs as React.MutableRefObject<CopRefs>} variant={i + 2} />
            </group>
            <group position={[c.side * ROAD_HALF, 0.02, c.z - 1.2]} rotation={[0, c.side > 0 ? Math.PI : 0, 0]}>
              <group ref={(el) => (c.stripRef.current = el)} visible={false}>
                <SpikeStrip />
              </group>
            </group>
          </group>
        ))}
        {run.punks.map((p, i) => (
          <group key={`p${i}`} position={[p.x, 0, p.z]} scale={1.6}>
            <Punk ref={p.refs as React.MutableRefObject<PunkRefs>} variant={i + from} />
          </group>
        ))}
      </group>

      {/* Moto con el soldado */}
      <group ref={bike}>
        <group ref={flames} visible={false} scale={1.5}>
          {FLAMES.map(([x, y, z, w, smoke], k) => (
            <group key={k} position={[x, y, z]}>
              <Fire w={w} h={w * 1.15} smoke={smoke} />
            </group>
          ))}
        </group>
        <group ref={tilt}>
          {plane ? (
            <group scale={0.69}>
              <Fighter ref={prop} />
            </group>
          ) : heli ? (
            <group scale={0.77}>
              <Helicopter ref={rotors} />
              <group position={[0.62, 0.6, 0.35]} scale={0.8}>
                <Soldier mode="heli" noFlag />
              </group>
            </group>
          ) : carRide ? (
            <>
              <KenneyCar model="hatchback-sports" />
              <CarSunroof />
              <group position={[0, 1.42, -0.55]}>
                <Soldier mode="techo" />
              </group>
            </>
          ) : scooter ? (
            <>
              <ElectricScooter ref={wheels} />
              <group position={[0, 0.8, -0.05]}>
                <Soldier mode="patin" />
              </group>
            </>
          ) : (
            <>
              <Motorbike ref={wheels} />
              <group position={[0, RIDER_Y, -0.32]}>
                <Soldier mode="moto" />
              </group>
            </>
          )}
        </group>
      </group>
      {/* Marca en el suelo solo bajo lo que vuela y el coche; la moto y el patinete llevan su sombra natural y nada más */}
      {(plane || heli || carRide) && (
        <mesh ref={shadow} geometry={RG.disc}>
          <meshBasicMaterial color="#000000" transparent opacity={0.25} depthWrite={false} />
        </mesh>
      )}

      {run.shots.map((_, i) => (
        <group key={i} ref={(el) => (shotRefs.current[i] = el)} visible={false}>
          <mesh geometry={RG.ball} material={shotGlow} scale={[0.22, 0.22, 0.6]} />
          <mesh geometry={RG.ball} material={shotCore} scale={[0.09, 0.09, 0.3]} />
        </group>
      ))}
      {run.copShots.map((_, i) =>
        heli ? <TankShell key={`ts${i}`} ref={(el) => (shellRefs.current[i] = el)} /> : <EnemyOrb key={`cs${i}`} ref={(el) => (copShotRefs.current[i] = el)} />,
      )}
      {run.molos.map((_, i) => (
        <group key={i}>
          <group ref={(el) => (moloRefs.current[i] = el)} visible={false} scale={1.6}>
            <Molotov />
          </group>
          <group ref={(el) => (markRefs.current[i] = el)} visible={false}>
            <TargetMark />
          </group>
        </group>
      ))}
      {run.puddles.map((_, i) => (
        <group key={i} ref={(el) => (puddleRefs.current[i] = el)} visible={false}>
          <FirePuddle />
        </group>
      ))}
      {pack && <SkatePack run={run} />}
      <Blasts blasts={run.blasts} />
      <Splash />
    </group>
  );
}

// Explosiones de cómic (reutiliza la de las granadas); solo este trozo se repinta
function Blasts({ blasts }: { blasts: Blast[] }) {
  const [, setTick] = useState(0);
  const was = useRef(false);
  useFrame((_, d) => {
    let any = false;
    for (const b of blasts) {
      if (!b.on) continue;
      b.p += Math.min(d, 0.05) * 1.4;
      if (b.p >= 1) b.on = false;
      any = true;
    }
    if (any || was.current) setTick((n) => n + 1);
    was.current = any;
  });
  return (
    <>
      {blasts.map((b, i) =>
        b.on ? (
          <group key={i} scale={b.scale}>
            <GrenadeModel position={{ x: b.x / b.scale, y: b.y / b.scale, z: b.z / b.scale }} exploding explosionProgress={b.p} />
          </group>
        ) : null,
      )}
    </>
  );
}
