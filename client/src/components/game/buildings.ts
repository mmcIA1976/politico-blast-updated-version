import * as THREE from "three";
import type { Builder } from "./monuments";
import type { CityTheme } from "./cityThemes";
import { andaluzFacade } from "./sevilla";
import { footShade } from "./gaudi";
const ball = new THREE.IcosahedronGeometry(1, 1);

// Edificios de cómic con detalles según la ciudad.
// s: lado de la calle (-1 izquierda, 1 derecha). La fachada queda en x = s * front.
export type Rnd = () => number;
const pick = <T,>(rnd: Rnd, a: T[]) => a[Math.floor(rnd() * a.length)];
const DARK = "#2b2438";
const SHADE_BOX = new THREE.BoxGeometry(1, 1, 1);
// Prisma triangular de tejadillo: base en y = 0, vértice en y = 1, a lo largo de x
const GABLE = (() => {
  const t = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
  return new THREE.ExtrudeGeometry(t, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2);
})();
const IRON = "#26232e";
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const CYLZ = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2);
const DOT = new THREE.SphereGeometry(1, 8, 6);
const VASE = new THREE.SphereGeometry(1, 10, 8).scale(1, 1.2, 1);
const ARCH = new THREE.CylinderGeometry(1, 1, 1, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).rotateX(Math.PI / 2);
const CYL8B = new THREE.CylinderGeometry(1, 1, 1, 8).rotateY(Math.PI / 8);
const DOME = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const RIB = new THREE.TorusGeometry(1, 0.02, 4, 16, Math.PI).rotateY(Math.PI / 2);

export function building(b: Builder, rnd: Rnd, t: CityTheme, s: number, z0: number, len: number, h: number, front = 20, depth = 8) {
  const style = t.style ?? "default";
  const wall = pick(rnd, t.walls);
  const trim = t.trim ?? "#f2e6d0";
  const zc = z0 + len / 2;
  const L = len - 0.3;
  const fx = s * front; // plano de la fachada
  const out = (d: number) => fx - s * d; // hacia la calle
  const cx = s * (front + depth / 2);

  // Cuerpo
  const groundH = style === "galicia" ? 2.6 : 0;
  b.box([depth, h - groundH, L], [cx, groundH + (h - groundH) / 2, zc], wall, 0.14);

  // Santiago: casas de granito montadas con piezas de artista (Kenney)
  if (style === "galicia" && b.piece) {
    compostelaHouse(b, rnd, t, s, z0, len, h, front, depth, wall);
    return;
  }
  // Barcelona: finca del Eixample con piezas de artista (Kenney)
  if (style === "eixample" && b.piece) {
    eixampleHouse(b, rnd, t, s, z0, len, h, front, depth, wall);
    return;
  }
  // Valencia: casa modernista con azulejos y cupulín azul, con piezas de artista (Kenney)
  if (style === "valencia" && b.piece) {
    valenciaHouse(b, rnd, t, s, z0, len, h, front, depth, wall);
    return;
  }
  // Bilbao: fachadas altas de colores o de piedra oscura, miradores blancos y mansarda
  if (style === "bilbao" && b.piece) {
    bilbaoHouse(b, rnd, t, s, z0, len, h, front, depth, wall);
    return;
  }
  // Sevilla: casa de cal con recercados de albero, rejas, cierros y macetas (piezas Kenney)
  if (style === "andalucia" && b.piece) {
    sevillaHouse(b, rnd, t, s, z0, len, h, front, depth, wall);
    return;
  }
  // Madrid: edificio decimonónico con piezas de artista (Kenney)
  if (style === "madrid" && b.piece) {
    madridHouse(b, rnd, t, s, z0, len, h, front, depth, wall);
    return;
  }

  // Planta baja
  if (style === "galicia") {
    // Soportales: soportal oscuro con pilares de granito
    b.box([depth - 1.6, groundH, L], [cx + s * 0.8, groundH / 2, zc], DARK, 0.08);
    for (let pz = z0 + 0.6; pz <= z0 + len - 0.5; pz += 2.1) b.box([0.55, groundH, 0.55], [out(-0.3), groundH / 2, pz], trim, 0.06);
    b.box([0.7, 0.35, L], [out(-0.3), groundH - 0.17, zc], trim, 0.06);
    for (let pz = z0 + 1.65; pz < z0 + len - 1; pz += 2.1) b.box([0.08, 1.2, 1.1], [fx + s * 1.5, 1.2, pz], rnd() < 0.7 ? "#ffd98a" : "#3a4a6b", 0);
  } else if (style === "andalucia") {
    // Casa sevillana: zócalo de azulejo, portón de madera con cancela, ventana con reja y macetas
    andaluzFacade(b, rnd, fx, z0, len);
    b.box([0.16, 2.3, 1.2], [out(0.08), 1.15, z0 + len / 2], "#6b4430", 0.04);
    b.box([0.1, 0.7, 1.4], [out(0.1), 2.6, z0 + len / 2], wall, 0.03);
    for (const d of [-1, 1]) {
      const wz = z0 + len / 2 + d * Math.min(2.2, len / 2 - 0.9);
      b.box([0.1, 1.2, 0.8], [out(0.05), 1.6, wz], "#3a4a6b", 0);
      for (const k of [-0.25, 0, 0.25]) b.box([0.05, 1.3, 0.05], [out(0.16), 1.6, wz + k], IRON, 0);
    }
    if (rnd() < 0.5) b.box([1.2, 0.22, Math.min(4, L - 1)], [out(0.6), 2.95, zc], pick(rnd, t.awnings), 0.08);
  } else {
    // Escaparate iluminado, puerta, rótulo y toldo
    b.box([0.12, 2.1, L - 1.2], [out(0.04), 1.05, zc], DARK, 0.06);
    for (let pz = z0 + 1.2; pz < z0 + len - 1.6; pz += 1.6) b.box([0.14, 1.3, 1.2], [out(0.08), 1.15, pz], rnd() < 0.75 ? "#ffd98a" : "#9fd8ff", 0);
    b.box([0.16, 1.9, 0.9], [out(0.09), 0.95, z0 + len - 1.1], "#6b4430", 0.04);
    const sign = pick(rnd, t.awnings);
    b.box([0.18, 0.45, Math.min(3.2, L - 2)], [out(0.12), 2.6, zc], sign, 0.05);
    for (let k = 0; k < 4; k++) b.box([0.2, 0.2, 0.32], [out(0.2), 2.6, zc - 1 + k * 0.62], "#ffffff", 0);
    b.box([1.2, 0.22, L - 1], [out(0.6), 2.15, zc], pick(rnd, t.awnings), 0.08);
  }

  // Plantas: ventanas con marco, contraventanas, balcones con barandilla y galerías
  const galleryFloors = style === "galicia" && rnd() < 0.6;
  const floorStep = 2.1;
  for (let y = 3.7, floor = 0; y < h - 0.9; y += floorStep, floor++) {
    if (galleryFloors && floor < 2) {
      // Galería acristalada blanca (típica gallega)
      b.box([0.7, 1.7, L - 1.2], [out(0.35), y, zc], "#ffffff", 0.07);
      for (let gz = z0 + 1; gz < z0 + len - 0.8; gz += 0.7) b.box([0.75, 1.45, 0.5], [out(0.36), y + 0.05, gz + 0.1], rnd() < t.litWindows ? "#ffe9a8" : "#8fc3e0", 0);
      continue;
    }
    for (let wz = z0 + 1.35; wz < z0 + len - 0.9; wz += 2) {
      const lit = rnd() < t.litWindows;
      const tall = style === "eixample";
      const wh = tall ? 1.5 : 1.15;
      b.box([0.08, wh + 0.25, 1.15], [out(0.02), y, wz], trim, 0.05);
      b.box([0.1, wh, 0.85], [out(0.05), y, wz], lit ? "#ffe08a" : "#3a4a6b", 0);
      if (t.shutters) for (const d of [-0.68, 0.68]) b.box([0.1, wh, 0.36], [out(0.05), y, wz + d], t.shutters, 0.03);
      if (style === "eixample" || style === "madrid" || (style !== "andalucia" && rnd() < 0.45)) {
        // Balcón con barandilla de hierro
        b.box([0.55, 0.12, 1.4], [out(0.27), y - wh / 2 - 0.05, wz], trim, 0.04);
        b.box([0.05, 0.5, 1.4], [out(0.53), y - wh / 2 + 0.2, wz], IRON, 0);
      }
      if (style === "andalucia") {
        // Reja de hierro y maceta con geranios
        for (const d of [-0.22, 0.22]) b.box([0.05, wh, 0.05], [out(0.14), y, wz + d], IRON, 0);
        if (rnd() < 0.5) b.box([0.3, 0.22, 0.7], [out(0.2), y - wh / 2 - 0.08, wz], "#c8553d", 0.03);
        if (rnd() < 0.5) b.box([0.3, 0.18, 0.6], [out(0.22), y - wh / 2 + 0.08, wz], "#e8392f", 0);
      }
    }
  }

  // Coronación: cornisa, segunda cornisa en el Eixample, azotea o tejado
  b.box([depth + 0.5, 0.38, L + 0.2], [cx - s * 0.1, h + 0.19, zc], trim, 0.09);
  if (style === "eixample") b.box([depth + 0.2, 0.2, L], [cx, h - 0.5, zc], trim, 0.05);
  if (style === "andalucia") {
    b.box([0.3, 0.6, L], [out(-0.15), h + 0.68, zc], wall, 0.05);
    for (let pz = z0 + 0.8; pz < z0 + len - 0.5; pz += 1.6) b.box([0.4, 0.4, 0.4], [out(-0.7), h + 0.6, pz], "#3a8a44", 0.03);
  } else if (style === "madrid") {
    // Mansarda de pizarra con buhardillas
    b.box([depth - 0.6, 0.7, L], [cx + s * 0.3, h + 0.73, zc], "#4a4f5c", 0.06);
    b.box([depth - 2, 0.8, L - 0.4], [cx + s * 0.9, h + 1.45, zc], "#3e434f", 0.05);
    for (let dz = z0 + 1.3; dz < z0 + len - 1; dz += 2.4) {
      b.box([0.9, 1.0, 1.0], [out(-0.7), h + 1.1, dz], trim, 0.04);
      b.box([0.12, 0.6, 0.6], [out(-0.24), h + 1.05, dz], rnd() < t.litWindows ? "#ffe08a" : "#3a4a6b", 0);
      b.box([1.0, 0.18, 1.15], [out(-0.7), h + 1.66, dz], "#3e434f", 0.03);
    }
  } else if (style === "galicia") {
    // Tejado de pizarra a dos aguas (escalonado)
    b.box([depth - 1, 0.6, L], [cx, h + 0.68, zc], "#4a4f5c", 0.06);
    b.box([depth - 3.5, 0.6, L], [cx, h + 1.28, zc], "#4a4f5c", 0.05);
  }
  // Chimeneas, antenas y depósitos
  if (rnd() < 0.7) b.box([0.6, 1.1, 0.6], [cx + s * (rnd() * 2), h + 0.9, z0 + 1 + rnd() * (len - 2)], style === "galicia" ? trim : "#b8483e", 0.05);
  if (rnd() < 0.5) {
    const az = z0 + 1 + rnd() * (len - 2);
    b.box([0.06, 1.6, 0.06], [cx - s * 1.5, h + 1.1, az], IRON, 0);
    b.box([0.06, 0.06, 0.9], [cx - s * 1.5, h + 1.6, az], IRON, 0);
  }
  if (style === "default" && rnd() < 0.5) b.box([2, 0.9, 1.6], [cx + s * 2, h + 0.8, zc], "#8c8c99", 0.1);
}

// Chaflán del Eixample: bloque girado 45º en la esquina
export function chamfer(b: Builder, wall: string, trim: string, x: number, z: number, h: number, w = 7) {
  const geo = new THREE.BoxGeometry(w, h, 3).rotateY(Math.PI / 4);
  b.shape(geo, [x, h / 2, z], [1, 1, 1], wall, 0.012);
  const cor = new THREE.BoxGeometry(w + 0.4, 0.38, 3.4).rotateY(Math.PI / 4);
  b.shape(cor, [x, h + 0.19, z], [1, 1, 1], trim, 0.01);
}

// ---------- Casa compostelana con piezas de Kenney ----------
// Soportales de arcos de granito en la planta baja, ventanas con contraventanas o galerías
// acristaladas blancas, cornisa y tejado de pizarra a dos aguas con chimeneas.
const FRAMES = ["#f4f1ea", "#f4f1ea", "#2f5d3a", "#7a3b2a", "#2d4f7c"];
function compostelaHouse(b: Builder, rnd: Rnd, t: CityTheme, s: number, z0: number, len: number, h: number, front: number, depth: number, wall: string) {
  const piece = b.piece!;
  const trim = t.trim ?? "#e9e4d8";
  const zc = z0 + len / 2;
  const L = len - 0.3;
  const fx = s * front;
  const out = (d: number) => fx - s * d;
  const cx = s * (front + depth / 2);
  const rot = s === -1 ? 0 : Math.PI;
  const S = 2.1;
  const G = 2.6;
  const n = Math.max(1, Math.floor((len - 0.3) / S));
  const cw = (len - 0.3) / n; // ancho de cada vano
  const px = fx - s * 0.06 + s * 0.5 * S; // centro de la celda de la fachada
  const rc = { stone: wall, wood: pick(rnd, FRAMES), roof: "#59606e", red: pick(rnd, t.awnings) };
  const stone = { stone: wall, wood: trim, roof: "#59606e", red: "#c4362f" };
  const cellZ = (i: number) => z0 + 0.15 + cw * (i + 0.5);

  // Sombras de la casa (solo si el tema las pide): las pintadas en los rincones y las que da el sol
  const shady = !!t.treeShadows && !!b.shade;
  const za = z0 + 0.1, zb = z0 + len - 0.1;
  // Banda vertical pegada a la fachada, de `top` hacia abajo
  const band = (d: number, top: number, bottom: number, kTop: number, kBottom: number, a = za, e = zb) =>
    b.shade?.([[out(d), top, a], [out(d), top, e], [out(d), bottom, e], [out(d), bottom, a]], [kTop, kTop, kBottom, kBottom]);
  const UNIT = SHADE_BOX;
  // En la acera que está en sombra las casas proyectan algo más bajas de lo que son: así la
  // silueta de tejados y chimeneas cae entera en la acera y no se pierde en el asfalto
  const kh = s < 0 ? (3.3 + (h - 5) * 0.5) / h : 1, hs = h * kh;
  const soft = s < 0 ? 0.65 : 1; // esa acera ya está en sombra: menos pintada encima
  if (shady) {
    // Pie de la fachada: el suelo se oscurece al acercarse, y el zócalo hacia abajo
    b.shade!([[out(0), 0.014, z0], [out(0), 0.014, z0 + len], [out(0.9), 0.014, z0 + len], [out(0.9), 0.014, z0]], [0.62 * soft, 0.62 * soft, 0.34 * soft, 0.34 * soft]);
    b.shade!([[out(0.9), 0.014, z0], [out(0.9), 0.014, z0 + len], [out(2.6), 0.014, z0 + len], [out(2.6), 0.014, z0]], [0.34 * soft, 0.34 * soft, 0, 0]);
    // Dentro del soportal, casi a oscuras
    b.shade!([[out(0), 0.016, z0], [out(0), 0.016, z0 + len], [out(-2.2), 0.016, z0 + len], [out(-2.2), 0.016, z0]], [0.55, 0.55, 0.85, 0.85]);
    band(0.2, 1.5, 0, 0, 0.42);
    // Bajo el alero
    band(0.24, h, h - 1.0, 0.55, 0);
    // El sol entra por la acera de x negativa: esas casas dan sombra a su acera. La otra fachada
    // está al sol y la reciben sus propios salientes (cornisa, galerías y balcones)
    if (s < 0) {
      // Muro, alero volado y chimeneas: su perfil se dibuja en la acera
      b.cast?.(UNIT, [s * (front + 0.6), hs / 2, zc], [0.3, hs * 1.05, L * 1.05]);
      b.cast?.(UNIT, [out(0.02), hs + 0.12, zc], [0.8, 0.42, (L + 0.3) * 1.05]);
      const k = Math.abs(Math.sin(z0 * 12.9 + h * 7.7)); // sin gastar números al azar de la casa
      const chim = (z: number, w: number, t: number) => {
        b.cast?.(UNIT, [out(-0.5), hs + 0.25 + t / 2, z], [w, t * 1.05, w]);
        b.cast?.(UNIT, [out(-0.5), hs + 0.25 + t, z], [w * 1.45, 0.16, w * 1.45]);
        for (const d of [-0.22, 0.22]) b.cast?.(UNIT, [out(-0.5), hs + 0.45 + t, z + d * w * 1.6], [w * 0.36, 0.42, w * 0.36]);
      };
      chim(z0 + 0.9 + k * (len * 0.35), 0.62, 1.15 + k * 0.5);
      if (len > 6.5 && k > 0.35) {
        // Buhardilla a dos aguas
        const bz = z0 + len * (0.62 + k * 0.12);
        b.cast?.(UNIT, [out(-0.4), hs + 0.65, bz], [0.5, 1.0, 1.5]);
        b.cast?.(GABLE, [out(-0.4), hs + 1.14, bz], [0.5, 0.75, 1.9]);
      }
    }
    else b.cast?.(UNIT, [out(0.12), h + 0.19, zc], [0.62, 0.4, L + 0.2]);
  }

  // Soportal: fondo oscuro, escaparates iluminados y arcos de piedra
  b.box([depth - 1.6, G, L], [cx + s * 0.8, G / 2, zc], DARK, 0.08);
  for (let i = 0; i < n; i++) {
    b.box([0.08, 1.2, cw * 0.55], [fx + s * 1.5, 1.2, cellZ(i)], rnd() < 0.7 ? "#ffd98a" : "#3a4a6b", 0);
    // Arco de medio punto: dos cuartos de arco, uno reflejado
    piece("wall-arch-top", [px, 0, cellZ(i) - cw / 4], rot, [S, G, cw / 2], stone, 0.05);
    piece("wall-arch-top", [px, 0, cellZ(i) + cw / 4], rot, [S, G, -cw / 2], stone, 0.05);
  }

  // Plantas: paño de granito con pilastras (Kenney) y ventanas de cómic encima
  const floors = Math.max(1, Math.round((h - G) / S));
  const fh = (h - G) / floors;
  const gallery = rnd() < 0.55;
  const shutters = rnd() < 0.6 ? rc.wood : null;
  const balconies = rnd() < 0.6;
  const o = 0.08; // las ventanas sobresalen del paño de piedra
  for (let f = 0; f < floors; f++) {
    const y = G + f * fh;
    const isGallery = gallery && f < 2;
    for (let i = 0; i < n; i++) {
      piece(f === 0 && !isGallery ? "wall-detail-horizontal" : "wall", [px, y, cellZ(i)], rot, [S, fh, cw], stone, 0);
      if (isGallery) continue;
      const wz = cellZ(i);
      const wh = Math.min(1.25, fh * 0.6);
      const wy = y + fh * 0.5;
      const lit = rnd() < t.litWindows;
      b.box([0.08, wh + 0.25, 1.1], [out(o + 0.02), wy, wz], trim, 0.04);
      b.box([0.1, wh, 0.8], [out(o + 0.05), wy, wz], lit ? "#ffe08a" : "#3a4a6b", 0);
      b.box([0.06, 0.05, 0.8], [out(o + 0.11), wy + wh * 0.15, wz], trim, 0); // travesaño
      if (shutters) for (const d of [-0.62, 0.62]) b.box([0.08, wh, 0.34], [out(o + 0.05), wy, wz + d], shutters, 0.03);
      if (shady) {
        // Relieve: el cristal hundido en su marco, el alféizar y lo que separa la contraventana del muro
        const yt = wy + wh / 2, g = o + 0.107, m = o + 0.012, wide = shutters ? 0.79 : 0.55;
        const quad = (d: number, y0: number, y1: number, a: number, e: number, k: [number, number, number, number]) => b.shade!([[out(d), y0, a], [out(d), y0, e], [out(d), y1, e], [out(d), y1, a]], k);
        quad(g, yt, yt - 0.3, wz - 0.4, wz + 0.4, [0.62, 0.62, 0, 0]);
        quad(g, yt, yt - wh, wz + 0.4, wz + 0.22, [0.5, 0, 0, 0.5]);
        quad(m, wy - wh / 2 - 0.1, wy - wh / 2 - 0.42, wz - wide, wz + wide, [0.55, 0.55, 0, 0]);
        quad(m, yt + 0.1, wy - wh / 2 - 0.2, wz - wide, wz - wide - 0.2, [0.45, 0, 0, 0.45]);
      }
      if (f === 0 && balconies) {
        // Balcón de hierro con barrotes
        const bw = 1.5;
        b.box([0.6, 0.1, bw], [out(o + 0.3), wy - wh / 2 - 0.05, wz], trim, 0.04);
        b.box([0.05, 0.05, bw], [out(o + 0.57), wy - wh / 2 + 0.55, wz], IRON, 0);
        if (shady) {
          const yb = wy - wh / 2 - 0.1;
          band(0.23, yb, yb - 0.75, 0.55, 0, wz - bw / 2, wz + bw / 2);
          b.cast?.(UNIT, [out(o + 0.3), (wy - wh / 2 - 0.05) * kh, wz], [0.62, 0.12, bw]);
          // La barandilla también: barrotes y pasamanos sobre el muro
          if (s > 0) {
            b.cast?.(UNIT, [out(o + 0.57), wy - wh / 2 + 0.55, wz], [0.07, 0.08, bw]);
            for (let k = -2; k <= 2; k++) b.cast?.(UNIT, [out(o + 0.57), wy - wh / 2 + 0.28, wz + k * (bw / 4.4)], [0.07, 0.56, 0.065]);
          }
        }
        for (let k = -2; k <= 2; k++) b.box([0.04, 0.55, 0.04], [out(o + 0.57), wy - wh / 2 + 0.28, wz + k * (bw / 4.4)], IRON, 0);
      }
    }
    if (isGallery) {
      // Galería acristalada blanca (típica gallega)
      b.box([0.7, fh * 0.82, L - 1.2], [out(0.35 + o), y + fh / 2, zc], "#ffffff", 0.07);
      if (shady) {
        const yb = y + fh * 0.09, yt = y + fh * 0.91, a = zc - (L - 1.2) / 2, e = zc + (L - 1.2) / 2;
        band(0.24, yb, yb - 1.25, 0.66, 0, a, e); // debajo
        // A los lados, el rincón que hace con el muro
        for (const [q, dir] of [[a, -1], [e, 1]] as const) b.shade!([[out(0.2), yt, q], [out(0.2), yt, q + dir * 0.55], [out(0.2), yb - 0.3, q + dir * 0.55], [out(0.2), yb - 0.3, q]], [0.5, 0, 0, 0.5]);
        // La propia galería, más oscura arriba (bajo su tejadillo) y abajo
        band(0.35 + o + 0.4, yt, yt - fh * 0.24, 0.34, 0, a, e);
        band(0.35 + o + 0.4, yb + fh * 0.2, yb, 0, 0.3, a, e);
        b.cast?.(UNIT, [out(0.35 + o), (y + fh / 2) * kh, zc], [0.72, fh * 0.82 * kh, L - 1.2]);
      }
      for (let gz = z0 + 1; gz < z0 + len - 0.8; gz += 0.7) b.box([0.75, fh * 0.68, 0.5], [out(0.36 + o), y + fh / 2 + 0.05, gz + 0.1], rnd() < t.litWindows ? "#ffe9a8" : "#8fc3e0", 0);
    }
  }

  // Cornisa y tejado de pizarra a dos aguas
  b.box([depth + 0.5, 0.38, L + 0.2], [cx - s * 0.1, h + 0.19, zc], trim, 0.09);
  const half = depth / 2 + 0.3;
  for (let i = 0; i < n; i++) {
    piece("roof", [s * (front + depth / 4 - 0.15), h + 0.36, cellZ(i)], rot, [half, 2.2, cw], rc, 0.05);
    piece("roof", [s * (front + (3 * depth) / 4 + 0.15), h + 0.36, cellZ(i)], rot + Math.PI, [half, 2.2, cw], rc, 0.05);
  }
  if (rnd() < 0.75) piece("chimney", [s * (front + depth / 2 + 0.4), h + 0.8, z0 + 1 + rnd() * (len - 2)], rot, [2.4, 1.6, 2.4], stone, 0.04);
}

// ---------- Edificio madrileño del XIX con piezas de Kenney ----------
// Bajo comercial con zócalo de granito y escaparates, plantas de revoco con balcones de forja
// en cada ventana (recercados blancos y contraventanas), impostas, cornisa volada y mansarda
// de pizarra con buhardillas.
const MAD_SHUTTERS = ["#2f5d3a", "#2f5d3a", "#6b4430", "#f4f1ea", "#3d5a78"];
function madridHouse(b: Builder, rnd: Rnd, t: CityTheme, s: number, z0: number, len: number, h: number, front: number, depth: number, wall: string) {
  const piece = b.piece!;
  const trim = t.trim ?? "#f2e6d0";
  const zc = z0 + len / 2;
  const L = len - 0.3;
  const fx = s * front;
  const out = (d: number) => fx - s * d;
  const cx = s * (front + depth / 2);
  const rot = s === -1 ? 0 : Math.PI;
  const S = 2.1;
  const G = 3.0;
  const n = Math.max(1, Math.floor(L / S));
  const cw = L / n;
  const px = fx - s * 0.06 + s * 0.5 * S;
  const cellZ = (i: number) => z0 + 0.15 + cw * (i + 0.5);
  const stucco = { stone: wall, wood: trim, roof: "#4a4f5c", red: "#b8483e" };
  const granite = { stone: "#b9b3a6", wood: trim, roof: "#4a4f5c", red: "#b8483e" };
  const shut = pick(rnd, MAD_SHUTTERS);
  const slate = { stone: "#555b68", wood: "#4a4f5c", roof: "#4a4f5c", red: "#4a4f5c" };

  // Bajo comercial: zócalo de granito, escaparates iluminados, portal de madera y toldos
  for (let i = 0; i < n; i++) piece("wall", [px, 0, cellZ(i)], rot, [S, G, cw], granite, 0);
  const portal = Math.floor(rnd() * n);
  for (let i = 0; i < n; i++) {
    const z = cellZ(i);
    if (i === portal) {
      b.box([0.14, 2.4, cw * 0.6], [out(0.06), 1.2, z], "#5a3a26", 0.04);
      b.box([0.1, 0.5, cw * 0.6], [out(0.08), 2.65, z], "#ffe08a", 0);
      continue;
    }
    b.box([0.12, 2.1, cw * 0.78], [out(0.06), 1.25, z], DARK, 0.04);
    b.box([0.14, 1.5, cw * 0.66], [out(0.1), 1.3, z], rnd() < 0.7 ? "#ffd98a" : "#9fd8ff", 0);
  }
  const sign = pick(rnd, t.awnings);
  if (rnd() < 0.6) b.box([1.1, 0.2, Math.min(L - 1, 5)], [out(0.55), 2.55, zc], sign, 0.08);
  b.box([0.3, 0.22, L], [out(0.12), G - 0.1, zc], trim, 0.05); // imposta del bajo

  // Plantas de revoco
  const floors = Math.max(2, Math.round((h - G) / 2.3));
  const fh = (h - G) / floors;
  const o = 0.08;
  for (let f = 0; f < floors; f++) {
    const y = G + f * fh;
    const noble = f === 0; // planta noble: balcón corrido
    for (let i = 0; i < n; i++) {
      piece("wall", [px, y, cellZ(i)], rot, [S, fh, cw], stucco, 0);
      const wz = cellZ(i);
      const wh = Math.min(1.5, fh * 0.66);
      const wy = y + fh * 0.48;
      const lit = rnd() < t.litWindows;
      // Recercado blanco con frontón en la planta noble
      b.box([0.08, wh + 0.3, 1.05], [out(o), wy, wz], trim, 0.04);
      if (noble) b.box([0.22, 0.2, 1.35], [out(o + 0.06), wy + wh / 2 + 0.28, wz], trim, 0.04);
      b.box([0.1, wh, 0.72], [out(o + 0.04), wy, wz], lit ? "#ffe08a" : "#3a4a6b", 0);
      b.box([0.05, wh, 0.05], [out(o + 0.1), wy, wz], trim, 0); // parteluz
      for (const d of [-0.56, 0.56]) b.box([0.08, wh, 0.3], [out(o + 0.05), wy, wz + d], shut, 0.03);
      if (!noble) {
        // Balcón de forja individual
        const bw = 1.3;
        const by = wy - wh / 2;
        b.box([0.55, 0.1, bw], [out(o + 0.28), by - 0.05, wz], trim, 0.04);
        b.box([0.05, 0.05, bw], [out(o + 0.53), by + 0.62, wz], IRON, 0);
        for (const d of [-bw / 2, bw / 2]) b.box([0.5, 0.05, 0.05], [out(o + 0.28), by + 0.62, wz + d], IRON, 0);
        for (let k = -3; k <= 3; k++) b.box([0.035, 0.62, 0.035], [out(o + 0.53), by + 0.31, wz + k * (bw / 6.4)], IRON, 0);
      }
    }
    if (noble) {
      // Balcón corrido de la planta noble con barandilla de forja
      const by = y + fh * 0.48 - Math.min(1.5, fh * 0.66) / 2;
      b.box([0.65, 0.14, L - 0.4], [out(o + 0.33), by - 0.07, zc], trim, 0.05);
      b.box([0.05, 0.06, L - 0.4], [out(o + 0.62), by + 0.66, zc], IRON, 0);
      for (let k = z0 + 0.4; k < z0 + len - 0.3; k += 0.22) b.box([0.035, 0.66, 0.035], [out(o + 0.62), by + 0.33, k], IRON, 0);
    }
    if (f < floors - 1) b.box([0.16, 0.14, L], [out(0.06), y + fh, zc], trim, 0.03); // imposta
  }

  // Cornisa volada con canecillos
  b.box([depth + 0.7, 0.42, L + 0.3], [cx - s * 0.2, h + 0.21, zc], trim, 0.09);
  for (let k = z0 + 0.5; k < z0 + len - 0.3; k += 0.7) b.box([0.4, 0.22, 0.18], [out(0.3), h - 0.1, k], trim, 0.02);
  // Mansarda: faldón delantero con buhardillas (Kenney) y trasero liso
  const half = depth / 2 + 0.3;
  for (let i = 0; i < n; i++) {
    piece(i % 2 === 0 ? "roof-window" : "roof", [s * (front + depth / 4 - 0.15), h + 0.42, cellZ(i)], rot, [half, 2.6, cw], slate, 0.05);
    piece("roof", [s * (front + (3 * depth) / 4 + 0.15), h + 0.42, cellZ(i)], rot + Math.PI, [half, 2.6, cw], slate, 0.05);
  }
  if (rnd() < 0.8) piece("chimney", [s * (front + depth / 2 + 0.4), h + 1.0, z0 + 1 + rnd() * (len - 2)], rot, [2.4, 1.6, 2.4], { stone: "#b8483e", wood: trim, roof: "#4a4f5c", red: "#b8483e" }, 0.04);
}

// ---------- Finca del Eixample con piezas de Kenney ----------
// Bajos de piedra con escaparates altos, tribuna modernista acristalada en el principal,
// balcones de piedra con barandilla de forja ondulada, persianas de librillo a medio bajar,
// franjas de esgrafiado, pilastras y coronación con cornisa, balaustrada y azotea.
const EIX_BLINDS = ["#2f6e4a", "#3d7a5a", "#8a5a3a", "#3d5a78"];
function eixampleHouse(b: Builder, rnd: Rnd, t: CityTheme, s: number, z0: number, len: number, h: number, front: number, depth: number, wall: string) {
  const piece = b.piece!;
  const trim = t.trim ?? "#f7ead0";
  const zc = z0 + len / 2;
  const L = len - 0.3;
  const fx = s * front;
  const out = (d: number) => fx - s * d;
  const cx = s * (front + depth / 2);
  const rot = s === -1 ? 0 : Math.PI;
  const S = 2.1;
  const G = 3.4;
  const n = Math.max(1, Math.floor(L / S));
  const cw = L / n;
  const px = fx - s * 0.06 + s * 0.5 * S;
  const cellZ = (i: number) => z0 + 0.15 + cw * (i + 0.5);
  const stucco = { stone: wall, wood: trim, roof: "#b8483e", red: "#b8483e" };
  const stone = { stone: "#d8cbb2", wood: trim, roof: "#b8483e", red: "#b8483e" };
  const blind = pick(rnd, EIX_BLINDS);
  const glassCols = ["#7fc4d8", "#f2c14e", "#d96a5a", "#8fd0a8"];

  // Sombras de la casa (solo si el tema las pide), como en Santiago
  const shady = !!t.treeShadows && !!b.shade;
  const kh = s < 0 ? (3.1 + (h - 5) * 0.45) / h : 1, hs = h * kh; // la silueta cabe entera en la acera
  const quad = (d: number, y0: number, y1: number, a: number, e: number, k: [number, number, number, number]) => b.shade!([[out(d), y0, a], [out(d), y0, e], [out(d), y1, e], [out(d), y1, a]], k);
  if (shady) {
    const za = z0 + 0.15, zb = z0 + len - 0.15;
    footShade(b, s, front, z0, len, s < 0 ? 0.65 : 1);
    quad(0.02, 0.9, 0, za, zb, [0, 0, 0.35, 0.35]);
    quad(0.05, G - 0.25, G - 0.85, za, zb, [0.5, 0.5, 0, 0]); // bajo la imposta
    quad(0.1, h, h - 0.9, za, zb, [0.55, 0.55, 0, 0]); // bajo la cornisa
    if (s < 0) {
      // Muro, cornisa, balaustrada con jarrones y algún casetón: su perfil se dibuja en la acera
      b.cast?.(SHADE_BOX, [s * (front + 0.6), hs / 2, zc], [0.3, hs * 1.05, L * 1.05]);
      b.cast?.(SHADE_BOX, [out(0.05), hs + 0.1, zc], [0.8, 0.3, (L + 0.3) * 1.05]);
      b.cast?.(SHADE_BOX, [out(-0.1), hs + 1.0, zc], [0.34, 0.16, L * 1.05]);
      const m = Math.max(4, Math.round(L / 0.85));
      for (let i = 0; i <= m; i++) b.cast?.(SHADE_BOX, [out(-0.1), hs + 0.6, z0 + 0.35 + (i * (len - 0.7)) / m], [0.26, 0.8, 0.26]);
      for (const z of [z0 + 0.5, zc, z0 + len - 0.5]) b.cast?.(VASE, [out(-0.1), hs + 1.36, z], [0.27, 0.42, 0.27]);
      const k = Math.abs(Math.sin(z0 * 12.9 + h * 7.7));
      if (k > 0.4) b.cast?.(SHADE_BOX, [out(-0.5), hs + 1.0, z0 + len * (0.25 + k * 0.4)], [0.5, 2.0, 1.8]);
    } else {
      b.cast?.(SHADE_BOX, [out(0.12), h + 0.2, zc], [0.62, 0.4, L + 0.2]);
    }
  }

  // Bajos de piedra: escaparates altos con arco rebajado, portal de madera con montante
  for (let i = 0; i < n; i++) piece("wall", [px, 0, cellZ(i)], rot, [S, G, cw], stone, 0);
  const portal = Math.floor(rnd() * n);
  for (let i = 0; i < n; i++) {
    const z = cellZ(i);
    if (i === portal) {
      b.box([0.14, 2.7, cw * 0.62], [out(0.06), 1.35, z], "#5a3a26", 0.04);
      b.box([0.12, 0.55, cw * 0.62], [out(0.08), 2.98, z], "#ffe08a", 0.02);
      continue;
    }
    b.box([0.12, 2.6, cw * 0.8], [out(0.06), 1.45, z], DARK, 0.04);
    b.box([0.14, 1.9, cw * 0.68], [out(0.1), 1.4, z], rnd() < 0.7 ? "#ffd98a" : "#9fd8ff", 0);
    b.box([0.2, 0.22, cw * 0.86], [out(0.12), 2.85, z], trim, 0.03);
    if (shady) quad(0.18, 2.35, 1.7, z - cw * 0.34, z + cw * 0.34, [0.55, 0.55, 0, 0]);
  }
  if (rnd() < 0.7) {
    const aw = Math.min(L - 1, 4.5);
    b.box([1.1, 0.2, aw], [out(0.55), 2.95, zc], pick(rnd, t.awnings), 0.08);
    if (shady) {
      quad(0.19, 2.85, 1.3, zc - aw / 2, zc + aw / 2, [0.6, 0.6, 0, 0]);
      if (s > 0) b.cast?.(SHADE_BOX, [out(0.6), 2.95, zc], [1.1, 0.14, aw]);
      else b.shade!([[out(0), 0.016, zc - aw / 2], [out(0), 0.016, zc + aw / 2], [out(1.5), 0.016, zc + aw / 2], [out(1.5), 0.016, zc - aw / 2]], [0.35, 0.35, 0, 0]);
    }
  }
  b.box([0.34, 0.26, L], [out(0.14), G - 0.12, zc], trim, 0.05);

  // Plantas
  const floors = Math.max(3, Math.round((h - G - 0.6) / 2.2));
  const fh = (h - G - 0.6) / floors;
  const tribuna = n >= 2 ? Math.floor(n / 2) : -1;
  for (let f = 0; f < floors; f++) {
    const y = G + f * fh;
    const principal = f === 0;
    for (let i = 0; i < n; i++) {
      piece("wall", [px, y, cellZ(i)], rot, [S, fh, cw], stucco, 0);
      const wz = cellZ(i);
      const wh = Math.min(1.65, fh * 0.72);
      const wy = y + fh * 0.48;
      if (principal && i === tribuna) {
        // Tribuna modernista: mirador acristalado con vidrieras de colores y remate curvo
        b.box([0.95, fh * 0.9, cw * 0.9], [out(0.47), y + fh * 0.47, wz], trim, 0.06);
        b.box([0.1, wh, cw * 0.74], [out(0.95), wy, wz], "#9fd8ff", 0);
        for (let k = -1; k <= 1; k++) b.box([0.06, 0.32, cw * 0.2], [out(0.99), wy + wh / 2 - 0.2, wz + k * cw * 0.24], glassCols[(k + 1 + i) % 4], 0);
        for (const d of [-cw * 0.25, 0, cw * 0.25]) b.box([0.06, wh, 0.06], [out(0.99), wy, wz + d], trim, 0);
        b.box([1.05, 0.22, cw * 0.96], [out(0.5), y + fh * 0.93, wz], trim, 0.04);
        b.shape(new THREE.CylinderGeometry(0.5, 0.5, cw * 0.9, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2 * s), [out(0.47), y + fh * 0.98, wz], [1, 0.7, 1], wall, 0.04);
        if (shady) {
          const a = wz - cw * 0.45, e = wz + cw * 0.45;
          quad(0.1, G - 0.25, G - 1.2, a, e, [0.6, 0.6, 0, 0]); // debajo del mirador
          for (const [q, dir] of [[a, -1], [e, 1]] as const) b.shade!([[out(0.05), y + fh * 0.9, q], [out(0.05), y + fh * 0.9, q + dir * 0.4], [out(0.05), y, q + dir * 0.4], [out(0.05), y, q]], [0.5, 0, 0, 0.5]);
          quad(1.035, wy + wh / 2, wy + wh / 2 - 0.45, a, e, [0.42, 0.42, 0, 0]);
          b.cast?.(SHADE_BOX, [out(0.47), (y + fh * 0.47) * kh, wz], [0.95, fh * 0.95 * kh, cw * 0.9]);
        }
        continue;
      }
      const lit = rnd() < t.litWindows;
      // Balconera con recercado de piedra y persiana de librillo enrollada a medio bajar
      b.box([0.08, wh + 0.3, 1.1], [out(0.04), wy, wz], trim, 0.04);
      b.box([0.1, wh, 0.78], [out(0.07), wy, wz], lit ? "#ffe08a" : "#3a4a6b", 0);
      const drop = 0.25 + rnd() * 0.5;
      b.box([0.06, wh * drop, 0.78], [out(0.12), wy + wh / 2 - (wh * drop) / 2, wz], blind, 0.02);
      for (let k = 1; k < 4; k++) b.box([0.065, 0.025, 0.79], [out(0.12), wy + wh / 2 - (wh * drop * k) / 4, wz], "#e9e2cf", 0);
      b.shape(CYLZ, [out(0.16), wy + wh / 2 + 0.08, wz], [0.07, 0.07, 0.82], blind, 0.02); // rollo
      // Balcón de piedra con ménsulas y barandilla de forja ondulada
      const by = wy - wh / 2;
      const bw = principal ? cw * 0.96 : 1.35;
      if (shady) {
        const yt = wy + wh / 2, yp = yt - wh * drop;
        quad(0.135, yp, yp - 0.28, wz - 0.39, wz + 0.39, [0.6, 0.6, 0, 0]); // bajo la persiana
        quad(0.135, yt, by, wz + 0.39, wz + 0.22, [0.45, 0, 0, 0.45]);
        quad(0.02, yt + 0.15, by, wz - 0.55, wz - 0.76, [0.42, 0, 0, 0.42]); // el recercado sobre el muro
        quad(0.025, by - 0.12, by - 0.62, wz - bw / 2, wz + bw / 2, [0.6, 0.6, 0, 0]); // bajo el balcón
        b.cast?.(SHADE_BOX, [out(0.3), (by - 0.06) * kh, wz], [0.6, 0.14, bw]);
        if (s > 0) {
          b.cast?.(SHADE_BOX, [out(0.58), by + 0.62, wz], [0.07, 0.08, bw]);
          const m = Math.round(bw / 0.34);
          for (let k = 0; k <= m; k++) b.cast?.(SHADE_BOX, [out(0.58), by + 0.32, wz - bw / 2 + (k * bw) / m], [0.06, 0.6, 0.055]);
        }
      }
      b.box([0.6, 0.13, bw], [out(0.3), by - 0.06, wz], trim, 0.04);
      for (const d of [-bw / 2 + 0.15, bw / 2 - 0.15]) b.box([0.4, 0.25, 0.12], [out(0.2), by - 0.25, wz + d], trim, 0.02);
      b.box([0.05, 0.05, bw], [out(0.58), by + 0.62, wz], IRON, 0);
      b.box([0.05, 0.05, bw], [out(0.58), by + 0.1, wz], IRON, 0);
      const bars = Math.round(bw / 0.17);
      for (let k = 0; k <= bars; k++) {
        const bz = wz - bw / 2 + (k * bw) / bars;
        const curl = Math.sin(k * 1.3) * 0.08;
        b.box([0.035, 0.5, 0.035], [out(0.58), by + 0.36 + curl * 0.3, bz], IRON, 0);
      }
      for (let k = 0; k < bars; k += 2) b.shape(new THREE.TorusGeometry(0.07, 0.015, 4, 10).rotateY(Math.PI / 2), [out(0.58), by + 0.38, wz - bw / 2 + ((k + 0.5) * bw) / bars], [1, 1, 1], IRON, 0);
      for (const d of [-bw / 2, bw / 2]) b.box([0.5, 0.05, 0.05], [out(0.33), by + 0.62, wz + d], IRON, 0);
    }
    // Franja de esgrafiado bajo cada forjado (motivo vegetal en tono claro)
    b.box([0.04, 0.32, L], [out(0.01), y + fh - 0.2, zc], trim, 0);
    for (let k = z0 + 0.4; k < z0 + len - 0.2; k += 0.55) b.shape(DOT, [out(0.03), y + fh - 0.2, k], [0.02, 0.09, 0.14], wall, 0);
    if (f < floors - 1) b.box([0.14, 0.12, L], [out(0.06), y + fh, zc], trim, 0.03);
  }
  // Pilastras en los extremos
  for (const z of [z0 + 0.3, z0 + len - 0.3]) b.box([0.22, h - G, 0.45], [out(0.08), G + (h - G) / 2, z], trim, 0.04);

  // Coronación: cornisa, balaustrada con jarrones y azotea con casetón
  const top = h;
  b.box([depth + 0.6, 0.4, L + 0.3], [cx - s * 0.15, top + 0.2, zc], trim, 0.09);
  b.box([0.3, 0.75, L], [out(-0.1), top + 0.78, zc], trim, 0.05);
  for (let k = z0 + 0.5; k < z0 + len - 0.3; k += 0.38) b.shape(CYL, [out(-0.1), top + 0.75, k], [0.09, 0.55, 0.09], wall, 0.015);
  b.box([0.34, 0.12, L], [out(-0.1), top + 1.17, zc], trim, 0.03);
  for (const z of [z0 + 0.5, zc, z0 + len - 0.5]) b.shape(VASE, [out(-0.1), top + 1.45, z], [0.2, 0.35, 0.2], "#d9cdb3", 0.02);
  b.box([depth - 0.8, 0.12, L - 0.6], [cx + s * 0.2, top + 0.46, zc], "#c66a4a"); // rasilla de la azotea
  if (rnd() < 0.8) b.box([2.2, 1.6, 2.6], [cx + s * 1.2, top + 1.2, z0 + 1.5 + rnd() * (len - 3)], wall, 0.05); // casetón de la escalera
  if (rnd() < 0.6) piece("chimney", [s * (front + depth * 0.7), top + 0.95, z0 + 1 + rnd() * (len - 2)], rot, [2.2, 1.5, 2.2], stucco, 0.04);
}

// ---------- Casa valenciana modernista con piezas de Kenney ----------
// Bajo con arcos y zócalo de azulejo, franjas de cerámica azul y blanca, balcones de forja
// con persianas alicantinas enrolladas, recercados blancos y, en algunas, un cupulín de
// tejas vidriadas azules en la esquina, como las cúpulas valencianas.
const VAL_BLINDS = ["#2f6e4a", "#c9a25b", "#3d7a5a", "#8a5a3a"];
const AZUL = "#2d5c9e";
const AZUL_CLARO = "#4f86c6";
function valenciaHouse(b: Builder, rnd: Rnd, t: CityTheme, s: number, z0: number, len: number, h: number, front: number, depth: number, wall: string) {
  const piece = b.piece!;
  const trim = t.trim ?? "#ffffff";
  const zc = z0 + len / 2;
  const L = len - 0.3;
  const fx = s * front;
  const out = (d: number) => fx - s * d;
  const cx = s * (front + depth / 2);
  const rot = s === -1 ? 0 : Math.PI;
  const S = 2.1;
  const G = 3.0;
  const n = Math.max(1, Math.floor(L / S));
  const cw = L / n;
  const px = fx - s * 0.06 + s * 0.5 * S;
  const cellZ = (i: number) => z0 + 0.15 + cw * (i + 0.5);
  const stucco = { stone: wall, wood: trim, roof: "#b8483e", red: "#b8483e" };
  const blind = pick(rnd, VAL_BLINDS);
  const tiles = (y: number, hgt: number, d = 0.03) => {
    // Franja de azulejos: damero azul y blanco
    const k = Math.max(4, Math.round(L / 0.32));
    for (let i = 0; i < k; i++) for (let j = 0; j < 2; j++) b.box([0.04, hgt / 2, L / k], [out(d), y - hgt / 4 + (j * hgt) / 2, z0 + 0.15 + (i + 0.5) * (L / k)], (i + j) % 2 ? AZUL : "#f4f1ea", 0);
  };

  // Bajo comercial con arcos rebajados, portal y zócalo de azulejo
  for (let i = 0; i < n; i++) piece("wall", [px, 0, cellZ(i)], rot, [S, G, cw], stucco, 0);
  const portal = Math.floor(rnd() * n);
  for (let i = 0; i < n; i++) {
    const z = cellZ(i);
    if (i === portal) {
      b.box([0.14, 2.3, cw * 0.6], [out(0.06), 1.15, z], "#5a3a26", 0.04);
      b.box([0.12, 0.45, cw * 0.6], [out(0.08), 2.55, z], "#ffe08a", 0.02);
    } else {
      b.box([0.12, 2.2, cw * 0.78], [out(0.06), 1.3, z], DARK, 0.04);
      b.box([0.14, 1.6, cw * 0.66], [out(0.1), 1.2, z], rnd() < 0.75 ? "#ffd98a" : "#9fd8ff", 0);
    }
    b.shape(ARCH, [out(0.09), 2.38, z], [0.2, cw * 0.42, cw * 0.42], trim, 0.03);
  }
  tiles(0.35, 0.6);
  if (rnd() < 0.7) b.box([1.1, 0.2, Math.min(L - 1, 4.5)], [out(0.55), 2.75, zc], pick(rnd, t.awnings), 0.08);
  b.box([0.3, 0.22, L], [out(0.12), G - 0.1, zc], trim, 0.05);

  // Plantas con balcones de forja y persianas alicantinas
  const floors = Math.max(1, Math.round((h - G - 0.5) / 2.2));
  const fh = (h - G - 0.5) / floors;
  for (let f = 0; f < floors; f++) {
    const y = G + f * fh;
    for (let i = 0; i < n; i++) {
      piece("wall", [px, y, cellZ(i)], rot, [S, fh, cw], stucco, 0);
      const wz = cellZ(i);
      const wh = Math.min(1.55, fh * 0.7);
      const wy = y + fh * 0.48;
      const lit = rnd() < t.litWindows;
      b.box([0.08, wh + 0.28, 1.05], [out(0.04), wy, wz], trim, 0.04);
      b.box([0.1, wh, 0.76], [out(0.07), wy, wz], lit ? "#ffe08a" : "#3a4a6b", 0);
      const drop = 0.3 + rnd() * 0.45;
      b.box([0.06, wh * drop, 0.76], [out(0.12), wy + wh / 2 - (wh * drop) / 2, wz], blind, 0.02);
      for (let k = 1; k < 4; k++) b.box([0.065, 0.025, 0.77], [out(0.12), wy + wh / 2 - (wh * drop * k) / 4, wz], "#e9e2cf", 0);
      // Remate cerámico sobre la ventana
      b.box([0.06, 0.16, 0.9], [out(0.05), wy + wh / 2 + 0.28, wz], AZUL_CLARO, 0.01);
      // Balcón con suelo de baldosa y barandilla de forja
      const by = wy - wh / 2;
      const bw = 1.3;
      b.box([0.55, 0.12, bw], [out(0.28), by - 0.06, wz], trim, 0.04);
      b.box([0.05, 0.05, bw], [out(0.53), by + 0.6, wz], IRON, 0);
      for (let k = 0; k <= 7; k++) b.box([0.035, 0.6, 0.035], [out(0.53), by + 0.3, wz - bw / 2 + (k * bw) / 7], IRON, 0);
      for (const d of [-bw / 2, bw / 2]) b.box([0.48, 0.05, 0.05], [out(0.3), by + 0.6, wz + d], IRON, 0);
    }
    if (f < floors - 1) b.box([0.14, 0.12, L], [out(0.06), y + fh, zc], trim, 0.03);
  }

  // Coronación: franja de azulejos, cornisa y pretil con balaustres cerámicos
  tiles(h - 0.25, 0.4, 0.02);
  b.box([depth + 0.5, 0.35, L + 0.25], [cx - s * 0.12, h + 0.17, zc], trim, 0.08);
  b.box([0.28, 0.6, L], [out(-0.1), h + 0.62, zc], trim, 0.05);
  for (let k = z0 + 0.45; k < z0 + len - 0.3; k += 0.42) b.shape(CYL, [out(-0.1), h + 0.62, k], [0.08, 0.45, 0.08], k % 0.84 < 0.42 ? AZUL : "#f4f1ea", 0.012);
  b.box([0.32, 0.1, L], [out(-0.1), h + 0.95, zc], trim, 0.03);
  b.box([depth - 0.8, 0.12, L - 0.6], [cx + s * 0.2, h + 0.4, zc], "#c66a4a"); // terraza
  // Cupulín de tejas vidriadas azules en la esquina (no en todas)
  if (rnd() < 0.55 && len > 6) {
    const dz = rnd() < 0.5 ? z0 + 1.4 : z0 + len - 1.4;
    const dx = out(1.2);
    b.shape(CYL8B, [dx, h + 1.2, dz], [1.0, 1.6, 1.0], wall, 0.05);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      b.box([0.06, 0.8, 0.3], [dx + Math.cos(a) * 1.0, h + 1.3, dz + Math.sin(a) * 1.0], DARK, 0);
    }
    b.shape(CYL8B, [dx, h + 2.05, dz], [1.12, 0.12, 1.12], trim, 0.03);
    b.shape(DOME, [dx, h + 2.1, dz], [1.05, 1.25, 1.05], AZUL, 0.05);
    // Nervios dorados de la cúpula
    for (let k = 0; k < 4; k++) b.shape(RIB.clone().rotateY((k / 4) * Math.PI), [dx, h + 2.1, dz], [1.06, 1.26, 1.06], "#f2c14e", 0);
    b.shape(DOT, [dx, h + 3.45, dz], [0.18, 0.22, 0.18], "#f2c14e", 0.02);
  }
}

// ---------- Sevilla ----------
const SVQ_TILES = ["#1f4f9a", "#f2b632", "#f7f3e8", "#2e8a5a", "#c8553d"];
const GERANIO = ["#e8392f", "#ff4f7b", "#ff7ad9", "#e8392f"];
const BUGAMBILLA = "#c2187a";
function sevillaHouse(b: Builder, rnd: Rnd, t: CityTheme, s: number, z0: number, len: number, h: number, front: number, depth: number, wall: string) {
  const piece = b.piece!;
  const zc = z0 + len / 2;
  const L = len - 0.3;
  const fx = s * front;
  const out = (d: number) => fx - s * d;
  const cx = s * (front + depth / 2);
  const rot = s === -1 ? 0 : Math.PI;
  const S = 2.1;
  const G = 3.1;
  const n = Math.max(1, Math.floor(L / S));
  const cw = L / n;
  const px = fx - s * 0.06 + s * 0.5 * S;
  const cellZ = (i: number) => z0 + 0.15 + cw * (i + 0.5);
  // Cal blanca con recercados de albero o almagra; fachadas de color con recercados blancos
  const white = wall === "#ffffff" || wall === "#fbf6ea";
  const trim = white ? (rnd() < 0.65 ? "#e9b949" : "#b8483e") : "#fbf6ea";
  const stucco = { stone: wall, wood: trim, roof: "#b8483e", red: "#b8483e" };
  const shut = t.shutters ?? "#2f7a3a";
  const flowers = (x: number, y: number, z: number, w: number) => {
    // Macetas de barro con geranios colgando
    for (let k = -w / 2 + 0.2; k <= w / 2 - 0.2; k += 0.38) {
      if (rnd() < 0.3) continue;
      b.box([0.2, 0.2, 0.2], [x, y, z + k], "#b8603a", 0.02);
      b.shape(ball, [x - s * 0.02, y + 0.17, z + k], [0.17, 0.12, 0.17], "#3a8a44", 0);
      b.shape(ball, [x - s * 0.06, y + 0.24, z + k], [0.08, 0.08, 0.08], pick(rnd, GERANIO), 0);
      if (rnd() < 0.5) b.shape(ball, [x - s * 0.1, y - 0.12, z + k], [0.09, 0.16, 0.09], "#3a8a44", 0);
    }
  };

  // ---- Planta baja: zócalo de azulejo, portal con arco y rejas voladas ----
  for (let i = 0; i < n; i++) piece("wall", [px, 0, cellZ(i)], rot, [S, G, cw], stucco, 0);
  {
    const k = Math.max(4, Math.round(L / 0.3));
    for (let i = 0; i < k; i++)
      for (let j = 0; j < 3; j++) {
        const c = j === 1 ? SVQ_TILES[(i % 4) === 0 ? 1 : (i % 4) === 2 ? 3 : 0] : SVQ_TILES[(i + j) % 2 ? 2 : 0];
        b.box([0.04, 0.27, L / k], [out(0.03), 0.16 + j * 0.28, z0 + 0.15 + (i + 0.5) * (L / k)], c, 0);
      }
    b.box([0.07, 0.06, L], [out(0.04), 0.88, zc], trim, 0);
  }
  const portal = n > 1 ? 1 + Math.floor(rnd() * (n - 1)) - (rnd() < 0.5 ? 1 : 0) : 0;
  for (let i = 0; i < n; i++) {
    const z = cellZ(i);
    if (i === portal) {
      const dw = Math.min(1.5, cw * 0.72);
      // Recercado con pilastras y arco de medio punto
      for (const d of [-1, 1]) b.box([0.12, 2.5, 0.22], [out(0.06), 1.25, z + d * (dw / 2 + 0.1)], trim, 0.03);
      b.shape(ARCH, [out(0.07), 2.4, z], [0.22, dw / 2 + 0.2, dw / 2 + 0.2], trim, 0.03);
      if (rnd() < 0.55) {
        // Portón abierto: cancela de forja y el patio iluminado al fondo
        b.box([0.1, 2.3, dw], [out(-0.15), 1.15, z], "#ffe08a", 0);
        b.shape(ball, [out(-0.05), 0.45, z - dw * 0.3], [0.3, 0.4, 0.3], "#2e7a3e", 0);
        b.box([0.04, 0.05, dw], [out(0.08), 2.0, z], IRON, 0);
        for (let k = 0; k <= 6; k++) b.box([0.03, 2.0, 0.03], [out(0.08), 1.0, z - dw / 2 + (k * dw) / 6], IRON, 0);
        b.shape(ARCH, [out(0.08), 2.35, z], [0.05, dw / 2, dw / 2], IRON, 0);
      } else {
        // Portón de madera con clavos
        b.box([0.14, 2.3, dw], [out(0.06), 1.15, z], "#5a3422", 0.04);
        b.shape(ARCH, [out(0.06), 2.3, z], [0.14, dw / 2, dw / 2], "#5a3422", 0.03);
        b.box([0.03, 2.2, 0.04], [out(0.14), 1.15, z], "#2b1a12", 0);
        for (let yy = 0.4; yy < 2.2; yy += 0.45) for (const d of [-dw / 4, dw / 4]) b.shape(DOT, [out(0.14), yy, z + d], [0.035, 0.035, 0.035], "#d9b04a", 0);
      }
      // Farol de forja sobre el portal
      b.box([0.3, 0.05, 0.05], [out(0.2), 3.0, z], IRON, 0);
      b.box([0.24, 0.32, 0.24], [out(0.32), 2.85, z], "#ffe08a", 0.03);
      b.box([0.3, 0.06, 0.3], [out(0.32), 3.03, z], IRON, 0);
    } else {
      // Ventana con reja volada y macetas
      const ww = Math.min(1.0, cw * 0.55);
      b.box([0.1, 1.5, ww + 0.3], [out(0.05), 1.75, z], trim, 0.03);
      b.box([0.1, 1.3, ww], [out(0.07), 1.75, z], rnd() < t.litWindows ? "#ffe08a" : "#3a4a6b", 0);
      for (const d of [-1, 1]) b.box([0.06, 1.3, ww * 0.48], [out(0.09), 1.75, z + d * ww * 0.26], shut, 0.02);
      const rx = out(0.38);
      for (let k = 0; k <= 5; k++) b.box([0.03, 1.55, 0.03], [rx, 1.75, z - ww / 2 - 0.1 + (k * (ww + 0.2)) / 5], IRON, 0);
      for (const yy of [1.0, 1.75, 2.5]) b.box([0.36, 0.035, ww + 0.22], [out(0.22), yy, z], IRON, 0);
      b.shape(ARCH, [rx, 2.52, z], [0.03, (ww + 0.2) / 2, 0.22], IRON, 0);
      if (rnd() < 0.6) flowers(out(0.32), 1.08, z, ww);
    }
  }
  b.box([0.2, 0.18, L], [out(0.1), G - 0.05, zc], trim, 0.04);

  // ---- Plantas altas: balcones de forja con macetas, algún cierro acristalado ----
  const floors = Math.max(1, Math.round((h - G - 0.6) / 2.3));
  const fh = (h - G - 0.6) / floors;
  for (let f = 0; f < floors; f++) {
    const y = G + f * fh;
    for (let i = 0; i < n; i++) {
      piece("wall", [px, y, cellZ(i)], rot, [S, fh, cw], stucco, 0);
      const wz = cellZ(i);
      const wh = Math.min(1.6, fh * 0.72);
      const wy = y + fh * 0.5;
      const lit = rnd() < t.litWindows;
      // Recercado con orejetas y frontón curvo
      b.box([0.08, wh + 0.32, 1.12], [out(0.04), wy, wz], trim, 0.03);
      b.box([0.12, 0.14, 1.32], [out(0.06), wy + wh / 2 + 0.2, wz], trim, 0.03);
      b.shape(ARCH, [out(0.06), wy + wh / 2 + 0.27, wz], [0.1, 0.55, 0.22], trim, 0.02);
      b.box([0.1, wh, 0.78], [out(0.07), wy, wz], lit ? "#ffe08a" : "#3a4a6b", 0);
      const by = wy - wh / 2;
      if (f === 0 && i === (portal + 1) % n && rnd() < 0.7) {
        // Cierro: mirador de hierro y cristal
        const bw = 1.4;
        b.box([0.7, 0.14, bw + 0.1], [out(0.35), by - 0.07, wz], trim, 0.04);
        b.box([0.6, wh + 0.1, bw], [out(0.36), wy + 0.05, wz], lit ? "#ffe08a" : "#5d7f99", 0.03);
        for (let k = 0; k <= 4; k++) b.box([0.64, wh + 0.12, 0.04], [out(0.36), wy + 0.05, wz - bw / 2 + (k * bw) / 4], IRON, 0);
        b.box([0.66, 0.05, bw + 0.04], [out(0.36), by + 0.5, wz], IRON, 0);
        b.box([0.8, 0.12, bw + 0.25], [out(0.4), wy + wh / 2 + 0.16, wz], IRON, 0.03);
        b.shape(DOT, [out(0.55), wy + wh / 2 + 0.32, wz], [0.08, 0.1, 0.08], IRON, 0);
      } else {
        for (const d of [-0.56, 0.56]) b.box([0.08, wh, 0.32], [out(0.05), wy, wz + d], shut, 0.03);
        // Balcón con barandilla de forja y macetas
        const bw = 1.35;
        b.box([0.55, 0.12, bw], [out(0.28), by - 0.06, wz], trim, 0.04);
        b.box([0.05, 0.05, bw], [out(0.53), by + 0.62, wz], IRON, 0);
        for (let k = 0; k <= 8; k++) b.box([0.03, 0.62, 0.03], [out(0.53), by + 0.31, wz - bw / 2 + (k * bw) / 8], IRON, 0);
        for (const d of [-bw / 2, bw / 2]) b.box([0.48, 0.05, 0.05], [out(0.3), by + 0.62, wz + d], IRON, 0);
        if (rnd() < 0.7) flowers(out(0.6), by + 0.5, wz, bw);
      }
    }
    if (f < floors - 1) b.box([0.12, 0.1, L], [out(0.05), y + fh, zc], trim, 0.03);
  }
  // Pilastras de esquina
  for (const zz of [z0 + 0.3, z0 + len - 0.3]) b.box([0.16, h - 0.9, 0.4], [out(0.06), 0.9 + (h - 0.9) / 2, zz], trim, 0.03);
  // Buganvilla trepando por la fachada
  if (rnd() < 0.45) {
    const bz = rnd() < 0.5 ? z0 + 0.8 : z0 + len - 0.8;
    b.box([0.06, G + 1.4, 0.08], [out(0.12), (G + 1.4) / 2, bz], "#5a3a26", 0);
    for (let k = 0; k < 9; k++) {
      const yy = G - 0.6 + rnd() * 2.6;
      b.shape(ball, [out(0.25), yy, bz + (rnd() - 0.5) * 1.6], [0.35, 0.28, 0.35], k % 3 ? BUGAMBILLA : "#3a8a44", 0);
    }
  }

  // ---- Coronación: cornisa, pretil con pináculos o alero de teja árabe ----
  b.box([depth + 0.5, 0.3, L + 0.25], [cx - s * 0.12, h + 0.15, zc], trim, 0.07);
  if (rnd() < 0.4) {
    // Alero de tejas
    b.box([1.2, 0.12, L + 0.3], [out(0.3), h + 0.42, zc], "#b8483e", 0.05);
    for (let k = z0; k < z0 + len; k += 0.28) b.shape(CYLZ.clone().rotateY(Math.PI / 2), [out(0.8), h + 0.48, k], [0.11, 0.11, 1.1], "#a8402f", 0);
    b.box([depth - 1.2, 0.7, L - 0.4], [cx + s * 0.6, h + 0.8, zc], "#a8402f", 0.05);
  } else {
    b.box([0.26, 0.7, L], [out(-0.1), h + 0.65, zc], wall, 0.05);
    b.box([0.3, 0.08, L], [out(-0.1), h + 1.02, zc], trim, 0.02);
    for (let k = z0 + 0.3; k <= z0 + len - 0.2; k += Math.max(1.6, cw)) {
      b.box([0.4, 0.9, 0.4], [out(-0.1), h + 0.75, k], trim, 0.03);
      b.shape(VASE, [out(-0.1), h + 1.42, k], [0.17, 0.22, 0.17], trim, 0.02);
      b.shape(DOT, [out(-0.1), h + 1.7, k], [0.06, 0.08, 0.06], trim, 0);
    }
    b.box([depth - 0.8, 0.1, L - 0.6], [cx + s * 0.2, h + 0.35, zc], "#d9a46a"); // azotea
    // Tendedero o maceteros en la azotea
    if (rnd() < 0.5) for (let k = 0; k < 3; k++) b.box([0.4, 0.35, 0.4], [cx + s * (rnd() * 2), h + 0.55, z0 + 1 + rnd() * (len - 2)], "#b8603a", 0.03);
  }
}

// ---------- Bilbao: Casco Viejo y Ensanche ----------
// Fachadas altas y estrechas de colores (o de piedra oscura con sillares marcados), bajos de
// piedra con comercios, columnas de miradores blancos acristalados, balcones de hierro y
// tejado de pizarra con buhardillas
const BIO_STONE = ["#5d5852", "#6b645b"];
function bilbaoHouse(b: Builder, rnd: Rnd, t: CityTheme, s: number, z0: number, len: number, h: number, front: number, depth: number, wall: string) {
  const piece = b.piece!;
  h = Math.max(h, 10) + rnd() * 3; // casas altas
  const zc = z0 + len / 2;
  const L = len - 0.3;
  b.box([depth, h, L], [s * (front + depth / 2), h / 2, zc], wall, 0.1); // cuerpo a la nueva altura
  const fx = s * front;
  const out = (d: number) => fx - s * d;
  const cx = s * (front + depth / 2);
  const rot = s === -1 ? 0 : Math.PI;
  const S = 2.1;
  const G = 3.0;
  const n = Math.max(1, Math.floor(L / S));
  const cw = L / n;
  const px = fx - s * 0.06 + s * 0.5 * S;
  const cellZ = (i: number) => z0 + 0.15 + cw * (i + 0.5);
  const stoneHouse = BIO_STONE.includes(wall);
  const trim = stoneHouse ? "#8d877d" : "#f4efe4";
  const frame = "#f7f5ef"; // carpintería blanca de los miradores
  const glass = () => (rnd() < t.litWindows ? "#ffe08a" : pick(rnd, ["#7d9bb5", "#8fb0c8", "#6f8ca6"]));
  const facade = { stone: wall, wood: trim, roof: "#3d434c", red: "#8e3b3b" };
  const base = { stone: stoneHouse ? "#4f4a45" : "#8a8378", wood: trim, roof: "#3d434c", red: "#8e3b3b" };

  // ---- Bajo de piedra: comercios con escaparate y toldo, y un portal de madera ----
  for (let i = 0; i < n; i++) piece("wall", [px, 0, cellZ(i)], rot, [S, G, cw], base, 0);
  const portal = Math.floor(rnd() * n);
  const awning = pick(rnd, t.awnings);
  for (let i = 0; i < n; i++) {
    const z = cellZ(i);
    if (i === portal) {
      const dw = Math.min(1.2, cw * 0.6);
      b.box([0.12, 2.4, dw + 0.3], [out(0.05), 1.2, z], "#3a2f28", 0.03);
      b.box([0.14, 2.2, dw], [out(0.08), 1.1, z], "#5a3a26", 0.03);
      b.box([0.04, 0.5, dw * 0.8], [out(0.16), 2.0, z], "#ffe08a", 0);
      b.box([0.05, 0.08, 0.2], [out(0.17), 1.1, z + dw * 0.3], "#d9b04a", 0);
    } else {
      // Escaparate con marco oscuro, luz cálida dentro y toldo
      const ww = cw * 0.78;
      b.box([0.1, 2.0, ww + 0.2], [out(0.05), 1.3, z], "#2c2f36", 0.03);
      b.box([0.1, 1.7, ww], [out(0.07), 1.35, z], rnd() < 0.7 ? "#ffd98a" : "#7d9bb5", 0);
      b.box([0.06, 1.7, 0.05], [out(0.1), 1.35, z], "#2c2f36", 0);
      b.box([0.8, 0.08, ww + 0.2], [out(0.45), 2.6, z], awning, 0.03);
      b.box([0.06, 0.35, ww + 0.2], [out(0.85), 2.43, z], awning, 0.02);
    }
  }
  b.box([0.25, 0.22, L + 0.1], [out(0.12), G, zc], trim, 0.04);

  // ---- Plantas altas ----
  const floors = Math.max(2, Math.round((h - G - 1.2) / 2.6));
  const fh = (h - G - 1.2) / floors;
  // Columnas de miradores: una o dos, nunca en todas
  const mir = new Set<number>();
  mir.add(Math.floor(rnd() * n));
  if (n > 2 && rnd() < 0.6) mir.add((Array.from(mir)[0] + 2) % n);
  const mirTop = rnd() < 0.5 ? floors : floors - 1; // a veces el último piso no lo tiene
  for (let f = 0; f < floors; f++) {
    const y = G + f * fh;
    for (let i = 0; i < n; i++) {
      piece("wall", [px, y, cellZ(i)], rot, [S, fh, cw], facade, 0);
      const z = cellZ(i);
      const wh = Math.min(1.7, fh * 0.68);
      const wy = y + fh * 0.52;
      if (mir.has(i) && f < mirTop) {
        // Mirador: caja acristalada volada con carpintería blanca
        const mw = cw * 0.86;
        const d = 0.7;
        b.box([d + 0.1, 0.16, mw + 0.12], [out(d / 2), y + 0.08, z], frame, 0.03);
        b.box([d, fh - 0.16, mw], [out(d / 2 + 0.02), y + fh / 2 + 0.04, z], glass(), 0.03);
        // Parteluces y travesaños blancos (frente y laterales)
        for (let k = 0; k <= 3; k++) b.box([0.06, fh - 0.16, 0.07], [out(d + 0.04), y + fh / 2 + 0.04, z - mw / 2 + (k * mw) / 3], frame, 0);
        for (const yy of [y + 0.75, y + fh - 0.1]) b.box([0.07, 0.08, mw + 0.04], [out(d + 0.05), yy, z], frame, 0);
        b.box([d, 0.55, mw + 0.02], [out(d / 2 + 0.03), y + 0.42, z], frame, 0.02); // antepecho de madera
        for (const e of [-1, 1]) b.box([d + 0.02, fh - 0.16, 0.07], [out(d / 2 + 0.02), y + fh / 2 + 0.04, z + e * (mw / 2)], frame, 0);
        if (f === mirTop - 1) b.box([d + 0.2, 0.14, mw + 0.24], [out(d / 2 + 0.05), y + fh, z], frame, 0.03);
      } else {
        // Ventana alta con recercado y balcón de hierro
        b.box([0.08, wh + 0.3, 1.1], [out(0.04), wy, z], trim, 0.03);
        b.box([0.1, wh, 0.82], [out(0.07), wy, z], glass(), 0);
        b.box([0.06, wh, 0.05], [out(0.1), wy, z], frame, 0);
        for (const e of [-0.52, 0.52]) b.box([0.07, wh, 0.26], [out(0.06), wy, z + e], stoneHouse ? "#3d3a36" : "#ece6d8", 0.02);
        const by = wy - wh / 2;
        if (rnd() < 0.75) {
          const bw = 1.3;
          b.box([0.5, 0.1, bw], [out(0.25), by - 0.05, z], trim, 0.03);
          b.box([0.04, 0.04, bw], [out(0.48), by + 0.62, z], IRON, 0);
          for (let k = 0; k <= 7; k++) b.box([0.025, 0.6, 0.025], [out(0.48), by + 0.31, z - bw / 2 + (k * bw) / 7], IRON, 0);
          for (const e of [-bw / 2, bw / 2]) b.box([0.45, 0.04, 0.04], [out(0.26), by + 0.62, z + e], IRON, 0);
        }
      }
    }
    // Imposta entre plantas
    if (f < floors - 1) b.box([0.1, 0.08, L], [out(0.05), y + fh, zc], trim, 0.02);
  }
  // Piedra oscura: juntas de sillería horizontales y verticales
  if (stoneHouse) {
    for (let y = G + 0.5; y < h - 0.2; y += 0.5) b.box([0.02, 0.025, L], [out(0.015), y, zc], "#3a3632", 0);
    for (let y = G + 0.25, r = 0; y < h - 0.2; y += 0.5, r++)
      for (let z = z0 + 0.3 + (r % 2) * 0.45; z < z0 + len - 0.2; z += 0.9) b.box([0.02, 0.48, 0.025], [out(0.015), y, z], "#3a3632", 0);
  }
  // Pilastras de esquina
  for (const zz of [z0 + 0.25, z0 + len - 0.25]) b.box([0.14, h - G, 0.32], [out(0.05), G + (h - G) / 2, zz], trim, 0.03);

  // ---- Cornisa y mansarda de pizarra con buhardillas ----
  b.box([0.7, 0.28, L + 0.3], [out(0.3), h + 0.14, zc], stoneHouse ? "#4a4540" : "#5a4a3c", 0.05);
  const slate = "#3d434c";
  b.shape(new THREE.BoxGeometry(1, 1, 1), [cx - s * 0.6, h + 1.0, zc], [depth - 0.6, 1.6, L], slate, 0.06);
  b.box([1.6, 0.12, L], [out(-0.45), h + 0.95, zc], "#4a5160", 0.03);
  for (let i = 0; i < n; i++) {
    if (rnd() < 0.35) continue;
    const z = cellZ(i);
    b.box([0.9, 1.0, 0.9], [out(-0.6), h + 1.05, z], slate, 0.04);
    b.box([0.06, 0.6, 0.55], [out(-0.14), h + 1.0, z], glass(), 0);
    b.box([0.1, 0.7, 0.68], [out(-0.12), h + 1.0, z], frame, 0.02);
    b.box([1.0, 0.12, 1.0], [out(-0.6), h + 1.6, z], "#2f343c", 0.03);
  }
  // Chimeneas
  if (rnd() < 0.7) b.box([0.5, 1.0, 0.5], [cx + s * (rnd() * 1.5), h + 2.1, z0 + 0.8 + rnd() * (len - 1.6)], stoneHouse ? "#4f4a45" : "#8a5a4a", 0.04);
}
