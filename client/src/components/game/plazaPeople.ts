import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Los espectadores de la plaza, por piezas. Cada tipo (señor, abuela, niño...) es una sola malla con
// hombros, codos, rodillas y cara; se hace en dos calidades: fina para los que pasan junto a la cámara
// en la entrada y sencilla para el resto. El movimiento lo calcula PlazaCrowd en la tarjeta gráfica.

// Color de cada pieza
export const C = { top: 0, skin: 1, hair: 2, pants: 3, shoes: 4, prop: 5, face: 6, white: 7, dark: 8, gold: 9, inner: 10, wood: 11 } as const;
// Hueso al que va pegada
export const B = { body: 0, armL: 1, armR: 2, foreL: 3, foreR: 4, head: 5, thigh: 6, shin: 7, float: 8 } as const;
// Medidas del esqueleto, que también usa el sombreador
export const S = { hip: 0.62, knee: 0.31, shX: 0.29, shY: 1.13, elbow: 0.27, neck: 1.22, head: 1.56, r: 0.335 };
type V3 = [number, number, number];
type G = THREE.BufferGeometry;

export type Kind = {
  hair: "corto" | "tupe" | "melena" | "mono" | "coletas" | "afro" | "calvo" | "rizos" | "boina" | "cola";
  belly?: number; dress?: boolean; jacket?: boolean; beard?: boolean; stache?: boolean; glasses?: boolean; bow?: boolean; scarf?: boolean; tie?: boolean;
  hat?: "cordobes" | "paja" | "gorra" | "fiesta"; hand?: "abanico" | "banderin" | "panuelo" | "bota" | "bocata"; prop?: "bombo" | "trompeta" | "prismaticos" | "bandeja" | "camara" | "zzz";
  height: number; wide?: number; headK?: number; faces: number[];
};

export function makePerson(k: Kind, fine: boolean): G {
  const out: G[] = [];
  const s = (hi: number, lo: number) => (fine ? Math.max(lo, Math.round(hi * 0.72)) : lo);
  const add = (g: G, color: number, bone: number, at: V3 = [0, 0, 0], sc: V3 = [1, 1, 1], rot: V3 = [0, 0, 0], flat = false) => {
    let f = g.index ? g.toNonIndexed() : g.clone();
    f.scale(...sc);
    if (rot[0]) f.rotateX(rot[0]);
    if (rot[1]) f.rotateY(rot[1]);
    if (rot[2]) f.rotateZ(rot[2]);
    f.translate(...at);
    if (flat) f.computeVertexNormals();
    const n = f.attributes.position.count, a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) a.set([color, bone], i * 2);
    f.setAttribute("aPart", new THREE.BufferAttribute(a, 2));
    out.push(f);
  };
  const ball = (hi = 12, lo = 6) => fine ? new THREE.SphereGeometry(1, s(hi, lo), s(Math.round(hi * 0.75), 4)) : new THREE.SphereGeometry(1, Math.max(4, lo - 1), 3);
  const tube = (r0: number, r1: number, h: number, hi = 10, lo = 4) => new THREE.CylinderGeometry(r0, r1, h, s(hi, lo), 1, !fine);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const lathe = (p: number[][], hi = 18, lo = 7) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), s(hi, lo));
  const fat = k.belly ?? 0, W = k.wide ?? 1;

  // ---- Cuerpo ---- cintura, pecho y hombros redondos
  add(lathe(fine
    ? [[0.2, 0.56], [0.25 + fat * 0.1, 0.62], [0.25 + fat * 0.17, 0.74], [0.24 + fat * 0.15, 0.86], [0.265 + fat * 0.06, 0.98], [0.285, 1.08], [0.25, 1.17], [0.15, 1.23], [0.09, 1.245]]
    : [[0.22, 0.56], [0.25 + fat * 0.16, 0.72], [0.265 + fat * 0.08, 0.96], [0.28, 1.09], [0.16, 1.22]]), C.top, B.body, [0, 0, 0], [W, 1, 0.74 * W + fat * 0.16]);
  if (k.dress) add(lathe([[0.25, 0.8], [0.32, 0.62], [0.4, 0.42], [0.385, 0.4]]), C.top, B.body, [0, 0, 0.03], [W, 1, 0.9]);
  else add(lathe([[0.245 + fat * 0.12, 0.7], [0.255 + fat * 0.12, 0.6], [0.2, 0.52], [0, 0.5]]), C.pants, B.body, [0, 0, 0], [W, 1, 0.76]);
  if (fine) add(tube(0.095, 0.11, 0.16, 10, 6), C.skin, B.body, [0, 1.25, 0]);
  if (k.jacket) {
    // Pechera de la camisa, solapas y botones
    add(new THREE.CylinderGeometry(0.262 + fat * 0.1, 0.262 + fat * 0.17, 0.5, s(8, 3), 1, true, -0.34, 0.68), C.inner, B.body, [0, 0.93, 0.012], [W, 1, 0.76 * W + fat * 0.17]);
    if (fine) for (const o of [-1, 1]) add(box, C.top, B.body, [o * 0.1, 1.08, 0.2], [0.09, 0.2, 0.03], [-0.25, 0, o * 0.35], true);
  }
  if (k.tie) add(box, C.prop, B.body, [0, 0.98, 0.235 + fat * 0.12], [0.07, 0.3, 0.02], [-0.06, 0, 0], true);
  if (k.bow) for (const o of [-1, 1]) add(new THREE.ConeGeometry(0.06, 0.11, 6), C.prop, B.body, [o * 0.055, 1.19, 0.17], [1, 1, 0.6], [0, 0, o * Math.PI / 2]);
  if (k.scarf) {
    add(new THREE.TorusGeometry(0.15, 0.055, s(8, 4), s(16, 8)), C.prop, B.body, [0, 1.21, 0.01], [1, 1, 1], [Math.PI / 2, 0, 0]);
    add(box, C.prop, B.body, [0.09, 1.0, 0.215], [0.1, 0.36, 0.035], [-0.05, 0, 0.12], true);
  }
  if (fine && !k.dress) add(lathe([[0.26 + fat * 0.12, 0.7], [0.262 + fat * 0.12, 0.655]]), C.dark, B.body, [0, 0, 0], [W * 1.01, 1, 0.77]);

  // ---- Piernas y zapatos ----
  for (const o of [-1, 1]) {
    const x = o * 0.125 * W, leg = k.dress ? C.skin : C.pants;
    add(tube(0.115, 0.095, 0.33), leg, B.thigh, [x, S.hip - 0.155, 0]);
    add(tube(0.095, 0.08, 0.3), leg, B.shin, [x, S.knee - 0.14, 0]);
    if (fine) add(ball(10), leg, B.shin, [x, S.knee, 0], [0.097, 0.097, 0.097]);
    add(ball(10, 5), C.shoes, B.shin, [x, 0.045, 0.06], [0.09, 0.065, 0.165]);
  }

  // ---- Brazos ---- manga, codo, antebrazo y mano con pulgar
  for (const o of [-1, 1]) {
    const x = o * S.shX * W, up = o < 0 ? B.armL : B.armR, fo = o < 0 ? B.foreL : B.foreR, el = S.shY - S.elbow, sleeve = k.dress && !k.scarf ? C.skin : C.top;
    add(ball(12, 5), C.top, up, [x, S.shY - 0.02, 0], [0.1, 0.105, 0.1]);
    add(tube(0.088, 0.074, 0.27), k.dress ? C.top : C.top, up, [x, S.shY - 0.14, 0]);
    if (fine) add(ball(8), sleeve, fo, [x, el, 0], [0.074, 0.074, 0.074]);
    add(tube(0.073, 0.056, 0.23), sleeve, fo, [x, el - 0.115, 0]);
    if (fine && sleeve === C.top) add(tube(0.064, 0.064, 0.035), C.inner, fo, [x, el - 0.235, 0]);
    add(ball(10, 5), C.skin, fo, [x, el - 0.3, 0.005], [0.06, 0.072, 0.045]);
    if (fine) {
      add(ball(6), C.skin, fo, [x - o * 0.055, el - 0.275, 0.025], [0.022, 0.045, 0.022], [0, 0, -o * 0.5]);
      for (let i = 0; i < 4; i++) add(new THREE.CapsuleGeometry(0.0165, 0.045, 1, 4), C.skin, fo, [x + (i - 1.5) * 0.029, el - 0.375 + Math.abs(i - 1.4) * 0.008, 0.008]);
    }
  }
  const hx = S.shX * W, hy = S.shY - S.elbow - 0.32;

  // ---- Cabeza ---- óvalo con la barbilla más estrecha
  const r = S.r, H = S.head, hk = k.headK ?? 1;
  const mold = (g: G, grow = 1) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), q = y < 0 ? 1 - 0.2 * Math.pow(-y / r, 1.4) : 1;
      p.setXYZ(i, p.getX(i) * q * grow, y * 1.08 * grow, p.getZ(i) * (0.94 * q) * grow);
    }
    g.computeVertexNormals();
    return g;
  };
  const headAt: V3 = [0, H, 0], hs: V3 = [hk, hk, hk];
  add(mold(new THREE.SphereGeometry(r, s(24, 8), s(17, 6))), C.skin, B.head, headAt, hs);
  // La cara: dibujo pegado sobre el óvalo
  const fg = new THREE.PlaneGeometry(0.62, 0.62, s(11, 3), s(11, 3)), fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i), y = fp.getY(i) - 0.02, yy = y / 1.08, q = yy < 0 ? 1 - 0.2 * Math.pow(Math.min(1, -yy / r), 1.4) : 1, d = r * r - yy * yy - (x / q) ** 2;
    fp.setXYZ(i, x, y, Math.sqrt(Math.max(0.0004, d)) * 0.94 * q + (fine ? 0.004 : 0.016));
  }
  fg.computeVertexNormals();
  add(fg, C.face, B.head, headAt, hs);
  const onHead = (x: number, y: number, z: number): V3 => [x * hk, H + y * hk, z * hk];
  const hsc = (x: number, y: number, z: number): V3 => [x * hk, y * hk, z * hk];
  add(ball(10, 5), C.skin, B.head, onHead(0, -0.03, r * 0.95), hsc(0.052, 0.05, 0.055));
  if (fine) for (const o of [-1, 1]) add(ball(8, 5), C.skin, B.head, onHead(o * r * 0.99, -0.02, 0), hsc(0.045, 0.075, 0.04));

  // ---- Pelo ----
  const cap = (theta: number, tilt: number, grow = 1.07) => mold(new THREE.SphereGeometry(r, s(20, 8), s(9, 3), 0, Math.PI * 2, 0, theta).rotateX(tilt), grow);
  const lock = (x: number, y: number, z: number, a: number, b_: number, c: number, rz = 0) => add(ball(8, 5), C.hair, B.head, onHead(x, y, z), hsc(a, b_, c), [0, 0, rz]);
  if (k.hair === "calvo") {
    for (const o of [-1, 1]) lock(o * 0.3, -0.02, -0.07, 0.06, 0.12, 0.15);
    lock(0, -0.05, -0.27, 0.26, 0.13, 0.08);
  } else if (k.hair === "afro") {
    lock(0, 0.12, -0.05, 0.4, 0.36, 0.36);
    for (let i = 0; i < s(14, 5); i++) { const a = (i / s(14, 5)) * Math.PI * 2; lock(Math.sin(a) * 0.34, 0.17 + Math.cos(a) * 0.27, -0.03 + (i % 2) * 0.05, 0.13, 0.13, 0.13); }
  } else {
    add(cap(k.hair === "corto" || k.hair === "boina" ? 1.45 : 1.55, -0.52), C.hair, B.head, headAt, hs);
    if (fine) for (let i = 0; i < 5; i++) lock((i - 2) * 0.095, 0.245 - Math.abs(i - 2) * 0.022, 0.215, 0.066, 0.05, 0.07, (i - 2) * -0.25); // flequillo
    if (k.hair === "tupe") for (let i = 0; i < 4; i++) lock((i - 1.5) * 0.09, 0.33 + (i % 2) * 0.03, 0.17 - i * 0.02, 0.085, 0.1, 0.13, -0.3);
    if (k.hair === "melena") {
      lock(0, -0.14, -0.2, 0.34, 0.37, 0.15);
      for (const o of [-1, 1]) lock(o * 0.3, -0.13, -0.03, 0.085, 0.3, 0.13, o * 0.08), lock(o * 0.22, 0.2, 0.2, 0.13, 0.07, 0.08, o * -0.6);
    }
    if (k.hair === "rizos") for (let i = 0; i < s(15, 7); i++) { const a = (i / s(14, 6)) * Math.PI * 1.44 - Math.PI * 0.72; lock(Math.sin(a) * 0.35, 0.02 + Math.cos(a) * 0.3 - (i % 2) * 0.05, -0.05 + (i % 3) * 0.04, 0.11, 0.11, 0.12); }
    if (k.hair === "mono") lock(0, 0.36, -0.14, 0.15, 0.135, 0.15);
    if (k.hair === "cola") lock(0, 0.14, -0.38, 0.09, 0.09, 0.1), lock(0, -0.08, -0.45, 0.085, 0.24, 0.085);
    if (k.hair === "coletas") for (const o of [-1, 1]) lock(o * 0.42, 0.0, -0.05, 0.1, 0.17, 0.1, o * 0.35), add(ball(6, 4), C.prop, B.head, onHead(o * 0.355, 0.12, -0.05), hsc(0.05, 0.05, 0.05));
    if (k.hair === "boina") add(ball(16, 8), C.dark, B.head, onHead(0.05, 0.33, -0.02), hsc(0.37, 0.09, 0.35), [0.05, 0, -0.14]), add(tube(0.02, 0.02, 0.07), C.dark, B.head, onHead(0.06, 0.43, -0.02), hs);
  }
  if (k.stache) for (const o of [-1, 1]) lock(o * 0.06, -0.098, r * 0.93, 0.075, 0.032, 0.03, o * -0.28);
  if (k.beard) {
    add(mold(new THREE.SphereGeometry(r, s(20, 9), s(8, 4), 0, Math.PI * 2, 1.95, Math.PI - 1.95), 1.07), C.hair, B.head, headAt, hs);
    for (const o of [-1, 1]) lock(o * 0.27, -0.1, 0.1, 0.055, 0.13, 0.1);
  }
  if (k.glasses) {
    for (const o of [-1, 1]) add(new THREE.TorusGeometry(0.083, 0.0115, s(6, 3), s(18, 8)), C.dark, B.head, onHead(o * 0.107, 0.045, r * 0.955), hs, [0, o * 0.27, 0]);
    add(box, C.dark, B.head, onHead(0, 0.06, r * 0.99), hsc(0.05, 0.014, 0.014), [0, 0, 0], true);
  }
  // ---- Sombreros ----
  const disk = (rad: number, h: number) => new THREE.CylinderGeometry(rad, rad, h, s(24, 9));
  if (k.hat === "cordobes" || k.hat === "paja") {
    const c = k.hat === "paja" ? C.gold : C.prop;
    add(disk(k.hat === "paja" ? 0.55 : 0.52, 0.03), c, B.head, onHead(0, 0.225, -0.02), hs, [-0.08, 0, 0]);
    add(new THREE.CylinderGeometry(0.27, 0.32, 0.23, s(20, 8)), c, B.head, onHead(0, 0.34, -0.03), hs, [-0.08, 0, 0]);
    add(new THREE.CylinderGeometry(0.322, 0.327, 0.06, s(20, 8)), k.hat === "paja" ? C.prop : C.dark, B.head, onHead(0, 0.265, -0.024), hs, [-0.08, 0, 0]);
  }
  if (k.hat === "gorra") {
    add(mold(new THREE.SphereGeometry(r, s(18, 8), s(7, 3), 0, Math.PI * 2, 0, 1.32), 1.12), C.prop, B.head, onHead(0, 0.03, -0.01), hs);
    add(new THREE.CylinderGeometry(0.26, 0.26, 0.03, s(14, 7), 1, false, -Math.PI / 2, Math.PI), C.prop, B.head, onHead(0, 0.135, 0.25), hsc(1, 1, 1.05), [0.16, 0, 0]);
  }
  if (k.hat === "fiesta") add(new THREE.ConeGeometry(0.17, 0.4, s(14, 7)), C.prop, B.head, onHead(0.05, 0.5, 0), hs, [0, 0, -0.14]), add(ball(8, 4), C.white, B.head, onHead(0.08, 0.71, 0), hsc(0.055, 0.055, 0.055));

  // ---- En la mano derecha ----
  if (k.hand === "abanico") {
    const n = s(9, 5);
    for (let i = 0; i < n; i++) add(new THREE.BoxGeometry(0.075, 0.27, 0.012).translate(0, 0.16, 0), i % 2 ? C.prop : C.white, B.foreR, [hx, hy - 0.02, 0.05], [1, 1, 1], [0, 0, Math.PI + (i / (n - 1) - 0.5) * 2.5], true);
  }
  if (k.hand === "banderin") {
    add(tube(0.014, 0.014, 0.85, 6, 4), C.wood, B.foreR, [hx, hy - 0.24, 0.02]);
    add(new THREE.PlaneGeometry(0.5, 0.32, s(8, 3), 1), C.prop, B.foreR, [hx + 0.26, hy - 0.48, 0.02], [1, 1, 1], [0, 0, 0], true);
  }
  if (k.hand === "panuelo") add(new THREE.PlaneGeometry(0.34, 0.36, s(6, 2), s(4, 1)), C.white, B.foreR, [hx + 0.1, hy - 0.16, 0.03], [1, 1, 1], [0, 0, 0.3], true);
  if (k.hand === "bota") add(ball(10, 6), C.wood, B.foreR, [hx, hy - 0.06, 0.09], [0.1, 0.17, 0.07]), add(tube(0.02, 0.03, 0.08), C.dark, B.foreR, [hx, hy - 0.26, 0.09]);
  if (k.hand === "bocata") add(new THREE.CapsuleGeometry(0.055, 0.24, s(4, 2), s(10, 5)), C.gold, B.foreR, [hx, hy, 0.08], [1, 1, 1], [0, 0, Math.PI / 2]), add(box, C.prop, B.foreR, [hx, hy + 0.005, 0.115], [0.27, 0.035, 0.06], [0, 0, 0], true);

  // ---- Objetos grandes ----
  if (k.prop === "bombo") {
    const drum = new THREE.CylinderGeometry(0.42, 0.42, 0.34, s(24, 12));
    add(drum, C.prop, B.body, [0, 0.86, 0.5], [1, 1, 1], [0, 0, Math.PI / 2]);
    for (const o of [-1, 1]) add(new THREE.CylinderGeometry(0.435, 0.435, 0.045, s(24, 12)), C.gold, B.body, [o * 0.16, 0.86, 0.5], [1, 1, 1], [0, 0, Math.PI / 2]), add(new THREE.CylinderGeometry(0.39, 0.39, 0.02, s(24, 12)), C.white, B.body, [o * 0.185, 0.86, 0.5], [1, 1, 1], [0, 0, Math.PI / 2]);
    for (const [f, o] of [[B.foreL, -1], [B.foreR, 1]]) add(tube(0.016, 0.016, 0.3, 6, 4), C.wood, f, [o * hx, hy - 0.14, 0.02]), add(ball(8, 5), C.white, f, [o * hx, hy - 0.3, 0.02], [0.07, 0.07, 0.07]);
  }
  if (k.prop === "trompeta") {
    add(tube(0.022, 0.022, 0.5, 8, 5), C.gold, B.head, onHead(0, -0.13, 0.58), hs, [Math.PI / 2 - 0.1, 0, 0]);
    add(new THREE.CylinderGeometry(0.13, 0.025, 0.2, s(16, 8), 1, true), C.gold, B.head, onHead(0, -0.095, 0.9), hs, [Math.PI / 2 - 0.1, 0, 0]);
    add(new THREE.TorusGeometry(0.07, 0.02, s(6, 4), s(14, 8)), C.gold, B.head, onHead(0, -0.2, 0.58), hsc(1, 1, 1.7), [0, Math.PI / 2, 0]);
  }
  if (k.prop === "prismaticos") for (const o of [-1, 1]) add(tube(0.075, 0.06, 0.2, 12, 6), C.dark, B.head, onHead(o * 0.1, 0.045, 0.43), hs, [Math.PI / 2, 0, 0]), add(tube(0.068, 0.068, 0.02, 12, 6), C.prop, B.head, onHead(o * 0.1, 0.045, 0.535), hs, [Math.PI / 2, 0, 0]);
  if (k.prop === "camara") add(box, C.dark, B.head, onHead(0, 0.02, 0.45), hsc(0.34, 0.22, 0.14), [0, 0, 0], true), add(tube(0.085, 0.1, 0.18, 14, 7), C.dark, B.head, onHead(0, 0.01, 0.58), hs, [Math.PI / 2, 0, 0]), add(box, C.white, B.head, onHead(0.09, 0.18, 0.45), hsc(0.12, 0.09, 0.08), [0, 0, 0], true);
  if (k.prop === "bandeja") {
    add(box, C.wood, B.body, [0, 0.84, 0.47], [0.78, 0.05, 0.46], [0, 0, 0], true);
    for (const [x, z, w, d] of [[0, 0.7, 0.78, 0.03], [-0.38, 0.47, 0.03, 0.46], [0.38, 0.47, 0.03, 0.46]]) add(box, C.prop, B.body, [x, 0.9, z], [w, 0.13, d], [0, 0, 0], true);
    for (let i = 0; i < 8; i++) add(new THREE.CylinderGeometry(0.05, 0.05, 0.17, s(10, 6)), i % 3 ? C.gold : C.white, B.body, [(i % 4 - 1.5) * 0.17, 0.95, 0.38 + Math.floor(i / 4) * 0.17]);
    for (const o of [-1, 1]) add(box, C.dark, B.body, [o * 0.2, 1.05, 0.24], [0.045, 0.045, 0.52], [0.75, 0, 0], true);
  }
  if (k.prop === "zzz") for (let i = 0; i < 3; i++) {
    const z = 0.09 + i * 0.045, y = i * 0.27, x = 0.28 + i * 0.16;
    for (const [dy, rz, w] of [[z, 0, 2], [0, 0.78, 2.6], [-z, 0, 2]]) add(box, C.white, B.float, [x, H + 0.4 + y + dy, 0.1], [z * w, 0.045 + i * 0.01, 0.04], [0, 0, rz], true);
  }
  const g = mergeGeometries(out)!;
  out.forEach((q) => q.dispose());
  return g;
}

// ---- Los tipos ---- height: talla; faces: filas del dibujo de caras que le van
export const KINDS: Record<string, Kind> = {
  senor: { hair: "corto", jacket: true, stache: true, belly: 0.55, height: 1.02, faces: [0, 6], hat: "cordobes" },
  joven: { hair: "tupe", height: 1.08, faces: [1, 7], hand: "banderin", scarf: true },
  mujer: { hair: "melena", dress: true, height: 1, faces: [2, 3], hand: "abanico" },
  rizosa: { hair: "rizos", height: 0.98, faces: [2, 3], hand: "panuelo", glasses: true },
  abuela: { hair: "mono", dress: true, belly: 0.5, height: 0.86, faces: [4], glasses: true, prop: "prismaticos", scarf: true },
  abuelo: { hair: "boina", jacket: true, belly: 0.3, height: 0.92, faces: [6], stache: true, hand: "bota" },
  nino: { hair: "corto", height: 0.68, headK: 1.22, faces: [5], hat: "gorra", hand: "banderin" },
  nina: { hair: "coletas", dress: true, height: 0.68, headK: 1.22, faces: [5], hand: "panuelo" },
  grande: { hair: "calvo", beard: true, belly: 1, wide: 1.16, height: 1.12, faces: [7, 0], hand: "bocata" },
  afro: { hair: "afro", height: 1.05, faces: [1, 3], hand: "panuelo", jacket: true },
  guiri: { hair: "corto", height: 1.12, faces: [1, 6], hat: "paja", belly: 0.4, glasses: true },
  // Los personajes con papel propio
  dormido: { hair: "calvo", jacket: true, belly: 0.9, height: 0.98, faces: [6], stache: true, prop: "zzz" },
  bombo: { hair: "corto", hat: "fiesta", belly: 0.8, height: 1.05, faces: [7], beard: true, scarf: true, prop: "bombo" },
  trompeta: { hair: "cola", hat: "fiesta", height: 1, faces: [2], scarf: true, prop: "trompeta" },
  vendedor: { hair: "corto", hat: "gorra", height: 1.02, faces: [0], stache: true, bow: true, prop: "bandeja" },
  fotografo: { hair: "tupe", height: 1.04, faces: [1], jacket: true, prop: "camara" },
  discute: { hair: "corto", jacket: true, tie: true, belly: 0.4, height: 1.03, faces: [0, 7] },
};
// Papel en el sombreador: 0 público · 1 dormido · 2 prismáticos · 3 bombo · 4 trompeta · 5 vendedor · 6 foto · 7 discute
export const ACT: Record<string, number> = { dormido: 1, abuela: 2, bombo: 3, trompeta: 4, vendedor: 5, fotografo: 6, discute: 7 };

// ---- Caras ---- filas: 0 señor 1 joven 2 mujer 3 mujer 4 abuela 5 niño 6 abuelo 7 cejudo · columnas: normal, contento, susto, abucheo, alucinado, dormido
export const FACE = 256;
export function faceAtlas() {
  const c = document.createElement("canvas");
  c.width = c.height = FACE * 8;
  const g = c.getContext("2d")!, ink = "#1d1016";
  g.lineCap = g.lineJoin = "round";
  const oval = (x: number, y: number, rx: number, ry: number, fill: string | null, line = 0, col = ink, a0 = 0, a1 = 7) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, a0, a1);
    if (fill) (g.fillStyle = fill), g.fill();
    if (line) (g.lineWidth = line), (g.strokeStyle = col), g.stroke();
  };
  const curve = (w: number, col: string, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) => {
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx, cy, x1, y1);
    g.lineWidth = w;
    g.strokeStyle = col;
    g.stroke();
  };
  const IRIS = ["#5b3a1e", "#2f7a4a", "#6b3fa0", "#2a6fb5", "#4c6a78", "#7a4a1e", "#3d6f9a", "#3a2a1e"];
  for (let f = 0; f < 8; f++) for (let m = 0; m < 6; m++) {
    const fem = f === 2 || f === 3 || f === 4, old = f === 4 || f === 6, kid = f === 5;
    g.save();
    g.beginPath();
    g.rect(m * FACE, f * FACE, FACE, FACE);
    g.clip();
    g.translate(m * FACE, f * FACE);
    const gap = 44, ey = 108, by0 = 66, wide = m === 2 || m === 4;
    // Colorete, arrugas y pecas
    if (fem || kid || m === 1) for (const s of [-1, 1]) oval(128 + s * 70, 150, 19, 13, "rgba(255,60,70,.32)");
    if (old) for (const s of [-1, 1]) {
      curve(3, "rgba(70,25,15,.5)", 128 + s * 34, 150, 128 + s * 50, 166, 128 + s * 48, 188);
      for (const k of [-1, 0, 1]) curve(2.5, "rgba(70,25,15,.45)", 128 + s * (gap + 25), ey + k * 7, 128 + s * (gap + 33), ey + k * 11, 128 + s * (gap + 38), ey + k * 13);
      curve(3, "rgba(70,25,15,.35)", 128 + s * 26, 40, 128 + s * 50, 34, 128 + s * 66, 44);
    }
    if (kid) for (let i = 0; i < 8; i++) oval(128 + (i < 4 ? -1 : 1) * (40 + (i % 4) * 11), 140 + (i % 2) * 9, 2.6, 2.6, "rgba(150,70,30,.75)");
    for (const s of [-1, 1]) {
      const x = 128 + s * gap;
      if (m === 1) {
        curve(9, ink, x - 24, ey + 8, x, ey - 26, x + 24, ey + 8);
        if (fem) for (const k of [0, 1]) curve(5, ink, x + s * (19 + k * 5), ey - 2 + k * 7, x + s * (28 + k * 4), ey - 8 + k * 7, x + s * (33 + k * 3), ey - 14 + k * 9);
      } else if (m === 5) {
        curve(8, ink, x - 24, ey, x, ey + 16, x + 24, ey);
        for (const k of [-1, 0, 1]) curve(3.5, ink, x + k * 13, ey + 9 - Math.abs(k) * 3, x + k * 15, ey + 15, x + k * 17, ey + 18);
      } else {
        const rx = kid || fem ? 27 : 24, ry = wide ? 35 : m === 3 ? 21 : kid || fem ? 30 : 26;
        oval(x, ey, rx, ry, "#ffffff");
        g.save();
        g.beginPath();
        g.ellipse(x, ey, rx, ry, 0, 0, 7);
        g.clip();
        const ix = x - s * 4, ir = wide ? 10 : 15;
        oval(ix, ey + 2, ir, ir * 1.1, IRIS[f], 3);
        oval(ix, ey + 3, ir * 0.55, ir * 0.62, "#0d070a");
        oval(ix - 5, ey - 5, ir * 0.32, ir * 0.36, "#ffffff");
        // Párpado: cae un poco si está tranquilo, y se cierra hacia dentro si se enfada
        if (m === 0) (g.fillStyle = "rgba(60,20,20,.28)"), g.fillRect(x - 40, ey - ry - 6, 80, old ? 24 : 15);
        g.restore();
        oval(x, ey, rx, ry, null, 5);
        oval(x, ey, rx, ry, null, fem ? 9 : 7, ink, Math.PI * 1.08, Math.PI * 1.92);
        if (fem) for (const k of [0, 1, 2]) curve(5, ink, x + s * (15 + k * 5), ey - ry * (0.84 - k * 0.2), x + s * (22 + k * 6), ey - ry * (1.02 - k * 0.22), x + s * (26 + k * 8), ey - ry * (1.15 - k * 0.22));
      }
      // Cejas
      const lift = wide ? -17 : m === 1 ? -9 : m === 3 ? 10 : m === 5 ? 4 : 0, tilt = m === 3 ? 17 : m === 2 ? -14 : 0, thick = f === 7 ? 17 : f === 6 || f === 0 ? 13 : fem ? 7 : 10, by = by0 + lift, col = old ? "#8d8a8c" : ink;
      curve(thick, col, x - s * 25, by + tilt, x, by - 11, x + s * 27, by - tilt * 0.45 + 3);
    }
    if (m === 3) for (const s of [-1, 1]) curve(4, "rgba(70,20,15,.6)", 128 + s * 9, 82, 128 + s * 5, 92, 128 + s * 8, 102); // ceño
    // Boca
    const my = 189, lip = fem ? "#d2283e" : null;
    const mouth = (path: () => void, teethTop: number, teethLow: number, tongue: number) => {
      g.beginPath();
      path();
      g.closePath();
      g.fillStyle = "#54101c";
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = "#fffdf5";
      if (teethTop) g.fillRect(60, teethTop - 40, 136, 40);
      if (teethLow) g.fillRect(60, teethLow, 136, 40);
      if (teethTop) for (let i = -3; i <= 3; i++) curve(1.6, "rgba(90,60,60,.5)", 128 + i * 15, teethTop - 20, 128 + i * 15, teethTop - 8, 128 + i * 15, teethTop);
      if (tongue) oval(128, tongue, 30, 19, "#f0606f"), curve(2.5, "#b83a4c", 128, tongue - 14, 128, tongue - 4, 128, tongue + 8);
      g.restore();
      g.beginPath();
      path();
      g.closePath();
      if (lip) (g.lineWidth = 12), (g.strokeStyle = lip), g.stroke();
      g.lineWidth = lip ? 3 : 6;
      g.strokeStyle = ink;
      g.stroke();
    };
    if (m === 0) {
      if (lip) (g.fillStyle = lip), g.beginPath(), g.moveTo(98, my - 3), g.quadraticCurveTo(116, my - 15, 128, my - 8), g.quadraticCurveTo(140, my - 15, 158, my - 3), g.quadraticCurveTo(128, my + 22, 98, my - 3), g.fill(), curve(4, "#7a0f22", 96, my - 4, 128, my + 9, 160, my - 4);
      else curve(7, ink, 90, my - 6, 128, my + 20, 166, my - 6), curve(4, ink, 86, my - 12, 88, my - 5, 93, my - 2), curve(4, ink, 170, my - 12, 168, my - 5, 163, my - 2);
    } else if (m === 1) mouth(() => (g.moveTo(76, my - 24), g.quadraticCurveTo(128, my - 10, 180, my - 24), g.quadraticCurveTo(176, my + 42, 128, my + 42), g.quadraticCurveTo(80, my + 42, 76, my - 24)), my, 0, my + 38);
    else if (m === 2) mouth(() => g.ellipse(128, my + 8, 25, 31, 0, 0, 7), my - 13, 0, my + 36);
    else if (m === 3) mouth(() => (g.moveTo(82, my + 32), g.quadraticCurveTo(84, my - 24, 128, my - 24), g.quadraticCurveTo(172, my - 24, 174, my + 32), g.quadraticCurveTo(128, my + 14, 82, my + 32)), my - 9, my + 17, 0);
    else if (m === 4) mouth(() => g.ellipse(128, my + 6, 16, 19, 0, 0, 7), 0, 0, 0);
    else oval(128, my, 13, 10, "#54101c", 5), curve(4, "#9fd4ff", 141, my + 5, 145, my + 14, 142, my + 26);
    if (f === 1 && m !== 5) for (let i = 0; i < 12; i++) oval(96 + i * 5.8, 231 - Math.abs(i - 5.5) * 1.6, 1.7, 1.7, "rgba(40,20,20,.4)"); // barba de dos días
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
