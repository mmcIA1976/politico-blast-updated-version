import { kindAlpha, kindOf } from "./surface";
import * as THREE from "three";
import { KENNEY_PIECES } from "./kenneyData";

// Piezas de los kits CC0 de Kenney (www.kenney.nl) convertidas a geometría con color por
// vértice, para fundirlas con el resto de la ciudad en una sola malla de cómic.
// Cada pieza ocupa una celda de 1×1×1 (las paredes en el borde +x de la celda).

export type Recolor = {
  stone?: string; // piedra lila del kit
  wood?: string; // madera naranja
  roof?: string; // tejas verdes
  red?: string; // telas y tejas rojas
};

const decode = (b64: string) => {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out.buffer;
};

const tmp = new THREE.Color();
const hsl = { h: 0, s: 0, l: 0 };
const targets = new Map<string, THREE.Color>();
const target = (hex: string) => {
  let c = targets.get(hex);
  if (!c) targets.set(hex, (c = new THREE.Color(hex)));
  return c;
};

// Cambia la familia de color conservando el sombreado pintado del kit
function recolor(r: number, g: number, b: number, rc: Recolor | undefined, out: THREE.Color) {
  out.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  if (!rc) return out;
  out.getHSL(hsl, THREE.SRGBColorSpace);
  const h = hsl.h * 360;
  let to: string | undefined;
  let ref = 0.5;
  if (hsl.s > 0.25 && h >= 10 && h < 45) {
    to = rc.wood;
    ref = 0.53;
  } else if (h >= 200 && h < 270) {
    to = rc.stone;
    ref = hsl.s > 0.2 ? 0.72 : 0.42;
  } else if (hsl.s > 0.25 && h >= 140 && h < 200) {
    to = rc.roof;
    ref = 0.47;
  } else if (hsl.s > 0.3 && (h >= 330 || h < 10)) {
    to = rc.red;
    ref = 0.5;
  }
  if (!to) return out;
  const k = THREE.MathUtils.clamp(hsl.l / ref, 0.55, 1.35);
  return out.copy(target(to)).multiplyScalar(k);
}

const cache = new Map<string, { fill: THREE.BufferGeometry; ink: THREE.BufferGeometry }>();

export function kenneyPiece(name: string, rc?: Recolor) {
  const key = name + JSON.stringify(rc ?? {});
  const hit = cache.get(key);
  if (hit) return hit;
  const d = KENNEY_PIECES[name];
  if (!d) throw new Error("Pieza de Kenney desconocida: " + name);
  let p = new Int16Array(decode(d.p));
  let n = new Int8Array(decode(d.n));
  let c = new Uint8Array(decode(d.c));
  const isWall = name.startsWith("wall");
  {
    // Las caras traseras y los cantos de las paredes quedan dentro del edificio: fuera
    const keep: number[] = [];
    for (let t = 0; t < p.length / 9; t++) {
      const nx = n[t * 9] / 127;
      const ny = n[t * 9 + 1] / 127;
      const nz = n[t * 9 + 2] / 127;
      const ys = [p[t * 9 + 1], p[t * 9 + 4], p[t * 9 + 7]].map((v) => v / 4096);
      const zs = [p[t * 9 + 2], p[t * 9 + 5], p[t * 9 + 8]].map((v) => v / 4096);
      const flatAt = (a: number[], v: number) => a.every((q) => Math.abs(q - v) < 0.01);
      if (nx * nx + ny * ny + nz * nz < 0.5) continue; // triángulo degenerado (normal nula: daría NaN)
      if (!isWall) {
        keep.push(t);
        continue;
      }
      if (nx < -0.5) continue; // cara trasera
      if (Math.abs(ny) > 0.95 && (flatAt(ys, 0) || flatAt(ys, 1))) continue; // cantos entre plantas
      if (Math.abs(nz) > 0.95 && (flatAt(zs, 0.5) || flatAt(zs, -0.5))) continue; // cantos entre vanos
      keep.push(t);
    }
    const p2 = new Int16Array(keep.length * 9);
    const n2 = new Int8Array(keep.length * 9);
    const c2 = new Uint8Array(keep.length * 9);
    keep.forEach((t, k) => {
      p2.set(p.subarray(t * 9, t * 9 + 9), k * 9);
      n2.set(n.subarray(t * 9, t * 9 + 9), k * 9);
      c2.set(c.subarray(t * 9, t * 9 + 9), k * 9);
    });
    p = p2;
    n = n2;
    c = c2;
  }
  const count = p.length / 3;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const col = new Float32Array(count * 4);
  for (let i = 0; i < count * 3; i++) {
    pos[i] = p[i] / 4096;
    nor[i] = n[i] / 127;
  }
  for (let i = 0; i < count; i++) {
    const k = recolor(c[i * 3], c[i * 3 + 1], c[i * 3 + 2], rc, tmp);
    k.toArray(col, i * 4);
    col[i * 4 + 3] = pieceAlpha(k);
  }
  const fill = new THREE.BufferGeometry();
  fill.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  fill.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  fill.setAttribute("color", new THREE.BufferAttribute(col, 4));

  // Contorno: mismas posiciones, normales promediadas por vértice para inflar sin grietas
  const sums = new Map<string, THREE.Vector3>();
  const keyOf = (i: number) => `${p[i * 3]},${p[i * 3 + 1]},${p[i * 3 + 2]}`;
  for (let i = 0; i < count; i++) {
    const k = keyOf(i);
    let v = sums.get(k);
    if (!v) sums.set(k, (v = new THREE.Vector3()));
    v.x += nor[i * 3];
    v.y += nor[i * 3 + 1];
    v.z += nor[i * 3 + 2];
  }
  const inkN = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const v = sums.get(keyOf(i))!;
    const l = v.length() || 1;
    inkN[i * 3] = v.x / l;
    inkN[i * 3 + 1] = v.y / l;
    inkN[i * 3 + 2] = v.z / l;
  }
  const ink = new THREE.BufferGeometry();
  ink.setAttribute("position", new THREE.BufferAttribute(pos.slice(), 3));
  ink.setAttribute("normal", new THREE.BufferAttribute(inkN, 3));
  const out = { fill, ink };
  cache.set(key, out);
  return out;
}

// Coloca una pieza: escala (sx, sy, sz), giro en Y y posición. El contorno se infla `outline`
// metros a lo largo de las normales promediadas.
export function placePiece(name: string, rc: Recolor | undefined, pos: [number, number, number], rotY: number, scale: [number, number, number], outline: number) {
  const src = kenneyPiece(name, rc);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(...scale));
  const fill = src.fill.clone().applyMatrix4(m);
  const mirrored = scale[0] * scale[1] * scale[2] < 0;
  // Con una escala negativa (pieza reflejada) hay que invertir el sentido de los triángulos
  const flip = (g: THREE.BufferGeometry) => {
    for (const key of Object.keys(g.attributes)) {
      const a = g.attributes[key] as THREE.BufferAttribute;
      const it = a.itemSize;
      const arr = a.array as Float32Array;
      for (let t = 0; t < a.count; t += 3) {
        for (let k = 0; k < it; k++) {
          const i1 = (t + 1) * it + k;
          const i2 = (t + 2) * it + k;
          const tmpv = arr[i1];
          arr[i1] = arr[i2];
          arr[i2] = tmpv;
        }
      }
      a.needsUpdate = true;
    }
  };
  if (mirrored) flip(fill);
  let ink: THREE.BufferGeometry | null = null;
  if (outline > 0) {
    const g = src.ink.clone();
    // Inflar en espacio del mundo: primero escalar/girar, luego empujar por la normal
    const pa = g.attributes.position as THREE.BufferAttribute;
    const na = g.attributes.normal as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    const nn = new THREE.Vector3();
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m);
      nn.fromBufferAttribute(na, i).applyMatrix3(nm).normalize();
      v.addScaledVector(nn, outline);
      pa.setXYZ(i, v.x, v.y, v.z);
      na.setXYZ(i, nn.x, nn.y, nn.z);
    }
    if (mirrored) flip(g);
    ink = g;
  }
  return { fill, ink };
}

// Tipo de superficie de cada color de las piezas (se repiten mucho: se guarda)
const alphas = new Map<number, number>();
function pieceAlpha(c: THREE.Color) {
  const h = c.getHex();
  let a = alphas.get(h);
  if (a === undefined) alphas.set(h, (a = kindAlpha(kindOf(c, { size: [0.2, 1, 2], leaves: false }))));
  return a;
}
