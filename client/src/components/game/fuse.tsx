import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { isRevealed, reveal } from "./reveal";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { kindAlpha, kindOf, type Kind } from "./surface";

// Objetos que no se mueven por dentro (farolas, bancos, vías, motos…): se escriben pieza a pieza, como siempre, dentro de
//   <Fuse id="farola">…</Fuse>
// La primera vez se funden en unas pocas mallas (una por tipo de material) y todos los iguales usan ya esas mismas.
// Reglas: el mismo id = el mismo dibujo siempre (si algo cambia de color o de forma, que vaya en el id), y nada de lo
// de dentro se anima ni lleva ref; lo que se mueva, fuera.
type Piece = { geometry: THREE.BufferGeometry; material: THREE.Material; cast: boolean; receive: boolean; order: number; layers: number };
const done = new Map<string, Piece[]>();

export function Fuse({ id, children }: { id: string; children: ReactNode }) {
  const box = useRef<THREE.Group>(null);
  const [, again] = useState(0);
  const ready = done.get(id);
  useLayoutEffect(() => {
    if (done.has(id) || !box.current) return;
    const p = melt(box.current, id);
    if (p) done.set(id, p), again((n) => n + 1);
  }, [id]);
  return <group ref={box}>{ready ? ready.map((p, i) => <mesh key={`f${i}`} ref={(m) => void (m && (m.layers.mask = p.layers))} geometry={p.geometry} material={p.material} castShadow={p.cast} receiveShadow={p.receive} renderOrder={p.order} dispose={null} />) : children}</group>;
}

const plain = new Map<string, THREE.Material>();
const M = new THREE.Matrix4(), I = new THREE.Matrix4();

function melt(root: THREE.Object3D, id: string): Piece[] | null {
  const lots = new Map<string, { list: THREE.BufferGeometry[]; p: Omit<Piece, "geometry"> }>();
  let odd = "";
  root.updateWorldMatrix(true, true);
  I.copy(root.matrixWorld).invert();
  const walk = (o: THREE.Object3D) => {
    if (!o.visible) return;
    if (o !== root && !(o instanceof THREE.Group)) {
      const m = o as THREE.Mesh;
      if (m.type !== "Mesh" || Array.isArray(m.material) || Object.keys(m.geometry.morphAttributes).length) return void (odd = o.type);
      M.multiplyMatrices(I, m.matrixWorld);
      const b = bake(m, M), key = [b.key, m.castShadow, m.receiveShadow, m.renderOrder, m.layers.mask].join("|");
      if (!lots.has(key)) lots.set(key, { list: [], p: { material: b.material, cast: m.castShadow, receive: m.receiveShadow, order: m.renderOrder, layers: m.layers.mask } });
      lots.get(key)!.list.push(b.g);
    }
    o.children.forEach(walk);
  };
  walk(root);
  if (odd || !lots.size) return console.warn(`Fuse "${id}": no se puede fundir (${odd || "vacío"})`), null;
  const out: Piece[] = [];
  for (const { list, p } of Array.from(lots.values())) {
    const geometry = mergeGeometries(list);
    if (!geometry) return null;
    list.forEach((g) => g.dispose());
    geometry.computeBoundingSphere();
    out.push({ ...p, geometry });
  }
  return out;
}

// Una pieza en su sitio definitivo. Si es de color liso, el color (y de qué está hecha: surface.ts) pasa a sus puntos
function bake(mesh: THREE.Mesh, at: THREE.Matrix4) {
  const src = mesh.geometry, mat = mesh.material as THREE.MeshToonMaterial;
  const toon = mat.type === "MeshToonMaterial", flat = (toon || mat.type === "MeshBasicMaterial") && !mat.map && !mat.vertexColors && !mat.transparent && !(toon && mat.emissiveIntensity > 0 && mat.emissive.getHex());
  let g = new THREE.BufferGeometry();
  const keep = flat ? ["position", "normal"] : Object.keys(src.attributes);
  for (const k of keep) if (src.attributes[k]) g.setAttribute(k, (src.attributes[k] as THREE.BufferAttribute).clone());
  if (src.index) g.setIndex(src.index.clone());
  if (g.index) g = g.toNonIndexed();
  g.applyMatrix4(at);
  if (at.determinant() < 0) flip(g);
  if (!flat) return { g, material: mat as THREE.Material, key: look(mat) };
  const n = g.attributes.position.count, c = mat.color, size = toon ? 4 : 3, col = new Float32Array(n * size);
  const a = kindAlpha((mat.userData.kind as Kind) ?? kindOf(c, { leaves: false }));
  for (let i = 0; i < n; i++) toon ? col.set([c.r, c.g, c.b, a], i * 4) : col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(col, size));
  const slow = isRevealed(mat); // los que entran poco a poco (reveal.ts) siguen haciéndolo
  const key = [slow, mat.type, mat.side, mat.toneMapped, mat.fog, mat.depthWrite, toon && mat.gradientMap?.uuid].join();
  if (!plain.has(key)) {
    const o = { vertexColors: true, side: mat.side, toneMapped: mat.toneMapped, fog: mat.fog, depthWrite: mat.depthWrite };
    const p = toon ? new THREE.MeshToonMaterial({ ...o, gradientMap: mat.gradientMap }) : new THREE.MeshBasicMaterial(o);
    plain.set(key, slow ? reveal(p) : p);
  }
  return { g, material: plain.get(key)!, key };
}
// Dos materiales con las mismas propiedades son el mismo, aunque se hayan creado por separado
const look = (m: THREE.MeshToonMaterial) =>
  m.type === "ShaderMaterial" ? m.uuid : [m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.map?.uuid, m.gradientMap?.uuid, m.side, m.transparent, m.opacity, m.blending, m.depthWrite, m.toneMapped, m.vertexColors, m.fog, m.userData.kind, isRevealed(m)].join();
function flip(g: THREE.BufferGeometry) {
  for (const k in g.attributes) {
    const a = g.attributes[k] as THREE.BufferAttribute, s = a.itemSize, v = a.array;
    for (let i = 0; i < a.count; i += 3) for (let q = 0; q < s; q++) [v[(i + 1) * s + q], v[(i + 2) * s + q]] = [v[(i + 2) * s + q], v[(i + 1) * s + q]];
  }
}
