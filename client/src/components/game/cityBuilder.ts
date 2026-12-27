import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { placePiece, type Recolor } from "./kenney";
import { kindAlpha, kindOf, type Kind } from "./surface";

type V3 = [number, number, number];

// Color de todos los vértices, con el tipo de superficie en el alfa
function paint(g: THREE.BufferGeometry, color: string, kind: Kind) {
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 4);
  const a = kindAlpha(kind);
  for (let i = 0; i < n; i++) {
    c.toArray(colors, i * 4);
    colors[i * 4 + 3] = a;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 4));
}
const sizeOf = (g: THREE.BufferGeometry, scale: V3) => {
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox!.getSize(new THREE.Vector3());
  return [b.x * scale[0], b.y * scale[1], b.z * scale[2]];
};

// Junta muchas cajas de colores en una sola malla (una llamada de dibujo)
export function builder() {
  const fill: THREE.BufferGeometry[] = [];
  const ink: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const casts: THREE.BufferGeometry[] = [];
  const shadePos: number[] = [], shadeCol: number[] = [];
  let tint: V3 = [0.012, 0.02, 0.085];
  // De noche estos colores (ventanas encendidas) pasan al canal de luz propia
  let glowColors: Set<string> | null = null;
  const shadeGeo = () => {
    if (!shadePos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(shadePos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(shadeCol, 4));
    return g;
  };
  const target = (color: string) => (glowColors && glowColors.has(color.toLowerCase()) ? glow : fill);
  return {
    setGlowColors(colors: string[] | null) {
      glowColors = colors ? new Set(colors.map((c) => c.toLowerCase())) : null;
    },
    setShadeTint(c: V3) {
      tint = c;
    },
    // Pieza que brilla por sí misma (farolillos, cristales iluminados)
    glow(geometry: THREE.BufferGeometry, pos: V3, scale: V3, color: string) {
      const g = geometry.clone().toNonIndexed();
      g.scale(...scale);
      g.translate(...pos);
      g.deleteAttribute("uv");
      paint(g, color, "none");
      glow.push(g);
    },
    box(size: V3, pos: V3, color: string, outline = 0) {
      const g = new THREE.BoxGeometry(...size);
      g.translate(...pos);
      g.deleteAttribute("uv");
      paint(g, color, kindOf(color, { size, city: true }));
      target(color).push(g.toNonIndexed());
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
      const size = sizeOf(geometry, scale);
      const round = geometry.attributes.position.count > 40;
      // Pirámides y cuñas anaranjadas: tejados
      const roof = /Cone|Extrude|Buffer/.test(geometry.type) && size[1] < Math.max(size[0], size[2]) * 0.8 && Math.max(size[0], size[2]) > 2;
      const warm = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
      paint(g, color, kindOf(color, { size, round, city: true, roof: roof && warm.h < 0.09 && warm.s > 0.3 }));
      target(color).push(g);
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
    // Contorno hecho aparte, ya con su tamaño
    line(geometry: THREE.BufferGeometry, pos: V3) {
      const o = geometry.clone().toNonIndexed();
      o.deleteAttribute("uv");
      o.translate(...pos);
      ink.push(o);
    },
    // Pieza que solo da sombra (no se ve): sencilla y algo más pequeña que la de verdad
    cast(geometry: THREE.BufferGeometry, pos: V3, scale: V3) {
      const g = geometry.clone().toNonIndexed();
      g.scale(scale[0] * 0.95, scale[1] * 0.95, scale[2] * 0.95);
      g.translate(...pos);
      g.deleteAttribute("uv");
      casts.push(g);
    },
    // Sombra pintada: un cuadrilátero oscuro con su fuerza en cada esquina (0 = no se ve). No
    // cuesta luz ni mapa de sombras: rincones, pie de las fachadas, debajo de los salientes...
    shade([a, b, c, d]: [V3, V3, V3, V3], k: [number, number, number, number]) {
      const push = (p: V3, i: number) => {
        shadePos.push(...p);
        shadeCol.push(...tint, k[i]);
      };
      push(a, 0), push(b, 1), push(c, 2), push(a, 0), push(c, 2), push(d, 3);
    },
    // Mancha redonda en el suelo, donde algo se apoya
    blob(x: number, z: number, r: number, k: number, y = 0.012) {
      const N = 10, at = (i: number): V3 => [x + Math.cos((i / N) * Math.PI * 2) * r, y, z + Math.sin((i / N) * Math.PI * 2) * r];
      for (let i = 0; i < N; i++) this.shade([[x, y, z], at(i + 1), at(i), [x, y, z]], [k, 0, 0, k]);
    },
    // Pieza de los kits de Kenney (ver kenney.ts)
    piece(name: string, pos: V3, rotY: number, scale: V3, rc?: Recolor, outline = 0.05) {
      const g = placePiece(name, rc, pos, rotY, scale, outline);
      fill.push(g.fill);
      if (g.ink) ink.push(g.ink);
    },
    build() {
      return { fill: mergeGeometries(fill)!, ink: mergeGeometries(ink)!, glow: glow.length ? mergeGeometries(glow)! : null, cast: casts.length ? mergeGeometries(casts)! : null, shade: shadeGeo() };
    },
  };
}


export function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
