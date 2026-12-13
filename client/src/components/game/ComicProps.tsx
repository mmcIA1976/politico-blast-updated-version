import { Ink, toonRamp } from "./comic";

type Pos = [number, number, number];

function Box({ size, at, color, glow }: { size: Pos; at: Pos; color: string; glow?: boolean }) {
  return (
    <mesh position={at} castShadow>
      <boxGeometry args={size} />
      <meshToonMaterial color={color} gradientMap={toonRamp} emissive={glow ? color : "#000000"} emissiveIntensity={glow ? 0.7 : 0} />
      <Ink />
    </mesh>
  );
}

export function ComicLamp({ position }: { position: Pos }) {
  const arm = position[0] > 0 ? -1 : 1;
  return (
    <group position={position}>
      <Box size={[0.18, 3.6, 0.18]} at={[0, 1.8, 0]} color="#33405c" />
      <Box size={[1, 0.14, 0.14]} at={[arm * 0.5, 3.6, 0]} color="#33405c" />
      <Box size={[0.6, 0.25, 0.4]} at={[arm * 1, 3.5, 0]} color="#ffe27a" glow />
    </group>
  );
}

export function ComicBench({ position }: { position: Pos }) {
  return (
    <group position={position}>
      <Box size={[1.2, 0.14, 0.55]} at={[0, 0.35, 0]} color="#b06a32" />
      <Box size={[1.2, 0.45, 0.1]} at={[0, 0.7, -0.24]} color="#b06a32" />
      <Box size={[0.1, 0.3, 0.45]} at={[-0.45, 0.15, 0]} color="#3d4458" />
      <Box size={[0.1, 0.3, 0.45]} at={[0.45, 0.15, 0]} color="#3d4458" />
    </group>
  );
}

export { ComicCar } from "./ComicCar";
