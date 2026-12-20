import { sfxGrenade } from "@/lib/retroSfx";
import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text, useTexture } from "@react-three/drei";
import * as THREE from "three";
import scoreFont from "@fontsource/inter/files/inter-latin-800-normal.woff?url";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition, updatePlayerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useAudio } from "@/lib/stores/useAudio";
import { OctopusBody } from "./OctopusBody";
import { CrabBody } from "./CreatureBodies";
import { PhotoHead } from "./PhotoHead";
import { Motorbike } from "./Motorbike";
import { ElectricScooter } from "./ElectricScooter";
import { Helicopter, type HeliRefs } from "./HeliParts";
import { Fighter } from "./PlaneParts";
import { CarSunroof, KenneyCar } from "./KenneyCar";
import { Soldier } from "./Soldier";
import { BarricadeRun, Punk, Ramp, type PunkRefs } from "./RideProps";
import { downArrow } from "./BoothIndicator";
import { speedFx } from "./SpeedTransition";
import { LAUNCH_RAMP, RIDES, blockadeZ, hasRide, parkedBike } from "./rideConfig";

// Final de cada ciudad: una barricada llena de enemigos y punkis corta la calle, con una
// rampa delante. Bastante antes espera una moto con una flecha roja: al subir, la moto
// arranca sola, sube la rampa, salta por encima de la barricada y empieza la huida.
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const red = new THREE.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false });
const ringMat = new THREE.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide });
const ringGeo = new THREE.RingGeometry(0.85, 1, 40);
const START_RADIUS = 2.4;
const SHOW_DISTANCE = 32; // a qué distancia de la moto empieza a verse el final
const RIDER_Y = 0.42;
const GRAVITY = 22;
const LAUNCH_VY = 11;

type Spot = { x: number; z: number; s: number; ph: number; punk: boolean };

function Crowd({ level }: { level: number }) {
  const face1 = useTexture("/textures/politician_face.jpg");
  const face2 = useTexture("/textures/politician_face_2.png");
  const crab = level >= 4 && level <= 6;
  const spots = useMemo(() => {
    const out: Spot[] = [];
    for (let i = 0; i < 15; i++) {
      const row = i % 2;
      out.push({ x: -16 + i * 2.3 + (row ? 0.6 : 0), z: 1.7 + row * 2.2, s: 0.85 + ((i * 7) % 5) * 0.06, ph: i * 1.7, punk: i % 3 === 1 });
    }
    return out;
  }, []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const punkRefs = useMemo(() => spots.map(() => ({ current: { root: null, arm: null, bottle: null } as PunkRefs })), [spots]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    refs.current.forEach((g, i) => {
      if (!g) return;
      g.position.y = Math.abs(Math.sin(t * 4 + spots[i].ph)) * 0.35;
      g.rotation.z = Math.sin(t * 3 + spots[i].ph) * 0.12;
    });
    punkRefs.forEach((r, i) => {
      if (r.current.arm) r.current.arm.rotation.x = -2.4 + Math.sin(t * 5 + spots[i].ph) * 0.5;
    });
  });
  return (
    <>
      {spots.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} scale={p.s}>
          <group ref={(el) => (refs.current[i] = el)}>
            {p.punk ? (
              <group rotation={[0, Math.PI, 0]} scale={1.6}>
                <Punk ref={punkRefs[i] as React.MutableRefObject<PunkRefs>} variant={i + level} />
              </group>
            ) : (
              <>
                {crab ? (
                  <CrabBody color="#ff5a2a" emissive="#000000" emissiveIntensity={0} />
                ) : (
                  <OctopusBody color="#ef4444" emissive="#000000" emissiveIntensity={0} />
                )}
                <PhotoHead texture={crab ? face2 : face1} radius={0.85} position={[0, 1.75, -0.15]} />
              </>
            )}
          </group>
        </group>
      ))}
    </>
  );
}

export function Blockade() {
  const level = useArcadeGame((s) => s.level);
  const phase = useArcadeGame((s) => s.phase);
  const ride = useArcadeGame((s) => s.ride);
  const launching = useArcadeGame((s) => s.launching);
  const { playGrenadeExplosion } = useAudio();
  const arrow = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const bikeG = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Group[]>([]);
  const heliRotors = useRef<HeliRefs>({ main: null, tail: null });
  const planeProp = useRef<THREE.Group>(null);
  const run = useRef({ on: false, t: 0, z: 0, y: 0, vy: 0, speed: 0, air: false, landed: -1 });
  // La moto y la barricada no se ven hasta acercarse al final de la ciudad
  const [near, setNear] = useState(false);
  const show = hasRide(level) && !ride && near;
  const bz = blockadeZ(level);
  const bike = parkedBike(level);
  const rampStart = bz - LAUNCH_RAMP.back;
  const rampEnd = rampStart + LAUNCH_RAMP.l;

  useFrame((s, delta) => {
    const isNear = hasRide(level) && playerWorldPosition.z > parkedBike(level).z - SHOW_DISTANCE;
    if (isNear !== near) setNear(isNear);
    if (!show) return;
    const t = s.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    const r = run.current;
    if (planeProp.current) planeProp.current.rotation.z += dt * (r.on ? 45 : 4);
    if (heliRotors.current.main) heliRotors.current.main.rotation.y += dt * (r.on ? 28 : 3);
    if (heliRotors.current.tail) heliRotors.current.tail.rotation.x += dt * (r.on ? 40 : 4);
    if (arrow.current) {
      arrow.current.visible = !r.on;
      arrow.current.position.y = 3.2 + Math.abs(Math.sin(t * 5)) * 0.7;
      arrow.current.rotation.y = t * 1.5;
    }
    if (ring.current) {
      ring.current.visible = !r.on;
      const k = (t * 1.2) % 1;
      ring.current.scale.setScalar(1.6 + k * 2.2);
      ringMat.opacity = (1 - k) * 0.8;
    }
    if (phase !== "playing") return;

    if (!r.on) {
      const dx = playerWorldPosition.x - bike.x;
      const dz = playerWorldPosition.z - bike.z;
      if (dx * dx + dz * dz < START_RADIUS * START_RADIUS) {
        Object.assign(r, { on: true, t: 0, z: bike.z, y: 0, vy: 0, speed: 0, air: false, landed: -1 });
        const st = useArcadeGame.getState();
        st.clearBattlefield();
        st.setLaunching(true);
      }
      return;
    }

    // Arranque: acelera, sube la rampa, vuela por encima de la barricada y aterriza
    r.t += dt;
    r.speed = Math.min(19, r.speed + dt * 15);
    const prevZ = r.z;
    r.z += r.speed * dt;
    let pitch = 0;
    const heliLaunch = RIDES[level]?.vehicle === "heli" || RIDES[level]?.vehicle === "avion";
    if (heliLaunch) {
      // El helicóptero despega en vertical, sobrevuela la barricada y sale lanzado
      if (r.t < 0.7) r.z = prevZ + (r.z - prevZ) * 0.15;
      r.y += (4.2 - r.y) * Math.min(1, dt * 3);
      pitch = 0.15;
      if (r.landed < 0 && r.z > bz + 4) r.landed = r.t;
    } else if (!r.air) {
      if (r.z >= rampStart && r.z <= rampEnd) {
        r.y = ((r.z - rampStart) / LAUNCH_RAMP.l) * LAUNCH_RAMP.h;
        pitch = -Math.atan2(LAUNCH_RAMP.h, LAUNCH_RAMP.l);
      } else if (prevZ <= rampEnd && r.z > rampEnd) {
        r.air = true;
        r.vy = LAUNCH_VY;
        r.y = LAUNCH_RAMP.h;
      }
    }
    if (r.air) {
      r.y += r.vy * dt;
      r.vy -= GRAVITY * dt;
      pitch = Math.max(-0.5, Math.min(0.35, -r.vy * 0.04));
      if (r.y <= 0) {
        r.y = 0;
        r.air = false;
        r.landed = r.t;
        sfxGrenade(true);
      }
    }
    if (bikeG.current) bikeG.current.position.set(bike.x, r.y, r.z);
    if (tilt.current) tilt.current.rotation.x = pitch;
    wheels.current.forEach((w) => w && (w.rotation.x += (r.speed * dt) / 0.46));
    updatePlayerWorldPosition(bike.x, 0.5 + r.y * 0.3, r.z);

    // Tras aterrizar, la moto acelera a fondo por la misma calle: la cámara abre el ángulo,
    // salen líneas de velocidad y todo se emborrona hasta que entra la carretera de la huida
    if (r.landed > 0) {
      const dash = r.t - r.landed;
      r.speed = 19 + dash * dash * 45;
      speedFx.lines = Math.min(1, dash / 0.5);
      speedFx.blur = dash > 0.45 ? Math.min(14, ((dash - 0.45) / 0.75) * 14) : 0;
      const cam = s.camera as THREE.PerspectiveCamera;
      cam.fov = 60 + Math.min(28, dash * 24);
      cam.updateProjectionMatrix();
      if (dash > 1.25) {
        r.on = false;
        const st = useArcadeGame.getState();
        st.setLaunching(false);
        st.setRide({ from: level });
      }
    }
  });

  if (!show) return null;
  return (
    <group>
      <group position={[0, 0, bz]}>
        <BarricadeRun x0={-19} x1={19} seed={level} />
        <Crowd level={level} />
      </group>
      {/* Rampa para saltar la barricada */}
      <group position={[bike.x, 0, rampStart]}>
        <Ramp w={LAUNCH_RAMP.w} l={LAUNCH_RAMP.l} h={LAUNCH_RAMP.h} />
      </group>
      <group ref={bikeG} position={[bike.x, 0, bike.z]}>
        <group ref={tilt}>
          {RIDES[level]?.vehicle === "avion" ? (
            <Fighter ref={planeProp} />
          ) : RIDES[level]?.vehicle === "heli" ? (
            <group scale={0.77}>
              <Helicopter ref={heliRotors} />
              {launching && (
                <group position={[0.62, 0.6, 0.35]} scale={0.8}>
                  <Soldier riding noFlag />
                </group>
              )}
            </group>
          ) : RIDES[level]?.vehicle === "coche" ? (
            <>
              <KenneyCar model="hatchback-sports" />
              <CarSunroof />
              {launching && (
                <group position={[0, 1.42, -0.55]}>
                  <Soldier riding standing />
                </group>
              )}
            </>
          ) : RIDES[level]?.vehicle === "patin" ? (
            <>
              <ElectricScooter ref={wheels} />
              {launching && (
                <group position={[0, 0.8, -0.05]}>
                  <Soldier riding standing />
                </group>
              )}
            </>
          ) : (
            <>
              <Motorbike ref={wheels} />
              {launching && (
                <group position={[0, RIDER_Y, -0.32]}>
                  <Soldier riding />
                </group>
              )}
            </>
          )}
        </group>
      </group>
      <group position={[bike.x, 0, bike.z]}>
        <group ref={arrow}>
          <mesh geometry={downArrow} material={red} />
          <mesh geometry={downArrow} material={ink} scale={1.12} />
        </group>
        <mesh ref={ring} geometry={ringGeo} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} />
        {!launching && (
          <Billboard position={[0, 5.4, 0]}>
            <Text font={scoreFont} fontSize={0.7} color="#ffd23a" outlineWidth={0.07} outlineColor="#140d12" anchorX="center" anchorY="middle">
              ¡SUBE!
            </Text>
          </Billboard>
        )}
      </group>
    </group>
  );
}
