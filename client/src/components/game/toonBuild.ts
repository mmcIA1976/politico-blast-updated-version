import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { toonRamp } from "./comic";
import { kindAlpha, kindOf, type Kind } from "./surface";

// Constructor de modelos de cómic: muchas piezas de color fundidas en dos mallas (color y contorno)
export const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
mat.userData.grain = true;
export const inkMat = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });

export type V3 = [number, number, number];
export const prep = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute("uv");
  n.computeBoundingBox();
  return n;
};
export const GEO = {
  box: prep(new THREE.BoxGeometry(1, 1, 1)),
  cyl: prep(new THREE.CylinderGeometry(1, 1, 1, 12)),
  cone: prep(new THREE.ConeGeometry(1, 1, 10)),
  ball: prep(new THREE.SphereGeometry(1, 10, 7)),
  // Neumático tumbado, con flanco ancho y banda de rodadura plana
  tire: prep(
    new THREE.LatheGeometry(
      [[0.24, -0.1], [0.3, -0.17], [0.46, -0.17], [0.52, -0.1], [0.52, 0.1], [0.46, 0.17], [0.3, 0.17], [0.24, 0.1], [0.24, -0.1]].map(([x, y]) => new THREE.Vector2(x, y)),
      14,
    ),
  ),
  bag: prep(new THREE.SphereGeometry(1, 10, 6)),
};

// Va apuntando piezas y al final las funde
export class Builder {
  solid: THREE.BufferGeometry[] = [];
  ink: THREE.BufferGeometry[] = [];
  stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  fires: { at: V3; w: number; h: number; smoke: boolean }[] = [];
  beacons: V3[] = [];
  get m() {
    return this.stack[this.stack.length - 1];
  }
  group(at: V3, rot: V3, fn: () => void, scale: V3 = [1, 1, 1]) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale));
    this.stack.push(this.m.clone().multiply(m));
    fn();
    this.stack.pop();
  }
  // De qué está hecha cada pieza: se deduce del color, salvo que se fije uno para todas
  kind: Kind | null = null;
  leaves = false;
  add(geo: THREE.BufferGeometry, color: string, at: V3, scale: V3 = [1, 1, 1], rot: V3 = [0, 0, 0], line = 0.045) {
    const place = (s: V3) =>
      this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)));
    const g = geo.clone().applyMatrix4(place(scale));
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const bb = geo.boundingBox!.getSize(new THREE.Vector3());
    const size = [bb.x * scale[0], bb.y * scale[1], bb.z * scale[2]].map(Math.abs);
    const round = geo.attributes.position.count > 100;
    const slope = (geo.userData.roof as boolean) ?? false;
    const a = kindAlpha(this.kind ?? kindOf(color, { size, round: round || geo.userData.round, roof: slope, leaves: this.leaves, props: !this.leaves, blob: geo.userData.round === true }));
    const col = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b, a], i * 4);
    g.setAttribute("color", new THREE.BufferAttribute(col, 4));
    // Coordenadas de la pieza sin girar, con z a lo largo: por ahí corre la veta
    const p = geo.attributes.position, grain = new Float32Array(n * 3);
    const ord = size[1] >= size[0] && size[1] >= size[2] ? [0, 2, 1] : size[0] > size[2] ? [2, 1, 0] : [0, 1, 2];
    const off = at[0] * 0.37 + at[2] * 0.61 + at[1] * 0.23;
    for (let i = 0; i < n; i++) {
      const v = [p.getX(i) * scale[0], p.getY(i) * scale[1], p.getZ(i) * scale[2]];
      grain.set([v[ord[0]] + off, v[ord[1]], v[ord[2]] + off * 3], i * 3);
    }
    g.setAttribute("grain", new THREE.BufferAttribute(grain, 3));
    this.solid.push(g);
    if (line > 0) {
      const b = geo.boundingBox!.getSize(new THREE.Vector3());
      this.ink.push(geo.clone().applyMatrix4(place([scale[0] + (2 * line) / b.x, scale[1] + (2 * line) / b.y, scale[2] + (2 * line) / b.z])));
    }
  }
  fire(at: V3, w: number, h: number, smoke = true) {
    const p = new THREE.Vector3(...at).applyMatrix4(this.m);
    this.fires.push({ at: [p.x, p.y, p.z], w, h, smoke });
  }
  beacon(at: V3) {
    const p = new THREE.Vector3(...at).applyMatrix4(this.m);
    this.beacons.push([p.x, p.y, p.z]);
  }
  merge() {
    const solid = mergeGeometries(this.solid)!;
    const ink = this.ink.length ? mergeGeometries(this.ink)! : new THREE.BufferGeometry();
    this.solid.forEach((g) => g.dispose());
    this.ink.forEach((g) => g.dispose());
    return { solid, ink };
  }
}
