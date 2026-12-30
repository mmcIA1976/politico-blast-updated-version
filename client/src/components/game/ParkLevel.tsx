import { freeParts } from "./release";
import { GOAL_SLOTS, openFog, useGoal } from "./reveal";
import { slotsFor } from "./CityLevel1";
import { makeSolidGrid, setSolidMap, type SolidGrid } from "./solidMap";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { toonRamp } from "./comic";
import { builder, seeded } from "./cityBuilder";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TILE, grassTexture, alberoTexture, gravelTexture, waterTexture } from "./parkTextures";
import { building } from "./buildings";
import { MONUMENT_RADIUS, SIDE_MONUMENT_X, lakeZone, monumentZone, type CityTheme } from "./cityThemes";
import { alfonsoXII, puertaAlcala, scaled, torresSerranos } from "./monuments";
import { TURIA_WALL_H, artesCiencias, banderines, falla, picnic, turiaWall } from "./valencia";
import { levelStart } from "./rideConfig";
import { TuriaBridges } from "./TuriaBridges";
import { riaQuay } from "./bilbao";
import { carola2, guggenheim2, puenteColgante, zubizuri2 } from "./bilbao2";
import { flowerBed, gardenRing, hedge, orangeTree, palmTree, parkTree } from "./plants";
import { artes2, falla2, serranos2 } from "./valencia2";
import { alfonsoMonument, angelCaido, farolaFernandina, ironBench, palacioCristal, parterre } from "./retiro";

// Niveles de parque: paseo de arena entre jardines, con la ciudad al fondo tras la verja
const SEG = 30;
type V3 = [number, number, number];
const trunk = new THREE.CylinderGeometry(0.14, 0.2, 1.6, 7);
const leaf = new THREE.IcosahedronGeometry(1, 1);
const cone = new THREE.ConeGeometry(1, 1, 8);
const disc = new THREE.CylinderGeometry(1, 1, 1, 32);
const topBall = new THREE.DodecahedronGeometry(1, 1);
const palmLeaf = (a: number) => new THREE.BoxGeometry(0.35, 0.06, 1.8).translate(0, 0, 0.9).rotateX(0.45).rotateY(a);

type B = ReturnType<typeof builder>;

function tree(b: B, rnd: () => number, t: CityTheme, x: number, z: number) {
  const r = rnd();
  const size = 0.9 + rnd() * 0.5;
  if (t.park?.palms && r < 0.45) {
    palmTree(b, x, z, 4.5 + rnd() * 2.2, rnd);
    return;
  }
  if (t.oranges) {
    // Valencia: naranjos (y alguna palmera más) en lugar de piruletas y coníferas
    orangeTree(b, x, z, 1.1 + size * 0.35, rnd, rnd() < 0.85);
    return;
  }
  if (t.park?.palms && r < 0.55) {
    // Palmera
    const h = 4 + rnd() * 2;
    for (let y = 0; y < h; y += 0.5) b.box([0.32, 0.52, 0.32], [x + Math.sin(y * 0.3) * 0.2, y + 0.25, z], y % 1 ? "#a87a4a" : "#8f6538", 0.03);
    for (let i = 0; i < 7; i++) b.shape(palmLeaf((i / 7) * Math.PI * 2), [x + Math.sin(h * 0.3) * 0.2, h + 0.1, z], [1, 1, 1], i % 2 ? "#3a9a44" : "#2f8a3a", 0.03);
    return;
  }
  if (r < 0.75 && !t.oranges) {
    // Árbol de parque: plátano o castaño con copa de varias masas
    parkTree(b, x, z, 0.75 + size * 0.3, rnd, rnd() < 0.5 ? "platano" : "castano");
  } else if (r < 0.75) {
    // Árbol de copa redonda
    b.shape(trunk, [x, 0.8 * size, z], [size, size, size], "#6b4430", 0.025);
    b.shape(leaf, [x, 2.2 * size, z], [1.2 * size, 1.1 * size, 1.2 * size], t.greens[Math.floor(rnd() * t.greens.length)], 0.035);
    b.shape(leaf, [x + 0.5 * size, 2.7 * size, z - 0.3 * size], [0.8 * size, 0.7 * size, 0.8 * size], "#66b355", 0.035);
    if (t.oranges && rnd() < 0.5)
      for (let k = 0; k < 6; k++) b.shape(leaf, [x + Math.cos(k * 1.1) * 1.1 * size, (2 + (k % 3) * 0.35) * size, z + Math.sin(k * 1.1) * 1.1 * size], [0.13, 0.13, 0.13], "#ff8a1a", 0.015);
  } else {
    // Conífera
    b.shape(trunk, [x, 0.5, z], [1, 0.6, 1], "#6b4430", 0.025);
    for (let i = 0; i < 3; i++) b.shape(cone, [x, 1.4 + i * 0.9, z], [1.3 - i * 0.35, 1.4, 1.3 - i * 0.35], i % 2 ? "#2f7a3a" : "#367f40", 0.025);
  }
}

type ParkLandmark = { kind: string; side: -1 | 1 };

function makeParkSegment(seed: number, t: CityTheme, plaza = false, lake = false, landmark?: ParkLandmark) {
  const p = t.park!;
  const rnd = seeded(seed);
  const b = builder();
  const mid = SEG / 2;
  const layout = plaza ? t.monument?.layout : undefined;
  const ring = layout === "roundabout";
  const river = plaza && p.river;
  const sideOf = t.monument?.side ?? 1;
  const isPlazaSide = (s: number) => layout === "side" && s === sideOf;
  const A = 3;
  const Bz = SEG - 3;
  const lakeSide = lake ? p.lake ?? 0 : 0;
  const lmSide = (s: number) => !!landmark && landmark.side === s;
  const riaSide = p.ria ?? 0;
  const inPlaza = (s: number, z: number) =>
    (ring && Math.abs(z - mid) < 11) || (isPlazaSide(s) && z > A && z < Bz) || (river && Math.abs(z - mid) < 5) || (s === lakeSide && z > 1 && z < SEG - 1) || lmSide(s) || s === riaSide;
  const turia = !!p.turia;

  // Paseo de arena con bordillo de piedra y gravilla
  b.box([25.8, 0.1, SEG], [0, -0.07, mid], p.path);
  for (const s of [-1, 1]) {
    b.box([0.35, 0.16, SEG], [s * 13.05, -0.01, mid], "#d9c7a3", 0.02);
    // Césped segado a franjas
    if (s !== lakeSide && s !== riaSide) b.box([27, 0.1, SEG], [s * 26.4, -0.05, mid], p.lawn);
    // Farolas de parque a lo largo del paseo
    for (const lz of [5, 15, 25]) {
      if (inPlaza(s, lz)) continue;
      if (p.retiro) {
        farolaFernandina(b, s * 13.7, lz);
        continue;
      }
      b.box([0.16, 3.2, 0.16], [s * 13.7, 1.6, lz], "#2c3340", 0.03);
      b.box([0.5, 0.5, 0.5], [s * 13.7, 3.4, lz], "#ffe27a", 0.04);
      b.box([0.7, 0.12, 0.7], [s * 13.7, 3.7, lz], "#2c3340", 0.03);
    }
    // Turia: carril bici rojo, naranjos alineados junto al paseo y familias de picnic
    if (turia) {
      b.box([1.2, 0.02, SEG], [s * 10.2, -0.01, mid], "#c8553d");
      for (let z = 2; z < SEG; z += 6) b.box([0.5, 0.025, 0.12], [s * 10.2, -0.004, z], "#f7f0df");
      for (const az of [0.5, 10, 20]) {
        if (inPlaza(s, az)) continue;
        const ax = s * 13.9;
        b.box([1.2, 0.03, 1.2], [ax, 0.02, az], "#7a5f4a");
        b.shape(trunk, [ax, 0.8, az], [1, 1, 1], "#6b4430", 0.025);
        b.shape(leaf, [ax, 2.1, az], [1.1, 1, 1.1], "#2f7a3a", 0.035);
        for (let k = 0; k < 6; k++) b.shape(leaf, [ax + Math.cos(k) * 0.95, 2 + (k % 3) * 0.3, az + Math.sin(k) * 0.95], [0.13, 0.13, 0.13], "#ff8a1a", 0.015);
      }
      if ((seed + s + 3) % 2 === 0 && !inPlaza(s, 10)) picnic(b, rnd, s * 15.6, 10);
    }
    // Alameda: castaños a lo largo del paseo, entre farola y farola
    if (p.alameda) {
      for (const az of [0.5, 10, 20]) {
        if (inPlaza(s, az)) continue;
        const ax = s * 13.9;
        if (p.retiro) {
          parkTree(b, ax, az, 1.25, rnd, "castano");
          continue;
        }
        b.box([1.4, 0.03, 1.4], [ax, 0.02, az], "#7a5f4a");
        b.shape(trunk, [ax, 1.6, az], [1.3, 2, 1.3], "#5e3c28", 0.025);
        b.shape(leaf, [ax, 4.2, az], [2.1, 1.5, 2.1], "#3f8f3f", 0.04);
        b.shape(leaf, [ax - s * 0.9, 4.7, az + 0.6], [1.3, 1.1, 1.3], "#4f9a4a", 0.035);
        b.shape(leaf, [ax + s * 0.5, 5.0, az - 0.7], [1.1, 0.9, 1.1], "#5aa84f", 0.035);
        for (let k = 0; k < 4; k++) b.shape(leaf, [ax + Math.cos(k * 1.6) * 1.6, 4.3 + (k % 2) * 0.5, az + Math.sin(k * 1.6) * 1.6], [0.16, 0.22, 0.16], "#f2efe0", 0.015);
      }
    }
    // Bilbao: el tranvía va por una vía de césped en mitad del jardín (x de 18,3 a 21,7);
    // el seto, el parterre y los árboles se apartan de ella
    const tramLane = t.style === "bilbao" && s === 1;
    const hedgeX = tramLane ? 15.9 : 17.5;
    // Seto bajo de boj recortado, con huecos y bolas de boj podadas entre tramos
    for (let z = 0.5; z < SEG; z += 7) {
      if (inPlaza(s, z + 2.5)) continue;
      hedge(b, s * hedgeX, z + 2.3, 4.6, true, 0.5, 0.55);
      b.shape(topBall, [s * hedgeX, 0.42, z + 5.6], [0.42, 0.4, 0.42], "#2f6e34", 0.035);
    }
    // Retiro: bancos de forja junto al paseo y parterres de boj a la francesa
    if (p.retiro) {
      for (const bz of [7.5, 22.5]) if (!inPlaza(s, bz)) ironBench(b, s * 12.35, bz, s);
      if (!inPlaza(s, 10)) parterre(b, s * 20.5, 10, p.flowers);
    }
    // Parterre de flores
    else if (!inPlaza(s, 10) && !tramLane) flowerBed(b, s * 20.5, 10, 3.2, 5, p.flowers);
    // Árboles en el césped
    for (let tz = 2 + rnd() * 3; tz < SEG - 1; tz += 5 + rnd() * 4) {
      const tx = s * (tramLane ? 23.2 + rnd() * 0.7 : 19.6 + rnd() * 3.2);
      if (inPlaza(s, tz)) continue;
      // Ni dentro del estanquillo de patos ni encima del parterre
      if (Math.abs(tz - 10) < 3.6) continue;
      tree(b, rnd, t, tx, tz);
    }
    // Verja de hierro y, justo detrás, la acera y las fachadas de la ciudad
    if (s === lakeSide) continue;
    if (landmark?.kind === "artes" && lmSide(s)) continue; // la Ciudad de las Artes ocupa ese lado
    if (landmark?.kind === "guggenheim" && lmSide(s)) continue; // el Guggenheim ocupa ese lado
    if ((landmark?.kind === "cristal" || landmark?.kind === "angel") && lmSide(s)) {
      // Dentro del Retiro: sin calle detrás, solo arboleda
      for (let z = 2; z < SEG; z += 4.5) tree(b, rnd, t, s * (31 + rnd() * 6), z + rnd() * 2);
      continue;
    }
    if (s === riaSide) {
      // La ría: muelle con barandilla junto al paseo y la ciudad en la otra orilla
      riaQuay(b, rnd, s, 0, SEG);
      let z = 0;
      while (z < SEG - 1.5) {
        const len = Math.min(6 + Math.floor(rnd() * 5), SEG - z);
        building(b, rnd, t, s, z, len, 7 + rnd() * 7, 56);
        z += len;
      }
      continue;
    }
    if (turia) {
      // Antiguo cauce: muro de piedra y la ciudad arriba, a pie de calle
      turiaWall(b, s * 24.4, 0, SEG);
      const up = scaled(b, 0, 0, 1, 1, TURIA_WALL_H);
      let z = 0;
      while (z < SEG - 1.5) {
        const len = Math.min(6 + Math.floor(rnd() * 5), SEG - z);
        building(up as unknown as Parameters<typeof building>[0], rnd, t, s, z, len, 6 + rnd() * 6, 28.2);
        z += len;
      }
      continue;
    }
    const gap = (z: number) => river && Math.abs(z - mid) < 5.2;
    for (let z = 0.3; z < SEG; z += 1.2) if (!gap(z)) b.box([0.08, 1.4, 0.08], [s * 24.4, 0.7, z], "#26232e", 0);
    for (const [zs, ze] of river ? [[0, mid - 5.2], [mid + 5.2, SEG]] : [[0, SEG]]) {
      b.box([0.12, 0.12, ze - zs], [s * 24.4, 1.35, (zs + ze) / 2], "#26232e", 0);
      b.box([0.6, 0.4, ze - zs], [s * 24.4, 0.2, (zs + ze) / 2], "#c9c2b0", 0.03);
      b.box([1.6, 0.12, ze - zs], [s * 25.5, 0.0, (zs + ze) / 2], t.sidewalk);
      let z = zs;
      while (z < ze - 1.5) {
        const len = Math.min(6 + Math.floor(rnd() * 5), ze - z);
        building(b, rnd, t, s, z, len, 6 + rnd() * 6, 26.3);
        z += len;
      }
    }
  }

  // Fallas: banderines de colores cruzando el paseo entre las farolas
  if (t.fallas && !ring) banderines(b, 15);
  if (landmark?.kind === "falla") falla2(b, rnd, landmark.side * 19.5, mid, landmark.side);
  if (landmark?.kind === "artes") artes2(b, landmark.side, mid);
  if (landmark?.kind === "guggenheim") guggenheim2(b, rnd, landmark.side, mid);
  if (landmark?.kind === "zubizuri") zubizuri2(b, landmark.side, mid);
  if (landmark?.kind === "carola") carola2(b, landmark.side, mid);
  if (landmark?.kind === "cristal") palacioCristal(b, landmark.side, mid);
  if (landmark?.kind === "angel") angelCaido(b, landmark.side, mid);

  // Ría (Bilbao): el agua cruza el parque y el paseo pasa por un puentecito
  if (river) {
    // Con la ría al lado, el afluente desemboca en ella: las orillas acaban en el muelle
    const rx0 = riaSide ? (riaSide < 0 ? -13.6 : -40) : -40;
    const rx1 = riaSide ? (riaSide < 0 ? 40 : 13.6) : 40;
    b.box([rx1 - rx0, 0.06, 8], [(rx0 + rx1) / 2, -0.0, mid], "#3f7fb8");
    for (let i = 0; i < 26; i++) b.box([0.9 + rnd(), 0.01, 0.1], [rx0 + rnd() * (rx1 - rx0), 0.035, mid - 3.4 + rnd() * 6.8], "#9fd3f5");
    for (const zz of [mid - 4.1, mid + 4.1]) b.box([rx1 - rx0, 0.5, 0.35], [(rx0 + rx1) / 2, 0.1, zz], "#a9a393", 0.03);
    b.box([25.8, 0.16, 9.2], [0, 0.06, mid], p.path, 0.04);
    for (const s of [-1, 1]) {
      b.box([0.5, 0.9, 9.2], [s * 13.1, 0.5, mid], "#a9a393", 0.04);
      for (let zz = mid - 4; zz <= mid + 4; zz += 2) b.box([0.6, 1.1, 0.6], [s * 13.1, 0.55, zz], "#c9c2b0", 0.03);
    }
  }

  // Estanque grande del Retiro con balaustrada y el monumento a Alfonso XII
  if (lakeSide) {
    const s = lakeSide;
    for (let z = 0.6; z < SEG; z += 1.2) b.box([0.22, 0.7, 0.22], [s * 13.7, 0.35, z], "#e8dcc4", 0.03);
    b.box([0.5, 0.18, SEG], [s * 13.7, 0.78, mid], "#f2e6d0", 0.04);
    b.box([0.6, 0.25, SEG], [s * 13.7, 0.1, mid], "#cfc2a6", 0.03);
    b.box([30, 0.05, SEG], [s * 29, -0.06, mid], "#2f6f9f");
    // Bordes de piedra del estanque al principio y al final del tramo
    for (const ez of [0.4, SEG - 0.4]) {
      b.box([27, 0.5, 0.8], [s * 27.6, 0.2, ez], "#e8dcc4", 0.04);
      b.box([27, 0.12, 1.4], [s * 27.6, 0.48, ez], "#f2e6d0", 0.03);
    }
    if (p.retiro) alfonsoMonument(b, s, mid);
    else alfonsoXII(scaled(b, s * 24, mid, 0.55, 0.42, 0), s * 24, mid, s);
  }

  // Glorieta con el monumento en el centro del paseo
  if (ring) {
    gardenRing(b, 0, mid, MONUMENT_RADIUS, p.lawn, p.flowers);
    if (t.monument?.kind === "alcala") puertaAlcala(scaled(b, 0, mid, 0.6, 0.6, 0.3), 0, mid);
  }

  // Plaza lateral con el monumento
  if (layout === "side") {
    const s = sideOf;
    const mx = s * SIDE_MONUMENT_X;
    if (!river) {
      b.box([17, 0.12, Bz - A], [s * 21.6, 0.0, mid], "#e9dcc4");
      for (let gz = A + 1.5; gz < Bz; gz += 3) b.box([16, 0.01, 0.08], [s * 21.6, 0.065, gz], "#cbb79a");
      for (const zz of [A + 2, Bz - 2]) b.box([0.6, 0.45, 2.4], [s * 14.6, 0.25, zz], "#c9c2b0", 0.05);
    }
    if (t.monument?.kind === "serranos") serranos2(scaled(b, mx, mid, 0.5, 0.42, 0.06), mx, mid);
    else if (t.monument?.kind === "vizcaya") puenteColgante(b, s, mid);
  }
  // Suelo con textura: paseo y césped (UV en metros / TILE para que empalme entre tramos)
  const plane = (x0: number, x1: number, z0: number, z1: number, y: number) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    const pos = g.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) / TILE;
      uv[i * 2 + 1] = pos.getZ(i) / TILE;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return g;
  };
  const grassParts: THREE.BufferGeometry[] = [];
  const spans: [number, number][] = river ? [[0, mid - 4.2], [mid + 4.2, SEG]] : [[0, SEG]];
  for (const s of [-1, 1]) {
    if (s === lakeSide || s === (p.ria ?? 0)) continue;
    for (const [z0, z1] of spans) grassParts.push(plane(Math.min(s * 13.25, s * 24.4), Math.max(s * 13.25, s * 24.4), z0, z1, 0.006));
  }
  const ground = {
    grass: mergeGeometries(grassParts)!,
    path: plane(-12.88, 12.88, 0, SEG, -0.015),
  };
  return { ...b.build(), ...ground };
}

export function ParkLevel({ theme }: { theme: CityTheme }) {
  const gl = useThree((s) => s.gl);
  const goal = useGoal(), SLOTS = goal ? GOAL_SLOTS : slotsFor(theme);
  const segments = useMemo(() => [12, 25, 38, 53].map((seed) => makeParkSegment(seed, theme)), [theme]);
  const level = useArcadeGame((s) => s.level);
  const plaza = useMemo(() => (theme.monument ? makeParkSegment(66, theme, true) : null), [theme]);
  const zone = monumentZone(level);
  const plazaIndex = zone ? Math.floor(zone.z / SEG) : -999;
  const lakeInfo = lakeZone(level);
  const lakeSeg = useMemo(() => (theme.park?.lake ? makeParkSegment(77, theme, false, true) : null), [theme]);
  const lakeIndex = lakeInfo ? Math.floor(lakeInfo.z / SEG) : -999;
  // Edificios y lugares singulares del recorrido (falla, Ciudad de las Artes...)
  const specials = useMemo(() => {
    const out = new Map<number, ReturnType<typeof makeParkSegment>>();
    (theme.landmarks ?? []).forEach((l, i) => {
      const idx = Math.floor((levelStart(level) + l.at) / SEG);
      if (idx !== plazaIndex && idx !== lakeIndex) out.set(idx, makeParkSegment(80 + i * 2 + 1, theme, false, false, { kind: l.kind, side: l.side }));
    });
    return out;
  }, [theme, level, plazaIndex, lakeIndex]);
  // Mapa de choques del jugador, sacado de los mismos tramos
  useMemo(() => {
    const grids = new Map<object, SolidGrid>();
    const all = [...segments, ...(plaza ? [plaza] : []), ...(lakeSeg ? [lakeSeg] : []), ...Array.from(specials.values())];
    // El agua que cruza el parque no se pisa: se pasa por el puente
    const water = theme.park?.river ? [[13.1, 21, SEG / 2 - 4.1, SEG / 2 + 4.1], [-21, -13.1, SEG / 2 - 4.1, SEG / 2 + 4.1]] : [];
    for (const s of all) grids.set(s, makeSolidGrid(s.fill, SEG, s === plaza ? water : []));
    setSolidMap(level, (k) => grids.get(plaza && k === plazaIndex ? plaza : lakeSeg && k === lakeIndex ? lakeSeg : specials.get(k) ?? segments[((k % 4) + 4) % 4]));
  }, [level, theme, segments, plaza, plazaIndex, lakeSeg, lakeIndex, specials]);
  const fillMat = useMemo(() => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), []);
  const inkMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }), []);
  const grassMat = useMemo(() => new THREE.MeshToonMaterial({ map: grassTexture(theme.park!.lawn, theme.park!.lawnDark), gradientMap: toonRamp }), [theme]);
  const pathMat = useMemo(() => new THREE.MeshToonMaterial({ map: theme.park!.retiro ? alberoTexture(theme.park!.path) : gravelTexture(theme.park!.path), gradientMap: toonRamp }), [theme]);
  const lakeWater = useMemo(() => {
    if (!theme.park?.lake) return null;
    const w = waterTexture().clone();
    w.repeat.set(26 / TILE, 28 / TILE);
    w.needsUpdate = true;
    return w;
  }, [theme]);
  const water = useMemo(() => {
    if (!theme.park?.river) return null;
    const w = waterTexture().clone();
    w.repeat.set(80 / TILE, 7.9 / TILE);
    w.needsUpdate = true;
    return w;
  }, [theme]);
  // Ría a un lado de todo el paseo
  const ria = useMemo(() => {
    if (!theme.park?.ria) return null;
    const w = waterTexture().clone();
    w.repeat.set(38 / TILE, 420 / TILE);
    w.needsUpdate = true;
    return w;
  }, [theme]);
  const grasses = useRef<(THREE.Mesh | null)[]>([]);
  const paths = useRef<(THREE.Mesh | null)[]>([]);
  const refs = useRef<(THREE.Group | null)[]>([]);
  useEffect(() => () => freeParts([...segments, plaza, lakeSeg, ...Array.from(specials.values())]), [segments, plaza, lakeSeg, specials]);
  const fills = useRef<(THREE.Mesh | null)[]>([]);
  const inks = useRef<(THREE.Mesh | null)[]>([]);

  useEffect(() => {
    const previous = gl.toneMapping;
    gl.toneMapping = THREE.NoToneMapping;
    return () => {
      gl.toneMapping = previous;
    };
  }, [gl]);

  useFrame((state) => {
    openFog(state.scene.fog as THREE.Fog | null, theme, level, playerWorldPosition.z);
    const first = Math.floor(playerWorldPosition.z / SEG) - 1;
    for (let k = first; k < first + SLOTS; k++) {
      const i = ((k % SLOTS) + SLOTS) % SLOTS;
      refs.current[i]?.position.set(0, 0, k * SEG);
      const g = plaza && k === plazaIndex ? plaza : lakeSeg && k === lakeIndex ? lakeSeg : specials.get(k) ?? segments[((k % 4) + 4) % 4];
      const f = fills.current[i];
      const n = inks.current[i];
      if (f && f.geometry !== g.fill) f.geometry = g.fill;
      if (n && n.geometry !== g.ink) n.geometry = g.ink;
      const gr = grasses.current[i];
      const pa = paths.current[i];
      if (gr && gr.geometry !== g.grass) gr.geometry = g.grass;
      if (pa && pa.geometry !== g.path) pa.geometry = g.path;
    }
    // La corriente de la ría
    if (water) water.offset.x -= 0.0015;
    if (ria) ria.offset.y += 0.0012;
    if (lakeWater) {
      lakeWater.offset.x = Math.sin(performance.now() / 4000) * 0.05;
      lakeWater.offset.y += 0.0004;
    }
  });

  return (
    <>
      <fog attach="fog" args={[theme.sky, theme.fog[0], theme.fog[1]]} />
      {theme.park?.turia && <TuriaBridges level={level} />}
      {ria && (
        <mesh position={[theme.park!.ria! * 33, -0.35, levelStart(level) + 170]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[38, 420]} />
          <meshBasicMaterial map={ria} toneMapped={false} color="#8a9e9e" />
        </mesh>
      )}
      {Array.from({ length: SLOTS }, (_, i) => segments[i % 4]).map((g, i) => (
        <group key={i} ref={(el) => (refs.current[i] = el)}>
          <mesh ref={(el) => (fills.current[i] = el)} geometry={g.fill} material={fillMat} receiveShadow />
          <mesh ref={(el) => (inks.current[i] = el)} geometry={g.ink} material={inkMat} />
          <mesh ref={(el) => (grasses.current[i] = el)} geometry={g.grass} material={grassMat} receiveShadow />
          <mesh ref={(el) => (paths.current[i] = el)} geometry={g.path} material={pathMat} receiveShadow />
        </group>
      ))}
      {lakeWater && lakeInfo && (
        <mesh position={[lakeInfo.side * 27.5, 0.01, lakeInfo.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[27, 28]} />
          <meshBasicMaterial map={lakeWater} toneMapped={false} transparent opacity={0.92} />
        </mesh>
      )}
      {water && zone && (
        <mesh position={[theme.park?.ria ? -theme.park.ria * 13.2 : 0, 0.045, zone.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[theme.park?.ria ? 53.6 : 80, 7.9]} />
          <meshBasicMaterial map={water} toneMapped={false} />
        </mesh>
      )}
    </>
  );
}
