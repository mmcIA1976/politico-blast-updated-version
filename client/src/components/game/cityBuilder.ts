import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { placePiece, type Recolor } from "./kenney";

type V3 = [number, number, number];

// Junta muchas cajas de colores en una sola malla (una llamada de dibujo)
export function builder() {
  const fill: THREE.BufferGeometry[] = [];
  const ink: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  // De noche estos colores (ventanas encendidas) pasan al canal de luz propia
  let glowColors: Set<string> | null = null;
  const target = (color: string) => (glowColors && glowColors.has(color.toLowerCase()) ? glow : fill);
  return {
    setGlowColors(colors: string[] | null) {
      glowColors = colors ? new Set(colors.map((c) => c.toLowerCase())) : null;
    },
    // Pieza que brilla por sí misma (farolillos, cristales iluminados)
    glow(geometry: THREE.BufferGeometry, pos: V3, scale: V3, color: string) {
      const g = geometry.clone().toNonIndexed();
      g.scale(...scale);
      g.translate(...pos);
      g.deleteAttribute("uv");
      const c = new THREE.Color(color);
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      glow.push(g);
    },
    box(size: V3, pos: V3, color: string, outline = 0) {
      const g = new THREE.BoxGeometry(...size);
      g.translate(...pos);
      g.deleteAttribute("uv");
      const c = new THREE.Color(color);
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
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
      const c = new THREE.Color(color);
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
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
    // Pieza de los kits de Kenney (ver kenney.ts)
    piece(name: string, pos: V3, rotY: number, scale: V3, rc?: Recolor, outline = 0.05) {
      const g = placePiece(name, rc, pos, rotY, scale, outline);
      fill.push(g.fill);
      if (g.ink) ink.push(g.ink);
    },
    build() {
      return { fill: mergeGeometries(fill)!, ink: mergeGeometries(ink)!, glow: glow.length ? mergeGeometries(glow)! : null };
    },
  };
}


export function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
