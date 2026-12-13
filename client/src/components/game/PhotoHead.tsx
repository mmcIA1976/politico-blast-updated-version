import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toonRamp } from "./comic";

// Cabezón 3D de cómic: una cabeza redonda con volumen, orejas, cuello y contorno.
// La foto del juego se coloca en la parte delantera (no se modela ningún rasgo).
// La cara mira hacia -z, que es hacia donde está el jugador.

type Crop = { cx: number; cy: number; half: number };
const DEFAULT_CROP: Crop = { cx: 0.5, cy: 0.6, half: 0.44 };

// Casquete delantero con la foto proyectada de frente
const faceGeo = (crop: Crop) => {
  const g = new THREE.SphereGeometry(1, 40, 30, Math.PI * 1.5 - 1.25, 2.5, 0.3, 2.35);
  const pos = g.attributes.position;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, crop.cx - (x / 1) * crop.half, crop.cy + (y / 1) * crop.half);
  }
  uv.needsUpdate = true;
  return g;
};
const headGeo = new THREE.SphereGeometry(1, 32, 24);
const earGeo = new THREE.SphereGeometry(1, 14, 10);
const neckGeo = new THREE.CylinderGeometry(1, 1.1, 1, 14);
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });

// Color medio de una zona de la foto (para el pelo de la nuca y la piel de orejas y cuello)
function averageColor(tex: THREE.Texture, x0: number, y0: number, x1: number, y1: number, fallback: string) {
  const img = tex.image as CanvasImageSource & { width: number; height: number };
  if (!img || !img.width) return new THREE.Color(fallback);
  const c = document.createElement("canvas");
  c.width = c.height = 16;
  const g = c.getContext("2d")!;
  g.drawImage(img, x0 * img.width, y0 * img.height, (x1 - x0) * img.width, (y1 - y0) * img.height, 0, 0, 16, 16);
  const d = g.getImageData(0, 0, 16, 16).data;
  let r = 0, gr = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) {
    r += d[i];
    gr += d[i + 1];
    b += d[i + 2];
  }
  const n = d.length / 4;
  return new THREE.Color().setRGB(r / n / 255, gr / n / 255, b / n / 255, THREE.SRGBColorSpace);
}

const colorCache = new WeakMap<THREE.Texture, { hair: THREE.Color; skin: THREE.Color }>();

export function PhotoHead({
  texture,
  radius = 0.85,
  position,
  emissive = "#000000",
  emissiveIntensity = 0,
  health,
  opacity = 1,
  crop = DEFAULT_CROP,
}: {
  texture: THREE.Texture;
  radius?: number;
  position: [number, number, number];
  emissive?: string;
  emissiveIntensity?: number;
  health?: number;
  opacity?: number;
  crop?: Crop;
}) {
  const geo = useMemo(() => faceGeo(crop), [crop]);
  const colors = useMemo(() => {
    let c = colorCache.get(texture);
    if (!c) {
      // Pelo: franja alta de la foto. Piel: mejillas.
      c = {
        hair: averageColor(texture, 0.35, 0.02, 0.65, 0.12, "#3a2e28").multiplyScalar(0.85),
        skin: averageColor(texture, 0.38, 0.38, 0.62, 0.5, "#e0a77a"),
      };
      colorCache.set(texture, c);
    }
    return c;
  }, [texture]);

  const transparent = opacity < 1;
  const faceMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: texture, roughness: 0.75, metalness: 0, transparent, opacity }),
    [texture, transparent, opacity],
  );
  const hairMat = useMemo(() => new THREE.MeshToonMaterial({ color: colors.hair, gradientMap: toonRamp, transparent, opacity }), [colors, transparent, opacity]);
  const skinMat = useMemo(() => new THREE.MeshToonMaterial({ color: colors.skin, gradientMap: toonRamp, transparent, opacity }), [colors, transparent, opacity]);

  useEffect(() => {
    for (const m of [faceMat, hairMat, skinMat]) {
      m.emissive.set(emissive);
      m.emissiveIntensity = m === faceMat ? emissiveIntensity * 0.35 : emissiveIntensity * 0.6;
    }
  }, [emissive, emissiveIntensity, faceMat, hairMat, skinMat]);

  // Bamboleo de cabezón: oscila siempre un poco y da un buen meneo al recibir un impacto
  const head = useRef<THREE.Group>(null);
  const kick = useRef(0);
  const lastHealth = useRef(health);
  const phase = useMemo(() => Math.random() * 10, []);
  useFrame((state, delta) => {
    if (health !== undefined && lastHealth.current !== undefined && health < lastHealth.current) kick.current = 1;
    lastHealth.current = health;
    kick.current = Math.max(0, kick.current - delta * 1.8);
    const t = state.clock.elapsedTime + phase;
    const k = kick.current;
    if (head.current) {
      head.current.rotation.z = Math.sin(t * 2.6) * 0.07 + Math.sin(t * 22) * 0.35 * k;
      // Cabeza algo echada hacia atrás para que la cara mire a la cámara, que está en alto
      head.current.rotation.x = 0.5 + Math.sin(t * 2.1) * 0.05 + Math.sin(t * 18) * 0.2 * k;
      const sq = 1 + Math.sin(t * 25) * 0.12 * k;
      head.current.scale.set(sq, 2 - sq, sq);
    }
  });

  return (
    <group position={position}>
      {/* Cuello */}
      <mesh geometry={neckGeo} material={skinMat} position={[0, -radius * 0.95, 0.1]} scale={[radius * 0.32, radius * 0.5, radius * 0.32]} castShadow />
      <group ref={head}>
        {/* Cabeza (nuca con el color del pelo) y la foto en la cara */}
        <mesh geometry={headGeo} material={hairMat} scale={[radius * 0.98, radius * 1.02, radius * 0.92]} castShadow />
        <mesh geometry={geo} material={faceMat} scale={[radius, radius * 1.04, radius * 0.94]} />
        <mesh geometry={headGeo} material={ink} scale={[radius * 1.07, radius * 1.11, radius * 1.0]} />
        {/* Orejas */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * radius * 0.97, -radius * 0.05, radius * 0.05]}>
            <mesh geometry={earGeo} material={skinMat} scale={[radius * 0.12, radius * 0.22, radius * 0.16]} />
            <mesh geometry={earGeo} material={ink} scale={[radius * 0.16, radius * 0.27, radius * 0.2]} />
          </group>
        ))}
      </group>
    </group>
  );
}
