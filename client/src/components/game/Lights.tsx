import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";

// Luz de atardecer; las sombras acompañan al jugador
function SunsetLights() {
  const sun = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    const light = sun.current;
    if (!light) return;
    const { x, z } = playerWorldPosition;
    light.position.set(x - 9, 16, z + 2);
    light.target.position.set(x, 0, z + 8);
    light.target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={["#dfe6ff", "#8a5a6a", 1.5]} />
      <directionalLight
        ref={sun}
        color="#ffd3a1"
        intensity={2.1}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={60}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-bias={-0.0005}
      />
    </>
  );
}

export function Lights() {
  const isFirstLevel = useArcadeGame((s) => s.level === 1);
  return isFirstLevel ? <SunsetLights /> : <DefaultLights />;
}

function DefaultLights() {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[5, 10, 5]}
        intensity={1}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={50}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
      />
      <directionalLight position={[-5, 5, -5]} intensity={0.3} />
    </>
  );
}
