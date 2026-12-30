import { freeParts } from "./release";
import { GOAL_SLOTS, fadeLate, openFog, useGoal } from "./reveal";
import { makeSolidGrid, setSolidMap, type SolidGrid } from "./solidMap";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { toonRamp } from "./comic";
import { builder, seeded } from "./cityBuilder";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TILE, asphaltTexture, panotTexture, slabTexture } from "./parkTextures";
import { MONUMENT_RADIUS, SIDE_MONUMENT_X, cityTheme, monumentZone, type CityTheme } from "./cityThemes";
import { building } from "./buildings";
import { casaBatllo, flowerStall, laPedrera, palm } from "./gaudi";
import { castanera, farolillos, plazaEspana, torreDelOro } from "./sevilla";
import { levelStart } from "./rideConfig";
import { giralda, santiago, scaled } from "./monuments";
import { giralda2, plazaEspana2, torreOro2 } from "./sevilla2";
import { sagradaFamilia2, sagradaShadow } from "./sagrada";
import { gardenRing } from "./plants";
import { streetTree } from "./streetTrees";
import { setStreetTrees } from "./walkers";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

const SEG = 30; // largo de cada tramo de calle
// Tramos puestos a la vez: el último se coloca siempre donde la niebla ya lo tapa (reveal.ts)
export const slotsFor = (t: CityTheme) => (t.fog[1] < 90 ? 5 : 6);

type V3 = [number, number, number];

const trunkGeo = new THREE.CylinderGeometry(0.14, 0.2, 1.6, 7);
const leafGeo = new THREE.IcosahedronGeometry(1, 1);
const disc = new THREE.CylinderGeometry(1, 1, 1, 40);
const CUBE = new THREE.BoxGeometry(1, 1, 1);
const binGeo = new THREE.CylinderGeometry(0.24, 0.2, 0.8, 10);
const bollardGeo = new THREE.CylinderGeometry(0.13, 0.16, 0.7, 8);

type Landmark = { kind: NonNullable<CityTheme["landmarks"]>[number]["kind"]; side: -1 | 1 };

// La catedral recorta su silueta sobre la plaza y la calle: la torre de campanas con su cruz, el
// cuerpo central y el cimborrio. Son láminas en el costado de la calle, para no oscurecer la fachada
function cathedralShadow(b: ReturnType<typeof builder>, mx: number, mid: number) {
  const box = (x: number, z: number, y0: number, y1: number, w: number) => b.cast(CUBE, [x, (y0 + y1) / 2, z], [0.2, (y1 - y0) * 1.06, w * 1.05]);
  const tx = mx + 6.1, tz = mid - 1.9;
  let y = 0;
  for (const [w, h] of [[3.1, 8.3], [3.25, 0.25], [2.75, 2.95], [2.8, 0.25], [2.35, 2.5], [2.4, 0.25], [1.85, 2.1], [1.7, 0.2], [1.15, 1.2]]) {
    box(tx, tz, y, y + h, w);
    y += h;
  }
  b.cast(disc, [tx, y + 0.3, tz], [0.1, 0.01, 0.1]);
  b.cast(new THREE.SphereGeometry(1, 10, 8), [tx, y + 0.1, tz], [0.4, 0.75, 0.7]);
  box(tx, tz, y + 0.7, y + 1.75, 0.14);
  box(tx, tz, y + 1.3, y + 1.42, 0.55);
  // Pináculos de los balcones de campanas
  for (const [h, w] of [[8.5, 1.55], [11.7, 1.35], [14.4, 1.1]]) for (const s of [-1, 1]) b.cast(new THREE.ConeGeometry(0.2, 0.9, 5), [tx, h + 0.4, tz + s * w], [1, 1, 1]);
  box(mx + 2.95, mid - 1.2, 0, 10.8, 3.5);
  box(mx + 2.1, mid - 1.2, 10.8, 12.4, 2.2);
  box(mx + 2.8, mid + 4.8, 0, 7, 10.6);
  b.cast(new THREE.SphereGeometry(1, 12, 8), [mx + 1.6, 10, mid + 4.2], [0.3, 1.2, 1.6]);
  box(mx + 1.6, mid + 4.2, 7, 9.9, 3.1);
}

// Calle lateral de los cruces del Eixample (z dentro del tramo)
export const CROSS_Z0 = 4.2;
export const CROSS_Z1 = 11.8;
export const CROSS_MID = (CROSS_Z0 + CROSS_Z1) / 2;
// ¿Hay calle lateral (cruce del Eixample) en este punto de la calle? Mismo reparto de tramos
// que CityLevel1: plantillas [11, 24, 37, 52] → cruce en los tramos impares, salvo la plaza
// del monumento y los tramos de edificios singulares.
export function sideStreetSeg(level: number, k: number) {
  const t = cityTheme(level);
  if (!t || t.style !== "eixample" || ((k % 4) + 4) % 4 % 2 !== 1) return false;
  const zone = monumentZone(level);
  if (zone && Math.floor(zone.z / SEG) === k) return false;
  return !(t.landmarks ?? []).some((l) => Math.floor((levelStart(level) + l.at) / SEG) === k);
}
export function inSideStreet(level: number, z: number, margin = 0) {
  const k = Math.floor(z / SEG);
  const lz = z - k * SEG;
  return sideStreetSeg(level, k) && lz > CROSS_Z0 - margin && lz < CROSS_Z1 + margin;
}
export function makeSegment(seed: number, t: CityTheme, plaza = false, landmark?: Landmark) {
  const rnd = seeded(seed);
  const trees: { x: number; z: number }[] = []; // para que los paseantes los esquiven
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const b = builder();
  if (t.shadeTint) b.setShadeTint(t.shadeTint);
  if (t.night) b.setGlowColors(["#ffe9a8", "#ffe08a"]);
  const mid = SEG / 2;

  // Calzada, aceras y bordillos
  b.box([25.8, 0.1, SEG], [0, -0.07, mid], t.road);
  // En los cruces del Eixample la calle lateral corta la acera hasta la calzada principal
  const sideStreet = t.style === "eixample" && seed % 2 === 0 && !plaza && !landmark;
  const runs: [number, number][] = sideStreet ? [[0, CROSS_Z0], [CROSS_Z1, SEG]] : [[0, SEG]];
  for (const s of [-1, 1]) {
    for (const [z0, z1] of runs) {
      b.box([27, 0.1, z1 - z0], [s * 26.4, -0.05, (z0 + z1) / 2], t.sidewalk);
      b.box([0.35, 0.14, z1 - z0], [s * 13.05, -0.02, (z0 + z1) / 2], "#f2e6d0");
    }
    b.box([0.18, 0.02, SEG], [s * 10.6, -0.01, mid], "#f7f0df");
  }
  // Líneas de carril
  const layout = plaza ? t.monument?.layout : undefined;
  const ring = layout === "roundabout";
  const inRing = (z: number) => ring && Math.abs(z - mid) < 11.8;
  for (const x of [-5.3, 5.3]) for (let z = 1; z < SEG; z += 5) if (!inRing(z)) b.box([0.22, 0.02, 2.4], [x, -0.01, z], "#f7f0df");
  if (!ring) for (const x of [-0.22, 0.22]) b.box([0.18, 0.02, SEG], [x, -0.01, mid], "#ffc93c");
  else
    for (const x of [-0.22, 0.22])
      for (const zz of [1.6, SEG - 1.6]) b.box([0.18, 0.02, 3.2], [x, -0.01, zz], "#ffc93c");
  // Paso de cebra y alcantarilla
  if (seed % 2 === 0 && !plaza) for (let x = -11.5; x <= 11.5; x += 2) b.box([1, 0.02, 3.6], [x, -0.005, 8], "#f7f0df");

  // Feria: farolillos de lado a lado de la calle y algún puesto de castañas
  if (t.feria && !plaza) {
    farolillos(b, rnd, 12, 19.5, !!t.night);
    if (seed % 4 === 1) castanera(b, -17.4, 22);
  }

  // Eixample: cruces con calles laterales, carril bici y quioscos de flores
  const eixample = t.style === "eixample";
  const crossing = eixample && seed % 2 === 0 && !plaza && !landmark;
  if (eixample) {
    for (const s of [-1, 1]) {
      b.box([0.9, 0.02, SEG], [s * 9.6, -0.008, mid], "#3cae6a");
      for (let z = 3; z < SEG; z += 10) b.box([0.5, 0.025, 0.12], [s * 9.6, -0.004, z], "#f7f0df");
    }
    if (crossing) {
      for (const s of [-1, 1]) {
        // Calzada lateral desde el bordillo de la principal, con línea central, paso de cebra y ceda
        b.box([31.2, 0.1, CROSS_Z1 - CROSS_Z0], [s * 28.5, -0.069, CROSS_MID], t.road);
        for (let x = 22; x < 44; x += 4) b.box([2, 0.025, 0.18], [s * x, -0.01, CROSS_MID], "#f7f0df");
        for (let z = CROSS_Z0 + 0.5; z < CROSS_Z1 - 0.3; z += 0.75) b.box([1.6, 0.025, 0.4], [s * 18.2, -0.01, z], "#f7f0df");
        b.box([0.2, 0.025, (CROSS_Z1 - CROSS_Z0) / 2 - 0.3], [s * 14.0, -0.01, CROSS_MID + s * (CROSS_Z1 - CROSS_Z0) / 4], "#f7f0df");
        // Bordillos que doblan la esquina
        for (const zz of [CROSS_Z0, CROSS_Z1]) b.box([27, 0.14, 0.35], [s * 26.4, -0.02, zz], "#f2e6d0");
      }
    }
    if (!plaza && seed % 4 === 0) flowerStall(b, rnd, 17.6, 22.5, t.treeShadows);
  }

  // Rotonda de verdad: isla ajardinada, marcas circulares, ceda el paso e isletas
  if (ring) {
    const r = MONUMENT_RADIUS;
    // Glorieta ajardinada: seto de boj, arbustos con flor y tejos (sin bolas de colores)
    gardenRing(b, 0, mid, r, "#5aa84f", ["#ff5a8a", "#ffd34d", "#ffffff", "#b44dff"]);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      if (i % 2) continue;
      b.shape(new THREE.BoxGeometry(0.2, 0.02, 1.1).rotateY(-a), [Math.cos(a) * 11.2, -0.005, mid + Math.sin(a) * 11.2], [1, 1, 1], "#f7f0df");
    }
    for (const zz of [mid - 11.9, mid + 11.9]) {
      for (let x = 0.6; x < 12.6; x += 1.1) for (const sx of [-1, 1]) b.box([0.6, 0.02, 0.22], [sx * x, -0.004, zz], "#f7f0df");
      b.box([0.9, 0.22, 2.4], [0, 0.11, zz + (zz < mid ? -1 : 1)], "#f2e6d0", 0.04);
    }
    const mb = scaled(b, 0, mid, 0.5, 0.3, 0.3);
    if (t.monument?.kind === "sagrada") {
      sagradaFamilia2(mb, 0, mid);
      if (t.treeShadows) sagradaShadow(mb, 0, mid);
    }
    else if (t.monument?.kind === "giralda") giralda(mb, 1.5, mid + 3);
    else if (t.monument?.kind === "santiago") santiago(mb, 0, mid + 1);
  }

  // Alcantarilla redonda y rejillas de desagüe junto al bordillo
  {
    const mx = pick([-8, -3, 3, 8]);
    const mz = 18 + rnd() * 8;
    b.shape(disc, [mx, -0.005, mz], [0.75, 0.03, 0.75], "#3b3e52", 0);
    b.shape(disc, [mx, 0.002, mz], [0.6, 0.03, 0.6], "#4a4e63", 0);
    for (const o of [-0.3, 0, 0.3]) b.box([1.0, 0.02, 0.06], [mx, 0.012, mz + o], "#2e3142", 0);
    for (const s of [-1, 1]) for (const gz of sideStreet ? [19] : [4, 19]) {
      b.box([0.5, 0.02, 1.0], [s * 12.5, -0.004, gz], "#2e3142", 0);
      for (let o = -0.4; o <= 0.4; o += 0.2) b.box([0.42, 0.025, 0.05], [s * 12.5, 0.004, gz + o], "#4a4e63", 0);
    }
  }

  // Mobiliario urbano: papeleras, bolardos, parada de bus y cruceiro
  const stone = t.style === "galicia" ? "#a9a393" : "#9aa0ad";
  // (En Barcelona sin papeleras ni bolardos en la acera)
  if (!eixample)
    for (const s of [-1, 1]) {
      for (const bz of [2.5, 17.5]) {
        b.shape(binGeo, [s * 13.8, 0.45, bz], [1, 1, 1], "#2f7a3a", 0.03);
        b.box([0.5, 0.06, 0.5], [s * 13.8, 0.92, bz], "#1f5a2a", 0.02);
        if (t.treeShadows) {
          b.blob(s * 13.8, bz, 0.5, 0.65);
          b.cast(binGeo, [s * 13.8, 0.45, bz], [1, 1, 1]);
          b.cast(CUBE, [s * 13.8, 0.92, bz], [0.5, 0.08, 0.5]);
        }
      }
      for (let bz = 5.5; bz <= 10.5; bz += 1.25) {
        b.shape(bollardGeo, [s * 13.5, 0.35, bz], [1, 1, 1], stone, 0.03);
        if (t.treeShadows) {
          b.blob(s * 13.5, bz, 0.34, 0.6);
          b.cast(bollardGeo, [s * 13.5, 0.35, bz], [1, 1, 1]);
        }
      }
    }
  if (seed % 3 === 0 && !plaza) {
    // Parada de autobús con marquesina, banco y poste
    const s = seed % 2 ? 1 : -1;
    const x = s * 17.4;
    b.box([0.08, 2.2, 3.4], [x + s * 0.7, 1.1, 22.5], "#bfe8ff", 0.04);
    b.box([1.8, 0.12, 3.8], [x, 2.3, 22.5], "#c4362f", 0.05);
    for (const pz of [20.8, 24.2]) b.box([0.1, 2.3, 0.1], [x + s * 0.7, 1.15, pz], "#3a3a48", 0.03);
    b.box([0.5, 0.1, 2.6], [x + s * 0.35, 0.5, 22.5], "#b06a32", 0.03);
    b.box([0.08, 2.6, 0.08], [s * 13.9, 1.3, 20.5], "#3a3a48", 0.03);
    b.shape(disc, [s * 13.9, 2.7, 20.5], [0.35, 0.05, 0.35], "#2d5c9e", 0.03);
    b.box([0.6, 0.35, 0.05], [s * 13.9, 2.2, 20.5], "#ffd34d", 0.02);
    if (t.treeShadows) {
      b.cast(CUBE, [x, 2.3, 22.5], [1.8, 0.12, 3.8]);
      b.cast(CUBE, [x + s * 0.35, 0.5, 22.5], [0.5, 0.1, 2.6]);
      for (const pz of [20.8, 24.2]) b.cast(CUBE, [x + s * 0.7, 1.15, pz], [0.12, 2.3, 0.12]);
      b.cast(CUBE, [s * 13.9, 1.3, 20.5], [0.1, 2.6, 0.1]);
      b.cast(disc, [s * 13.9, 2.7, 20.5], [0.35, 0.06, 0.35]);
      b.cast(CUBE, [s * 13.9, 2.2, 20.5], [0.6, 0.35, 0.06]);
      b.blob(s * 13.9, 20.5, 0.3, 0.6);
      b.shade([[x - 0.9, 0.013, 20.6], [x + 0.9, 0.013, 20.6], [x + 0.9, 0.013, 24.4], [x - 0.9, 0.013, 24.4]], [0.3, 0.3, 0.3, 0.3]);
    }
  }
  if (t.camino && seed % 4 === 1 && !plaza) {
    // Cruceiro gallego: cruz de piedra sobre escalones
    const s = -1;
    const x = s * 18.6;
    const z = 12.5;
    b.box([1.8, 0.3, 1.8], [x, 0.15, z], "#9c968a", 0.04);
    b.box([1.3, 0.3, 1.3], [x, 0.45, z], "#a9a393", 0.04);
    b.box([0.35, 3.2, 0.35], [x, 2.2, z], "#a9a393", 0.04);
    b.box([0.5, 0.35, 0.5], [x, 3.9, z], "#b5ae9d", 0.03);
    b.box([0.22, 1.1, 0.22], [x, 4.6, z], "#b5ae9d", 0.03);
    b.box([0.8, 0.22, 0.22], [x, 4.7, z], "#b5ae9d", 0.03);
    if (t.treeShadows) {
      b.cast(CUBE, [x, 0.3, z], [1.6, 0.6, 1.6]);
      b.cast(CUBE, [x, 2.2, z], [0.35, 3.4, 0.35]);
      b.cast(CUBE, [x, 3.9, z], [0.5, 0.35, 0.5]);
      b.cast(CUBE, [x, 4.6, z], [0.24, 1.1, 0.24]);
      b.cast(CUBE, [x, 4.7, z], [0.84, 0.24, 0.24]);
      const q = 0.9, w = 1.35, y = 0.013;
      for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) b.shade([[x + ax * q, y, z + az * q], [x + bx * q, y, z + bz * q], [x + bx * w, y, z + bz * w], [x + ax * w, y, z + az * w]], [0.6, 0.6, 0, 0]);
    }
  }

  // (los charcos de orballo ya no van aquí: ahora son charcos con reflejos, en SantiagoFx)

  // Edificios a ambos lados, dejando hueco para la plaza del monumento
  const PLAZA_A = layout === "roundabout" ? 5.5 : 3;
  const PLAZA_B = SEG - PLAZA_A;
  const fill = (s: number, zs: number, ze: number, front = 20) => {
    let z = zs;
    while (z < ze - 1.5) {
      const len = Math.min(6 + Math.floor(rnd() * 5), ze - z);
      building(b, rnd, t, s, z, len, 5 + rnd() * 6, front);
      z += len;
    }
  };
  // Torre del Oro y Plaza de España ocupan todo el lado del tramo
  const wide = landmark?.kind === "torreoro" || landmark?.kind === "plazaespana";
  const LM = landmark ? (wide ? { z0: 0, len: SEG } : { z0: landmark.kind === "batllo" ? 8 : 6, len: landmark.kind === "batllo" ? 12 : 16 }) : null;
  for (const s of [-1, 1]) {
    const isPlaza = layout === "roundabout" || (layout === "side" && s === t.monument?.side);
    if (landmark && LM && s === landmark.side) {
      if (landmark.kind === "torreoro") torreOro2(b, rnd, s, mid);
      else if (landmark.kind === "plazaespana") plazaEspana2(b, rnd, s, mid);
      else {
        fill(s, 0, LM.z0);
        if (landmark.kind === "batllo") casaBatllo(b, rnd, s, LM.z0, LM.len, t.treeShadows);
        else laPedrera(b, rnd, s, LM.z0, LM.len, t.treeShadows);
        fill(s, LM.z0 + LM.len, SEG);
      }
    } else if (crossing) {
      // Cruce: la calle lateral deja un hueco entre manzanas
      fill(s, 0, 3.4);
      fill(s, 12.6, SEG);
    } else if (!isPlaza) fill(s, 0, SEG);
    else {
      fill(s, 0, PLAZA_A);
      fill(s, PLAZA_B, SEG);
      // Suelo de la plaza con cuadrícula de losas
      b.box([27, 0.12, PLAZA_B - PLAZA_A], [s * 26.4, -0.04, mid], t.plaza ?? "#e9dcc4");
      for (let gz = PLAZA_A + 1.5; gz < PLAZA_B; gz += 3) b.box([26, 0.01, 0.08], [s * 26.5, 0.025, gz], "#cbb79a");
      for (let gx = 16; gx < 40; gx += 3) b.box([0.08, 0.01, PLAZA_B - PLAZA_A], [s * gx, 0.025, mid], "#cbb79a");
      // Fachadas de fondo, retranqueadas, para que la plaza siga dentro de la ciudad
      fill(s, PLAZA_A, PLAZA_B, 34);
      if (layout === "roundabout") {
        // Jardincillos con bancos y árboles
        for (const zz of [mid - 4, mid + 4]) {
          b.box([5, 0.25, 3], [s * 27, 0.12, zz], "#5aa84f", 0.04);
          if (eixample) palm(b, s * 27, zz, 5.5, t.treeShadows);
          else {
            b.shape(trunkGeo, [s * 27, 0.8, zz], [1, 1, 1], "#6b4430", 0.025);
            b.shape(leafGeo, [s * 27, 2.3, zz], [1.2, 1.1, 1.2], t.greens[0], 0.035);
          }
          b.box([0.5, 0.45, 2], [s * 24.2, 0.3, zz], "#b06a32", 0.04);
        }
      } else {
        // Plaza lateral: monumento junto a la acera, farolas fernandinas y bancos
        const mx = s * SIDE_MONUMENT_X;
        // Santiago a algo más de escala para que la catedral imponga; hundida un poco en el
        // suelo para que el contorno de la base no parpadee contra las losas
        const mb = t.monument?.kind === "santiago" ? scaled(b, mx, mid, 0.6, 0.42, -0.12) : scaled(b, mx, mid, 0.5, 0.3, 0.12);
        if (t.monument?.kind === "giralda") {
          giralda2(scaled(b, mx, mid, 0.42, 0.42, 0), mx - s * 1.5, mid - 5, s as -1 | 1);
          // Naranjos alrededor, como en el Patio de los Naranjos
          for (const [dx, dz] of [[-6, -8], [-6, 8], [7, -9], [7, 9]] as const) {
            const tx = mx + s * dx;
            b.shape(trunkGeo, [tx, 0.8, mid + dz], [1, 1, 1], "#6b4430", 0.025);
            b.shape(leafGeo, [tx, 2.1, mid + dz], [1.1, 1, 1.1], "#2f7a3a", 0.035);
            for (let k = 0; k < 6; k++) b.shape(leafGeo, [tx + Math.cos(k) * 0.95, 2 + (k % 3) * 0.3, mid + dz + Math.sin(k) * 0.95], [0.13, 0.13, 0.13], "#ff8a1a", 0.015);
          }
        } else if (t.monument?.kind === "santiago") {
          santiago(mb, mx, mid + 1);
          if (t.treeShadows) cathedralShadow(b, mx, mid);
        }
        else if (t.monument?.kind === "sagrada") sagradaFamilia2(mb, mx, mid);
        // Bancos de piedra frente al monumento
        for (const zz of [PLAZA_A + 2, PLAZA_B - 2]) {
          b.box([0.6, 0.45, 2.4], [s * 16.6, 0.25, zz], "#c9c2b0", 0.05);
          if (t.treeShadows) b.cast(CUBE, [s * 16.6, 0.25, zz], [0.6, 0.45, 2.4]);
        }
      }
    }
    // Árboles en alcorque junto al bordillo (x≈13), dejando libre la acera para los peatones.
    // Van en z = 5, 15 y 25 de cada tramo: las farolas caen siempre en múltiplos de 10,
    // así que los árboles quedan intercalados entre ellas.
    for (const base of [5, 15, 25]) {
      const tz = base + (rnd() - 0.5) * 1.2;
      // En las plazas no hay árboles junto al bordillo: dejan ver el monumento
      const plazaSide = layout === "roundabout" || (layout === "side" && s === t.monument?.side);
      if (plazaSide && tz > PLAZA_A && tz < PLAZA_B) continue;
      if (landmark && LM && s === landmark.side && tz > LM.z0 - 1 && tz < LM.z0 + LM.len + 1) continue;
      if (crossing && tz > CROSS_Z0 - 1 && tz < CROSS_Z1 + 1) continue;
      if (eixample && base === 15 && rnd() < 0.6) {
        trees.push({ x: s * 14.1, z: tz });
        palm(b, s * 14.1, tz, 4.6 + rnd() * 1.2, t.treeShadows);
        if (t.treeShadows) b.blob(s * 14.1, tz, 0.6, 0.6);
        continue;
      }
      // (se gastan los mismos números al azar que antes para no cambiar los edificios)
      rnd();
      pick(t.greens);
      if (t.oranges) for (let k = 0; k < 14; k++) rnd();
      trees.push({ x: s * 14.1, z: tz });
      streetTree(b, s * 14.1, tz, seed + (s > 0 ? 7 : 0) + (base - 5) / 10, t.greens, { shadow: t.treeShadows, oranges: !!t.oranges });
    }
  }
  // Asfalto y aceras con textura (UV en metros / TILE para que empalmen entre tramos)
  const plane = (x0: number, x1: number, y: number, tile = TILE, z0 = 0, z1 = SEG) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    const pos = g.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) / tile;
      uv[i * 2 + 1] = pos.getZ(i) / tile;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return g;
  };
  return {
    ...b.build(),
    trees,
    road: plane(-12.88, 12.88, -0.015, 10), // 30 / 10 = 3 repeticiones por tramo: empalma
    walk: mergeGeometries(runs.flatMap(([z0, z1]) => [plane(-20, -13.25, 0.003, TILE, z0, z1), plane(13.25, 20, 0.003, TILE, z0, z1)]))!,
  };
}

export function CityLevel1({ theme }: { theme: CityTheme }) {
  const gl = useThree((s) => s.gl);
  const goal = useGoal(), SLOTS = goal ? GOAL_SLOTS : slotsFor(theme);
  const segments = useMemo(() => [11, 24, 37, 52].map((seed) => makeSegment(seed, theme)), [theme]);
  // Tramo de la plaza con el monumento: a unos 25 metros del inicio del nivel
  const level = useArcadeGame((s) => s.level);
  const plaza = useMemo(() => (theme.monument ? makeSegment(66, theme, true) : null), [theme]);
  const zone = monumentZone(level);
  const plazaIndex = zone ? Math.floor(zone.z / SEG) : -999;
  // Edificios singulares (Casa Batlló, La Pedrera...) en su tramo de calle
  const specials = useMemo(() => {
    const out = new Map<number, ReturnType<typeof makeSegment>>();
    (theme.landmarks ?? []).forEach((l, i) => {
      const idx = Math.floor((levelStart(level) + l.at) / SEG);
      if (idx !== plazaIndex) out.set(idx, makeSegment(70 + i * 2 + 1, theme, false, { kind: l.kind, side: l.side }));
    });
    return out;
  }, [theme, level, plazaIndex]);
  useMemo(() => setStreetTrees(level, (k) => (plaza && k === plazaIndex ? plaza : specials.get(k) ?? segments[((k % 4) + 4) % 4]).trees), [level, segments, plaza, plazaIndex, specials]);
  // Mapa de choques del jugador, sacado de los mismos tramos
  useMemo(() => {
    const grids = new Map<object, SolidGrid>();
    const all = [...segments, ...(plaza ? [plaza] : []), ...Array.from(specials.values())];
    for (const s of all) grids.set(s, makeSolidGrid(s.fill, SEG));
    setSolidMap(level, (k) => grids.get(plaza && k === plazaIndex ? plaza : specials.get(k) ?? segments[((k % 4) + 4) % 4]));
  }, [level, segments, plaza, plazaIndex, specials]);
  useEffect(() => () => freeParts([...segments, plaza, ...Array.from(specials.values())]), [segments, plaza, specials]);
  const fills = useRef<(THREE.Mesh | null)[]>([]);
  const inks = useRef<(THREE.Mesh | null)[]>([]);
  const glows = useRef<(THREE.Mesh | null)[]>([]);
  const casts = useRef<(THREE.Mesh | null)[]>([]);
  const shades = useRef<(THREE.Mesh | null)[]>([]);
  const shadeMat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, opacity: theme.shadeOpacity ?? 1 }), [theme]);
  // Invisible: solo cuenta para la sombra
  const castMat = useMemo(() => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), []);
  const glowMat = useMemo(() => fadeLate(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })), []);
  const fillMat = useMemo(() => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), []);
  const inkMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }), []);
  const roadMat = useMemo(() => new THREE.MeshToonMaterial({ map: asphaltTexture(theme.road), gradientMap: toonRamp }), [theme]);
  const walkMat = useMemo(
    () => new THREE.MeshToonMaterial({ map: theme.style === "eixample" ? panotTexture(theme.sidewalk) : slabTexture(theme.sidewalk, theme.style === "galicia"), gradientMap: toonRamp }),
    [theme],
  );
  const roads = useRef<(THREE.Mesh | null)[]>([]);
  const walks = useRef<(THREE.Mesh | null)[]>([]);
  const refs = useRef<(THREE.Group | null)[]>([]);

  // Sin mapeo de tonos los colores quedan vivos, como en la portada
  useEffect(() => {
    const previous = gl.toneMapping;
    gl.toneMapping = THREE.NoToneMapping;
    return () => {
      gl.toneMapping = previous;
    };
  }, [gl]);

  // Los tramos se reciclan delante del jugador
  useFrame((state) => {
    openFog(state.scene.fog as THREE.Fog | null, theme, level, playerWorldPosition.z);
    const first = Math.floor(playerWorldPosition.z / SEG) - 1;
    for (let k = first; k < first + SLOTS; k++) {
      const i = ((k % SLOTS) + SLOTS) % SLOTS;
      refs.current[i]?.position.set(0, 0, k * SEG);
      const g = plaza && k === plazaIndex ? plaza : specials.get(k) ?? segments[((k % 4) + 4) % 4];
      const f = fills.current[i];
      const n = inks.current[i];
      if (f && f.geometry !== g.fill) f.geometry = g.fill;
      if (n && n.geometry !== g.ink) n.geometry = g.ink;
      const gm = glows.current[i];
      if (gm) {
        gm.visible = !!g.glow;
        if (g.glow && gm.geometry !== g.glow) gm.geometry = g.glow;
      }
      const cm = casts.current[i];
      if (cm) {
        cm.visible = !!g.cast;
        if (g.cast && cm.geometry !== g.cast) cm.geometry = g.cast;
      }
      const sm = shades.current[i];
      if (sm) {
        sm.visible = !!g.shade;
        if (g.shade && sm.geometry !== g.shade) sm.geometry = g.shade;
      }
      const r = roads.current[i];
      const w = walks.current[i];
      if (r && r.geometry !== g.road) r.geometry = g.road;
      if (w && w.geometry !== g.walk) w.geometry = g.walk;
    }
  });

  // De noche, focos cálidos que bañan los monumentos
  const floods = useMemo(() => {
    if (!theme.night) return [] as [number, number, number][];
    const out: [number, number, number][] = [];
    if (zone) out.push([zone.x - Math.sign(zone.x) * 4, 7, zone.z - 6]);
    specials.forEach((_, k) => {
      const l = (theme.landmarks ?? []).find((q) => Math.floor((levelStart(level) + q.at) / SEG) === k);
      if (l) out.push([l.side * 11, 9, k * SEG + SEG / 2 - 8]);
    });
    return out;
  }, [theme, zone, specials, level]);

  return (
    <>
      {floods.map((p, i) => (
        <pointLight key={i} position={p} color="#ffc887" intensity={38} distance={28} decay={1.6} />
      ))}
      <fog attach="fog" args={[theme.sky, theme.fog[0], theme.fog[1]]} />
      {Array.from({ length: SLOTS }, (_, i) => segments[i % 4]).map((g, i) => (
        <group key={i} ref={(el) => (refs.current[i] = el)}>
          <mesh ref={(el) => (fills.current[i] = el)} geometry={g.fill} material={fillMat} receiveShadow />
          <mesh ref={(el) => (inks.current[i] = el)} geometry={g.ink} material={inkMat} />
          <mesh ref={(el) => (glows.current[i] = el)} geometry={g.glow ?? undefined} material={glowMat} visible={!!g.glow} />
          <mesh ref={(el) => (casts.current[i] = el)} geometry={g.cast ?? undefined} material={castMat} visible={!!g.cast} castShadow />
          <mesh ref={(el) => (shades.current[i] = el)} geometry={g.shade ?? undefined} material={shadeMat} visible={!!g.shade} renderOrder={1} />
          <mesh ref={(el) => (roads.current[i] = el)} geometry={g.road} material={roadMat} receiveShadow />
          <mesh ref={(el) => (walks.current[i] = el)} geometry={g.walk} material={walkMat} receiveShadow />
        </group>
      ))}
    </>
  );
}
