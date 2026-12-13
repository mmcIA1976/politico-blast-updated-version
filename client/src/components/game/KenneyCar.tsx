import { useMemo } from "react";
import * as THREE from "three";
import { kenneyPiece } from "./kenney";
import { toonRamp } from "./comic";

// Coches de artista (Car Kit de Kenney, CC0) con sombreado de cómic y contorno de tinta.
export const KENNEY_CARS = ["sedan", "suv", "van", "hatchback-sports", "delivery"] as const;
export type KenneyCarModel = (typeof KENNEY_CARS)[number];

const fillMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
const inkMat = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });

// Contorno: la pieza inflada a lo largo de sus normales promediadas
const inked = new Map<string, THREE.BufferGeometry>();
function inkOf(model: string, w: number) {
  const key = model + w;
  let g = inked.get(key);
  if (g) return g;
  g = kenneyPiece(model).ink.clone();
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w);
  inked.set(key, g);
  return g;
}

// El coche mira hacia +z, como ComicCar. Mide ≈4,4 m de largo.
export function KenneyCar({ model, position = [0, 0, 0], rotationY = 0 }: { model: KenneyCarModel; position?: [number, number, number]; rotationY?: number }) {
  const fill = useMemo(() => kenneyPiece(model).fill, [model]);
  const ink = useMemo(() => inkOf(model, 0.025), [model]);
  return (
    <group position={position} rotation={[0, rotationY + KENNEY_CAR_FRONT, 0]} scale={1.7}>
      <mesh geometry={fill} material={fillMat} castShadow />
      <mesh geometry={ink} material={inkMat} />
    </group>
  );
}

// Giro para que el morro de los modelos de Kenney apunte a +z
export const KENNEY_CAR_FRONT = 0;
