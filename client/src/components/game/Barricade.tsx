import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { toonRamp } from "./comic";
import { Fire, FireGlow } from "./FireFx";

// Trincheras de protesta: neumáticos, contenedores volcados, palés, sofás, vallas y sacos.
// Cada tramo se funde en dos mallas (color y contorno), así que da igual cuántas piezas lleve.
const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
const inkMat = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const beaconMat = new THREE.MeshBasicMaterial({ color: "#ffb21e", toneMapped: false });

type V3 = [number, number, number];
const prep = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute("uv");
  n.computeBoundingBox();
  return n;
};
const GEO = {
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
class Builder {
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
  add(geo: THREE.BufferGeometry, color: string, at: V3, scale: V3 = [1, 1, 1], rot: V3 = [0, 0, 0], line = 0.045) {
    const place = (s: V3) =>
      this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)));
    const g = geo.clone().applyMatrix4(place(scale));
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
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
}
type Rnd = () => number;

function tire(b: Builder, at: V3, rot: V3 = [0, 0, 0], color = "#3b3742") {
  b.add(GEO.tire, color, at, [1, 1, 1], rot, 0.04);
}

// ---------- Piezas (centradas en x = 0; w es el ancho natural de cada una) ----------
const PIECES: { w: number; build: (b: Builder, r: Rnd) => void }[] = [
  {
    // Montaña de neumáticos ardiendo
    w: 2.5,
    build: (b, r) => {
      const paint = ["#3b3742", "#e9e4d6", "#c93a2c"];
      [[-0.75, 3], [0.3, 4], [1.0, 2]].forEach(([x, n], c) => {
        for (let i = 0; i < n; i++) tire(b, [x + (r() - 0.5) * 0.14, 0.17 + i * 0.34, 0.2 + (r() - 0.5) * 0.14], [0, r() * 3, (r() - 0.5) * 0.1], i === 1 && c !== 1 ? paint[1 + (c >> 1)] : paint[0]);
      });
      tire(b, [-0.2, 0.17, -0.55]);
      tire(b, [-0.25, 0.5, -0.5], [0.1, 0, 0.12]);
      tire(b, [0.85, 0.44, -0.45], [Math.PI / 2 - 0.35, 0, 0.3]);
      b.fire([0.3, 1.3, 0.15], 1.35, 1.5);
      b.fire([-0.75, 0.95, 0.1], 0.8, 0.85, false);
    },
  },
  {
    // Contenedor de basura volcado, con bolsas desparramadas
    w: 2.7,
    build: (b, r) => {
      const c = r() < 0.5 ? "#2f8f56" : "#e0b21e";
      const d = c === "#2f8f56" ? "#1d6039" : "#a57c0e";
      b.group([0, 0.72, 0.15], [0.12, 0.12 - r() * 0.24, 0.06], () => {
        b.add(GEO.box, c, [0, 0, 0], [2.2, 1.25, 1.1]);
        b.add(GEO.box, "#17131a", [0, 0.02, -0.56], [1.95, 1.0, 0.06], [0, 0, 0], 0);
        for (const x of [-0.8, 0, 0.8]) b.add(GEO.box, d, [x, 0.65, 0], [0.12, 0.08, 1.08], [0, 0, 0], 0.02);
        for (const x of [-0.9, 0.9]) for (const y of [-0.4, 0.4]) b.add(GEO.cyl, "#2a262e", [x, y, 0.68], [0.17, 0.12, 0.17], [0, 0, Math.PI / 2]);
        // Tapa abierta hacia la carretera
        b.add(GEO.box, d, [0, -0.62, -0.95], [2.2, 0.09, 0.85], [0.1, 0, 0]);
      });
      const bags: [number, number, number, number, string][] = [[-0.6, 0.3, -0.7, 0.36, "#4a4655"], [0.1, 0.28, -0.85, 0.32, "#5b7fb5"], [0.7, 0.26, -0.6, 0.3, "#4a4655"], [-0.05, 0.62, -0.55, 0.28, "#efe9da"]];
      for (const [x, y, z, s, col] of bags) {
        b.add(GEO.bag, col, [x, y, z], [s, s * 0.85, s], [0, r() * 3, 0.2]);
        b.add(GEO.cone, col, [x, y + s * 0.95, z], [s * 0.3, s * 0.45, s * 0.3], [Math.PI, 0, 0], 0.03);
      }
    },
  },
  {
    // Palés apoyados en aspa y uno ardiendo detrás
    w: 2.3,
    build: (b, r) => {
      const pallet = (at: V3, rot: V3, wood: string, dark: string) =>
        b.group(at, rot, () => {
          for (let i = 0; i < 5; i++) b.add(GEO.box, i % 2 ? wood : dark, [0, -0.6 + i * 0.3, -0.08], [1.35, 0.21, 0.06], [0, 0, (i % 3) * 0.02], 0.035);
          for (const x of [-0.58, 0, 0.58]) b.add(GEO.box, "#7a4f2c", [x, 0, 0.03], [0.13, 1.42, 0.13], [0, 0, 0], 0.03);
        });
      pallet([-0.55, 0.72, -0.1], [0.35, 0.12, 0.08], "#d8a566", "#c08a4c");
      pallet([0.6, 0.76, 0.0], [0.3, -0.18, -0.14], "#c9945a", "#b17c42");
      pallet([0.05, 0.85, 0.55], [-0.25, 0, 0.7], "#a8733c", "#8f5f30");
      if (r() < 0.6) b.fire([0.05, 0.85, 0.5], 1.2, 1.3);
    },
  },
  {
    // Sofá viejo con un neumático y una silla encima
    w: 2.6,
    build: (b, r) => {
      const [c, d] = [["#c8442f", "#94301f"], ["#8a4f9e", "#5f3470"], ["#2f8c94", "#1c5b61"]][Math.floor(r() * 977) % 3];
      b.group([0, 0, 0.1], [0, (r() - 0.5) * 0.3, 0.05], () => {
        b.add(GEO.box, d, [0, 0.35, 0], [2.0, 0.45, 0.9]);
        b.add(GEO.box, c, [0, 0.85, 0.38], [2.0, 0.85, 0.3], [0.14, 0, 0]);
        for (const x of [-1.05, 1.05]) b.add(GEO.box, c, [x, 0.55, -0.02], [0.3, 0.72, 0.95]);
        b.add(GEO.box, c, [-0.46, 0.66, -0.08], [0.86, 0.22, 0.75], [0.05, 0, 0]);
        b.add(GEO.box, c, [0.46, 0.7, -0.1], [0.86, 0.22, 0.75], [-0.1, 0, 0.08]);
        // Relleno que se sale por un roto
        b.add(GEO.ball, "#f3ecd8", [0.5, 0.86, -0.25], [0.2, 0.1, 0.16], [0, 0, 0], 0.025);
      });
      tire(b, [-0.5, 0.98, -0.05], [0.12, 0, 0.1]);
      // Silla patas arriba
      b.group([0.55, 1.25, 0.1], [2.7, 0.5, 0.2], () => {
        b.add(GEO.box, "#e7b13a", [0, 0, 0], [0.55, 0.08, 0.55]);
        b.add(GEO.box, "#e7b13a", [0, 0.38, 0.25], [0.55, 0.45, 0.07]);
        for (const x of [-0.22, 0.22]) for (const z of [-0.22, 0.22]) b.add(GEO.box, "#6a6472", [x, -0.3, z], [0.06, 0.55, 0.06], [0, 0, 0], 0.025);
      });
    },
  },
  {
    // Vallas amarillas de ayuntamiento caídas unas sobre otras, con un tablón a rayas
    w: 2.5,
    build: (b, r) => {
      const fence = (at: V3, rot: V3) =>
        b.group(at, rot, () => {
          for (const y of [-0.5, 0.5]) b.add(GEO.box, "#ffc928", [0, y, 0], [2.1, 0.1, 0.1], [0, 0, 0], 0.03);
          for (let i = 0; i < 8; i++) b.add(GEO.box, "#ffc928", [-1.0 + i * 0.286, 0, 0], [0.07, 1.0, 0.07], [0, 0, 0], 0.03);
        });
      fence([0, 0.62, -0.25], [0.3, 0.06, 0.05]);
      fence([0.1, 0.7, 0.35], [-0.45, -0.1, -0.16 - r() * 0.1]);
      b.group([-0.05, 0.78, -0.52], [0.25, 0, -0.07], () => {
        b.add(GEO.box, "#f4f1e6", [0, 0, 0], [2.2, 0.36, 0.09]);
        for (let i = 0; i < 5; i++) b.add(GEO.box, "#e02b20", [-0.88 + i * 0.44, 0, -0.012], [0.21, 0.345, 0.09], [0, 0, 0], 0);
      });
      b.add(GEO.box, "#8a5a32", [0.4, 0.2, -0.7], [1.5, 0.12, 0.24], [0, 0.3, 0.06]);
    },
  },
  {
    // Parapeto de sacos terreros
    w: 2.3,
    build: (b, r) => {
      const cols = ["#d9c08c", "#c7ab74", "#e4cf9f"];
      let k = Math.floor(r() * 3);
      for (const [y, n, z] of [[0.17, 4, -0.28], [0.17, 4, 0.3], [0.46, 3, -0.18], [0.46, 3, 0.28], [0.75, 3, 0.05], [1.03, 2, 0.05]] as V3[])
        for (let i = 0; i < n; i++) b.add(GEO.bag, cols[k++ % 3], [(i - (n - 1) / 2) * 0.6, y, z], [0.36, 0.18, 0.28], [0, (r() - 0.5) * 0.35, (r() - 0.5) * 0.12]);
    },
  },
];

// Relleno para huecos pequeños: cono, bolsa o señal doblada
function filler(b: Builder, x: number, r: Rnd) {
  if (r() < 0.5) {
    b.add(GEO.box, "#2f2b35", [x, 0.05, 0], [0.62, 0.1, 0.62]);
    b.add(GEO.cone, "#ff6a1a", [x, 0.56, 0], [0.27, 0.95, 0.27]);
    b.add(GEO.cyl, "#ffffff", [x, 0.55, 0], [0.175, 0.16, 0.175], [0, 0, 0], 0);
  } else {
    b.add(GEO.bag, "#4a4655", [x, 0.32, 0], [0.4, 0.34, 0.38], [0, r() * 3, 0.1]);
    b.add(GEO.cone, "#4a4655", [x, 0.72, 0], [0.12, 0.2, 0.12], [Math.PI, 0, 0], 0.03);
  }
}

// Baliza a rayas que marca cada lado del hueco: se ve desde lejos por dónde pasar
function gapPost(b: Builder, x: number) {
  b.group([x, 0, -0.45], [0, 0, 0], () => {
    b.add(GEO.cyl, "#2f2b35", [0, 0.07, 0], [0.32, 0.14, 0.32]);
    for (let i = 0; i < 5; i++) b.add(GEO.cyl, i % 2 ? "#ffffff" : "#e02b20", [0, 0.27 + i * 0.26, 0], [0.13, 0.26, 0.13], [0, 0, 0], 0.045);
    b.add(GEO.cyl, "#2f2b35", [0, 1.44, 0], [0.16, 0.07, 0.16], [0, 0, 0], 0.03);
    b.beacon([0, 1.6, 0]);
  });
}

function buildRun(x0: number, x1: number, seed: number) {
  let s = Math.abs(Math.round(seed * 7919 + x0 * 131 + x1 * 17)) + 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  r();
  const b = new Builder();
  const len = x1 - x0;
  // Elige piezas sin repetir la anterior hasta llenar el tramo y luego las ajusta al ancho exacto
  const picks: number[] = [];
  let used = 0;
  let last = -1;
  const bagOrder = PIECES.map((_, i) => i).sort(() => r() - 0.5);
  let q = 0;
  while (used < len - 0.6 && picks.length < 40) {
    const left = len - used;
    let k = bagOrder[q++ % bagOrder.length];
    if (k === last) k = bagOrder[q++ % bagOrder.length];
    if (left < 1.55) k = -1;
    picks.push(k);
    used += k < 0 ? 0.9 : PIECES[k].w;
    last = k;
  }
  const fit = used > 0 ? len / used : 1;
  let x = x0;
  for (const k of picks) {
    const w = (k < 0 ? 0.9 : PIECES[k].w) * fit;
    if (k < 0) filler(b, x + w / 2, r);
    else {
      const sc = Math.min(1.12, Math.max(0.62, fit));
      const piece = PIECES[k];
      b.group([x + w / 2, 0, 0], [0, 0, 0], () => piece.build(b, r), [sc, Math.max(0.85, sc), sc]);
    }
    x += w;
  }
  // Escombros sueltos delante y detrás
  const n = Math.round(len * 1.5);
  for (let i = 0; i < n; i++) {
    const px = x0 + 0.3 + r() * Math.max(0.1, len - 0.6);
    const pz = (r() < 0.65 ? -1 : 1) * (0.85 + r() * 0.4);
    const t = r();
    if (t < 0.45) b.add(GEO.box, r() < 0.5 ? "#b5563a" : "#cfc6b4", [px, 0.08, pz], [0.28, 0.14, 0.16], [0, r() * 3, 0], 0.03);
    else if (t < 0.75) b.add(GEO.box, "#a8733c", [px, 0.05, pz], [0.75, 0.07, 0.14], [0, (r() - 0.5) * 1.4, 0], 0.03);
    else b.add(GEO.cyl, r() < 0.5 ? "#3f9a5a" : "#d04a34", [px, 0.08, pz], [0.075, 0.28, 0.075], [Math.PI / 2, 0, r() * 3], 0.025);
  }
  if (x0 > -8.5) gapPost(b, x0 + 0.05);
  if (x1 < 8.5) gapPost(b, x1 - 0.05);
  const solid = mergeGeometries(b.solid)!;
  const inkGeo = mergeGeometries(b.ink)!;
  b.solid.forEach((g) => g.dispose());
  b.ink.forEach((g) => g.dispose());
  // Como mucho una hoguera grande cada 5 m, para no tapar la vista
  const fires: Builder["fires"] = [];
  for (const f of b.fires) if (fires.length < 1 + len / 2.5) fires.push(f);
  return { solid, inkGeo, fires, beacons: b.beacons };
}

const beaconGeo = new THREE.SphereGeometry(0.15, 10, 8);
const blink = (m: THREE.Mesh, off: number) => {
  const on = (performance.now() / 420 + off) % 2 < 1.2;
  m.scale.setScalar(on ? 1.15 : 0.75);
};

// Tramo de trinchera entre x0 y x1 (todo en el mismo z)
export function BarricadeRun({ x0, x1, seed = 1 }: { x0: number; x1: number; seed?: number }) {
  const run = useMemo(() => buildRun(x0, x1, seed), [x0, x1, seed]);
  useEffect(
    () => () => {
      run.solid.dispose();
      run.inkGeo.dispose();
    },
    [run],
  );
  return (
    <group>
      <mesh geometry={run.solid} material={mat} castShadow receiveShadow />
      <mesh geometry={run.inkGeo} material={inkMat} />
      {run.fires.map((f, i) => (
        <group key={i}>
          <Fire at={f.at} w={f.w} h={f.h} smoke={f.smoke} />
          {f.smoke && (
            <group position={[f.at[0], 0, f.at[2] - 0.6]}>
              <FireGlow r={2.6} />
            </group>
          )}
        </group>
      ))}
      {run.beacons.map((p, i) => (
        <mesh key={`b${i}`} geometry={beaconGeo} material={beaconMat} position={p} ref={(m) => m && (m.onBeforeRender = () => blink(m, i * 0.5))} />
      ))}
    </group>
  );
}
