import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { toonRamp } from "./comic";
import { MONUMENT_RADIUS, monumentZone, type CityTheme } from "./cityThemes";
import { giralda, sagradaFamilia, santiago, scaled } from "./monuments";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

const SEG = 30; // largo de cada tramo de calle

type V3 = [number, number, number];

// Junta muchas cajas de colores en una sola malla (una llamada de dibujo)
function builder() {
  const fill: THREE.BufferGeometry[] = [];
  const ink: THREE.BufferGeometry[] = [];
  return {
    box(size: V3, pos: V3, color: string, outline = 0) {
      const g = new THREE.BoxGeometry(...size);
      g.translate(...pos);
      g.deleteAttribute("uv");
      const c = new THREE.Color(color);
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      fill.push(g.toNonIndexed());
      if (outline) {
        const o = new THREE.BoxGeometry(size[0] + outline * 2, size[1] + outline * 2, size[2] + outline * 2);
        o.translate(...pos);
        o.deleteAttribute("uv");
        ink.push(o.toNonIndexed());
      }
    },
    shape(geometry: THREE.BufferGeometry, pos: V3, scale: V3, color: string, outline = 0) {
      const g = geometry.clone().toNonIndexed();
      g.scale(...scale);
      g.translate(...pos);
      g.deleteAttribute("uv");
      const c = new THREE.Color(color);
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      fill.push(g);
      if (outline) {
        const o = geometry.clone().toNonIndexed();
        o.deleteAttribute("uv");
        o.deleteAttribute("normal");
        o.scale(scale[0] + outline * 2, scale[1] + outline * 2, scale[2] + outline * 2);
        o.translate(...pos);
        o.computeVertexNormals();
        ink.push(o);
      }
    },
    build() {
      return { fill: mergeGeometries(fill)!, ink: mergeGeometries(ink)! };
    },
  };
}

const trunkGeo = new THREE.CylinderGeometry(0.14, 0.2, 1.6, 7);
const leafGeo = new THREE.IcosahedronGeometry(1, 1);
const disc = new THREE.CylinderGeometry(1, 1, 1, 40);
// Flecha plana que apunta hacia delante (+z), como las del Camino
const arrowGeo = (() => {
  const sh = new THREE.Shape();
  const pts: [number, number][] = [[-0.14, -0.7], [0.14, -0.7], [0.14, 0.1], [0.4, 0.1], [0, 0.7], [-0.4, 0.1], [-0.14, 0.1]];
  pts.forEach(([px, py], i) => (i ? sh.lineTo(px, py) : sh.moveTo(px, py)));
  sh.closePath();
  const g = new THREE.ShapeGeometry(sh);
  g.rotateX(-Math.PI / 2);
  g.rotateY(Math.PI);
  return g.toNonIndexed();
})();

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function makeSegment(seed: number, t: CityTheme, plaza = false) {
  const rnd = seeded(seed);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const b = builder();
  const mid = SEG / 2;

  // Calzada, aceras y bordillos
  b.box([25.8, 0.1, SEG], [0, -0.07, mid], t.road);
  for (const s of [-1, 1]) {
    b.box([27, 0.1, SEG], [s * 26.4, -0.05, mid], t.sidewalk);
    b.box([0.35, 0.14, SEG], [s * 13.05, -0.02, mid], "#f2e6d0");
    b.box([0.18, 0.02, SEG], [s * 10.6, -0.01, mid], "#f7f0df");
    for (let z = 2; z < SEG; z += 3) b.box([6.6, 0.01, 0.07], [s * 16.6, 0.005, z], "#a8917f");
    b.box([0.07, 0.01, SEG], [s * 16.6, 0.005, mid], "#a8917f");
  }
  // Líneas de carril
  for (const x of [-5.3, 5.3]) for (let z = 1; z < SEG; z += 5) b.box([0.22, 0.02, 2.4], [x, -0.01, z], "#f7f0df");
  for (const x of [-0.22, 0.22]) b.box([0.18, 0.02, SEG], [x, -0.01, mid], "#ffc93c");
  // Paso de cebra y alcantarilla
  if (seed % 2 === 0 && !plaza) for (let x = -11.5; x <= 11.5; x += 2) b.box([1, 0.02, 3.6], [x, -0.005, 8], "#f7f0df");

  // Flechas amarillas del Camino de Santiago pintadas en las aceras
  if (t.camino) {
    for (const s of [-1, 1]) {
      b.shape(arrowGeo, [s * 16.2, 0.012, 6 + rnd() * 4], [2, 1, 2], "#ffd400");
      if (rnd() < 0.6) b.shape(arrowGeo, [s * 18.4, 0.012, 20 + rnd() * 6], [1.6, 1, 1.6], "#ffd400");
    }
  }

  // Plaza-rotonda en mitad de la calle con el monumento de la ciudad
  if (plaza) {
    const r = MONUMENT_RADIUS;
    b.shape(disc, [0, 0.11, mid], [r, 0.22, r], "#f2e6d0", 0.03);
    b.shape(disc, [0, 0.14, mid], [r - 0.4, 0.26, r - 0.4], "#5aa84f");
    b.shape(disc, [0, 0.16, mid], [r - 2.2, 0.3, r - 2.2], "#e9dcc4", 0.02);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      b.shape(leafGeo, [Math.cos(a) * (r - 1.3), 0.45, mid + Math.sin(a) * (r - 1.3)], [0.32, 0.3, 0.32], i % 2 ? "#ff5a8a" : "#ffd34d", 0.03);
    }
    // Monumento con proporciones de cómic: ancho y bajito para que la cámara lo vea entero
    const mb = scaled(b, 0, mid, 0.5, 0.3, 0.3);
    if (t.monument?.kind === "sagrada") sagradaFamilia(mb, 0, mid);
    else if (t.monument?.kind === "giralda") giralda(mb, 1.5, mid + 3);
    else if (t.monument?.kind === "santiago") santiago(mb, 0, mid + 1);
  }
  b.box([1.4, 0.02, 1.4], [pick([-8, -3, 3, 8]), 0, 18 + rnd() * 8], "#3b3e52", 0);

  // Edificios a ambos lados
  const walls = t.walls;
  const awnings = t.awnings;
  for (const s of [-1, 1]) {
    let z = 0;
    while (z < SEG - 2) {
      const len = Math.min(6 + Math.floor(rnd() * 5), SEG - z);
      const h = 5 + rnd() * 6;
      const x = s * 24;
      const front = s * 20;
      const zc = z + len / 2;
      b.box([8, h, len - 0.3], [x, h / 2, zc], pick(walls), 0.14);
      b.box([8.4, 0.35, len - 0.1], [x, h + 0.17, zc], "#f2e6d0", 0.1);
      // Local en planta baja con toldo
      b.box([0.12, 2, len - 1.4], [front - s * 0.05, 1, zc], "#2b2438", 0.06);
      b.box([1.2, 0.22, len - 1], [front - s * 0.6, 2.35, zc], pick(awnings), 0.08);
      // Ventanas y balcones
      for (let y = 3.6; y < h - 0.8; y += 2) {
        for (let wz = z + 1.3; wz < z + len - 0.9; wz += 1.9) {
          b.box([0.1, 1.15, 0.95], [front - s * 0.05, y, wz], rnd() < t.litWindows ? "#ffe08a" : "#3a4a6b", 0.07);
          b.box([0.45, 0.12, 1.25], [front - s * 0.22, y - 0.68, wz], "#f2e6d0");
        }
      }
      if (rnd() < 0.6) b.box([2, 0.9, 1.6], [x - s * 2, h + 0.8, zc], "#8c8c99", 0.1);
      z += len;
    }
    // Árboles en alcorque junto al bordillo (x≈13), dejando libre la acera para los peatones.
    // Van en z = 5, 15 y 25 de cada tramo: las farolas caen siempre en múltiplos de 10,
    // así que los árboles quedan intercalados entre ellas.
    for (const base of [5, 15, 25]) {
      const tz = base + (rnd() - 0.5) * 1.2;
      const tx = s * 14.1;
      const size = 0.85 + rnd() * 0.3;
      const greens = t.greens;
      b.box([1.3, 0.03, 1.3], [tx, 0.01, tz], "#7a5f4a");
      b.shape(trunkGeo, [tx, 0.8 * size, tz], [size, size, size], "#6b4430", 0.05);
      b.shape(leafGeo, [tx, 2.15 * size, tz], [1.05 * size, 0.95 * size, 1.05 * size], pick(greens), 0.07);
      b.shape(leafGeo, [tx + 0.45 * size, 2.55 * size, tz - 0.25 * size], [0.7 * size, 0.65 * size, 0.7 * size], "#66b355", 0.07);
      b.shape(leafGeo, [tx - 0.4 * size, 2.7 * size, tz + 0.3 * size], [0.6 * size, 0.55 * size, 0.6 * size], "#72c25e", 0.07);
      // Naranjos: naranjas asomando entre las hojas
      if (t.oranges) {
        for (let k = 0; k < 7; k++) {
          const a = rnd() * Math.PI * 2;
          const y = (1.9 + rnd() * 0.9) * size;
          b.shape(leafGeo, [tx + Math.cos(a) * 0.95 * size, y, tz + Math.sin(a) * 0.95 * size], [0.13, 0.13, 0.13], "#ff8a1a", 0.03);
        }
      }
    }
  }
  return b.build();
}

export function CityLevel1({ theme }: { theme: CityTheme }) {
  const gl = useThree((s) => s.gl);
  const segments = useMemo(() => [11, 24, 37, 52].map((seed) => makeSegment(seed, theme)), [theme]);
  // Tramo de la plaza con el monumento: a unos 25 metros del inicio del nivel
  const level = useArcadeGame((s) => s.level);
  const plaza = useMemo(() => (theme.monument ? makeSegment(66, theme, true) : null), [theme]);
  const zone = monumentZone(level);
  const plazaIndex = zone ? Math.floor(zone.z / SEG) : -999;
  const fills = useRef<(THREE.Mesh | null)[]>([]);
  const inks = useRef<(THREE.Mesh | null)[]>([]);
  const fillMat = useMemo(() => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), []);
  const inkMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }), []);
  const refs = useRef<(THREE.Group | null)[]>([]);

  // Sin mapeo de tonos los colores quedan vivos, como en la portada
  useEffect(() => {
    const previous = gl.toneMapping;
    gl.toneMapping = THREE.NoToneMapping;
    return () => {
      gl.toneMapping = previous;
    };
  }, [gl]);

  // Los tramos se reciclan delante del jugador
  useFrame(() => {
    const first = Math.floor(playerWorldPosition.z / SEG) - 1;
    for (let k = first; k < first + 4; k++) {
      const i = ((k % 4) + 4) % 4;
      refs.current[i]?.position.set(0, 0, k * SEG);
      const g = plaza && k === plazaIndex ? plaza : segments[i];
      const f = fills.current[i];
      const n = inks.current[i];
      if (f && f.geometry !== g.fill) f.geometry = g.fill;
      if (n && n.geometry !== g.ink) n.geometry = g.ink;
    }
  });

  return (
    <>
      <fog attach="fog" args={[theme.sky, theme.fog[0], theme.fog[1]]} />
      {segments.map((g, i) => (
        <group key={i} ref={(el) => (refs.current[i] = el)}>
          <mesh ref={(el) => (fills.current[i] = el)} geometry={g.fill} material={fillMat} receiveShadow />
          <mesh ref={(el) => (inks.current[i] = el)} geometry={g.ink} material={inkMat} />
        </group>
      ))}
    </>
  );
}
