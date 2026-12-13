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
