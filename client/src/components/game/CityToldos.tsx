import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { toonRamp } from "./comic";
import { builder } from "./cityBuilder";
import { cityTheme } from "./cityThemes";
import { levelStart } from "./rideConfig";

// Toldos de lona tendidos de fachada a fachada, como en las calles del centro de Sevilla.
// Al acercarte se vuelven casi transparentes para que veas lo que pasa debajo.
const AT = [125, 205]; // metros desde el inicio del nivel
const LEN = 18;

function toldoGeometry() {
  const b = builder();
  for (let z = 0; z < LEN; z += 3) {
    const c = (z / 3) % 2 ? "#fff6e0" : "#f2e2bc";
    b.box([40, 0.06, 2.5], [0, 8 - Math.sin((z / LEN) * Math.PI) * 0.3, z + 1.25], c, 0.03);
    b.box([40, 0.04, 0.04], [0, 8.05, z], "#8a7a60", 0);
  }
  return b.build();
}

export function CityToldos() {
  const level = useArcadeGame((s) => s.level);
  const on = !!cityTheme(level)?.feria;
  const geo = useMemo(() => toldoGeometry(), []);
  const zs = useMemo(() => AT.map((a) => levelStart(level) + a), [level]);
  const mats = useMemo(
    () =>
      zs.map(() => ({
        fill: new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp, transparent: true, side: THREE.DoubleSide }),
        ink: new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide, transparent: true }),
      })),
    [zs],
  );
  const fade = useRef(zs.map(() => 1));
  useFrame((_, delta) => {
    const pz = playerWorldPosition.z;
    zs.forEach((z, i) => {
      const near = pz > z - 20 && pz < z + LEN + 15; // también mientras la cámara (detrás del jugador) sigue debajo
      fade.current[i] += ((near ? 0.08 : 0.9) - fade.current[i]) * Math.min(1, delta * 6);
      mats[i].fill.opacity = fade.current[i];
      mats[i].ink.opacity = fade.current[i];
      mats[i].fill.depthWrite = false;
    });
  });
  if (!on) return null;
  return (
    <>
      {zs.map((z, i) => (
        <group key={i} position={[0, 0, z]}>
          <mesh geometry={geo.fill} material={mats[i].fill} />
          <mesh geometry={geo.ink} material={mats[i].ink} />
        </group>
      ))}
    </>
  );
}
