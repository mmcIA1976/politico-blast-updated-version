import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import * as THREE from "three";
import { GEO, inkMat, mat, prep, type Builder, type V3 } from "./toonBuild";
import { cap, lathe, make, mix, smooth, torus, type Geo } from "./Activista";

// El del patinete trucado: chándal negro con dos rayas blancas, cadena de oro, gafas de sol y
// zapatillones. Va de pie en el patín, con las manos en el manillar; el cuerpo se agacha, se
// inclina en las curvas y amortigua con las rodillas. Mira hacia +z.
export type PatinadorState = { t: number; speed: number; steer: number; crouch: number; shoot: number; hit: number; fall: number; spin: number; push?: number };
export type PatinadorRig = { pose: (s: PatinadorState) => void };
export type PatinadorLook = "pelo" | "gorra";

const L = 0.013;
const TH = 0.43, SH = 0.43, UP = 0.28, FO = 0.26;
const SKIN = "#e8b48c", BLACK = "#24252d", BLACK2 = "#34363f", WHITE = "#f7f6f1", GOLD = "#f2bd3a", GOLD2 = "#c98f1e";
const DECK_Y = 0.235;

// Dos rayas blancas a lo largo de la manga o de la pernera, por fuera
const stripes = (b: Builder, side: number, r0: number, r1: number, y0: number, y1: number) => {
  for (const z of [-0.018, 0.018]) {
    const len = y0 - y1, rm = (r0 + r1) / 2;
    b.add(GEO.box, WHITE, [side * (rm + 0.0025), (y0 + y1) / 2, z], [0.007, len, 0.017], [0, 0, side * Math.atan2(r0 - r1, len)], 0);
  }
};
const chain = (b: Builder, pts: THREE.Vector3[], n: number, r: number) => {
  const c = new THREE.CatmullRomCurve3(pts, false);
  for (let i = 0; i <= n; i++) {
    const p = c.getPoint(i / n), t = c.getTangent(i / n);
    b.add(GEO.ball, i % 2 ? GOLD : GOLD2, [p.x, p.y, p.z], [r * 1.05, r * 1.5, r], [0, 0, -Math.atan2(t.x, t.y)], 0.0045);
  }
};

function head(b: Builder, look: PatinadorLook) {
  b.add(smooth, SKIN, [0, 0.02, 0], [0.148, 0.165, 0.155], [0, 0, 0], L);
  b.add(smooth, SKIN, [0, -0.08, 0.028], [0.122, 0.095, 0.118], [0, 0, 0], 0.011);
  b.add(smooth, SKIN, [0, -0.135, 0.09], [0.05, 0.035, 0.045], [0, 0, 0], 0); // barbilla
  // Perilla fina y patillas marcadas
  b.add(GEO.box, "#4a3224", [0, -0.128, 0.134], [0.034, 0.03, 0.014], [0.35, 0, 0], 0);
  for (const s of [-1, 1]) {
    b.add(smooth, SKIN, [s * 0.15, -0.01, -0.005], [0.022, 0.04, 0.03], [0, 0, 0], 0.007);
    b.add(GEO.box, "#4a3224", [s * 0.142, -0.035, 0.04], [0.012, 0.085, 0.024], [0.1, 0, s * 0.1], 0);
    b.add(GEO.ball, "#ffffff", [s * 0.166, -0.012, 0.014], [0.013, 0.016, 0.013], [0, 0, 0], 0.004); // auricular
    b.add(GEO.cyl, "#ffffff", [s * 0.166, -0.04, 0.022], [0.006, 0.04, 0.006], [0.25, 0, 0], 0.003);
    b.add(GEO.box, "#3a271c", [s * 0.06, 0.092, 0.138], [0.068, 0.017, 0.016], [0, s * 0.32, s * 0.16], 0); // ceja
    // Ceja con el corte afeitado
    if (s > 0) b.add(GEO.box, SKIN, [0.078, 0.095, 0.141], [0.008, 0.024, 0.016], [0, 0.32, 0.3], 0);
  }
  b.add(smooth, SKIN, [0, -0.02, 0.165], [0.024, 0.026, 0.026], [0, 0, 0], 0.0025);
  // Sonrisa de lado con un diente de oro
  b.add(smooth, "#5a1f24", [0.015, -0.082, 0.136], [0.05, 0.017, 0.016], [0, 0.1, 0.18], 0.003);
  for (let k = 0; k < 5; k++) b.add(GEO.box, k === 3 ? GOLD : "#ffffff", [-0.018 + k * 0.0165, -0.084 + k * 0.003, 0.15 - Math.abs(k - 1.5) * 0.002], [0.0145, 0.015, 0.008], [0, 0, 0.18], 0);
  // Gafas de sol: cristales grandes negros con brillo y montura dorada
  for (const s of [-1, 1]) {
    b.add(smooth, GOLD, [s * 0.062, 0.03, 0.142], [0.064, 0.049, 0.02], [0, s * 0.3, s * -0.08], 0.006);
    b.add(smooth, "#14151c", [s * 0.063, 0.029, 0.149], [0.057, 0.042, 0.02], [0, s * 0.3, s * -0.08], 0);
    b.add(GEO.box, "#8fb4e8", [s * 0.063 - 0.018, 0.043, 0.17], [0.011, 0.034, 0.004], [-0.15, s * 0.3, -0.6], 0);
    b.add(GEO.box, "#c8dcff", [s * 0.063 + 0.0, 0.04, 0.171], [0.005, 0.034, 0.004], [-0.15, s * 0.3, -0.6], 0);
    b.add(GEO.box, GOLD2, [s * 0.138, 0.045, 0.075], [0.008, 0.012, 0.145], [0, s * -0.22, 0], 0.003);
  }
  b.add(GEO.box, GOLD, [0, 0.043, 0.164], [0.032, 0.009, 0.009], [0, 0, 0], 0.003);
  if (look === "pelo") {
    // Degradado: lados rapados, arriba más largo y peinado hacia delante
    b.add(smooth, "#8a6a52", [0, 0.045, -0.022], [0.153, 0.142, 0.15], [-0.12, 0, 0], 0.012);
    b.add(smooth, "#3a271c", [0, 0.112, -0.03], [0.148, 0.108, 0.146], [-0.1, 0, 0], L);
    // Mechones gordos hacia delante, castaño oscuro
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.056 + (j % 2) * 0.014, z = 0.105 - j * 0.062;
      const y = 0.188 - x * x * 2.2 - (j === 0 ? 0.028 : j === 1 ? 0.004 : 0);
      b.add(smooth, (i + j) % 2 ? "#4a3022" : "#3a251a", [x, y, z], [0.034, 0.028, 0.055], [0.6 - j * 0.18, x * 2, x * -3], 0.008);
    }
  } else {
    // Gorra blanca hacia atrás, con el cierre en la frente
    b.add(smooth, "#3a271c", [0, 0.03, -0.03], [0.154, 0.12, 0.148], [-0.15, 0, 0], 0.011);
    b.add(prep(new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.5)), WHITE, [0, 0.072, -0.008], [0.166, 0.15, 0.172], [0.06, 0, 0], L);
    b.add(prep(new THREE.CylinderGeometry(1, 1, 1, 20, 1, false, Math.PI * 0.62, Math.PI * 0.76)), "#d8322c", [0, 0.062, -0.115], [0.135, 0.017, 0.185], [-0.12, 0, 0], 0.01);
    b.add(GEO.ball, "#d8322c", [0, 0.222, -0.008], [0.018, 0.012, 0.018], [0, 0, 0], 0.005);
    for (let k = 0; k < 6; k++) b.add(GEO.box, "#cfcabb", [Math.sin(k * 1.047) * 0.11, 0.17, -0.008 + Math.cos(k * 1.047) * 0.113], [0.006, 0.1, 0.006], [-Math.cos(k * 1.047) * -0.75, 0, Math.sin(k * 1.047) * 0.75], 0);
    b.add(GEO.box, "#cfcabb", [0, 0.085, 0.163], [0.12, 0.026, 0.01], [0, 0, 0], 0.005);
    for (const x of [-0.03, 0, 0.03]) b.add(GEO.ball, "#8a8578", [x, 0.085, 0.17], [0.006, 0.006, 0.004], [0, 0, 0], 0);
  }
}

function body(look: PatinadorLook) {
  const TORSO: [number, number][] = [[0.001, -0.05], [0.158, -0.045], [0.172, -0.01], [0.166, 0.05], [0.168, 0.16], [0.186, 0.28], [0.19, 0.36], [0.165, 0.43], [0.1, 0.475], [0.001, 0.48]];
  const arm = (side: 1 | -1, fore: boolean) =>
    make((b) => {
      if (!fore) {
        b.add(smooth, BLACK, [0, 0, 0], [0.082, 0.08, 0.08], [0, 0, 0], 0.011);
        b.add(cap(0.071, UP, 0.062), BLACK, [0, 0, 0], [1, 1, 1], [0, 0, 0], L);
        stripes(b, side, 0.073, 0.064, 0.0, -UP);
      } else {
        b.add(cap(0.062, FO * 0.78, 0.055), BLACK, [0, 0, 0], [1, 1, 1], [0, 0, 0], L);
        stripes(b, side, 0.064, 0.057, 0.0, -FO * 0.76);
        b.add(GEO.cyl, BLACK2, [0, -FO * 0.92, 0], [0.052, 0.045, 0.052], [0, 0, 0], 0.008);
        if (side > 0) {
          b.add(GEO.cyl, GOLD, [0, -FO * 1.0, 0], [0.047, 0.022, 0.047], [0, 0, 0], 0.006); // reloj
          b.add(GEO.cyl, "#1c2a3a", [side * 0.047, -FO * 1.0, 0], [0.022, 0.012, 0.022], [0, 0, Math.PI / 2], 0.006);
        }
        b.add(smooth, SKIN, [0, -FO - 0.045, 0.004], [0.043, 0.047, 0.036], [0, 0, 0], 0.009);
        for (let k = 0; k < 4; k++) b.add(smooth, SKIN, [-0.03 + k * 0.02, -FO - 0.078, 0.024], [0.0115, 0.02, 0.024], [0.5, 0, 0], 0.006);
        b.add(smooth, SKIN, [-side * 0.04, -FO - 0.05, 0.026], [0.0135, 0.026, 0.015], [0.5, 0, side * 0.3], 0.006);
        for (const k of side > 0 ? [1] : [0, 2]) b.add(torus(0.013, 0.0045), GOLD, [-0.03 + k * 0.02, -FO - 0.066, 0.03], [1, 1, 1], [0.6, 0, 0], 0); // anillos
      }
    });
  const leg = (side: 1 | -1, shin: boolean) =>
    make((b) => {
      if (!shin) {
        b.add(cap(0.101, TH, 0.08), BLACK, [0, 0, 0], [1, 1, 1.02], [0, 0, 0], L);
        stripes(b, side, 0.103, 0.082, 0.02, -TH);
      } else {
        b.add(cap(0.08, SH - 0.14, 0.064), BLACK, [0, 0, 0], [1, 1, 1], [0, 0, 0], L);
        stripes(b, side, 0.082, 0.067, 0.0, -SH + 0.14);
        b.add(GEO.cyl, BLACK2, [0, -SH + 0.125, 0], [0.062, 0.05, 0.062], [0, 0, 0], 0.008);
        b.add(GEO.cyl, WHITE, [0, -SH + 0.085, 0], [0.047, 0.06, 0.047], [0, 0, 0], 0.008); // calcetín
        // Zapatillón blanco de suela gorda con cámara de aire
        b.add(smooth, "#fdfcf7", [0, -SH + 0.03, 0.045], [0.067, 0.06, 0.135], [0.1, 0, 0], 0.012);
        b.add(smooth, "#fdfcf7", [0, -SH + 0.06, -0.02], [0.058, 0.062, 0.07], [0, 0, 0], 0.01);
        b.add(GEO.box, "#e6e3d8", [0, -SH - 0.018, 0.04], [0.128, 0.04, 0.27], [0, 0, 0], 0.011);
        b.add(GEO.box, "#ff4a3a", [0, -SH - 0.018, -0.04], [0.133, 0.02, 0.075], [0, 0, 0], 0);
        b.add(GEO.box, GOLD, [side * 0.062, -SH + 0.032, 0.03], [0.008, 0.018, 0.085], [0.25, 0, 0], 0);
        for (const z of [0.045, 0.072, 0.098]) b.add(GEO.box, "#c9c5b8", [0, -SH + 0.088 - (z - 0.045) * 0.42, z], [0.055, 0.008, 0.011], [0.35, 0, 0], 0);
      }
    });
  return {
    hips: make((b) => {
      b.add(smooth, BLACK, [0, -0.02, 0], [0.18, 0.13, 0.145], [0, 0, 0], L);
      for (const s of [-1, 1]) b.add(GEO.cyl, WHITE, [s * 0.025, -0.02, 0.146], [0.006, 0.1, 0.006], [0.1, 0, s * 0.12], 0.003); // cordón
    }),
    torso: make((b) => {
      b.add(lathe(TORSO), BLACK, [0, 0, 0], [1, 1, 0.8], [0, 0, 0], L);
      b.add(lathe([[0.176, -0.075], [0.18, -0.03], [0.17, 0.0]]), BLACK2, [0, 0, 0], [1, 1, 0.84], [0, 0, 0], 0.009); // elástico
      // Hombreras con las rayas, que siguen por la manga
      for (const s of [-1, 1]) for (const z of [-0.018, 0.018]) b.add(GEO.box, WHITE, [s * 0.13, 0.468, z], [0.11, 0.008, 0.017], [0, 0, s * -0.42], 0);
      // Cremallera abierta: camiseta blanca, solapas y cuello subido
      b.add(prep(new THREE.CircleGeometry(1, 3, -Math.PI / 2)), WHITE, [0, 0.385, 0.149], [0.085, 0.13, 1], [-0.16, 0, 0], 0);
      for (const s of [-1, 1]) b.add(GEO.box, BLACK2, [s * 0.05, 0.385, 0.152], [0.022, 0.19, 0.022], [-0.14, 0, s * -0.36], 0.008);
      b.add(GEO.box, "#c9ccd4", [0, 0.13, 0.142], [0.011, 0.31, 0.01], [-0.02, 0, 0], 0.003);
      b.add(GEO.box, GOLD, [0, 0.27, 0.156], [0.018, 0.032, 0.01], [0, 0, 0], 0.004);
      b.add(lathe([[0.098, 0.455], [0.107, 0.5], [0.104, 0.55], [0.094, 0.55]], 18, 0.55, Math.PI * 2 - 1.1), BLACK, [0, 0, -0.01], [1, 1, 1], [0, 0, 0], 0.011);
      b.add(lathe([[0.107, 0.538], [0.106, 0.552]], 18, 0.55, Math.PI * 2 - 1.1), WHITE, [0, 0, -0.01], [1.02, 1, 1.02], [0, 0, 0], 0);
      b.add(cap(0.058, 0.1, 0.056), SKIN, [0, 0.58, 0], [1, 1, 1], [0.1, 0, 0], 0.01);
      // Cadena de oro gorda con medallón, por fuera de la chaqueta
      const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
      chain(b, [V(-0.1, 0.5, 0.02), V(-0.108, 0.43, 0.13), V(-0.07, 0.31, 0.176), V(0, 0.255, 0.182), V(0.07, 0.31, 0.176), V(0.108, 0.43, 0.13), V(0.1, 0.5, 0.02)], 30, 0.0145);
      b.add(GEO.cyl, GOLD, [0, 0.212, 0.186], [0.047, 0.016, 0.047], [Math.PI / 2, 0, 0], 0.009);
      b.add(torus(0.045, 0.006), GOLD2, [0, 0.212, 0.196], [1, 1, 1], [0, 0, 0], 0);
      for (const a of [0, 1.257, 2.513, 3.77, 5.027]) b.add(GEO.cone, "#fff0b0", [-Math.sin(a) * 0.012, 0.212 + Math.cos(a) * 0.012, 0.197], [0.0085, 0.024, 0.004], [0, 0, a], 0); // estrella
      if (look === "gorra") {
        // Riñonera cruzada al pecho
        b.group([0, 0.24, 0], [0, 0, 0.66], () => b.add(torus(1, 0.075), "#5b5e6b", [0, 0, 0], [0.17, 0.29, 0.22], [0, Math.PI / 2, 0], 0.004));
        b.group([0.075, 0.12, 0.165], [-0.05, 0.25, 0.66], () => {
          b.add(smooth, "#d8322c", [0, 0, 0], [0.066, 0.115, 0.042], [0, 0, 0], 0.011);
          b.add(GEO.box, WHITE, [0.004, 0, 0.041], [0.01, 0.15, 0.008], [0, 0, 0], 0.003);
        });
      }
    }),
    head: make((b) => head(b, look)),
    upL: arm(1, false), upR: arm(-1, false), foL: arm(1, true), foR: arm(-1, true),
    thL: leg(1, false), thR: leg(-1, false), shL: leg(1, true), shR: leg(-1, true),
  };
}

// ---- Patinete trucado ----
const NEON = "#19e0ff";
const HEAD_Z = 0.62; // eje de la dirección
const scooterParts = () => ({
  deck: make((b) => {
    b.add(GEO.box, "#1f2027", [0, 0.175, -0.02], [0.3, 0.075, 0.98], [0, 0, 0], 0.014);
    b.add(GEO.box, GOLD, [0, 0.16, -0.02], [0.312, 0.018, 0.94], [0, 0, 0], 0.005);
    b.add(GEO.box, "#3a3c47", [0, 0.216, -0.04], [0.25, 0.012, 0.84], [0, 0, 0], 0);
    for (let i = 0; i < 9; i++) b.add(GEO.box, "#23242c", [0, 0.223, -0.4 + i * 0.09], [0.22, 0.005, 0.03], [0, i % 2 ? 0.35 : -0.35, 0], 0);
    b.add(GEO.box, "#1f2027", [0, 0.26, 0.5], [0.16, 0.06, 0.24], [-0.75, 0, 0], 0.013); // cuello
    // Cola levantada, guardabarros y horquilla trasera
    b.add(GEO.box, "#1f2027", [0, 0.23, -0.53], [0.24, 0.045, 0.16], [0.45, 0, 0], 0.012);
    b.add(lathe([[0.158, -0.06], [0.166, -0.05], [0.166, 0.05], [0.158, 0.06]], 10, 0, Math.PI * 0.95), GOLD, [0, 0.135, -0.68], [1, 1, 1], [-0.25, 0, Math.PI / 2], 0.009);
    for (const s of [-1, 1]) b.add(GEO.box, "#565a68", [s * 0.075, 0.15, -0.6], [0.02, 0.05, 0.2], [0, 0, 0], 0.008);
    b.add(GEO.box, "#ff2a2a", [0, 0.285, -0.6], [0.16, 0.035, 0.02], [0.45, 0, 0], 0.008);
    // Tubo de escape de pega
    b.add(GEO.cyl, "#c9ccd4", [0.17, 0.16, -0.44], [0.032, 0.3, 0.032], [Math.PI / 2 - 0.12, 0, 0], 0.009);
    b.add(GEO.cyl, "#16171c", [0.17, 0.178, -0.595], [0.023, 0.012, 0.023], [Math.PI / 2 - 0.12, 0, 0], 0);
  }),
  // Dirección: gira entera alrededor de su eje. Origen en el suelo, bajo la rueda delantera
  front: make((b) => {
    for (const s of [-1, 1]) {
      b.add(GEO.cyl, "#c9ccd4", [s * 0.075, 0.25, 0.02], [0.018, 0.26, 0.018], [-0.12, 0, 0], 0.009);
      b.add(GEO.cyl, "#ff4a3a", [s * 0.075, 0.27, 0.017], [0.028, 0.1, 0.028], [-0.12, 0, 0], 0.007); // muelle
    }
    b.add(lathe([[0.158, -0.06], [0.166, -0.05], [0.166, 0.05], [0.158, 0.06]], 10, 0, Math.PI * 0.75), GOLD, [0, 0.135, 0.03], [1, 1, 1], [0, 0, Math.PI / 2], 0.009);
    b.add(GEO.box, "#1f2027", [0, 0.38, 0.0], [0.19, 0.05, 0.07], [-0.12, 0, 0], 0.011);
    b.add(GEO.cyl, "#1f2027", [0, 0.8, -0.055], [0.031, 0.84, 0.031], [-0.13, 0, 0], 0.012);
    b.add(GEO.cyl, GOLD, [0, 0.5, -0.016], [0.037, 0.05, 0.037], [-0.13, 0, 0], 0.007);
    b.add(GEO.cyl, "#c9ccd4", [0, 1.215, -0.11], [0.018, 0.62, 0.018], [0, 0, Math.PI / 2], 0.009);
    for (const s of [-1, 1]) {
      b.add(GEO.cyl, "#d8322c", [s * 0.265, 1.215, -0.11], [0.027, 0.14, 0.027], [0, 0, Math.PI / 2], 0.009);
      b.add(GEO.box, "#c9ccd4", [s * 0.2, 1.2, -0.055], [0.1, 0.011, 0.016], [0, s * 0.3, 0], 0.005); // maneta
    }
    // Faro, móvil en el manillar y altavoz atado a la barra
    b.add(GEO.cyl, "#1f2027", [0, 1.08, -0.04], [0.055, 0.06, 0.055], [Math.PI / 2, 0, 0], 0.01);
    b.add(GEO.cyl, "#fff6c0", [0, 1.08, -0.005], [0.045, 0.014, 0.045], [Math.PI / 2, 0, 0], 0);
    b.add(GEO.box, "#16171c", [0, 1.275, -0.125], [0.085, 0.15, 0.016], [-0.75, 0, 0], 0.008);
    b.add(GEO.box, "#7ff0c0", [0, 1.281, -0.134], [0.07, 0.125, 0.008], [-0.75, 0, 0], 0);
    b.add(GEO.cyl, "#7a3ad0", [0, 0.71, 0.03], [0.06, 0.2, 0.06], [-0.13, 0, 0], 0.011);
    for (const y of [0.62, 0.8]) b.add(GEO.cyl, "#16171c", [0, y, 0.03 - (y - 0.71) * 0.13], [0.064, 0.02, 0.064], [-0.13, 0, 0], 0);
    b.add(GEO.cyl, "#e6d8ff", [0, 0.71, 0.082], [0.034, 0.02, 0.034], [Math.PI / 2 - 0.13, 0, 0], 0.004);
  }),
  wheel: make((b) => {
    b.add(GEO.tire, "#17181d", [0, 0, 0], [0.26, 0.26, 0.26], [0, 0, Math.PI / 2], 0.012);
    b.add(GEO.cyl, GOLD, [0, 0, 0], [0.075, 0.07, 0.075], [0, 0, Math.PI / 2], 0);
    b.add(GEO.cyl, "#16171c", [0, 0, 0], [0.03, 0.078, 0.03], [0, 0, Math.PI / 2], 0);
    for (let k = 0; k < 3; k++) b.add(GEO.box, "#16171c", [0, 0, 0], [0.075, 0.12, 0.018], [(k * Math.PI) / 3, 0, 0], 0);
  }),
});
const glowTex = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.45, "rgba(255,255,255,.5)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
};
const label = () => {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 48;
  const g = c.getContext("2d")!;
  g.font = "italic 900 46px Impact, Arial Black, sans-serif";
  g.textAlign = "center";
  g.fillStyle = "#19e0ff";
  g.fillText("TRUCADO", 256, 40, 470);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
let shared: { parts: ReturnType<typeof scooterParts>; tube: THREE.Material; glow: THREE.Material; text: THREE.Material } | null = null;
const getShared = () =>
  (shared ??= {
    parts: scooterParts(),
    tube: new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON).multiplyScalar(1.6), toneMapped: false }),
    glow: new THREE.MeshBasicMaterial({ map: glowTex(), color: NEON, transparent: true, opacity: 0.85, depthWrite: false }),
    text: new THREE.MeshBasicMaterial({ map: label(), transparent: true, depthWrite: false }),
  });
const tubeGeo = new THREE.BoxGeometry(0.022, 0.022, 0.86);
const glowGeo = new THREE.PlaneGeometry(1.15, 1.9).rotateX(-Math.PI / 2);
const textGeo = new THREE.PlaneGeometry(0.66, 0.062);
const cache: Partial<Record<PatinadorLook, ReturnType<typeof body>>> = {};
const DOWN = new THREE.Vector3(0, -1, 0);

function Piece({ g, r }: { g: Geo; r?: (o: THREE.Group | null) => void }) {
  return (
    <group ref={r}>
      <mesh geometry={g.solid} material={mat} castShadow />
      <mesh geometry={g.ink} material={inkMat} />
    </group>
  );
}

export const PatinadorModel = forwardRef<PatinadorRig, { look?: PatinadorLook; scale?: number }>(function PatinadorModel({ look = "pelo", scale = 1.5 }, ref) {
  const g = (cache[look] ??= body(look));
  const sh = getShared();
  const o = useRef<Record<string, THREE.Group | null>>({});
  const set = (k: string) => (el: THREE.Group | null) => {
    o.current[k] = el;
  };
  const S = useMemo(() => ({ a: new THREE.Vector3(), d: new THREE.Vector3(), p: new THREE.Vector3(), m: new THREE.Vector3(), e: new THREE.Vector3(), h: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), []);
  useImperativeHandle(ref, () => {
    const bone = (k: string, from: THREE.Vector3, to: THREE.Vector3, yaw = 0) => {
      const n = o.current[k]!;
      n.position.copy(from);
      n.quaternion.setFromUnitVectors(DOWN, S.d.subVectors(to, from).normalize());
      if (yaw) n.rotateY(yaw);
    };
    const limb = (k1: string, k2: string, target: V3, l1: number, l2: number, pole: V3, yaw = 0) => {
      const e = S.e.set(...target).sub(S.a);
      const dist = Math.max(0.1, Math.min(l1 + l2 - 0.003, e.length()));
      e.normalize();
      const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
      const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
      S.p.set(...pole).addScaledVector(e, -S.p.dot(e)).normalize();
      S.m.copy(S.a).addScaledVector(e, along).addScaledVector(S.p, out);
      e.multiplyScalar(dist).add(S.a);
      bone(k1, S.a, S.m, yaw * 0.5);
      bone(k2, S.m, S.e, yaw);
    };
    return {
      pose(s) {
        const go = Math.min(1, s.speed / 10);
        const hum = Math.sin(s.t * 23) * 0.006 * go; // vibración del asfalto
        const breathe = Math.sin(s.t * 2.1) * 0.008;
        const lean = s.steer;
        // El conjunto se tumba en la curva; el cuerpo compensa un poco
        o.current.all!.rotation.z = -lean * 0.42;
        o.current.front!.rotation.y = lean * 0.45;
        o.current.wf!.rotation.x = s.spin;
        o.current.wb!.rotation.x = s.spin;

        const c = s.crouch;
        const hip: V3 = [lean * 0.05, 0.98 - c * 0.24 + hum + breathe - s.hit * 0.07, -0.2 - c * 0.1 - s.hit * 0.07];
        const bend = 0.2 + go * 0.08 + c * 0.42 - s.hit * 0.35;
        const hips = o.current.hips!, torso = o.current.torso!, head = o.current.head!;
        hips.position.set(...hip);
        hips.rotation.set(bend * 0.3, 0.22, lean * 0.1);
        torso.position.set(hip[0], hip[1] + 0.05, hip[2] + 0.005);
        torso.rotation.set(bend, 0.12 - lean * 0.2, lean * 0.16 + Math.sin(s.t * 3.1) * 0.02, "YXZ");
        torso.updateMatrix();
        head.position.set(0, 0.675, 0.02).applyMatrix4(torso.matrix);
        // Cabecea al ritmo de la música del altavoz
        const nod = Math.max(0, Math.sin(s.t * 7.4)) * 0.09 * (1 - c);
        head.rotation.set(-0.08 + nod + c * 0.12 + s.hit * 0.3, lean * 0.35 + Math.sin(s.t * 0.9) * 0.12 * (1 - go), lean * 0.2, "YXZ");

        // Manos en el manillar, que gira con la dirección. Al disparar suelta la derecha y apunta
        for (const sd of [1, -1] as const) {
          S.h.set(sd * 0.265, 1.24, -0.125).applyAxisAngle(S.up, lean * 0.45);
          let target: V3 = [S.h.x, S.h.y, S.h.z + HEAD_Z];
          if (sd < 0) target = mix(target, [-0.2, hip[1] + 0.5, 0.62], s.shoot);
          // Empujón: saca el brazo de ese lado (push: 1 hacia +x, −1 hacia −x)
          if (s.push && sd === Math.sign(s.push)) target = mix(target, [sd * 0.8, hip[1] + 0.6, 0.12], Math.abs(s.push));
          target = mix(target, [sd * 0.5, hip[1] + 0.62, 0.2], s.fall);
          S.a.set(sd * 0.2, 0.41, 0).applyMatrix4(torso.matrix);
          limb(sd > 0 ? "upL" : "upR", sd > 0 ? "foL" : "foR", target, UP, FO + 0.05, [sd * 1, -0.75, -0.25]);
        }
        // Pies en la tabla: el izquierdo delante, el derecho atrás y algo cruzado
        S.a.set(0.09, -0.02, 0).applyEuler(hips.rotation).add(hips.position);
        limb("thL", "shL", [0.045, DECK_Y + 0.04, 0.17], TH, SH, [0.35, 0, 1], 0.3);
        S.a.set(-0.09, -0.02, 0).applyEuler(hips.rotation).add(hips.position);
        limb("thR", "shR", [-0.03, DECK_Y + 0.04, -0.27], TH, SH, [-0.55, 0, 0.8], -0.75);
      },
    };
  }, [S]);

  return (
    <group scale={scale}>
      <mesh geometry={glowGeo} material={sh.glow} position={[0, 0.03, 0]} renderOrder={2} />
      <group ref={set("all")}>
        <Piece g={sh.parts.deck} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh geometry={tubeGeo} material={sh.tube} position={[s * 0.12, 0.128, -0.02]} />
            <mesh geometry={textGeo} material={sh.text} position={[s * 0.1585, 0.182, -0.02]} rotation={[0, (s * Math.PI) / 2, 0]} />
          </group>
        ))}
        <group position={[0, 0.135, -0.68]}>
          <Piece g={sh.parts.wheel} r={set("wb")} />
        </group>
        <group ref={set("front")} position={[0, 0, HEAD_Z]}>
          <Piece g={sh.parts.front} />
          <group position={[0, 0.135, 0.03]}>
            <Piece g={sh.parts.wheel} r={set("wf")} />
          </group>
        </group>
        <Piece g={g.hips} r={set("hips")} />
        <Piece g={g.torso} r={set("torso")} />
        <Piece g={g.head} r={set("head")} />
        {(["L", "R"] as const).map((k) => (
          <group key={k}>
            <Piece g={g[`up${k}`]} r={set("up" + k)} />
            <Piece g={g[`fo${k}`]} r={set("fo" + k)} />
            <Piece g={g[`th${k}`]} r={set("th" + k)} />
            <Piece g={g[`sh${k}`]} r={set("sh" + k)} />
          </group>
        ))}
      </group>
    </group>
  );
});
