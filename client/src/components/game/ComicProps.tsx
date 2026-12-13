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

export function ComicCar({ position, color }: { position: Pos; color: string }) {
  const paint = color === "#000000" ? "#3a3a48" : color;
  return (
    <group position={position}>
      <Box size={[1.5, 0.5, 2.8]} at={[0, 0.45, 0]} color={paint} />
      <Box size={[1.3, 0.5, 1.4]} at={[0, 0.95, -0.2]} color="#a9dcf5" />
      <Box size={[1.34, 0.12, 1.1]} at={[0, 1.25, -0.2]} color={paint} />
      {[-0.75, 0.75].map((x) => [-0.9, 0.9].map((z) => <Box key={`${x}${z}`} size={[0.22, 0.5, 0.55]} at={[x, 0.25, z]} color="#1d1a22" />))}
      <Box size={[0.35, 0.16, 0.06]} at={[-0.45, 0.5, 1.42]} color="#fff3b0" glow />
      <Box size={[0.35, 0.16, 0.06]} at={[0.45, 0.5, 1.42]} color="#fff3b0" glow />
    </group>
  );
}
