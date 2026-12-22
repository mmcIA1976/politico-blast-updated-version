import { kinded } from "./surface";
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

// Procesa la foto una vez: quita el fondo (relleno desde los bordes por parecido de color),
// recorta la cara con un óvalo de borde suave y saca el color del pelo y de la piel.
type Processed = { map: THREE.Texture; hair: THREE.Color; skin: THREE.Color };
const processed = new WeakMap<THREE.Texture, Processed>();

function processFace(tex: THREE.Texture, crop: Crop): Processed {
  const cached = processed.get(tex);
  if (cached) return cached;
  const img = tex.image as CanvasImageSource & { width: number; height: number };
  const fallback = { map: tex, hair: new THREE.Color("#3a2e28"), skin: new THREE.Color("#e0a77a") };
  if (!img || !img.width) return fallback;
  const k = Math.min(1, 384 / Math.max(img.width, img.height));
  const W = Math.round(img.width * k);
  const H = Math.round(img.height * k);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, W, H);
  const data = g.getImageData(0, 0, W, H);
  const d = data.data;
  const at = (x: number, y: number) => (y * W + x) * 4;

  // 1) Color de fondo: mediana de los bordes superior y laterales
  const border: number[][] = [];
  for (let x = 0; x < W; x += 2) border.push([d[at(x, 0)], d[at(x, 0) + 1], d[at(x, 0) + 2]]);
  for (let y = 0; y < H * 0.7; y += 2) {
    border.push([d[at(0, y)], d[at(0, y) + 1], d[at(0, y) + 2]]);
    border.push([d[at(W - 1, y)], d[at(W - 1, y) + 1], d[at(W - 1, y) + 2]]);
  }
  const med = [0, 1, 2].map((ch) => border.map((p) => p[ch]).sort((a, b) => a - b)[border.length >> 1]);

  // Óvalo de la cara (en píxeles): el centro nunca se considera fondo
  const ex = crop.half * 0.98 * W;
  const ey = crop.half * 1.05 * H;
  const ecx = crop.cx * W;
  const ecy = (1 - crop.cy) * H + crop.half * 0.08 * H;
  const ovalAt = (x: number, y: number) => Math.hypot((x - ecx) / ex, (y - ecy) / ey);

  // 2) Relleno desde los bordes: es fondo lo que se parece al color de fondo o a su vecino
  const bg = new Uint8Array(W * H);
  const stack: number[] = [];
  const near = (i: number, r: number, gg: number, b: number, tol: number) => {
    const dr = d[i] - r, dg = d[i + 1] - gg, db = d[i + 2] - b;
    return dr * dr + dg * dg + db * db < tol * tol;
  };
  const seed = (x: number, y: number) => {
    const i = y * W + x;
    if (!bg[i] && near(i * 4, med[0], med[1], med[2], 60)) {
      bg[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < W; x++) seed(x, 0);
  for (let y = 0; y < H * 0.75; y++) {
    seed(0, y);
    seed(W - 1, y);
  }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % W, y = (i / W) | 0;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (bg[j]) continue;
      if (ovalAt(nx, ny) < 0.62) continue; // la cara se respeta siempre
      const pi = i * 4;
      if (near(j * 4, med[0], med[1], med[2], 55) || (near(j * 4, d[pi], d[pi + 1], d[pi + 2], 12) && near(j * 4, med[0], med[1], med[2], 90))) {
        bg[j] = 1;
        stack.push(j);
      }
    }
  }

  // 3) Alfa: fuera el fondo y todo lo que queda fuera del óvalo de la cara (borde suave)
  const alpha = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const e = ovalAt(x, y);
      const oval = Math.min(1, Math.max(0, (1.0 - e) / 0.12));
      alpha[y * W + x] = bg[y * W + x] ? 0 : oval;
    }
  // Suavizado del borde (dos pasadas de media 3x3)
  for (let pass = 0; pass < 2; pass++) {
    const copy = alpha.slice();
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        let sum = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) sum += copy[(y + oy) * W + x + ox];
        alpha[y * W + x] = sum / 9;
      }
  }
  for (let i = 0; i < W * H; i++) d[i * 4 + 3] = Math.round(alpha[i] * 255);
  g.putImageData(data, 0, 0);

  // 4) Pelo: píxeles justo por debajo del contorno superior de la cabeza, en la zona central
  let hr = 0, hg = 0, hb = 0, hn = 0;
  for (let x = Math.floor(W * (crop.cx - 0.12)); x < W * (crop.cx + 0.12); x++) {
    let top = -1;
    for (let y = 0; y < H * 0.6; y++) if (alpha[y * W + x] > 0.6) { top = y; break; }
    if (top < 0) continue;
    for (let y = top + 2; y < top + 2 + H * 0.035 && y < H; y++) {
      const i = at(x, y);
      hr += d[i]; hg += d[i + 1]; hb += d[i + 2]; hn++;
    }
  }
  // 5) Piel: mejillas
  let sr = 0, sg = 0, sb = 0, sn = 0;
  for (let y = Math.floor(H * 0.42); y < H * 0.5; y++)
    for (let x = Math.floor(W * (crop.cx - 0.12)); x < W * (crop.cx + 0.12); x++) {
      const i = at(x, y);
      if (d[i + 3] < 200) continue;
      sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; sn++;
    }
  const col = (r: number, gg: number, b: number, n: number, fb: string) =>
    n ? new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace) : new THREE.Color(fb);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const result = { map, hair: col(hr, hg, hb, hn, "#3a2e28"), skin: col(sr, sg, sb, sn, "#e0a77a") };
  processed.set(tex, result);
  return result;
}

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
  const colors = useMemo(() => processFace(texture, crop), [texture, crop]);

  const transparent = opacity < 1;
  const faceMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: colors.map, roughness: 0.75, metalness: 0, transparent: true, opacity, alphaTest: 0.05, depthWrite: !transparent }),
    [colors, transparent, opacity],
  );
  const hairMat = useMemo(() => kinded(new THREE.MeshToonMaterial({ color: colors.hair, gradientMap: toonRamp, transparent, opacity }), "none"), [colors, transparent, opacity]);
  const skinMat = useMemo(() => kinded(new THREE.MeshToonMaterial({ color: colors.skin, gradientMap: toonRamp, transparent, opacity }), "none"), [colors, transparent, opacity]);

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
