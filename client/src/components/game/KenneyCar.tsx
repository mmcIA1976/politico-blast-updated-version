import { reveal, still } from "./reveal";
import { kinded } from "./surface";
import { useMemo } from "react";
import * as THREE from "three";
import { kenneyPiece } from "./kenney";
import { toonRamp } from "./comic";

// Coches de artista (Car Kit de Kenney, CC0) con sombreado de cómic y contorno de tinta.
export const KENNEY_CARS = ["sedan", "suv", "van", "hatchback-sports", "delivery"] as const;
export type KenneyCarModel = (typeof KENNEY_CARS)[number] | "taxi-bcn" | "taxi-svq";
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

// Taxi de Sevilla: blanco con una franja amarilla en diagonal sobre las puertas
let svqTaxi: THREE.BufferGeometry | null = null;
export function taxiSvq() {
  if (svqTaxi) return svqTaxi;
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
  const white = new THREE.Color("#f4f4f0");
  const yellow = new THREE.Color("#ffc21e");
  for (let i = 0; i < c.count; i++) {
    col.setRGB(c.getX(i), c.getY(i), c.getZ(i));
    col.getHSL(hsl, THREE.SRGBColorSpace);
    const h = hsl.h * 360;
    if (hsl.s > 0.35 && h >= 25 && h < 70) {
      const z = (p.getZ(i) - zMid) / zLen;
      const y = (p.getY(i) - bb.min.y) / yLen;
      const d = z + (y - 0.3) * 0.7;
      const band = false && y < 0.6 && d > -0.12 && d < 0.04;
      const k = THREE.MathUtils.clamp(hsl.l / 0.55, 0.7, 1.15);
      const t = (band ? yellow : white).clone().multiplyScalar(k);
      c.setXYZ(i, t.r, t.g, t.b);
    }
  }
  c.needsUpdate = true;
  svqTaxi = g;
  return g;
}
export const SVQ_TRAFFIC: KenneyCarModel[] = ["taxi-svq", "sedan", "hatchback-sports", "taxi-svq", "suv", "van", "taxi-svq"];
export const SVQ_PARKED: KenneyCarModel[] = ["sedan", "taxi-svq", "suv", "hatchback-sports"];

const fillMat = reveal(kinded(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), "car"));
const inkMat = reveal(new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }));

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
const svqStripe = reveal(kinded(new THREE.MeshToonMaterial({ color: "#ffc21e", gradientMap: toonRamp }), "car"));
const svqGreen = reveal(new THREE.MeshBasicMaterial({ color: "#3dff6a", toneMapped: false }));
const headMat = reveal(new THREE.MeshBasicMaterial({ color: "#fff4c8", toneMapped: false }));
const tailMat = reveal(new THREE.MeshBasicMaterial({ color: "#ff2a1a", toneMapped: false }));
// Haz de los faros: dos conos de luz que se abren y se apagan con la distancia, sin bordes
const beamTex = (() => {
  if (typeof document === "undefined") return null;
  const W = 128;
  const H = 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.filter = "blur(7px)";
  for (const hx of [46, 82]) {
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, "rgba(255,255,255,0.8)");
    grd.addColorStop(0.3, "rgba(255,255,255,0.4)");
    grd.addColorStop(0.65, "rgba(255,255,255,0.12)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(hx - 4, 6);
    g.lineTo(hx + 4, 6);
    g.lineTo(hx + 46, H - 8);
    g.lineTo(hx - 46, H - 8);
    g.closePath();
    g.fill();
  }
  // Punto caliente justo delante de cada faro
  g.filter = "blur(4px)";
  for (const hx of [46, 82]) {
    const r = g.createRadialGradient(hx, 18, 0, hx, 18, 22);
    r.addColorStop(0, "rgba(255,255,255,0.8)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(hx - 24, 0, 48, 44);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const beamMat = reveal(new THREE.MeshBasicMaterial({ color: "#ffe2a8", map: beamTex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
// El borde cercano al coche (v = 1) queda en -z: se gira para que el haz salga hacia +z
const beamGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export function KenneyCar({ model, position = [0, 0, 0], rotationY = 0, lights = false, parked = false }: { model: KenneyCarModel; position?: [number, number, number]; rotationY?: number; lights?: boolean; parked?: boolean }) {
  const fill = useMemo(() => (model === "taxi-bcn" ? taxiBcn() : model === "taxi-svq" ? taxiSvq() : kenneyPiece(model).fill), [model]);
  const ink = useMemo(() => inkOf(model === "taxi-bcn" || model === "taxi-svq" ? "taxi" : model, 0.025), [model]);
  const box = useMemo(() => {
    fill.computeBoundingBox();
    return fill.boundingBox!;
  }, [fill]);
  return (
    <group position={position} rotation={[0, rotationY + KENNEY_CAR_FRONT, 0]} scale={1.7}>
      <mesh geometry={fill} material={parked ? still(fillMat) : fillMat} castShadow />
      <mesh geometry={ink} material={parked ? still(inkMat) : inkMat} />
      {model === "taxi-svq" &&
        // Franja amarilla en diagonal sobre las puertas
        [-1, 1].map((sd) => (
          <mesh key={sd} material={parked ? still(svqStripe) : svqStripe} position={[sd * (box.max.x + 0.004), box.min.y + (box.max.y - box.min.y) * 0.36, (box.max.z + box.min.z) / 2]} rotation={[0.38, 0, 0]}>
            <boxGeometry args={[0.012, (box.max.y - box.min.y) * 0.08, (box.max.z - box.min.z) * 0.4]} />
          </mesh>
        ))}
      {model === "taxi-svq" && lights && (
        <mesh material={svqGreen} position={[0, box.max.y + 0.03, (box.max.z + box.min.z) / 2]}>
          <boxGeometry args={[0.12, 0.06, 0.08]} />
        </mesh>
      )}
      {lights && (
        <>
          {/* Faros, pilotos y el haz de luz sobre el asfalto (de noche) */}
          {[-1, 1].map((sd) => (
            <group key={sd}>
              <mesh material={headMat} position={[sd * box.max.x * 0.62, (box.max.y - box.min.y) * 0.32 + box.min.y, box.max.z + 0.005]}>
                <boxGeometry args={[0.16, 0.08, 0.02]} />
              </mesh>
              <mesh material={tailMat} position={[sd * box.max.x * 0.65, (box.max.y - box.min.y) * 0.36 + box.min.y, box.min.z - 0.005]}>
                <boxGeometry args={[0.14, 0.07, 0.02]} />
              </mesh>
            </group>
          ))}
          <mesh geometry={beamGeo} material={beamMat} position={[0, 0.02, box.max.z + 2.0]} scale={[(box.max.x - box.min.x) * 2.2, 1, 4.0]} />
        </>
      )}
    </group>
  );
}

// Giro para que el morro de los modelos de Kenney apunte a +z
export const KENNEY_CAR_FRONT = 0;

// Techo solar abierto del deportivo de las persecuciones: el soldado asoma de cintura para
// arriba por el hueco (el resto del cuerpo queda dentro del coche)
const roofDark = reveal(new THREE.MeshBasicMaterial({ color: "#141018" }));
const roofGlass = reveal(kinded(new THREE.MeshToonMaterial({ color: "#3a4a6b", gradientMap: toonRamp }), "car"));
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
