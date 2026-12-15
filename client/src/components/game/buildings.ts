import * as THREE from "three";
import type { Builder } from "./monuments";
import type { CityTheme } from "./cityThemes";
import { andaluzFacade } from "./sevilla";

// Edificios de cómic con detalles según la ciudad.
// s: lado de la calle (-1 izquierda, 1 derecha). La fachada queda en x = s * front.
export type Rnd = () => number;
const pick = <T,>(rnd: Rnd, a: T[]) => a[Math.floor(rnd() * a.length)];
const DARK = "#2b2438";
const IRON = "#26232e";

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
      if (f === 0 && balconies) {
        // Balcón de hierro con barrotes
        const bw = 1.5;
        b.box([0.6, 0.1, bw], [out(o + 0.3), wy - wh / 2 - 0.05, wz], trim, 0.04);
        b.box([0.05, 0.05, bw], [out(o + 0.57), wy - wh / 2 + 0.55, wz], IRON, 0);
        for (let k = -2; k <= 2; k++) b.box([0.04, 0.55, 0.04], [out(o + 0.57), wy - wh / 2 + 0.28, wz + k * (bw / 4.4)], IRON, 0);
      }
    }
    if (isGallery) {
      // Galería acristalada blanca (típica gallega)
      b.box([0.7, fh * 0.82, L - 1.2], [out(0.35 + o), y + fh / 2, zc], "#ffffff", 0.07);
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
