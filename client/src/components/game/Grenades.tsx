import { useMemo } from "react";
import * as THREE from "three";
import { Billboard } from "@react-three/drei";
import { toonRamp } from "./comic";

function star(spikes: number, outer: number, inner: number, seed: number) {
  const shape = new THREE.Shape();
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? outer * (0.8 + rnd() * 0.4) : inner;
    if (i === 0) shape.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else shape.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}
const BURST = { ink: star(12, 1.15, 0.72, 3), outer: star(12, 1.05, 0.65, 3), mid: star(10, 0.75, 0.48, 9), inner: star(8, 0.45, 0.28, 17) };
const SMOKE: [number, number, number][] = [[0.8, 0.2, 0.3], [-0.7, 0.5, 0.6], [0.2, -0.8, 0.1], [-0.4, -0.5, 0.8], [0.5, 0.7, 0.5], [-0.9, -0.1, 0.2]];
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

export function GrenadeModel({ position, exploding, explosionProgress }: { 
  position: { x: number; y: number; z: number }; 
  exploding: boolean;
  explosionProgress: number;
}) {
  if (exploding) {
    // Explosión de cómic: estallido en capas, onda en el suelo y humo que sube
    const p = explosionProgress;
    const pop = p < 0.15 ? (p / 0.15) * 1.3 : 1.3 - (p - 0.15) * 0.4;
    const fade = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4;
    return (
      <group position={[position.x, position.y, position.z]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.45, 0]} scale={1 + p * 7}>
          <ringGeometry args={[0.8, 1, 40]} />
          <meshBasicMaterial color="#fff3b0" transparent opacity={(1 - p) * 0.9} toneMapped={false} depthWrite={false} />
        </mesh>
        <Billboard position={[0, 1 + p * 0.8, 0]}>
          <group scale={pop * 3.2}>
            <mesh geometry={BURST.ink} position={[0, 0, -0.03]}>
              <meshBasicMaterial color="#140d12" transparent opacity={fade} depthWrite={false} />
            </mesh>
            <mesh geometry={BURST.outer} position={[0, 0, -0.02]}>
              <meshBasicMaterial color="#ff3b1f" transparent opacity={fade} toneMapped={false} depthWrite={false} />
            </mesh>
            <mesh geometry={BURST.mid} position={[0, 0, -0.01]}>
              <meshBasicMaterial color="#ffb21e" transparent opacity={fade} toneMapped={false} depthWrite={false} />
            </mesh>
            <mesh geometry={BURST.inner}>
              <meshBasicMaterial color="#fff3b0" transparent opacity={fade} toneMapped={false} depthWrite={false} />
            </mesh>
          </group>
        </Billboard>
        {SMOKE.map(([x, z, d], i) => (
          <mesh key={i} position={[x * (0.6 + p * 3), 0.6 + p * (2.5 + d), z * (0.6 + p * 3)]} scale={0.5 + p * (1.6 + d * 0.4)}>
            <icosahedronGeometry args={[1, 1]} />
            <meshToonMaterial color={i % 2 ? "#6b6670" : "#8c8792"} gradientMap={toonRamp} transparent opacity={Math.max(0, 0.95 - p)} depthWrite={false} />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <group position={[position.x, position.y, position.z]}>
      <mesh castShadow>
        <sphereGeometry args={[0.25, 12, 12]} />
        <meshStandardMaterial 
          color="#2d5016" 
          roughness={0.6}
          metalness={0.3}
        />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.15, 8]} />
        <meshStandardMaterial 
          color="#444444" 
          roughness={0.4}
          metalness={0.6}
        />
      </mesh>
    </group>
  );
}

export function Grenades() {
  const grenades = useArcadeGame((state) => state.grenades);
  
  const grenadeElements = useMemo(() => {
    return grenades.map((grenade) => (
      <GrenadeModel
        key={grenade.id}
        position={grenade.position}
        exploding={grenade.exploding}
        explosionProgress={grenade.explosionProgress}
      />
    ));
  }, [grenades]);
  
  return <>{grenadeElements}</>;
}
