import { useMemo } from "react";
import * as THREE from "three";
import { kenneyPiece } from "./kenney";
import { toonRamp } from "./comic";

// Coches de artista (Car Kit de Kenney, CC0) con sombreado de cómic y contorno de tinta.
export const KENNEY_CARS = ["sedan", "suv", "van", "hatchback-sports", "delivery"] as const;
export type KenneyCarModel = (typeof KENNEY_CARS)[number] | "taxi-bcn";
// Barcelona: taxis negros y amarillos, y aparcados solo turismos (sin furgonetas ni camiones)
export const BCN_TRAFFIC: KenneyCarModel[] = ["taxi-bcn", "sedan", "taxi-bcn", "suv", "hatchback-sports", "taxi-bcn", "van"];
export const BCN_PARKED: KenneyCarModel[] = ["sedan", "taxi-bcn", "hatchback-sports", "suv"];

// Taxi de Barcelona: el taxi del kit repintado de negro con las puertas amarillas
let bcnTaxi: THREE.BufferGeometry | null = null;
export function taxiBcn() {
  if (bcnTaxi) return bcnTaxi;
  const g = kenneyPiece("taxi").fill.clone();
  const p = g.attributes.position as THREE.BufferAttribute;
  const c = g.attributes.color as THREE.BufferAttribute;
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const zMid = (bb.min.z + bb.max.z) / 2;
  const zLen = bb.max.z - bb.min.z;
  const yLen = bb.max.y - bb.min.y;
  const col = new THREE.Color();
  const hsl = { h: 0, s: 0, l: 0 };
  const black = new THREE.Color("#1d1b22");
  const yellow = new THREE.Color("#ffb21e");
  for (let i = 0; i < c.count; i++) {
    col.setRGB(c.getX(i), c.getY(i), c.getZ(i));
    col.getHSL(hsl, THREE.SRGBColorSpace);
    const h = hsl.h * 360;
    if (hsl.s > 0.35 && h >= 25 && h < 70) {
      // Las puertas (franja central del costado, por debajo de las ventanillas) quedan amarillas
      const z = (p.getZ(i) - zMid) / zLen;
      const y = (p.getY(i) - bb.min.y) / yLen;
      const door = Math.abs(z) < 0.2 && y < 0.55;
      const k = THREE.MathUtils.clamp(hsl.l / 0.55, 0.6, 1.3);
      const t = (door ? yellow : black).clone().multiplyScalar(door ? k : k * 1.2);
      c.setXYZ(i, t.r, t.g, t.b);
    }
  }
  c.needsUpdate = true;
  bcnTaxi = g;
  return g;
}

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
  const fill = useMemo(() => (model === "taxi-bcn" ? taxiBcn() : kenneyPiece(model).fill), [model]);
  const ink = useMemo(() => inkOf(model === "taxi-bcn" ? "taxi" : model, 0.025), [model]);
  return (
    <group position={position} rotation={[0, rotationY + KENNEY_CAR_FRONT, 0]} scale={1.7}>
      <mesh geometry={fill} material={fillMat} castShadow />
      <mesh geometry={ink} material={inkMat} />
    </group>
  );
}

// Giro para que el morro de los modelos de Kenney apunte a +z
export const KENNEY_CAR_FRONT = 0;

// Techo solar abierto del deportivo de las persecuciones: el soldado asoma de cintura para
// arriba por el hueco (el resto del cuerpo queda dentro del coche)
const roofDark = new THREE.MeshBasicMaterial({ color: "#141018" });
const roofGlass = new THREE.MeshToonMaterial({ color: "#3a4a6b", gradientMap: toonRamp });
const roofBox = new THREE.BoxGeometry(1, 1, 1);
export function CarSunroof() {
  return (
    <group>
      <mesh geometry={roofBox} material={roofDark} position={[0, 1.875, -0.55]} scale={[0.95, 0.02, 0.95]} />
      <mesh geometry={roofBox} material={inkMat} position={[0, 1.872, -0.55]} scale={[1.02, 0.018, 1.02]} />
      {/* Cristal del techo deslizado hacia atrás */}
      <mesh geometry={roofBox} material={roofGlass} position={[0, 1.9, -1.2]} scale={[0.9, 0.03, 0.6]} />
    </group>
  );
}
