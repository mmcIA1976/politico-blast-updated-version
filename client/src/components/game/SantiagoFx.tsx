import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { LiteReflectorMaterial } from "./LiteReflector";
import { useGfx } from "./gfx";
import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";

// Santiago, parte 1: luz y posprocesado (brillo, color de día de orballo y viñeta) y calles mojadas con charcos que reflejan de verdad la ciudad.

// Al cambiar suavizado o resolución hay que rehacerlo entero: no se entera solo del tamaño nuevo
function Composer({ children }: { children: React.ComponentProps<typeof EffectComposer>["children"] }) {
  const aa = useGfx((s) => s.aa), scale = useGfx((s) => s.scale);
  return (
    <EffectComposer key={`${aa}|${scale}`} multisampling={aa} enableNormalPass={false}>
      {children}
    </EffectComposer>
  );
}

// ---------- Posprocesado ----------
export function SantiagoPostFX() {
  return (
    <Composer>
      <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.72} luminanceSmoothing={0.25} radius={0.7} />
      <HueSaturation saturation={-0.1} hue={-0.02} />
      <BrightnessContrast brightness={-0.02} contrast={0.1} />
      <Vignette darkness={0.42} offset={0.28} eskil={false} />
    </Composer>
  );
}

// Madrid: tarde dorada, color cálido y algo más saturado, brillo suave en las luces
export function MadridPostFX() {
  return (
    <Composer>
      <Bloom mipmapBlur intensity={0.55} luminanceThreshold={0.8} luminanceSmoothing={0.25} radius={0.65} />
      <HueSaturation saturation={0.08} hue={0.012} />
      <BrightnessContrast brightness={0.01} contrast={0.08} />
      <Vignette darkness={0.36} offset={0.3} eskil={false} />
    </Composer>
  );
}

// Valencia: atardecer mediterráneo, luz naranja y rosada, colores vivos y un brillo suave
// en las farolas y el confeti
export function ValenciaPostFX() {
  return (
    <Composer>
      <Bloom mipmapBlur intensity={0.6} luminanceThreshold={0.78} luminanceSmoothing={0.25} radius={0.7} />
      <HueSaturation saturation={0.12} hue={-0.015} />
      <BrightnessContrast brightness={0.0} contrast={0.1} />
      <Vignette darkness={0.4} offset={0.28} eskil={false} />
    </Composer>
  );
}

// Bilbao con txirimiri: gris frío, algo desaturado, brillo suave en las farolas y viñeta
export function BilbaoPostFX() {
  return (
    <Composer>
      <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.62} luminanceSmoothing={0.3} radius={0.75} />
      <HueSaturation saturation={-0.18} hue={-0.01} />
      <BrightnessContrast brightness={-0.03} contrast={0.12} />
      <Vignette darkness={0.5} offset={0.26} eskil={false} />
    </Composer>
  );
}

// Barcelona al atardecer: luz cálida y farolas que resplandecen
export function BarcelonaPostFX() {
  return (
    <Composer>
      <Bloom mipmapBlur intensity={0.6} luminanceThreshold={0.78} luminanceSmoothing={0.25} radius={0.7} />
      <HueSaturation saturation={0.02} hue={0.0} />
      <BrightnessContrast brightness={-0.01} contrast={0.09} />
      <Vignette darkness={0.4} offset={0.28} eskil={false} />
    </Composer>
  );
}

// Transiciones: el fuego, las sirenas y los disparos brillan de verdad. De noche, más.
const RIDE_FX: Record<number, { bloom: number; from: number; sat: number; con: number; bri: number; vig: number }> = {
  1: { bloom: 0.6, from: 0.86, sat: 0.02, con: 0.08, bri: 0, vig: 0.34 },
  2: { bloom: 0.5, from: 0.9, sat: 0.06, con: 0.08, bri: 0, vig: 0.32 },
  3: { bloom: 0.7, from: 0.8, sat: 0, con: 0.08, bri: 0, vig: 0.4 },
  4: { bloom: 0.55, from: 0.86, sat: 0.05, con: 0.08, bri: 0, vig: 0.36 },
  5: { bloom: 1.0, from: 0.6, sat: 0.1, con: 0.08, bri: 0.02, vig: 0.42 },
  6: { bloom: 0.65, from: 0.84, sat: -0.02, con: 0.09, bri: 0, vig: 0.38 },
};
export function RidePostFX({ from }: { from: number }) {
  const f = RIDE_FX[from] ?? RIDE_FX[1];
  return (
    <Composer>
      <Bloom mipmapBlur intensity={f.bloom} luminanceThreshold={f.from} luminanceSmoothing={0.2} radius={0.65} />
      <HueSaturation saturation={f.sat} hue={0} />
      <BrightnessContrast brightness={f.bri} contrast={f.con} />
      <Vignette darkness={f.vig} offset={0.28} eskil={false} />
    </Composer>
  );
}

// Sevilla de noche: brillo fuerte en farolillos y ventanas, tono azulado y viñeta marcada
export function SevillaPostFX() {
  return (
    <Composer>
      <Bloom mipmapBlur intensity={1.25} luminanceThreshold={0.55} luminanceSmoothing={0.3} radius={0.75} />
      <HueSaturation saturation={0.15} hue={0} />
      <BrightnessContrast brightness={0.02} contrast={0.12} />
      <Vignette darkness={0.6} offset={0.25} eskil={false} />
    </Composer>
  );
}

// ---------- Charcos ----------
// Mapa de charcos en un tramo de 40 x 60 m (x de -20 a 20); se repite a lo largo de la calle
const TILE_W = 40;
const TILE_L = 60;
type Puddle = { x: number; z: number; rx: number; rz: number; rot: number };
const PUDDLES: Puddle[] = (() => {
  let s = 4242;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out: Puddle[] = [];
  // Sin charcos en la calzada: solo se consume la secuencia aleatoria para que los de
  // las aceras queden donde estaban
  for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) rnd();
  // En las aceras
  for (let i = 0; i < 5; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    out.push({ x: side * (14.8 + rnd() * 3.5), z: 3 + rnd() * (TILE_L - 6), rx: 0.6 + rnd() * 0.9, rz: 0.8 + rnd() * 1.4, rot: rnd() * 3 });
  }
  return out;
})();
// Paseo de la ría (Bilbao): charcos en el propio paseo, que es peatonal (x de -11 a 11)
const PUDDLES_PASEO: Puddle[] = (() => {
  let s = 777;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out: Puddle[] = [];
  for (let i = 0; i < 9; i++) out.push({ x: -10.5 + rnd() * 21, z: 3 + (i + rnd() * 0.8) * ((TILE_L - 6) / 9), rx: 0.8 + rnd() * 1.1, rz: 1.0 + rnd() * 1.6, rot: rnd() * 3 });
  return out;
})();

function puddleMask(halo = false, list: Puddle[] = PUDDLES) {
  const W = 320;
  const H = 480;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  const px = (x: number) => ((x + TILE_W / 2) / TILE_W) * W;
  // (con el plano tumbado, la v de la textura crece hacia -z: la fila r cae en z = r/H del tramo)
  const pz = (z: number) => (z / TILE_L) * H;
  let s = 77;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (const p of list) {
    // Forma irregular: varias elipses solapadas con borde suave
    for (let k = 0; k < 3; k++) {
      const ox = (rnd() - 0.5) * p.rx * 0.5;
      const oz = (rnd() - 0.5) * p.rz * 0.5;
      const grow = halo ? 1.45 : 1;
      const rx = (p.rx * (0.75 + rnd() * 0.35) * grow * W) / TILE_W;
      const rz = (p.rz * (0.75 + rnd() * 0.35) * grow * H) / TILE_L;
      const cx = px(p.x + ox);
      const cz = pz(p.z + oz);
      g.save();
      g.translate(cx, cz);
      g.rotate(p.rot);
      g.scale(1, rz / rx);
      const grad = g.createRadialGradient(0, 0, rx * (halo ? 0.2 : 0.86), 0, 0, rx);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 3);
  return t;
}

// Color de los charcos en clave de cómic: reflejo del cielo gris azulado, borde algo más
// oscuro y un par de brillos blancos en cada uno
function puddleColors(list: Puddle[] = PUDDLES) {
  const W = 320;
  const H = 480;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#6f8299";
  g.fillRect(0, 0, W, H);
  const px = (x: number) => ((x + TILE_W / 2) / TILE_W) * W;
  const pz = (z: number) => (z / TILE_L) * H;
  let s = 91;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (const p of list) {
    const cx = px(p.x);
    const cz = pz(p.z);
    const rx = (p.rx * W) / TILE_W;
    const rz = (p.rz * H) / TILE_L;
    // Centro más claro (cielo) hacia el borde más oscuro
    g.save();
    g.translate(cx, cz);
    g.rotate(p.rot);
    g.scale(1, rz / rx);
    const grad = g.createRadialGradient(-rx * 0.2, -rx * 0.2, 0, 0, 0, rx * 1.1);
    grad.addColorStop(0, "#c3ccd6");
    grad.addColorStop(0.6, "#9aa7b6");
    grad.addColorStop(1, "#5e6979");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, rx * 1.1, 0, Math.PI * 2);
    g.fill();
    // Brillos blancos
    g.strokeStyle = "rgba(255,255,255,0.9)";
    g.lineCap = "round";
    for (let k = 0; k < 2; k++) {
      g.lineWidth = 2 + rnd() * 2;
      const r = rx * (0.35 + k * 0.2);
      const a0 = Math.PI * (1.05 + rnd() * 0.2);
      g.beginPath();
      g.arc(-rx * 0.1, -rx * 0.05, r, a0, a0 + 0.6 + rnd() * 0.4);
      g.stroke();
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 3);
  return t;
}

const RIPPLES = 18;
const rippleGeo = new THREE.RingGeometry(0.82, 1, 24).rotateX(-Math.PI / 2);

export function WetStreet({ quality = "high", paseo = false }: { quality?: "high" | "low"; paseo?: boolean }) {
  const list = paseo ? PUDDLES_PASEO : PUDDLES;
  const mask = useMemo(() => puddleMask(false, list), [list]);
  const colors = useMemo(() => puddleColors(list), [list]);
  // Cerco de asfalto mojado, más oscuro, alrededor de cada charco
  const halo = useMemo(() => puddleMask(true, list), [list]);
  const halo2 = useRef<THREE.Mesh>(null);
  const plane = useRef<THREE.Mesh>(null);
  const ripples = useRef<THREE.InstancedMesh>(null);
  const rip = useMemo(() => Array.from({ length: RIPPLES }, () => ({ x: 0, z: 0, age: 9, life: 0.9 })), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const rippleMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#d8e6f2", transparent: true, opacity: 0.3, depthWrite: false }), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const pz = playerWorldPosition.z;
    // El plano sigue al jugador a saltos de un tramo entero, así los charcos no se mueven
    const base = Math.floor(pz / TILE_L) * TILE_L;
    if (plane.current) plane.current.position.z = base + TILE_L / 2; // cubre de base-60 a base+120
    if (halo2.current) halo2.current.position.z = base + TILE_L / 2;
    // Gotas que caen en los charcos: anillos que se abren y se desvanecen
    const im = ripples.current;
    if (!im) return;
    rip.forEach((r, i) => {
      r.age += dt;
      if (r.age > r.life) {
        const p = list[Math.floor(Math.random() * list.length)];
        const tile = base + (Math.random() < 0.6 ? 0 : TILE_L);
        r.x = p.x + (Math.random() - 0.5) * p.rx * 0.9;
        r.z = tile + p.z + (Math.random() - 0.5) * p.rz * 0.9;
        r.age = -Math.random() * 0.6;
        r.life = 0.6 + Math.random() * 0.5;
      }
      const u = Math.max(0, r.age / r.life);
      dummy.position.set(r.x, 0.03, r.z);
      dummy.scale.setScalar(r.age < 0 ? 0.0001 : 0.08 + u * 0.55);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <mesh ref={halo2} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} renderOrder={1}>
        <planeGeometry args={[TILE_W, TILE_L * 3]} />
        <meshBasicMaterial alphaMap={halo} transparent depthWrite={false} color="#141826" opacity={0.42} />
      </mesh>
      <mesh ref={plane} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]} renderOrder={2}>
        <planeGeometry args={[TILE_W, TILE_L * 3]} />
        {quality === "high" ? (
          <LiteReflectorMaterial
            map={colors}
            alphaMap={mask}
            transparent
            depthWrite={false}
            resolution={512}
            mirror={0.85}
            mixStrength={1.6}
            mixBlur={0.1}
            blur={[40, 12]}
            mixContrast={1.1}
            roughness={0.1}
            metalness={0.2}
            color="#ffffff"
          />
        ) : (
          <meshBasicMaterial map={colors} alphaMap={mask} transparent depthWrite={false} />
        )}
      </mesh>
      <instancedMesh ref={ripples} args={[rippleGeo, rippleMat, RIPPLES]} frustumCulled={false} />
    </>
  );
}
