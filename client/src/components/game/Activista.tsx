import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import * as THREE from "three";
import { Builder, GEO, inkMat, mat, prep, type V3 } from "./toonBuild";

// Las tres activistas de morado de Madrid. Cada una con su cara, peinado, ropa y manera de
// moverse: la del megáfono (0), la de la pancarta (1) y la del puño en alto (2).
// El cuerpo son piezas articuladas ya fundidas; los pies se quedan clavados en el suelo y dan
// un paso cuando el cuerpo se aleja de ellos, así que no patinan. Miran hacia +z.
export type ActivistaState = { t: number; x: number; z: number; wind: number; thrown: number; hit: number; fall: number };
export type ActivistaRig = { pose: (s: ActivistaState, dt: number) => void; hand: THREE.Object3D };
type Variant = 0 | 1 | 2;

export const smooth = prep(new THREE.SphereGeometry(1, 18, 13));
export const cap = (r: number, len: number, r2 = r) => {
  // Hueso ahusado que cuelga desde su origen
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 5; i++) pts.push(new THREE.Vector2(Math.sin((i / 5) * Math.PI * 0.5) * r, Math.cos((i / 5) * Math.PI * 0.5) * r));
  for (let i = 0; i <= 5; i++) pts.push(new THREE.Vector2(Math.cos((i / 5) * Math.PI * 0.5) * r2, -len - Math.sin((i / 5) * Math.PI * 0.5) * r2));
  pts.forEach((p) => (p.x = Math.max(0.0005, p.x)));
  return prep(new THREE.LatheGeometry(pts.reverse(), 12));
};
export const lathe = (p: [number, number][], seg = 18, a0 = 0, a1 = Math.PI * 2) => prep(new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg, a0, a1));
export const torus = (r: number, t: number, arc = Math.PI * 2) => prep(new THREE.TorusGeometry(r, t, 7, 22, arc));
const L = 0.013;
export const TH = 0.45, SH = 0.45, UP = 0.27, FO = 0.25;
const HIP = 0.93;

const LOOK = [
  { skin: "#f1c3a0", lip: "#c2415a", hair: "#7a35b8", hair2: "#a05be0", iris: "#3f7a4a", jeans: "#3a5578", cuff: "#6f8fb5", shoe: "#c8402f", tempo: 5.1, tee: "#7b2fa8" },
  { skin: "#d99a6c", lip: "#a8323f", hair: "#4b2478", hair2: "#8a45c9", iris: "#5a3a22", jeans: "#2b3350", cuff: "#2b3350", shoe: "#f2f0ea", tempo: 4.3, tee: "#8a35b5" },
  { skin: "#b87a4e", lip: "#8c2a3a", hair: "#9a48d0", hair2: "#c07bee", iris: "#3a2416", jeans: "#54606f", cuff: "#8a96a5", shoe: "#5a2a86", tempo: 6.0, tee: "#5f2590" },
] as const;

export type Geo = { solid: THREE.BufferGeometry; ink: THREE.BufferGeometry };
export const make = (fn: (b: Builder) => void): Geo => {
  const b = new Builder();
  b.kind = "none";
  fn(b);
  return b.merge();
};
const TORSO: [number, number][] = [[0.001, -0.06], [0.15, -0.04], [0.158, 0.02], [0.13, 0.1], [0.126, 0.15], [0.148, 0.23], [0.168, 0.31], [0.166, 0.37], [0.14, 0.43], [0.085, 0.475], [0.055, 0.5], [0.001, 0.5]];

function buildParts(v: Variant) {
  const c = LOOK[v];
  const seam = "#c9a25b";
  return {
    hips: make((b) => {
      b.add(smooth, c.jeans, [0, -0.02, -0.01], [0.172, 0.125, 0.132], [0, 0, 0], L);
      if (v === 1) b.add(lathe([[0.166, 0.045], [0.16, 0.092], [0.12, 0.094]]), v === 1 ? "#2a1c14" : c.jeans, [0, 0, 0], [1, 1, 0.82], [0, 0, 0], 0.008);
      if (v === 1) b.add(GEO.box, "#e0b94a", [0, 0.067, 0.137], [0.05, 0.04, 0.012], [0, 0, 0], 0.006);
      b.add(GEO.box, seam, [0, -0.01, 0.127], [0.008, 0.09, 0.008], [0.1, 0, 0], 0);
      for (const s of [-1, 1]) {
        b.add(GEO.box, seam, [s * 0.1, 0.02, 0.112], [0.07, 0.007, 0.006], [0, s * 0.5, s * -0.6], 0); // bolsillo
        b.add(GEO.box, new THREE.Color(c.jeans).multiplyScalar(0.8).getStyle(), [s * 0.075, -0.03, -0.138], [0.075, 0.075, 0.008], [-0.1, 0, 0], 0);
      }
    }),
    torso: make((b) => {
      b.add(lathe(v === 1 ? TORSO.map(([q, y]) => [y < 0.08 ? q * 0.84 : q, y] as [number, number]) : TORSO), c.tee, [0, 0, 0], [1, 1, 0.78], [0, 0, 0], L);
      b.add(smooth, c.tee, [0, 0.31, 0.055], [0.142, 0.075, 0.088], [0, 0, 0], v === 0 ? 0 : 0.006); // pecho
      b.add(cap(0.052, 0.1, 0.05), c.skin, [0, 0.58, 0.0], [1, 1, 1], [0.1, 0, 0], 0.01); // cuello
      if (v === 0) b.add(lathe([[0.178, -0.075], [0.176, -0.03], [0.14, 0.06]]), c.tee, [0, 0, -0.006], [1, 1, 0.9], [0, 0, 0], 0.008); // bajo de la camiseta
      if (v === 0) {
        // Chaqueta vaquera abierta sobre la camiseta
        const D = "#5b82b0", D2 = "#46688f";
        b.add(lathe([[0.19, -0.03], [0.165, 0.1], [0.16, 0.2], [0.186, 0.31], [0.182, 0.38], [0.15, 0.455], [0.095, 0.49]], 18, 0.62, Math.PI * 2 - 1.24), D, [0, 0, 0], [1, 1, 0.86], [0, 0, 0], 0.013);
        b.add(lathe([[0.196, -0.055], [0.196, -0.012]], 18, 0.62, Math.PI * 2 - 1.24), D2, [0, 0, 0], [1, 1, 0.86], [0, 0, 0], 0.008);
        for (const s of [-1, 1]) {
          b.add(GEO.box, D2, [s * 0.1, 0.2, 0.128], [0.026, 0.46, 0.022], [-0.06, s * 0.45, s * -0.07], 0.008); // canto delantero
          b.add(GEO.box, D2, [s * 0.075, 0.455, 0.075], [0.09, 0.022, 0.06], [0.5, s * 0.5, s * -0.45], 0.008); // solapa
          for (const y of [0.08, 0.18, 0.28, 0.37]) b.add(GEO.ball, "#d9b45a", [s * 0.103, y, 0.145 + (y > 0.2 ? 0.006 : -0.004)], [0.011, 0.011, 0.008], [0, 0, 0], 0);
          b.add(GEO.box, D2, [s * 0.135, 0.3, 0.108], [0.055, 0.018, 0.02], [0, s * 0.85, 0], 0.006);
        }
        // Chapa violeta en la solapa
        b.add(GEO.cyl, "#c98aff", [0.128, 0.375, 0.118], [0.022, 0.012, 0.022], [Math.PI / 2, 0, -0.7], 0.006);
      }
      if (v === 1) {
        // Pañuelo morado claro al cuello, con el nudo y las dos puntas
        b.add(torus(0.078, 0.034), "#c58af0", [0, 0.5, 0.005], [1, 1.05, 1], [Math.PI / 2 - 0.25, 0, 0], 0.01);
        b.add(GEO.ball, "#c58af0", [0.03, 0.465, 0.1], [0.032, 0.028, 0.026], [0, 0, 0], 0.009);
        for (const s of [-1, 1]) b.add(GEO.cone, "#b478e4", [0.03 + s * 0.035, 0.405, 0.125], [0.03, 0.12, 0.012], [Math.PI + 0.15, 0, s * 0.35], 0.008);
      }
      if (v === 2) {
        // Sudadera: capucha caída, bolsillo, cordones y elástico
        const D = "#4b1c74";
        b.add(torus(0.095, 0.045), c.tee, [0, 0.475, -0.035], [1.12, 1, 1.1], [Math.PI / 2 + 0.35, 0, 0], 0.012);
        b.add(smooth, D, [0, 0.42, -0.125], [0.12, 0.1, 0.06], [0.35, 0, 0], 0.012);
        b.add(GEO.box, D, [0, 0.09, 0.105], [0.19, 0.09, 0.02], [-0.05, 0, 0], 0.008);
        for (const s of [-1, 1]) {
          b.add(GEO.cyl, "#f4f0ff", [s * 0.035, 0.4, 0.142], [0.007, 0.12, 0.007], [0.12, 0, s * 0.05], 0.004);
          b.add(GEO.ball, "#f4f0ff", [s * 0.031, 0.335, 0.153], [0.011, 0.014, 0.011], [0, 0, 0], 0.004);
        }
        b.add(lathe([[0.176, -0.085], [0.188, -0.05], [0.184, 0.0], [0.15, 0.06]]), D, [0, 0, -0.006], [1.02, 1, 0.97], [0, 0, 0], 0.008);
      }
      // Bandolera cruzada con la bolsa a la espalda: de ahí saca lo que lanza
      b.group([-0.03, 0.23, 0.0], [0, 0, -0.62], () => b.add(torus(1, 0.075), "#6b4a33", [0, 0, 0], [v === 0 ? 0.168 : 0.156, 0.272, 0.2], [0, Math.PI / 2, 0], 0.004));
      b.add(GEO.box, "#a8794f", [-0.215, 0.0, -0.05], [0.075, 0.18, 0.17], [0, 0, 0.08], 0.011);
      b.add(GEO.box, "#8d6340", [-0.222, 0.06, -0.05], [0.082, 0.075, 0.178], [0, 0, 0.08], 0.008);
    }),
    head: make((b) => head(b, v)),
    // Pelo suelto, aparte, para que se mueva
    tail: make((b) => {
      if (v === 0) {
        for (const [x, y, z, w, h, col] of [[0, -0.12, -0.035, 0.15, 0.22, c.hair], [-0.09, -0.16, -0.01, 0.07, 0.2, c.hair2], [0.09, -0.17, -0.01, 0.07, 0.21, c.hair], [0.03, -0.25, -0.05, 0.085, 0.15, c.hair2]] as const) b.add(smooth, col, [x, y, z], [w, h, 0.065], [0.08, 0, x * 0.9], 0.011);
      } else if (v === 1) {
        b.add(torus(0.036, 0.016), "#ffd34d", [0, 0, 0], [1, 1, 1], [0.6, 0, 0], 0.006);
        b.add(smooth, c.hair, [0, -0.07, -0.07], [0.066, 0.12, 0.062], [0.5, 0, 0], 0.011);
        b.add(smooth, c.hair2, [0.012, -0.2, -0.11], [0.055, 0.13, 0.05], [0.12, 0, 0], 0.011);
        b.add(GEO.cone, c.hair2, [0.005, -0.34, -0.115], [0.038, 0.12, 0.036], [Math.PI - 0.05, 0, 0], 0.009);
      } else b.add(GEO.ball, c.hair, [0, 0.05, 0.05], [0.02, 0.02, 0.02], [0, 0, 0], 0);
    }),
    jaw: make((b) => {
      // Boca abierta: interior oscuro, dientes, lengua y labios
      b.add(smooth, "#4a1220", [0, 0, 0], [0.043, 0.04, 0.02], [0, 0, 0], 0);
      b.add(GEO.box, "#ffffff", [0, 0.02, 0.012], [0.054, 0.012, 0.014], [0, 0, 0], 0);
      b.add(smooth, "#e0647a", [0, -0.02, 0.011], [0.026, 0.013, 0.012], [0, 0, 0], 0);
      b.add(torus(0.043, 0.0095), c.lip, [0, 0, 0.008], [1, 0.93, 0.8], [0, 0, 0], 0);
    }),
    upper: make((b) => {
      if (v === 1) {
        b.add(cap(0.045, UP, 0.04), c.skin, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0.011);
        b.add(cap(0.062, 0.1, 0.06), c.tee, [0, 0.005, 0], [1, 1, 1], [0, 0, 0], L);
      } else b.add(cap(v === 2 ? 0.064 : 0.06, UP, v === 2 ? 0.058 : 0.052), v === 0 ? "#5b82b0" : c.tee, [0, 0, 0], [1, 1, 1], [0, 0, 0], L);
    }),
    foreL: make((b) => fore(b, v, 1)),
    foreR: make((b) => fore(b, v, -1)),
    thigh: make((b) => {
      b.add(cap(0.092, TH, 0.066), c.jeans, [0, 0, 0], [1, 1, 1.03], [0, 0, 0], L);
      b.add(GEO.box, "#c9a25b", [0.0, -0.2, 0.082], [0.005, 0.26, 0.004], [0.05, 0, 0], 0);
      if (v === 2) for (const y of [-0.36, -0.39, -0.42]) b.add(GEO.box, c.skin, [0, y, 0.066], [0.075, 0.013, 0.012], [0, 0, 0.1], 0); // rotos
    }),
    shin: make((b) => {
      b.add(cap(0.066, SH - 0.1, v === 1 ? 0.046 : 0.058), c.jeans, [0, 0, 0], [1, 1, 1], [0, 0, 0], L);
      b.add(GEO.cyl, c.cuff, [0, -SH + 0.115, 0], [v === 1 ? 0.052 : 0.066, 0.05, v === 1 ? 0.052 : 0.066], [0, 0, 0], 0.009); // vuelta del bajo
      b.add(GEO.cyl, v === 1 ? "#2a2230" : c.skin, [0, -SH + 0.07, 0], [0.038, 0.06, 0.038], [0, 0, 0], 0.008);
      // Zapatilla con suela, puntera y cordones
      b.add(smooth, c.shoe, [0, -SH + 0.012, 0.045], [0.056, 0.05, 0.118], [0.08, 0, 0], 0.011);
      b.add(smooth, c.shoe, [0, -SH + 0.045, -0.01], [0.05, 0.052, 0.06], [0, 0, 0], 0.009);
      b.add(GEO.box, "#fbfaf4", [0, -SH - 0.03, 0.045], [0.108, 0.026, 0.23], [0, 0, 0], 0.009);
      b.add(smooth, "#fbfaf4", [0, -SH - 0.002, 0.128], [0.046, 0.034, 0.042], [0, 0, 0], 0.004);
      for (const z of [0.04, 0.066, 0.09]) b.add(GEO.box, "#ffffff", [0, -SH + 0.063 - (z - 0.04) * 0.45, z], [0.052, 0.008, 0.01], [0.35, 0, 0], 0);
    }),
  };
}

function head(b: Builder, v: Variant) {
  const c = LOOK[v];
  const dark = new THREE.Color(c.hair).multiplyScalar(0.62).getStyle();
  // Cráneo, mandíbula, pómulos, nariz y orejas
  b.add(smooth, c.skin, [0, 0.02, 0], [0.15, 0.165, 0.155], [0, 0, 0], L);
  b.add(smooth, c.skin, [0, -0.075, 0.03], [0.112, 0.09, 0.112], [0, 0, 0], 0.011);
  for (const s of [-1, 1]) {
    b.add(smooth, "#f08a86", [s * 0.083, -0.04, 0.116], [0.027, 0.017, 0.012], [0, s * 0.6, 0], 0);
    b.add(smooth, c.skin, [s * 0.15, -0.01, -0.005], [0.02, 0.038, 0.028], [0, 0, 0], 0.007);
    b.add(v === 0 ? torus(0.026, 0.006) : GEO.ball, v === 0 ? "#ffd34d" : "#c58af0", [s * 0.163, -0.07, 0], v === 0 ? [1, 1, 1] : [0.013, 0.016, 0.013], [0, Math.PI / 2, 0], 0.004);
    // Ojos: blanco, iris, pupila, brillo, párpado con pestañas y ceja
    b.add(smooth, "#ffffff", [s * 0.056, 0.022, 0.132], [0.032, 0.03, 0.019], [0, s * 0.32, 0], 0.005);
    b.add(smooth, c.iris, [s * 0.053, 0.019, 0.149], [0.016, 0.0185, 0.007], [0, s * 0.3, 0], 0);
    b.add(GEO.ball, "#120a10", [s * 0.0525, 0.019, 0.1545], [0.0085, 0.0105, 0.004], [0, s * 0.3, 0], 0);
    b.add(GEO.ball, "#ffffff", [s * 0.0525 + 0.006, 0.027, 0.157], [0.0042, 0.0042, 0.003], [0, 0, 0], 0);
    b.add(smooth, "#2a1420", [s * 0.058, 0.044, 0.137], [0.037, 0.009, 0.02], [0.25, s * 0.35, s * 0.16], 0);
    b.add(GEO.box, "#2a1420", [s * 0.092, 0.047, 0.125], [0.02, 0.006, 0.008], [0, s * 0.7, s * 0.55], 0);
    b.add(GEO.box, dark, [s * 0.058, 0.082, 0.14], [0.058, 0.0135, 0.014], [0, s * 0.35, s * 0.22], 0);
  }
  b.add(smooth, c.skin, [0, -0.015, 0.162], [0.02, 0.023, 0.024], [0, 0, 0], 0.0025);
  // Peinado. La frente queda a la vista: el pelo nace por encima de las cejas
  if (v === 0) {
    b.add(smooth, c.hair, [0, 0.075, -0.045], [0.172, 0.15, 0.158], [-0.25, 0, 0], L);
    b.add(smooth, c.hair2, [0.055, 0.155, 0.055], [0.12, 0.05, 0.085], [0.45, 0.2, -0.32], 0.011); // raya a un lado
    b.add(smooth, c.hair, [-0.095, 0.13, 0.055], [0.062, 0.05, 0.08], [0.45, -0.2, 0.6], 0.011);
    for (const s of [-1, 1]) {
      b.add(smooth, s > 0 ? c.hair2 : c.hair, [s * 0.148, 0.0, 0.03], [0.036, 0.13, 0.056], [0, 0, s * -0.08], 0.011);
      b.add(smooth, c.hair, [s * 0.15, -0.15, 0.022], [0.045, 0.12, 0.052], [0, 0, s * 0.1], 0.011);
    }
  } else if (v === 1) {
    b.add(smooth, c.hair, [0, 0.07, -0.04], [0.164, 0.142, 0.155], [-0.22, 0, 0], L);
    for (const x of [-0.09, -0.045, 0, 0.045, 0.09]) b.add(smooth, x === 0.045 || x === -0.09 ? c.hair2 : c.hair, [x, 0.13 - Math.abs(x) * 0.35, 0.1 - Math.abs(x) * 0.35], [0.032, 0.05, 0.034], [-0.5, 0, x * -2.2], 0.009); // flequillo
    for (const s of [-1, 1]) b.add(smooth, c.hair, [s * 0.146, 0.005, 0.045], [0.014, 0.075, 0.02], [0, 0, s * 0.08], 0.008); // mechón suelto
  } else {
    // Rizos cortos
    b.add(smooth, dark, [0, 0.08, -0.035], [0.158, 0.138, 0.155], [-0.2, 0, 0], L);
    const N = 34;
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / N) * 1.25, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y));
      const px = Math.cos(a) * r, pz = Math.sin(a) * r;
      if (pz > 0.45 && y < 0.62) continue; // la cara, libre
      const q = 0.043 + ((i * 7) % 5) * 0.004;
      b.add(GEO.ball, i % 3 ? c.hair : c.hair2, [px * 0.158, 0.085 + y * 0.135, -0.03 + pz * 0.155], [q, q, q], [0, 0, 0], 0.009);
    }
    // Gafas redondas
    for (const s of [-1, 1]) {
      b.add(torus(0.045, 0.0065), "#1c1420", [s * 0.058, 0.018, 0.158], [1, 1, 1], [0, s * 0.25, 0], 0);
      b.add(GEO.box, "#1c1420", [s * 0.128, 0.024, 0.085], [0.007, 0.008, 0.14], [0, s * -0.32, 0], 0);
    }
    b.add(GEO.box, "#1c1420", [0, 0.024, 0.168], [0.03, 0.007, 0.007], [0, 0, 0], 0);
  }
}

// Antebrazo y mano con dedos cerrados (agarra) y pulgar
function fore(b: Builder, v: Variant, side: 1 | -1) {
  const c = LOOK[v];
  const sleeve = v === 0 ? "#5b82b0" : c.tee;
  b.add(cap(0.041, FO, 0.031), c.skin, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0.01);
  if (v !== 1) {
    b.add(cap(v === 2 ? 0.057 : 0.052, FO * 0.72, v === 2 ? 0.052 : 0.049), sleeve, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0.011);
    b.add(GEO.cyl, v === 0 ? "#7fa3cc" : "#4b1c74", [0, -FO * 0.86, 0], [0.051, 0.045, 0.051], [0, 0, 0], 0.008);
  } else if (side < 0) ["#ffd34d", "#c58af0", "#ff7ab8"].forEach((col, k) => b.add(torus(0.036, 0.0075), col, [0, -FO * 0.8 - k * 0.018, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0.003)); // pulseras
  b.add(smooth, c.skin, [0, -FO - 0.035, 0.004], [0.036, 0.043, 0.027], [0, 0, 0], 0.009);
  for (let k = 0; k < 4; k++) b.add(smooth, c.skin, [-0.026 + k * 0.0175, -FO - 0.07, 0.022], [0.0098, 0.018, 0.021], [0.5, 0, 0], 0.006);
  b.add(smooth, c.skin, [side * -0.034, -FO - 0.045, 0.024], [0.0115, 0.025, 0.0125], [0.5, 0, side * -0.3], 0.006);
  if (v !== 1) for (let k = 0; k < 4; k++) b.add(GEO.ball, "#c98aff", [-0.026 + k * 0.0175, -FO - 0.078, 0.042], [0.0065, 0.0075, 0.004], [0, 0, 0], 0); // uñas
}

// Pepino rosa neón: rayas a lo largo, bultitos, punta y rabito verde
export const pepinoGeo = (() => {
  let g: Geo | null = null;
  return () =>
    (g ??= make((b) => {
      const body: [number, number][] = [[0.001, -0.235], [0.024, -0.232], [0.045, -0.215], [0.058, -0.17], [0.064, -0.09], [0.066, 0], [0.063, 0.09], [0.055, 0.165], [0.041, 0.21], [0.02, 0.23], [0.001, 0.232]];
      const bend = (geo: THREE.BufferGeometry) => {
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) * p.getY(i) * 0.75); // algo curvado
        geo.computeVertexNormals();
        return geo;
      };
      const N = 10;
      for (let i = 0; i < N; i++) b.add(bend(lathe(body, 2, (i / N) * Math.PI * 2, (Math.PI * 2) / N)), i % 2 ? "#ff2f9a" : "#ff6cc0", [0, 0, 0], [1, 1, 1], [0, 0, 0], 0);
      b.ink.push(bend(lathe(body.map(([r, y]) => [r + 0.012, y * 1.055] as [number, number]), 14)).applyMatrix4(b.m));
      for (let i = 0; i < 22; i++) {
        const y = -0.19 + (i / 21) * 0.36, a = i * 2.4, r = 0.064 - y * y * 0.35;
        b.add(GEO.ball, i % 3 ? "#d81178" : "#ffa3da", [Math.cos(a) * r + y * y * 0.75, y, Math.sin(a) * r], [0.0095, 0.0095, 0.0095], [0, 0, 0], 0);
      }
      b.add(GEO.cyl, "#3f9a3a", [0.045, -0.25, 0], [0.013, 0.055, 0.013], [0, 0, 0.35], 0.007);
      for (let k = 0; k < 5; k++) b.add(GEO.cone, "#56b84a", [0.04 + Math.cos(k * 1.257) * 0.024, -0.225, Math.sin(k * 1.257) * 0.024], [0.013, 0.045, 0.007], [Math.sin(k * 1.257) * 1.2, 0, -Math.cos(k * 1.257) * 1.2], 0.004);
      b.add(GEO.ball, "#ffe08a", [0.041, 0.235, 0], [0.012, 0.009, 0.012], [0, 0, 0], 0.004);
    }));
})();
// Rodaja: en lo que se rompe al caer
export const rodajaGeo = (() => {
  let g: Geo | null = null;
  return () =>
    (g ??= make((b) => {
      b.add(GEO.cyl, "#ff2f9a", [0, 0, 0], [0.066, 0.035, 0.066], [0, 0, 0], 0.01);
      b.add(GEO.cyl, "#ffd9ec", [0, 0, 0], [0.055, 0.039, 0.055], [0, 0, 0], 0);
      for (let k = 0; k < 6; k++) b.add(GEO.ball, "#fff8e0", [Math.cos(k * 1.047) * 0.028, 0.02, Math.sin(k * 1.047) * 0.028], [0.008, 0.004, 0.008], [0, 0, 0], 0);
    }));
})();

const megaphone = () =>
  make((b) => {
    // Apunta a +z; el asa queda en el origen
    const cone = (r0: number, r1: number, len: number) => prep(new THREE.CylinderGeometry(r1, r0, len, 20, 1, true).rotateX(Math.PI / 2));
    b.add(cone(0.035, 0.065, 0.13), "#c8402f", [0, 0.085, -0.03], [1, 1, 1], [0, 0, 0], 0.01);
    b.add(cone(0.06, 0.135, 0.2), "#f6f3ea", [0, 0.085, 0.13], [1, 1, 1], [0, 0, 0], 0.011);
    b.add(torus(0.136, 0.0125), "#c8402f", [0, 0.085, 0.232], [1, 1, 1], [0, 0, 0], 0.007);
    b.add(prep(new THREE.ConeGeometry(0.13, 0.13, 20, 1, true).rotateX(-Math.PI / 2)), "#3a3440", [0, 0.085, 0.166], [1, 1, 1], [0, 0, 0], 0);
    b.add(GEO.cyl, "#8a8f9c", [0, 0.085, 0.16], [0.03, 0.09, 0.03], [Math.PI / 2, 0, 0], 0.006);
    b.add(GEO.box, "#3a3440", [0, 0.0, -0.01], [0.032, 0.12, 0.042], [0.12, 0, 0], 0.008);
    b.add(GEO.cyl, "#3a3440", [0, 0.085, -0.1], [0.04, 0.03, 0.04], [Math.PI / 2, 0, 0], 0.007);
    b.add(GEO.box, "#c58af0", [0, 0.152, 0.11], [0.05, 0.012, 0.09], [0.36, 0, 0], 0.005); // pegatina
  });
const placard = () =>
  make((b) => {
    b.add(GEO.cyl, "#a9713f", [0, 0.23, 0], [0.016, 1.0, 0.016], [0, 0, 0], 0.008);
    b.add(GEO.box, "#fbf5e6", [0, 0.98, 0], [0.92, 0.54, 0.024], [0, 0, 0], 0.014);
  });

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
// Lema estampado: una pieza curva pegada al pecho, con la forma del cuerpo
const printGeo = new THREE.CylinderGeometry(0.149, 0.146, 0.13, 14, 1, true, -0.92, 1.84).scale(1, 1, 1);
const boardGeo = new THREE.PlaneGeometry(0.88, 0.5);
let prints: { shirt: THREE.Material; board: THREE.Material } | null = null;
const getPrints = () =>
  (prints ??= {
    shirt: new THREE.MeshToonMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      map: canvas(512, 256, (g) => {
        g.fillStyle = "#ffffff";
        g.strokeStyle = "#ffffff";
        g.textAlign = "center";
        g.font = "900 92px Inter, Arial Black, sans-serif";
        g.fillText("PODEMOS", 256, 112, 440);
        g.lineWidth = 17;
        g.beginPath();
        g.arc(256, 190, 42, 0, 7);
        g.stroke();
      }),
    }),
    // Sin sombreado: a contraluz se quedaba gris y no se leía
    board: new THREE.MeshBasicMaterial({
      color: "#f4eee2",
      map: canvas(704, 400, (g) => {
        g.fillStyle = "#fbf5e6";
        g.fillRect(0, 0, 704, 400);
        g.strokeStyle = "#8a35b5";
        g.lineWidth = 14;
        g.strokeRect(20, 20, 664, 360);
        g.textAlign = "center";
        g.fillStyle = "#6b2a8f";
        g.font = "900 138px Impact, Arial Black, sans-serif";
        g.save();
        g.translate(352, 172);
        g.rotate(-0.03);
        g.fillText("¡SÍ SE", 0, 0, 600);
        g.restore();
        g.save();
        g.translate(352, 330);
        g.rotate(0.015);
        g.fillStyle = "#d4267e";
        g.fillText("PUEDE!", 0, 0, 610);
        g.restore();
        g.strokeStyle = "#ffd34d";
        g.lineWidth = 12;
        g.beginPath();
        g.moveTo(90, 356);
        g.quadraticCurveTo(350, 340, 610, 358);
        g.stroke();
      }),
    }),
  });

const cache: Partial<Record<Variant, ReturnType<typeof buildParts>>> = {};
let props: { mega: Geo; board: Geo } | null = null;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DOWN = V(0, -1, 0);
export const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const sstep = (a: number, b: number, x: number) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

function Piece({ g, r }: { g: Geo; r?: (o: THREE.Group | null) => void }) {
  return (
    <group ref={r}>
      <mesh geometry={g.solid} material={mat} castShadow />
      <mesh geometry={g.ink} material={inkMat} />
    </group>
  );
}

export const ActivistaModel = forwardRef<ActivistaRig, { v: Variant; scale?: number }>(function ActivistaModel({ v, scale = 1.6 }, ref) {
  const g = (cache[v] ??= buildParts(v));
  const pr = (props ??= { mega: megaphone(), board: placard() });
  const print = getPrints();
  const o = useRef<Record<string, THREE.Group | null>>({});
  const set = (k: string) => (el: THREE.Group | null) => {
    o.current[k] = el;
  };
  const feet = useMemo(() => [1, -1].map(() => ({ x: NaN, z: 0, fx: 0, fz: 0, tx: 0, tz: 0, k: 1 })), []);
  const S = useMemo(() => ({ px: NaN, pz: 0, vx: 0, sway: 0, a: V(), t: V(), d: V(), p: V(), m: V(), e: V(), torso: new THREE.Matrix4(), q: new THREE.Quaternion(), qe: new THREE.Euler(0, 0, 0, "YXZ"), one: V(1, 1, 1), fall: 0 }), []);

  useImperativeHandle(ref, () => {
    const bone = (k: string, from: THREE.Vector3, to: THREE.Vector3, twist = 0) => {
      const n = o.current[k];
      if (!n) return;
      n.position.copy(from);
      n.quaternion.setFromUnitVectors(DOWN, S.d.subVectors(to, from).normalize());
      if (twist) n.quaternion.multiply(S.q.setFromAxisAngle(DOWN, twist));
    };
    const limb = (k1: string, k2: string, target: V3, l1: number, l2: number, pole: V3, twist = 0) => {
      const e = S.e.set(...target).sub(S.a);
      const dist = Math.max(0.1, Math.min(l1 + l2 - 0.003, e.length()));
      e.normalize();
      const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
      const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
      S.p.set(...pole).addScaledVector(e, -S.p.dot(e)).normalize();
      S.m.copy(S.a).addScaledVector(e, along).addScaledVector(S.p, out);
      e.multiplyScalar(dist).add(S.a);
      bone(k1, S.a, S.m);
      bone(k2, S.m, S.e, twist);
    };
    return {
      get hand() {
        return o.current.pepino!;
      },
      pose(s, dt) {
        const c = LOOK[v];
        const t = s.t + v * 1.9;
        // Velocidad de verdad (en unidades del modelo), para inclinarse y dar pasos
        if (Number.isNaN(S.px)) (S.px = s.x), (S.pz = s.z);
        const vx = dt > 0 ? (s.x - S.px) / dt / scale : 0;
        S.vx += (Math.max(-2, Math.min(2, vx)) - S.vx) * Math.min(1, dt * 8);
        S.px = s.x;
        S.pz = s.z;

        const w = s.wind, th = s.thrown;
        const grab = sstep(0, 0.3, w) * (1 - sstep(0.4, 0.75, w)); // mano a la bolsa
        const cock = sstep(0.4, 0.95, w); // brazo atrás
        const act = Math.max(sstep(0, 0.25, w), th); // deja de corear mientras lanza
        const free = 1 - act;
        const beat = Math.sin(t * c.tempo);
        const half = Math.sin(t * c.tempo * 0.5);
        // Cada una grita a ráfagas, con sus pausas
        const phrase = sstep(-0.35, 0.15, Math.sin(t * (0.75 + v * 0.13)));
        const shout = phrase * (0.55 + 0.45 * Math.abs(beat));

        // Cadera: peso de una pierna a otra y rodillas que flexionan con el ritmo
        const fall = s.fall;
        const dip = (0.028 + 0.022 * beat) * free + 0.05 * cock + 0.075 * th * (1 - th) * 3 + s.hit * 0.07 + fall * 0.72;
        const hx = half * (v === 1 ? 0.05 : 0.032) * free - cock * 0.05 + th * 0.05;
        const hip: V3 = [hx, HIP - dip, -cock * 0.07 + th * 0.12 - s.hit * 0.08 - fall * 0.38];
        const lean = (v === 0 ? 0.05 + shout * 0.13 : 0.03 + shout * 0.05) * free - cock * 0.24 + th * 0.42 - s.hit * 0.3 - fall * 0.42;
        const twist = (v === 2 ? -beat * 0.2 : half * 0.1) * free - cock * 0.62 + th * 0.5;
        const roll = -half * (v === 1 ? 0.09 : 0.05) * free - S.vx * 0.05;
        const hips = o.current.hips!, torso = o.current.torso!, head = o.current.head!;
        hips.position.set(...hip);
        hips.rotation.set(lean * 0.25, twist * 0.35, half * 0.07 * free);
        torso.position.set(hip[0], hip[1] + 0.03, hip[2]);
        torso.rotation.set(lean, twist, roll, "YXZ");
        torso.updateMatrix();
        S.torso.copy(torso.matrix);

        head.position.set(0, 0.655, 0.02).applyMatrix4(S.torso);
        const nod = (v === 0 ? -0.02 - shout * 0.1 : beat * 0.07) * free;
        head.rotation.set(-0.16 + nod - cock * 0.05 + th * 0.1 + s.hit * 0.35 + fall * 0.35, twist * 0.25 + half * 0.12 * free, -roll * 0.6 + (v === 2 ? half * 0.07 : 0), "YXZ");
        // La boca se abre al gritar; al lanzar, apretada y luego un grito
        const mouth = Math.max(shout * free, th, s.hit * 0.8);
        o.current.jaw!.scale.set(0.85 + mouth * 0.25, 0.22 + mouth * 0.85, 1);
        // El pelo llega tarde al movimiento
        const swing = Math.sin(t * c.tempo * 0.5 - 0.8);
        S.sway += (-S.vx * 0.3 + swing * 0.16 * free - S.sway) * Math.min(1, dt * 7);
        const tail = o.current.tail!;
        tail.rotation.set(0.05 + Math.max(0, -beat) * 0.09 * free + th * 0.5 - cock * 0.12, 0, S.sway);

        // Brazo derecho: a la bolsa, atrás por encima del hombro y latigazo
        let hr: V3 =
          v === 0 ? [-0.29 - beat * 0.02, HIP + 0.13 + shout * 0.12, 0.2 + shout * 0.14]
          : v === 1 ? [-0.27, HIP + 0.02 + beat * 0.02, 0.1]
          : [-0.3, HIP + 0.12 - Math.max(0, beat) * 0.05, 0.13 + beat * 0.05];
        if (v === 0) hr = mix(hr, [-0.36, HIP + 0.42 + beat * 0.05, 0.3], phrase * 0.7); // acompaña con la mano
        hr = mix(hr, [-0.23, HIP + 0.02, -0.13], grab);
        hr = mix(hr, [-0.32, HIP + 0.72, -0.3], cock);
        hr = mix(hr, [0.02, HIP + 0.3, 0.52], th > 0.55 ? 1 - (th - 0.55) * 0.9 : sstep(0, 0.55, th));
        hr = mix(hr, [-0.3, HIP + 0.4, 0.05], s.hit * 0.7);
        hr = mix(hr, [-0.42, 0.2, -0.5], fall); // cae sentada y apoya la mano
        S.a.set(-0.19, 0.425, 0).applyMatrix4(S.torso);
        limb("upR", "foR", hr, UP, FO + 0.03, [-0.8, -0.7 + cock * 0.6, -0.6], 0);

        // Brazo izquierdo: megáfono a la boca, pancarta en alto o puño
        let hl: V3;
        if (v === 0) {
          const up = 0.35 + 0.65 * phrase;
          hl = mix([0.27, HIP + 0.24, 0.24], [0.16, HIP + 0.5 - lean * 0.2, 0.21 + lean * 0.5], up * (1 - th * 0.4));
        } else if (v === 1) hl = [0.33 + half * 0.07, HIP + 0.56 + Math.max(0, beat) * 0.045 - act * 0.1, 0.14];
        else {
          // Puñetazo al aire a compás
          const punch = sstep(-0.3, 0.8, beat) * (0.35 + 0.65 * phrase) * free;
          hl = mix([0.27, HIP + 0.5, 0.2], [0.24, HIP + 0.95, 0.06], punch);
          hl = mix(hl, [0.28, HIP + 0.42, 0.34], act); // apunta con la otra mano al lanzar
        }
        S.a.set(0.19, 0.425, 0).applyMatrix4(S.torso);
        limb("upL", "foL", hl, UP, FO + 0.03, v === 1 ? [1, -0.9, -0.2] : [0.9, -0.9, -0.4], 0);
        const fl = o.current.foL!;
        const prop = o.current.prop;
        if (prop) {
          // Cuelga de la mano pero siempre derecho
          prop.position.set(0, -FO - 0.05, 0.012).applyQuaternion(fl.quaternion).add(fl.position);
          if (v === 0) prop.rotation.set(0.12 + (1 - phrase) * 0.5, 0.42 + twist * 0.3, 0);
          else prop.rotation.set(-0.12 + lean * 0.5 + beat * 0.03, 0.0, -half * 0.2 * free - 0.03 - S.vx * 0.08);
        }
        // Lo que va a lanzar: aparece al sacar la mano de la bolsa
        const fr = o.current.foR!, pep = o.current.pepino!;
        pep.visible = w > 0.3 && th === 0;
        pep.position.set(0, -FO - 0.06, 0.03).applyQuaternion(fr.quaternion).add(fr.position);
        pep.quaternion.copy(fr.quaternion).multiply(S.q.setFromEuler(S.qe.set(0.25, 0, Math.PI / 2 - 0.25)));

        // Pies clavados: dan un paso cuando el cuerpo se separa
        feet.forEach((f, i) => {
          const sd = i ? -1 : 1;
          const spread = v === 1 ? 0.13 : 0.115;
          // Al lanzar adelanta el pie izquierdo y deja atrás el derecho
          const ix = sd * spread + S.vx * 0.16;
          const iz = (i ? -0.03 : 0.04) + (i ? -0.17 : 0.13) * Math.max(cock, th > 0 ? 1 : 0) + fall * 0.12;
          const wx = s.x / scale, wz = s.z / scale;
          if (Number.isNaN(f.x)) (f.x = wx + ix), (f.z = wz + iz);
          const dx = wx + ix - f.x, dz = wz + iz - f.z;
          if (f.k >= 1 && feet[1 - i].k >= 0.75 && Math.hypot(dx, dz) > 0.085) Object.assign(f, { k: 0, fx: f.x, fz: f.z });
          if (f.k < 1) {
            f.k = Math.min(1, f.k + dt / 0.24);
            const q = f.k * f.k * (3 - 2 * f.k);
            f.x = f.fx + (wx + ix + S.vx * 0.05 - f.fx) * q;
            f.z = f.fz + (wz + iz - f.fz) * q;
          }
          if (Math.hypot(dx, dz) > 0.6) (f.x = wx + ix), (f.z = wz + iz); // teletransporte
          const lift = f.k < 1 ? Math.sin(f.k * Math.PI) * 0.09 : 0;
          // Talón que marca el compás
          const tap = f.k >= 1 && (v === 2) === (i === 0) ? Math.max(0, beat) * 0.018 * free : 0;
          S.a.set(sd * 0.088, -0.03, 0).applyEuler(hips.rotation).add(hips.position);
          limb(i ? "thR" : "thL", i ? "shR" : "shL", [f.x - wx, 0.048 + lift + tap, f.z - wz], TH, SH, [sd * 0.16, 0.2, 1], sd * -0.12);
          // El pie se mantiene plano
          const foot = o.current[i ? "shR" : "shL"]!;
          foot.rotation.order = "YXZ";
        });
      },
    };
  }, [v, scale, S, feet]);

  return (
    <group scale={scale}>
      <Piece g={g.hips} r={set("hips")} />
      <group ref={set("torso")}>
        <Piece g={g.torso} />
        <mesh geometry={printGeo} material={print.shirt} position={[0, 0.27, v === 0 ? 0.004 : 0.006]} scale={v === 0 ? [1.04, 1, 0.98] : [1.09, 1.12, 1.0]} />
      </group>
      <group ref={set("head")}>
        <Piece g={g.head} />
        <group ref={set("jaw")} position={[0, -0.09, 0.133]}>
          <Piece g={g.jaw} />
        </group>
        <group ref={set("tail")} position={v === 1 ? [0, 0.14, -0.175] : [0, -0.02, -0.12]}>
          <Piece g={g.tail} />
        </group>
      </group>
      {(["L", "R"] as const).map((k) => (
        <group key={k}>
          <Piece g={g.upper} r={set("up" + k)} />
          <Piece g={k === "L" ? g.foreL : g.foreR} r={set("fo" + k)} />
          <Piece g={g.thigh} r={set("th" + k)} />
          <Piece g={g.shin} r={set("sh" + k)} />
        </group>
      ))}
      {v !== 2 && (
        <group ref={set("prop")}>
          <Piece g={v === 0 ? pr.mega : pr.board} />
          {v === 1 && [0.0135, -0.0135].map((z) => <mesh key={z} geometry={boardGeo} material={print.board} position={[0, 0.98, z]} rotation={[0, z < 0 ? Math.PI : 0, 0]} />)}
        </group>
      )}
      <group ref={set("pepino")} visible={false}>
        <Piece g={pepinoGeo()} />
      </group>
    </group>
  );
});
