import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text, useTexture } from "@react-three/drei";
import * as THREE from "three";
import scoreFont from "@fontsource/inter/files/inter-latin-800-normal.woff?url";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { OctopusBody } from "./OctopusBody";
import { CrabBody } from "./CreatureBodies";
import { PhotoHead } from "./PhotoHead";
import { Motorbike } from "./Motorbike";
import { BarricadeRun } from "./RideProps";
import { downArrow } from "./BoothIndicator";
import { blockadeZ, hasRide, parkedBike } from "./rideConfig";

// Final de cada ciudad: una barricada con un montón de enemigos corta la calle.
// A un lado espera una moto con una flecha roja encima: al acercarte, subes y escapas.
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const red = new THREE.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false });
const ringMat = new THREE.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide });
const ringGeo = new THREE.RingGeometry(0.85, 1, 40);
const START_RADIUS = 2.4;

function Crowd({ level }: { level: number }) {
  const face1 = useTexture("/textures/politician_face.jpg");
  const face2 = useTexture("/textures/politician_face_2.png");
  const crab = level >= 4 && level <= 6;
  const spots = useMemo(() => {
    const out: { x: number; z: number; s: number; ph: number }[] = [];
    for (let i = 0; i < 11; i++) {
      const row = i % 2;
      out.push({ x: -15 + i * 3 + (row ? 0.8 : 0), z: 1.8 + row * 2.2, s: 0.85 + ((i * 7) % 5) * 0.06, ph: i * 1.7 });
    }
    return out;
  }, []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    refs.current.forEach((g, i) => {
      if (!g) return;
      g.position.y = Math.abs(Math.sin(t * 4 + spots[i].ph)) * 0.35;
      g.rotation.z = Math.sin(t * 3 + spots[i].ph) * 0.12;
    });
  });
  return (
    <>
      {spots.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} scale={p.s}>
          <group ref={(el) => (refs.current[i] = el)}>
            {crab ? (
              <CrabBody color="#ff5a2a" emissive="#000000" emissiveIntensity={0} />
            ) : (
              <OctopusBody color="#ef4444" emissive="#000000" emissiveIntensity={0} />
            )}
            <PhotoHead texture={crab ? face2 : face1} radius={0.85} position={[0, 1.75, -0.15]} />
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
  const arrow = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const started = useRef(false);
  const show = hasRide(level) && !ride;
  const z = blockadeZ(level);
  const bike = parkedBike(level);

  useFrame((s) => {
    if (!show) return;
    const t = s.clock.elapsedTime;
    if (arrow.current) {
      arrow.current.position.y = 3.2 + Math.abs(Math.sin(t * 5)) * 0.7;
      arrow.current.rotation.y = t * 1.5;
    }
    if (ring.current) {
      const k = (t * 1.2) % 1;
      ring.current.scale.setScalar(1.6 + k * 2.2);
      ringMat.opacity = (1 - k) * 0.8;
    }
    if (phase !== "playing" || started.current) return;
    const dx = playerWorldPosition.x - bike.x;
    const dz = playerWorldPosition.z - bike.z;
    if (dx * dx + dz * dz < START_RADIUS * START_RADIUS) {
      started.current = true;
      const st = useArcadeGame.getState();
      st.clearBattlefield();
      st.setRide({ from: level });
    }
  });

  if (!show) {
    started.current = false;
    return null;
  }
  return (
    <group>
      <group position={[0, 0, z]}>
        <BarricadeRun x0={-19} x1={19} seed={level} />
        <Crowd level={level} />
      </group>
      <group position={[bike.x, 0, bike.z]}>
        <Motorbike />
        <group ref={arrow}>
          <mesh geometry={downArrow} material={red} />
          <mesh geometry={downArrow} material={ink} scale={1.12} />
        </group>
        <mesh ref={ring} geometry={ringGeo} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} />
        <Billboard position={[0, 5.4, 0]}>
          <Text font={scoreFont} fontSize={0.7} color="#ffd23a" outlineWidth={0.07} outlineColor="#140d12" anchorX="center" anchorY="middle">
            ¡SUBE!
          </Text>
        </Billboard>
      </group>
    </group>
  );
}
