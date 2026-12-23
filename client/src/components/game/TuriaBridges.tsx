import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { toonRamp } from "./comic";
import { builder } from "./cityBuilder";
import { levelStart } from "./rideConfig";
import { solidSlots } from "./push";

// Puentes de piedra que cruzan el antiguo cauce del Turia por encima del paseo.
// Cuando pasas por debajo se vuelven casi transparentes para no taparte.
const SPAN = 54;
const DECK_Y = 5.6;
export const AT = [55, 128, 200]; // metros desde el inicio del nivel

function bridgeGeometry() {
  const b = builder();
  const stone = "#d8c49c";
  const dark = "#b8a37c";
  b.box([SPAN, 0.9, 5], [0, DECK_Y, 0], stone, 0.06);
  b.box([SPAN, 0.25, 5.4], [0, DECK_Y + 0.55, 0], "#e8dcc4", 0.04);
  // Balaustradas
  for (const z of [-2.5, 2.5]) {
    for (let x = -SPAN / 2 + 0.5; x < SPAN / 2; x += 0.8) b.box([0.18, 0.7, 0.18], [x, DECK_Y + 1.0, z], "#e8dcc4", 0.02);
    b.box([SPAN, 0.18, 0.35], [0, DECK_Y + 1.4, z], "#f2e6d0", 0.03);
  }
  // Pilas junto al paseo y en el césped, con tajamares, y arcos entre ellas
  const piers = [-21, -13.9, 13.9, 21];
  for (const x of piers) {
    b.box([1.4, DECK_Y, 4.6], [x, DECK_Y / 2, 0], stone, 0.05);
    b.box([1.0, DECK_Y * 0.6, 1.2], [x, DECK_Y * 0.3, -2.9], dark, 0.04);
    b.box([1.0, DECK_Y * 0.6, 1.2], [x, DECK_Y * 0.3, 2.9], dark, 0.04);
  }
  // Dovelas de los arcos (bajo el tablero, entre pila y pila)
  for (const [a, c] of [[-21, -13.9], [-13.9, 13.9], [13.9, 21]]) {
    const w = c - a;
    for (let i = 1; i < 10; i++) {
      const t = i / 10;
      const x = a + w * t;
      const y = DECK_Y - 0.45 - Math.sin(t * Math.PI) * Math.min(2.4, w * 0.1);
      b.box([w / 10 + 0.05, DECK_Y - 0.45 - y + 0.2, 4.8], [x, (DECK_Y - 0.45 + y) / 2, 0], stone, 0);
    }
  }
  // Farolas sobre el puente
  for (const x of [-15, 0, 15]) {
    for (const z of [-2.5, 2.5]) {
      b.box([0.14, 2.2, 0.14], [x, DECK_Y + 1.6, z], "#2c3340", 0.02);
      b.box([0.45, 0.45, 0.45], [x, DECK_Y + 2.8, z], "#ffe27a", 0.03);
    }
  }
  return b.build();
}

export function TuriaBridges({ level }: { level: number }) {
  const geo = useMemo(() => bridgeGeometry(), []);
  const zs = useMemo(() => AT.map((a) => levelStart(level) + a), [level]);
  // Las pilas junto al paseo frenan
  useEffect(() => {
    const piers = solidSlots("puentes", zs.flatMap((): [number, number][] => [[1.4, 7], [1.4, 7]]));
    zs.forEach((z, i) => [-13.9, 13.9].forEach((x, j) => piers.set(i * 2 + j, x, z)));
    return piers.mount();
  }, [zs]);
  const mats = useMemo(
    () =>
      zs.map(() => ({
        fill: new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp, transparent: true }),
        ink: new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide, transparent: true }),
      })),
    [zs],
  );
  const fade = useRef(zs.map(() => 1));
  useFrame((_, delta) => {
    const pz = playerWorldPosition.z;
    zs.forEach((z, i) => {
      const under = pz > z - 1.5 && pz < z + 9;
      const target = under ? 0.22 : 1;
      fade.current[i] += (target - fade.current[i]) * Math.min(1, delta * 8);
      const o = fade.current[i];
      mats[i].fill.opacity = o;
      mats[i].ink.opacity = o;
      mats[i].fill.depthWrite = o > 0.95;
      mats[i].ink.visible = o > 0.5;
    });
  });
  return (
    <>
      {zs.map((z, i) => (
        <group key={i} position={[0, 0, z]}>
          <mesh geometry={geo.fill} material={mats[i].fill} castShadow />
          <mesh geometry={geo.ink} material={mats[i].ink} />
        </group>
      ))}
    </>
  );
}
