import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Builder, GEO, inkMat, mat, prep, type V3 } from "./toonBuild";
import { cap, lathe, smooth, torus } from "./Activista";

// La "Camarada Express": furgoneta soviética de reparto que viene a atropellarte. Diseño propio,
// de morro redondo y cara de pocos amigos. Mira hacia +z; mide unos 2,3 x 5 m.
// La carrocería es una sola malla; aparte van ruedas, banderas, los brazos de los hippies y el rótulo.
export type FurgoState = { t: number; speed: number; steer: number; hit: number; damage: number; brake: number };
export type FurgoRig = { pose: (s: FurgoState) => void };

const RED = "#b8231d", RED2 = "#8e1713", CREAM = "#e8d9b4", CREAM2 = "#cdb98c", GOLD = "#ffc928", IRON = "#4b4e57", CHROME = "#c9ced6", BLACK = "#1b1a1f", RUST = "#8a4a22", MUD = "#6d5236", GLASS = "#26384a";
const L = 0.028;

// Perfil lateral (z hacia delante, y arriba) extruido a lo ancho con cantos redondos
function hull(pts: [number, number, number][], width: number, bevel: number) {
  const s = new THREE.Shape();
  const n = pts.length;
  // Cada punto lleva su radio de curva
  for (let i = 0; i < n; i++) {
    const [z, y, r] = pts[i], a = pts[(i + n - 1) % n], c = pts[(i + 1) % n];
    const da = Math.hypot(a[0] - z, a[1] - y), dc = Math.hypot(c[0] - z, c[1] - y);
    const p1: [number, number] = [z + ((a[0] - z) / da) * r, y + ((a[1] - y) / da) * r], p2: [number, number] = [z + ((c[0] - z) / dc) * r, y + ((c[1] - y) / dc) * r];
    if (i === 0) s.moveTo(...p1);
    else s.lineTo(...p1);
    s.quadraticCurveTo(z, y, ...p2);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 5, curveSegments: 7 });
  g.translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2);
  const out = prep(toCreasedNormals(g, 0.55));
  // Centrada en su propio origen para que el contorno salga parejo
  const c = out.boundingBox!.getCenter(new THREE.Vector3());
  out.translate(-c.x, -c.y, -c.z).computeBoundingBox();
  return { geo: out, at: [c.x, c.y, c.z] as V3 };
}

const plate = (shape: THREE.Shape, d = 0.04, bevel = 0.012) => prep(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 10 }));
const poly = (p: [number, number][]) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));

// Hoz y martillo, de 1 m de alto, mirando a +z
function hammerSickle(d = 0.04) {
  const blade: [number, number][] = [], inner: [number, number][] = [];
  const N = 26, a0 = -2.3, a1 = 2.0, R = 0.44;
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = a0 + (a1 - a0) * u;
    const w = 0.055 + 0.13 * Math.sin(Math.min(1, u * 1.25) * Math.PI) ** 0.8 * (1 - u * 0.35);
    const k = u > 0.98 ? 0.004 : w * (u > 0.75 ? (1 - u) / 0.25 : 1);
    blade.push([Math.cos(a) * R + 0.03, Math.sin(a) * R + 0.08]);
    inner.unshift([Math.cos(a) * (R - k) + 0.03, Math.sin(a) * (R - k) + 0.08]);
  }
  const bar = (cx: number, cy: number, l: number, w: number, a: number) => {
    const c = Math.cos(a), s = Math.sin(a);
    return poly(([[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]] as [number, number][]).map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]));
  };
  const D = -Math.PI / 4;
  return [
    plate(poly([...blade, ...inner]), d),
    plate(bar(-0.355, -0.345, 0.27, 0.105, Math.PI / 4), d), // mango de la hoz
    plate(bar(0.1, -0.09, 0.98, 0.09, D), d * 1.3), // mango del martillo
    plate(bar(-0.225, 0.235, 0.21, 0.42, D), d * 1.6), // cabeza
  ];
}
function star(r: number, d = 0.03) {
  const p: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.42 : r;
    p.push([Math.cos(a) * q, Math.sin(a) * q]);
  }
  return plate(poly(p), d, 0.006);
}
const HS = hammerSickle();
const DISC = prep(new THREE.CylinderGeometry(1, 1, 1, 26));
const emblem = (b: Builder, at: V3, rot: V3, s: number, color = GOLD, line = 0.016) => b.group(at, rot, () => HS.forEach((g) => b.add(g, color, [0, 0, 0], [s, s, s * 0.9], [0, 0, 0], line)));
const blot = (seed: number) => {
  const p: [number, number][] = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2, r = 0.75 + 0.25 * Math.sin(seed * 7 + i * 2.7) + 0.12 * Math.cos(i * 5 + seed);
    p.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return plate(poly(p), 0.02, 0);
};

const W = 2.06; // ancho del cuerpo
const AXF = 1.5, AXR = -1.42, WHEEL_R = 0.46;
export const FURGO = { w: 1.2, l: 2.5 };

// Hippies de melena larga: el que conduce, moreno, con cinta y barba; el copiloto, rubio y con flores
const HIPPIES = [
  { skin: "#e9b48a", hair: "#5a3218", hair2: "#74431f", shirt: "#8a3fc0", dye: ["#ff9f1c", "#2ec4b6", "#ffe14a", "#ff4f8b"], lens: "#d9561e" },
  { skin: "#f0c09a", hair: "#e0b04c", hair2: "#f2cd74", shirt: "#1f9e9a", dye: ["#ffe14a", "#ff5a7d", "#ffffff", "#7a4fd0"], lens: "#7a3fc4" },
];
const RING = prep(new THREE.TorusGeometry(1, 0.09, 5, 16));
const lock = (r: number, len: number, r2: number) => prep(new THREE.LatheGeometry([[0.001, -len - r2], [r2, -len], [r * 0.85, -len * 0.45], [r, 0], [r * 0.7, r * 0.7], [0.001, r]].map(([x, y]) => new THREE.Vector2(x, y)), 7));
const small = prep(new THREE.SphereGeometry(1, 9, 6));
function hippie(b: Builder, side: 1 | -1, v: 0 | 1) {
  const c = HIPPIES[v];
  b.kind = "none";
  b.group([side * (W / 2 + 0.16), 1.74, 1.12], [0.05, side * 0.25, side * -0.2], () => {
    // Camiseta desteñida a manchas de colores
    b.add(smooth, c.shirt, [side * -0.16, -0.08, 0], [0.31, 0.25, 0.23], [0, 0, side * -0.2], 0.018);
    [[0.0, 0.0, 0.2, 0.085], [-0.14, -0.1, 0.205, 0.07], [0.09, -0.12, 0.17, 0.06], [-0.22, 0.03, 0.18, 0.055]].forEach(([x, y, z, r], i) => {
      b.add(small, c.dye[i], [side * x, y, z], [r, r, 0.03], [0, 0, 0], 0);
      b.add(small, c.dye[(i + 1) % 4], [side * x, y, z + 0.012], [r * 0.5, r * 0.5, 0.028], [0, 0, 0], 0);
    });
    b.add(cap(0.075, 0.1), c.skin, [0, 0.2, 0], [1, 1, 1], [0, 0, 0], 0.01);
    // Colgante de la paz
    b.group([side * -0.05, -0.02, 0.255], [-0.15, 0, 0], () => {
      b.add(RING, "#ffd23a", [0, 0, 0], [0.058, 0.058, 0.058], [0, 0, 0], 0.006);
      b.add(GEO.box, "#ffd23a", [0, 0, 0], [0.012, 0.11, 0.012], [0, 0, 0], 0);
      for (const q of [-1, 1]) b.add(GEO.box, "#ffd23a", [q * 0.02, -0.022, 0], [0.012, 0.06, 0.012], [0, 0, q * 0.75], 0);
    });
    b.group([0.01, 0.37, 0.03], [0.08, 0, 0], () => {
      // Melena: masa de atrás y mechones largos que el viento echa hacia atrás
      b.add(smooth, c.hair, [0, 0.055, -0.045], [0.215, 0.2, 0.2], [0, 0, 0], 0.016);
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.02 + (i / 8) * 0.96), x = Math.cos(a) * 0.185, z = -Math.sin(a) * 0.15 - 0.02;
        b.add(lock(0.07, 0.48 + (i % 3) * 0.08, 0.024), i % 2 ? c.hair2 : c.hair, [x, 0.06, z], [1, 1, 1], [0.5 + (i % 2) * 0.16, 0, x * 1.3], 0.013);
      }
      b.add(smooth, c.skin, [0, 0, 0.02], [0.17, 0.195, 0.17], [0, 0, 0], 0.012);
      b.add(smooth, "#e08a6a", [0, -0.02, 0.2], [0.042, 0.045, 0.05], [0, 0, 0], 0.009);
      for (const q of [-1, 1]) {
        // Raya en medio: dos cortinas de pelo que enmarcan la cara
        b.add(smooth, c.hair2, [q * 0.1, 0.15, 0.075], [0.115, 0.07, 0.115], [0.3, 0, q * -0.55], 0.012);
        b.add(lock(0.055, 0.5, 0.022), c.hair, [q * 0.178, 0.08, 0.075], [1, 1, 1], [0.12, 0, q * 0.1], 0.012);
        // Gafas redondas de color y cejas de enfado
        b.add(DISC, c.lens, [q * 0.076, 0.035, 0.185], [0.062, 0.014, 0.062], [Math.PI / 2, 0, 0], 0);
        b.add(small, "#ffffff", [q * 0.076 - 0.02, 0.055, 0.194], [0.016, 0.012, 0.004], [0, 0, 0], 0);
        b.add(RING, "#e8c24a", [q * 0.076, 0.035, 0.188], [0.063, 0.063, 0.063], [0, 0, 0], 0.005);
        b.add(GEO.box, c.hair, [q * 0.078, 0.112, 0.185], [0.1, 0.028, 0.035], [0, q * 0.2, q * 0.4], 0);
        if (v === 0) b.add(smooth, c.hair, [q * 0.05, -0.078, 0.18], [0.07, 0.027, 0.035], [0, q * 0.35, q * -0.35], 0.007); // bigote
      }
      b.add(GEO.box, "#e8c24a", [0, 0.04, 0.2], [0.03, 0.01, 0.01], [0, 0, 0], 0);
      if (v === 0) {
        b.add(smooth, c.hair, [0, -0.16, 0.09], [0.135, 0.12, 0.1], [0, 0, 0], 0.013); // barba
        b.add(smooth, c.hair2, [0, -0.27, 0.1], [0.08, 0.13, 0.065], [0.1, 0, 0], 0.012);
      }
      b.add(GEO.box, "#7d1d1d", [0, -0.112, v ? 0.17 : 0.185], [0.085, 0.045, 0.03], [0.1, 0, 0], v ? 0.006 : 0); // grita
      b.add(GEO.box, "#fff6e0", [0, -0.097, v ? 0.182 : 0.197], [0.07, 0.014, 0.014], [0.1, 0, 0], 0);
      // Cinta en la frente, con dibujo o con flores
      b.add(lathe([[0.222, -0.026], [0.234, 0], [0.222, 0.026]], 20), v ? "#4f9a3a" : "#d8342a", [0, 0.135, 0.005], [1, 1, 0.97], [-0.1, 0, 0], 0.01);
      for (let i = 0; i < 9; i++) {
        const a = -0.35 + (i / 8) * (Math.PI + 0.7), x = Math.cos(a) * 0.236, z = Math.sin(a) * 0.229, y = 0.135 + z * 0.1;
        if (!v) b.add(GEO.ball, i % 2 ? "#ffe14a" : "#ffffff", [x, y, z], [0.017, 0.017, 0.012], [0, 0, 0], 0);
        else {
          b.add(small, ["#ffffff", "#ff7ab0", "#ffd23a"][i % 3], [x, y + 0.012, z], [0.042, 0.042, 0.03], [0, Math.PI / 2 - a, 0], 0.007);
          b.add(GEO.ball, i % 3 === 2 ? "#e0662a" : "#ffc928", [x * 1.13, y + 0.012, z * 1.13], [0.015, 0.015, 0.015], [0, 0, 0], 0);
        }
      }
    });
  });
}

function body() {
  const b = new Builder();
  b.kind = "car";
  const low = hull([[-2.3, 0.42, 0.12], [2.12, 0.42, 0.2], [2.42, 0.78, 0.22], [2.36, 1.32, 0.3], [1.95, 1.5, 0.12], [-2.32, 1.5, 0.08]], W, 0.2);
  const top = hull([[-2.26, 1.1, 0.02], [2.0, 1.1, 0.02], [2.05, 1.36, 0.02], [1.42, 2.34, 0.26], [-2.16, 2.34, 0.3]], W - 0.1, 0.22);
  b.add(low.geo, RED, low.at, [1, 1, 1], [0, 0, 0], L);
  b.add(top.geo, CREAM, top.at, [1, 1, 1], [0, 0, 0], L);
  const X = W / 2;
  // Moldura cromada y bajos sucios de barro
  for (const s of [-1, 1]) {
    b.add(GEO.box, CHROME, [s * (X + 0.012), 1.4, -0.12], [0.035, 0.05, 4.1], [0, 0, 0], 0.01);
    b.add(GEO.box, RED2, [s * (X + 0.004), 0.56, -0.02], [0.03, 0.16, 1.9], [0, 0, 0], 0);
    // Aletas y huecos de las ruedas
    for (const z of [AXF, AXR]) {
      b.add(prep(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 22, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2)), BLACK, [s * (X - 0.012), 0.5, z], [1, 1, 1], [s > 0 ? 0 : 0, 0, 0], 0);
      b.add(prep(new THREE.TorusGeometry(0.62, 0.065, 7, 18, Math.PI).rotateY(Math.PI / 2)), RED2, [s * (X + 0.02), 0.5, z], [1.5, 1, 1], [0, 0, 0], 0.016);
    }
    // Barro y óxido
    b.kind = "none";
    [[1, 0.56, 0.72, 0.34, 0.1], [2, 0.6, -0.72, 0.42, 0.12], [3, 0.62, -2.05, 0.2, 0.16], [4, 0.58, 0.1, 0.4, 0.08]].forEach(([q, y, z, w, h]) => b.add(blot(q), MUD, [s * (X + 0.008), y, z], [w, h, 0.6], [0, (s * Math.PI) / 2, 0], 0));
    [[5, 1.2, -2.0, 0.12, 0.15], [6, 1.28, 0.86, 0.1, 0.07], [7, 0.8, -0.56, 0.08, 0.1]].forEach(([q, y, z, w, h]) => b.add(blot(q), RUST, [s * (X + 0.008), y, z], [w, h, 0.6], [0, (s * Math.PI) / 2, 0], 0));
    b.kind = "car";
    // Puertas y tiradores
    for (const z of [0.8, -0.68]) b.add(GEO.box, RED2, [s * (X + 0.004), 1.0, z], [0.02, 0.72, 0.022], [0, 0, 0], 0);
    b.add(GEO.box, CHROME, [s * (X + 0.03), 1.26, 0.64], [0.05, 0.05, 0.2], [0, 0, 0], 0.012);
    // Símbolo grande en el lateral
    emblem(b, [s * (X + 0.012), 0.99, 0.02], [0, (s * Math.PI) / 2, 0], 0.7);
    // Ventanillas con goma negra
    const U = X - 0.045;
    b.add(plate(poly([[-0.5, 0], [0.62, 0], [0.24, 0.56], [-0.5, 0.56]]), 0.03, 0.03), BLACK, [s * U, 1.58, 0.98], [s > 0 ? -1 : 1, 1, 0.8], [0, (s * Math.PI) / 2, 0], 0);
    b.add(plate(poly([[-0.43, 0.05], [0.5, 0.05], [0.19, 0.5], [-0.43, 0.5]]), 0.03, 0.01), GLASS, [s * (U + 0.03), 1.58, 0.98], [s > 0 ? -1 : 1, 1, 0.8], [0, (s * Math.PI) / 2, 0], 0);
    for (const z of [-0.35, -1.45]) {
      b.add(GEO.box, BLACK, [s * (U + 0.02), 1.86, z], [0.05, 0.54, 0.86], [0, 0, 0], 0);
      b.add(GEO.box, GLASS, [s * (U + 0.045), 1.86, z], [0.04, 0.42, 0.74], [0, 0, 0], 0);
      // Cortinilla roja
      b.add(GEO.box, RED2, [s * (U + 0.06), 2.0, z], [0.03, 0.14, 0.74], [0, 0, 0], 0);
      b.add(GEO.box, "#9fc0d6", [s * (U + 0.067), 1.82, z + 0.12], [0.01, 0.2, 0.05], [0.5, 0, 0], 0);
    }
    // Retrovisor
    b.add(GEO.cyl, IRON, [s * (X + 0.08), 1.52, 1.86], [0.018, 0.24, 0.018], [0, 0, s * 1.3], 0.01);
    b.add(GEO.box, IRON, [s * (X + 0.2), 1.57, 1.86], [0.13, 0.2, 0.05], [0, s * 0.2, 0], 0.016);
  }
  // Parabrisas partido en dos, siguiendo la caída del frente
  const tilt = -Math.atan2(2.05 - 1.42, 2.34 - 1.36);
  b.group([0, 1.86, 1.745], [tilt, 0, 0], () => {
    b.add(GEO.box, BLACK, [0, 0, 0], [1.62, 0.74, 0.06], [0, 0, 0], 0);
    for (const s of [-1, 1]) {
      b.add(GEO.box, GLASS, [s * 0.4, 0, 0.03], [0.7, 0.6, 0.04], [0, 0, 0], 0);
      b.add(GEO.box, "#9fc0d6", [s * 0.4 + 0.12, 0.04, 0.052], [0.05, 0.5, 0.01], [0, 0, -0.5], 0);
      b.add(GEO.box, "#9fc0d6", [s * 0.4 + 0.22, 0.04, 0.052], [0.02, 0.42, 0.01], [0, 0, -0.5], 0);
      b.add(GEO.box, IRON, [s * 0.36, -0.2, 0.08], [0.03, 0.44, 0.02], [0, 0, s * 0.9], 0); // limpias
    }
  });
  // Visera: dos cejas inclinadas que le dan cara de enfado
  for (const s of [-1, 1]) b.add(GEO.box, RED, [s * 0.46, 2.27, 1.62], [0.98, 0.07, 0.34], [0.35, 0, s * 0.14], 0.02);

  // ----- Morro -----
  const F = 2.41;
  // Faros saltones con párpado
  for (const s of [-1, 1]) {
    b.add(DISC, RED, [s * 0.7, 0.98, F - 0.06], [0.27, 0.22, 0.27], [Math.PI / 2, 0, 0], 0.022);
    b.add(DISC, CHROME, [s * 0.7, 0.98, F + 0.07], [0.235, 0.05, 0.235], [Math.PI / 2, 0, 0], 0.014);
    b.kind = "none";
    b.add(smooth, "#fff3a8", [s * 0.7, 0.98, F + 0.07], [0.19, 0.19, 0.09], [0, 0, 0], 0);
    b.kind = "car";
    b.add(GEO.box, RED2, [s * 0.69, 1.16, F + 0.1], [0.5, 0.15, 0.17], [0.1, 0, s * 0.38], 0.018);
    b.add(GEO.box, "#ff9a1f", [s * 0.86, 0.7, F - 0.03], [0.14, 0.08, 0.08], [0, 0, 0], 0.012);
  }
  // Escudo redondo con la hoz y el martillo
  b.add(DISC, GOLD, [0, 0.99, F - 0.02], [0.34, 0.1, 0.34], [Math.PI / 2, 0, 0], 0.018);
  b.add(DISC, "#d32a20", [0, 0.99, F + 0.005], [0.3, 0.1, 0.3], [Math.PI / 2, 0, 0], 0);
  emblem(b, [0, 0.985, F + 0.055], [0, 0, 0], 0.47);
  // Rejilla de dientes
  b.add(GEO.box, BLACK, [0, 0.62, F - 0.09], [0.94, 0.17, 0.12], [0.1, 0, 0], 0.014);
  for (let i = -4; i <= 4; i++) b.add(GEO.box, CHROME, [i * 0.1, 0.62, F - 0.03], [0.045, 0.15, 0.05], [0.1, 0, 0], 0);
  // Parachoques de raíl con ariete
  b.kind = "metal";
  b.add(GEO.box, IRON, [0, 0.42, F + 0.13], [2.2, 0.2, 0.15], [0, 0, 0], 0.024);
  for (const s of [-1, 1]) {
    b.add(GEO.box, IRON, [s * 1.12, 0.42, F - 0.05], [0.14, 0.2, 0.42], [0, s * 0.35, 0], 0.024);
    b.add(GEO.box, IRON, [s * 0.36, 0.42, F + 0.02], [0.1, 0.12, 0.3], [0, 0, 0], 0.014);
    for (const x of [0.52, 0.8, 1.02]) b.add(GEO.ball, CHROME, [s * x, 0.42, F + 0.21], [0.035, 0.035, 0.025], [0, 0, 0], 0.008);
  }
  // ----- Techo -----
  b.kind = "car";
  const T = 2.345;
  b.add(GEO.box, RED, [0, T, -0.72], [1.5, 0.05, 2.06], [0, 0, 0], 0.02); // lona roja
  b.add(GEO.box, GOLD, [0, T + 0.012, -0.72], [1.4, 0.045, 1.96], [0, 0, 0], 0);
  b.add(GEO.box, RED, [0, T + 0.024, -0.72], [1.32, 0.045, 1.88], [0, 0, 0], 0);
  emblem(b, [0, T + 0.04, -0.72], [-Math.PI / 2, 0, 0], 1.24);
  // Megáfonos
  const horn = lathe([[0.05, -0.36], [0.075, -0.3], [0.08, -0.16], [0.11, -0.02], [0.18, 0.12], [0.29, 0.22], [0.3, 0.25], [0.26, 0.235], [0.15, 0.12], [0.04, 0]], 18);
  for (const s of [-1, 1]) {
    b.add(GEO.cyl, IRON, [s * 0.38, T + 0.12, 0.78], [0.03, 0.3, 0.03], [0, 0, 0], 0.012);
    b.group([s * 0.38, T + 0.33, 0.82], [Math.PI / 2 - 0.12, 0, -s * 0.28], () => {
      b.add(horn, CREAM2, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0.02);
      b.add(torus(0.292, 0.024), RED, [0, 0.245, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0.01);
      b.add(GEO.ball, BLACK, [0, 0.03, 0], [0.07, 0.07, 0.07], [0, 0, 0], 0);
    });
  }
  // ----- Trasera -----
  const B = -2.33;
  b.group([0, 1.05, B - 0.12], [Math.PI / 2, 0, 0], () => {
    b.kind = "rubber";
    b.add(GEO.tire, BLACK, [0, 0, 0], [0.78, 0.8, 0.78], [0, 0, 0], 0.02);
    b.kind = "car";
    b.add(GEO.cyl, RED2, [0, -0.02, 0], [0.2, 0.2, 0.2], [0, 0, 0], 0);
  });
  b.add(GEO.box, IRON, [0, 0.44, B - 0.08], [2.0, 0.16, 0.12], [0, 0, 0], 0.02);
  for (const s of [-1, 1]) {
    b.add(GEO.box, "#ff3b25", [s * 0.86, 0.86, B], [0.14, 0.24, 0.06], [0, 0, 0], 0.014);
    b.add(GEO.box, GLASS, [s * 0.42, 1.88, -2.2], [0.6, 0.4, 0.08], [0.1, 0, 0], 0.03);
    // Mástiles
    b.add(GEO.cyl, "#7a5230", [s * 0.86, 2.75, -1.92], [0.028, 1.7, 0.028], [-0.14, 0, s * -0.08], 0.012);
    b.add(star(0.12), GOLD, [s * 0.86 + s * 0.07, 3.62, -2.06], [1, 1, 1], [0, 0, 0], 0.012);
  }
  // Escape
  b.kind = "metal";
  b.add(GEO.cyl, IRON, [-0.7, 0.36, B - 0.12], [0.075, 0.5, 0.075], [Math.PI / 2 - 0.2, 0, 0], 0.014);

  // ----- Los dos hippies, cada uno asomado por su ventanilla -----
  hippie(b, 1, 0);
  hippie(b, -1, 1);
  return b.merge();
}

export function wheel() {
  const b = new Builder();
  b.group([0, 0, 0], [0, 0, Math.PI / 2], () => {
    b.kind = "rubber";
    b.add(GEO.tire, "#232127", [0, 0, 0], [WHEEL_R / 0.52, 0.85, WHEEL_R / 0.52], [0, 0, 0], 0.022);
    b.kind = "car";
    b.add(DISC, CREAM2, [0, 0, 0], [0.245, 0.24, 0.245], [0, 0, 0], 0);
    for (const s of [-1, 1]) b.group([0, s * 0.125, 0], [s * -Math.PI / 2, 0, 0], () => b.add(star(0.17), RED, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0));
  });
  return b.merge();
}
// Brazo en alto: el que conduce enseña el puño; el copiloto, con todo el morro, hace la V de la paz
function arm(v: 0 | 1) {
  const b = new Builder(), c = HIPPIES[v];
  b.kind = "none";
  b.add(cap(0.085, 0.24, 0.075), c.shirt, [0, 0, 0], [1, 1, 1], [Math.PI, 0, 0], 0.014);
  b.add(small, c.dye[0], [0, 0.12, 0.05], [0.06, 0.06, 0.045], [0, 0, 0], 0);
  b.add(cap(0.066, 0.2, 0.052), c.skin, [0, 0.27, 0], [1, 1, 1], [Math.PI - 0.5, 0, 0], 0.014);
  b.add(torus(0.058, 0.016), c.dye[1], [0, 0.42, 0.085], [1, 1, 1], [Math.PI / 2 - 0.5, 0, 0], 0.006); // pulsera
  b.add(small, c.skin, [0, 0.52, 0.14], [0.085, 0.085, 0.08], [0, 0, 0], 0.014);
  if (v) {
    for (const q of [-1, 1]) b.add(cap(0.026, 0.17, 0.022), c.skin, [q * 0.026, 0.57, 0.14], [1, 1, 1], [Math.PI, 0, q * 0.3], 0.009);
    for (const q of [-0.03, 0.01]) b.add(small, c.skin, [q, 0.53, 0.205], [0.022, 0.036, 0.03], [0, 0, 0], 0.006);
  } else for (let i = 0; i < 4; i++) b.add(small, c.skin, [-0.05 + i * 0.034, 0.54, 0.205], [0.022, 0.04, 0.03], [0, 0, 0], 0.006);
  b.add(small, c.skin, [-0.03, 0.495, 0.215], [0.05, 0.02, 0.025], [0, 0, 0.3], 0.006);
  return b.merge();
}

// Bandera: tela y dibujo en una sola malla que ondea moviendo sus vértices. Cuelga hacia +x
const FW = 1.25, FH = 0.78;
function flag() {
  const b = new Builder();
  b.kind = "none";
  b.add(prep(new THREE.BoxGeometry(1, 1, 1, 14, 3, 1)), "#cf2219", [FW / 2, 0, 0], [FW, FH, 0.02], [0, 0, 0], 0.02);
  for (const z of [1, -1]) b.group([0.36, 0.06, z * 0.008], [0, z > 0 ? 0 : Math.PI, 0], () => HS.forEach((g) => b.add(g, GOLD, [0, 0, 0], [0.5, 0.5, 0.2], [0, 0, 0], 0)));
  return b.merge();
}
const waveFlag = (g: THREE.BufferGeometry, base: Float32Array, t: number) => {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = base[i * 3], y = base[i * 3 + 1], u = Math.max(0, x / FW);
    p.setXYZ(i, x * (1 - 0.06 * u), y + Math.sin(u * 5 - t * 9) * 0.05 * u - u * u * 0.06, base[i * 3 + 2] + Math.sin(u * 7 - t * 11 + y * 1.4) * 0.17 * u);
  }
  p.needsUpdate = true;
};

function signTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f4ead0";
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#c2221b";
  g.fillRect(12, 12, 1000, 140);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#ffd23a";
  g.font = "900 104px Impact, 'Arial Black', sans-serif";
  g.fillText("CAMARADA EXPRESS", 512, 86, 960);
  g.fillStyle = "#17151a";
  g.font = "900 84px Impact, 'Arial Black', sans-serif";
  g.fillText("CCCP·1917", 256, 210, 440);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// Rótulo del frente, matrícula de delante y de detrás: tres rectángulos con la misma lámina
function signGeo() {
  const quad = (w: number, h: number, uv: [number, number, number, number], m: THREE.Matrix4) => {
    const g = new THREE.PlaneGeometry(w, h);
    const a = g.attributes.uv;
    for (let i = 0; i < 4; i++) a.setXY(i, a.getX(i) ? uv[2] : uv[0], a.getY(i) ? uv[3] : uv[1]);
    return g.applyMatrix4(m);
  };
  const at = (x: number, y: number, z: number, rx = 0, ry = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, "YXZ")));
  const parts = [quad(1.5, 0.23, [0.008, 0.39, 0.992, 0.96], at(0, 1.43, 2.292, -0.95)), quad(0.62, 0.17, [0.03, 0.02, 0.47, 0.38], at(0, 0.42, 2.625)), quad(0.62, 0.17, [0.03, 0.02, 0.47, 0.38], at(0, 0.44, -2.475, 0, Math.PI))];
  const g = new THREE.BufferGeometry();
  const idx: number[] = [];
  for (const k of ["position", "normal", "uv"] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(parts.flatMap((q) => Array.from(q.attributes[k].array)), k === "uv" ? 2 : 3));
  parts.forEach((_, i) => idx.push(...[0, 2, 1, 2, 3, 1].map((v) => v + i * 4)));
  g.setIndex(idx);
  return g;
}

export const FurgonetaModel = forwardRef<FurgoRig, { scale?: number }>(function FurgonetaModel({ scale = 1 }, ref) {
  const g = useMemo(() => {
    const f = flag();
    return { body: body(), wheel: wheel(), arms: [arm(0), arm(1)], flags: [0, 1].map(() => ({ solid: f.solid.clone(), ink: f.ink.clone() })), fs: f.solid.attributes.position.array.slice() as Float32Array, fi: f.ink.attributes.position.array.slice() as Float32Array, sign: signGeo(), signMat: new THREE.MeshToonMaterial({ map: signTexture() }) };
  }, []);
  const chassis = useRef<THREE.Group>(null), arms = useRef<(THREE.Group | null)[]>([]);
  const wheels = useRef<(THREE.Group | null)[]>([]), flags = useRef<(THREE.Group | null)[]>([]);
  const roll = useRef(0), last = useRef(-1);
  useImperativeHandle(ref, () => ({
    pose({ t, speed, steer, hit, damage, brake }) {
      const dt = last.current < 0 ? 0 : Math.min(0.1, Math.max(0, t - last.current));
      last.current = t;
      roll.current += (speed * dt) / WHEEL_R;
      const c = chassis.current;
      if (c) {
        // Va dando botes; al frenar hinca el morro y en las curvas se vence hacia fuera
        const v = Math.min(1, speed / 10);
        c.position.y = Math.abs(Math.sin(t * 8.5)) * 0.055 * v + Math.sin(t * 38) * 0.008;
        c.rotation.x = Math.sin(t * 8.5 + 0.8) * 0.022 * v + brake * 0.09;
        c.rotation.z = -steer * 0.1 + Math.sin(t * 5.3) * 0.018 * v + Math.sin(t * 60) * hit * 0.03;
      }
      wheels.current.forEach((w, i) => w && w.rotation.set(roll.current, i < 2 ? steer * 0.45 : 0, 0, "YXZ"));
      // Puño que amenaza y V de la paz que saluda
      arms.current[0]?.rotation.set(-0.25 + Math.sin(t * 13) * 0.32, 0, -0.75 + Math.sin(t * 6.5) * 0.12);
      arms.current[1]?.rotation.set(-0.1, 0, 0.7 + Math.sin(t * 5) * 0.28);
      g.flags.forEach((f, i) => {
        const h = flags.current[i];
        if (!h) return;
        h.visible = damage < (i ? 0.75 : 0.45); // las va perdiendo
        if (h.visible) {
          waveFlag(f.solid, g.fs, t + i * 0.7);
          waveFlag(f.ink, g.fi, t + i * 0.7);
        }
      });
    },
  }));
  const pair = (q: { solid: THREE.BufferGeometry; ink: THREE.BufferGeometry }, shadow = true) => (
    <>
      <mesh geometry={q.solid} material={mat} castShadow={shadow} frustumCulled={false} />
      <mesh geometry={q.ink} material={inkMat} frustumCulled={false} />
    </>
  );
  return (
    <group scale={scale}>
      <group ref={chassis}>
        {pair(g.body)}
        <mesh geometry={g.sign} material={g.signMat} />
        {[1, -1].map((s, i) => (
          <group key={`a${s}`} ref={(el) => (arms.current[i] = el)} position={[s * (W / 2 + 0.28), 1.74, 1.12]}>{pair(g.arms[i])}</group>
        ))}
        {[-1, 1].map((s, i) => (
          // Ondean hacia atrás y algo hacia fuera
          <group key={s} ref={(el) => (flags.current[i] = el)} position={[s * 0.92, 3.12, -2.0]} rotation={[0, Math.PI / 2 + s * 0.35, 0]}>{pair(g.flags[i])}</group>
        ))}
      </group>
      {[[1, AXF], [-1, AXF], [1, AXR], [-1, AXR]].map(([s, z], i) => (
        <group key={i} ref={(el) => (wheels.current[i] = el)} position={[s * (W / 2 - 0.09), WHEEL_R, z]}>{pair(g.wheel)}</group>
      ))}
    </group>
  );
});
