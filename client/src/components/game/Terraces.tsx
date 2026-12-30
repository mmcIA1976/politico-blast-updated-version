import { AHEAD } from "./reveal";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { Builder, GEO, inkMat, mat, prep, type V3 } from "./toonBuild";
import { NO_REFLECT } from "./noReflect";

// Terrazas de bar: dos mesas al tresbolillo bajo sombrillas, con clientes que charlan, beben o
// miran el móvil, y un camarero que sale del local con la bandeja. Si hay tiros cerca se agachan.
// El mobiliario de cada terraza es una sola malla; los clientes de todas ellas se dibujan juntos,
// una malla con copias por cada parte del cuerpo.
export type TerraceSpot = { x: number; z: number; k: number };
// Sombrillas abiertas: la lluvia las consulta para no caer debajo
export const umbrellaSpots: { x: number; z: number }[] = [];
export const nearTerrace = (x: number, z: number, r = 4.5) => umbrellaSpots.some((u) => Math.sign(u.x) === Math.sign(x) && Math.abs(u.z - z) < r);
// Los peatones se arriman al bordillo al pasar junto a una terraza, sin cruzar entre las mesas
export const walkX = (baseX: number, z: number) => (nearTerrace(baseX, z) ? Math.sign(baseX) * Math.min(16.1, Math.abs(baseX)) : baseX);
// La lona de la sombrilla es una sola capa: sin esto solo daba sombra su borde
const furnitureMat = mat.clone();
furnitureMat.shadowSide = THREE.DoubleSide;
export const UMB_R = 1.38;
export const UMB_Y = 2.75;

const smooth = prep(new THREE.SphereGeometry(1, 14, 10));
const capsule = (r: number, len: number) => prep(new THREE.CapsuleGeometry(r, len, 4, 10));
const disc = prep(new THREE.CylinderGeometry(1, 1, 1, 20));
const L = 0.016;

type Menu = { cloth: [string, string][]; chair: string[]; title: string; lines: [string, string][]; food: (b: Builder, r: () => number) => void; drink: (b: Builder) => void };
const plate = (b: Builder, at: V3, r: number, color: string) => b.add(disc, color, at, [r, 0.022, r], [0, 0, 0], 0.01);
const MENUS: Record<number, Menu> = {
  1: {
    cloth: [["#8e2f3a", "#efe6d2"], ["#2d4f7c", "#efe6d2"]],
    chair: ["#a9683a", "#3f6a58"],
    title: "TAPERÍA",
    lines: [["Polbo á feira", "12"], ["Empanada", "4"], ["Viño da casa", "3"]],
    food: (b, r) => {
      // Pulpo en plato de madera, pan y jarra de vino
      plate(b, [0.13, 0.785, 0.02], 0.15, "#b98548");
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4, d = 0.035 * Math.sqrt(i);
        b.add(disc, i % 3 ? "#b5485a" : "#93364a", [0.13 + Math.cos(a) * d, 0.806, 0.02 + Math.sin(a) * d], [0.026, 0.02, 0.026], [r() * 0.5, 0, r() * 0.5], 0);
        b.add(disc, "#fbeee6", [0.13 + Math.cos(a) * d, 0.818, 0.02 + Math.sin(a) * d], [0.015, 0.008, 0.015], [0, 0, 0], 0);
      }
      b.add(smooth, "#c98a3e", [-0.17, 0.81, 0.13], [0.09, 0.045, 0.055], [0, 0.6, 0], 0.01);
      b.add(GEO.cyl, "#f4efe4", [-0.13, 0.85, -0.15], [0.055, 0.15, 0.055], [0, 0, 0], 0.01);
      b.add(GEO.box, "#f4efe4", [-0.2, 0.86, -0.15], [0.03, 0.08, 0.02], [0, 0, 0], 0.008);
    },
    // Taza blanca de loza con vino tinto
    drink: (b) => {
      b.add(GEO.cone, "#f6f2ea", [0, -0.012, 0], [0.062, 0.085, 0.062], [Math.PI, 0, 0], 0.009);
      b.add(disc, "#f6f2ea", [0, 0.02, 0], [0.066, 0.03, 0.066], [0, 0, 0], 0.009);
      b.add(disc, "#7a1f38", [0, 0.034, 0], [0.054, 0.006, 0.054], [0, 0, 0], 0);
    },
  },
  3: {
    cloth: [["#e0a021", "#f6efdf"], ["#1f8a86", "#f6efdf"]],
    chair: ["#c8955a", "#2f6f8a"],
    title: "VERMUT",
    lines: [["Pa amb tomàquet", "3"], ["Croquetes", "6"], ["Olives", "2"]],
    food: (b) => {
      plate(b, [0.13, 0.785, 0.03], 0.15, "#f6f2ea");
      for (const z of [-0.055, 0.03, 0.11]) {
        b.add(GEO.box, "#d9a55c", [0.13, 0.805, z], [0.19, 0.022, 0.06], [0, 0.15, 0], 0.007);
        b.add(GEO.box, "#d9482e", [0.13, 0.819, z], [0.17, 0.008, 0.045], [0, 0.15, 0], 0);
      }
      plate(b, [-0.16, 0.795, -0.11], 0.075, "#c9683c");
      for (let i = 0; i < 6; i++) b.add(GEO.ball, "#6f7d2a", [-0.16 + Math.cos(i * 1.1) * 0.036, 0.818, -0.11 + Math.sin(i * 1.1) * 0.036], [0.018, 0.018, 0.018], [0, 0, 0], 0);
    },
    drink: (b) => {
      b.add(GEO.cyl, "#a63a22", [0, 0, 0], [0.04, 0.12, 0.04], [0, 0, 0], 0.01);
      b.add(disc, "#ffa62b", [0.03, 0.07, 0], [0.034, 0.012, 0.034], [0, 0, 1.2], 0.006);
    },
  },
  5: {
    cloth: [["#e9b83a", "#fbf5e6"], ["#b32a30", "#fbf5e6"]],
    chair: ["#2f7a4a", "#b5742f"],
    title: "TAPAS",
    lines: [["Jamón", "9"], ["Salmorejo", "4"], ["Manzanilla", "3"]],
    food: (b) => {
      plate(b, [0.13, 0.785, 0.03], 0.15, "#f6f2ea");
      for (let i = 0; i < 9; i++) b.add(disc, i % 2 ? "#b52f38" : "#cf5a58", [0.13 + Math.cos(i * 0.7) * 0.075, 0.803 + (i % 3) * 0.004, 0.03 + Math.sin(i * 0.7) * 0.075], [0.052, 0.008, 0.03], [0.1, i * 0.8, 0], 0);
      plate(b, [-0.16, 0.8, 0.09], 0.085, "#c9683c");
      b.add(disc, "#f08a4b", [-0.16, 0.815, 0.09], [0.07, 0.01, 0.07], [0, 0, 0], 0);
    },
    drink: (b) => {
      b.add(smooth, "#f0d27a", [0, 0.02, 0], [0.036, 0.055, 0.036], [0, 0, 0], 0.009);
      b.add(GEO.cyl, "#e8eef4", [0, -0.055, 0], [0.008, 0.05, 0.008], [0, 0, 0], 0);
    },
  },
};

const rng = (seed: number) => {
  let s = (Math.floor(seed * 7919) % 2147483646) + 11;
  for (let i = 0; i < 5; i++) s = (s * 16807) % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

// ---- Distribución: 4 variantes (dos por acera). u = hacia la fachada, z = calle arriba ----
type Seat = { u: number; z: number; tu: number; tz: number; table: number };
const TABLES: [number, number][] = [[-0.22, -1.6], [0.2, 1.55]];
const SEAT_R = 0.72;
const seatAngles = [
  [[-2.5, -0.75, 0.8, 2.35], [-1.7, 0.15, 1.75]],
  [[-1.5, 0.5, 2.6], [-2.6, -0.9, 0.7, 2.2]],
  [[-2.2, -0.2, 1.3], [-1.35, 0.35]],
  [[-1.15, 0.65], [-2.4, -0.7, 0.95, 2.6]],
];
const seatsOf = (k: number): Seat[] =>
  seatAngles[k % 4].flatMap((list, t) => list.map((a) => ({ u: TABLES[t][0] + Math.sin(a) * SEAT_R, z: TABLES[t][1] + Math.cos(a) * SEAT_R, tu: TABLES[t][0], tz: TABLES[t][1], table: t })));

function chair(b: Builder, color: string) {
  // Silla de terraza: el asiento mira a +z
  const metal = "#4a4d58";
  b.add(GEO.box, color, [0, 0.46, 0], [0.42, 0.045, 0.4], [0, 0, 0], L);
  for (const s of [-1, 1]) {
    b.add(GEO.cyl, metal, [s * 0.19, 0.23, 0.17], [0.016, 0.46, 0.016], [0, 0, 0], 0.008);
    b.add(GEO.cyl, metal, [s * 0.19, 0.45, -0.21], [0.016, 0.9, 0.016], [-0.08, 0, 0], 0.008);
  }
  for (const y of [0.64, 0.75, 0.86]) b.add(GEO.box, color, [0, y, -0.205 - (y - 0.45) * 0.08], [0.4, 0.07, 0.024], [-0.08, 0, 0], 0.012);
}
function umbrella(b: Builder, [c1, c2]: [string, string]) {
  b.add(GEO.cyl, "#5b4636", [0, 1.65, 0], [0.026, 3.3, 0.026], [0, 0, 0], 0.01);
  b.add(disc, "#4a4d58", [0, 0.04, 0], [0.26, 0.08, 0.26], [0, 0, 0], L);
  const n = 8, seg = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? c2 : c1;
    b.add(prep(new THREE.ConeGeometry(UMB_R, 0.5, 3, 1, true, i * seg, seg)), c, [0, UMB_Y + 0.25, 0], [1, 1, 1], [0, 0, 0], 0);
    // Volante que cuelga del borde
    b.add(prep(new THREE.CylinderGeometry(UMB_R, UMB_R * 1.01, 0.15, 3, 1, true, i * seg, seg)), c, [0, UMB_Y - 0.075, 0], [1, 1, 1], [0, 0, 0], 0);
  }
  // Un solo contorno para toda la tela
  const hull = prep(new THREE.ConeGeometry(UMB_R, 0.5, 24, 1, true));
  const m = b.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(0, UMB_Y + 0.26, 0), new THREE.Quaternion(), new THREE.Vector3(1.025, 1.06, 1.025)));
  b.ink.push(hull.applyMatrix4(m));
  const skirt = prep(new THREE.CylinderGeometry(UMB_R, UMB_R * 1.01, 0.2, 24, 1, true));
  b.ink.push(skirt.applyMatrix4(b.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(0, UMB_Y - 0.075, 0), new THREE.Quaternion(), new THREE.Vector3(1.025, 1, 1.025)))));
  b.add(GEO.ball, "#5b4636", [0, UMB_Y + 0.53, 0], [0.045, 0.06, 0.045], [0, 0, 0], 0.01);
}
const BOARD: V3 = [-0.95, 0, -3.2]; // pizarra: delante de la terraza, de cara a quien llega
function furniture(level: number, k: number) {
  const side = k % 2 ? -1 : 1;
  const menu = MENUS[level];
  const b = new Builder();
  b.kind = "none";
  const r = rng(k + 3);
  const cloth = menu.cloth[(k >> 1) % 2];
  const color = menu.chair[(k >> 1) % 2];
  TABLES.forEach(([u, z], t) =>
    b.group([u * side, 0, z], [0, k * 1.3 + t * 2, 0], () => {
      b.add(disc, "#ece7da", [0, 0.755, 0], [0.44, 0.04, 0.44], [0, 0, 0], L);
      b.add(GEO.cyl, "#4a4d58", [0, 0.4, 0], [0.035, 0.7, 0.035], [0, 0, 0], 0.01);
      menu.food(b, r);
      umbrella(b, cloth);
    }),
  );
  for (const s of seatsOf(k)) b.group([s.u * side, 0, s.z], [0, Math.atan2((s.tu - s.u) * side, s.tz - s.z), 0], () => chair(b, color));
  // Pizarra de caballete
  b.group([BOARD[0] * side, 0, BOARD[2]], [0, Math.PI + side * 0.45, 0], () => {
    for (const s of [1, -1]) {
      b.add(GEO.box, "#8a5a34", [0, 0.56, s * 0.13], [0.66, 1.0, 0.035], [-s * 0.22, 0, 0], L);
      for (const x of [-0.28, 0.28]) b.add(GEO.box, "#8a5a34", [x, 0.06, s * 0.245], [0.05, 0.14, 0.04], [-s * 0.22, 0, 0], 0.01);
    }
  });
  return b.merge();
}
const boardGeo = new THREE.PlaneGeometry(0.58, 0.9);
function menuTexture(menu: Menu) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 400;
  const g = c.getContext("2d")!;
  g.fillStyle = "#23302b";
  g.fillRect(0, 0, 256, 400);
  g.fillStyle = "rgba(255,255,255,.05)";
  for (let i = 0; i < 9; i++) g.fillRect((i * 61) % 200, (i * 97) % 380, 90, 14);
  g.textAlign = "center";
  g.fillStyle = "#ffd76a";
  g.font = "bold 46px 'Comic Sans MS', 'Segoe Print', cursive";
  g.fillText(menu.title, 128, 66, 236);
  g.fillRect(40, 84, 176, 4);
  menu.lines.forEach(([name, price], i) => {
    g.fillStyle = "#f7f3e8";
    g.font = "bold 33px 'Comic Sans MS', 'Segoe Print', cursive";
    g.fillText(name, 128, 142 + i * 88, 236);
    g.fillStyle = "#ff9d7a";
    g.font = "bold 34px 'Comic Sans MS', 'Segoe Print', cursive";
    g.fillText(`${price} €`, 128, 180 + i * 88);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---- Cuerpo por partes. En blanco lo que luego toma el color de cada persona ----
const W = "#ffffff";
type Geo = { solid: THREE.BufferGeometry; ink: THREE.BufferGeometry };
const make = (fn: (b: Builder) => void): Geo => {
  const b = new Builder();
  b.kind = "none";
  fn(b);
  return b.merge();
};
const PARTS = ["torso", "face", "hairS", "hairL", "upper", "fore", "thigh", "shin", "apron", "drink", "phone", "tray", "trayFull"] as const;
type PartName = (typeof PARTS)[number];
const UP = 0.3, FORE = 0.27, TH = 0.44, SH = 0.44;
function bodyParts(level: number): Record<PartName, Geo> {
  const drink = MENUS[level].drink;
  const tray = (b: Builder) => {
    b.add(disc, "#aab2bd", [0, 0, 0], [0.21, 0.018, 0.21], [0, 0, 0], 0.01);
  };
  return {
    torso: make((b) => {
      b.add(capsule(0.2, 0.3), W, [0, 0.25, 0], [1, 1, 0.78], [0, 0, 0], L);
      b.add(smooth, W, [0, 0.42, 0], [0.25, 0.1, 0.13], [0, 0, 0], L); // hombros
      b.add(smooth, "#cfcfcf", [0, 0.53, 0.02], [0.095, 0.035, 0.09], [0, 0, 0], 0.008); // cuello de la camisa
    }),
    face: make((b) => {
      b.add(GEO.cyl, W, [0, -0.15, 0], [0.058, 0.14, 0.058], [0, 0, 0], 0.01);
      b.add(smooth, W, [0, 0, 0], [0.145, 0.168, 0.152], [0, 0, 0], L);
      b.add(smooth, "#f3dcd2", [0, -0.012, 0.158], [0.024, 0.03, 0.028], [0, 0, 0], 0.005);
      b.add(GEO.box, "#7a2f2f", [0, -0.08, 0.135], [0.05, 0.013, 0.02], [0, 0, 0], 0);
      for (const s of [-1, 1]) {
        b.add(GEO.box, "#7a2f2f", [s * 0.034, -0.073, 0.132], [0.026, 0.012, 0.02], [0, 0, s * 0.6], 0); // sonrisa
        b.add(smooth, W, [s * 0.147, -0.005, 0], [0.022, 0.04, 0.03], [0, 0, 0], 0.007);
        b.add(GEO.ball, "#17100f", [s * 0.053, 0.026, 0.141], [0.017, 0.022, 0.012], [0, 0, 0], 0);
        b.add(GEO.box, "#4a3024", [s * 0.053, 0.066, 0.139], [0.046, 0.011, 0.015], [0, 0, s * -0.02], 0);
      }
    }),
    hairS: make((b) => {
      b.add(smooth, W, [0, 0.055, -0.028], [0.156, 0.14, 0.152], [-0.2, 0, 0], L);
      b.add(smooth, W, [0.03, 0.135, 0.075], [0.105, 0.05, 0.07], [0.35, 0, 0.12], 0.008);
    }),
    hairL: make((b) => {
      b.add(smooth, W, [0, 0.055, -0.03], [0.163, 0.145, 0.158], [-0.2, 0, 0], L);
      b.add(smooth, W, [0, -0.11, -0.1], [0.14, 0.2, 0.085], [0.12, 0, 0], L);
      for (const s of [-1, 1]) b.add(smooth, W, [s * 0.125, -0.07, 0.0], [0.045, 0.14, 0.07], [0, 0, 0], 0.01);
    }),
    upper: make((b) => b.add(capsule(0.063, UP - 0.05), W, [0, -UP / 2, 0], [1, 1, 1], [0, 0, 0], 0.013)),
    fore: make((b) => {
      b.add(capsule(0.048, FORE - 0.06), W, [0, -FORE / 2, 0], [1, 1, 1], [0, 0, 0], 0.012);
      b.add(smooth, W, [0, -FORE - 0.015, 0], [0.05, 0.058, 0.036], [0, 0, 0], 0.01);
      b.add(smooth, W, [0, -FORE + 0.005, 0.042], [0.018, 0.038, 0.018], [0.5, 0, 0], 0.007); // pulgar
    }),
    thigh: make((b) => b.add(capsule(0.085, TH - 0.08), W, [0, -TH / 2, 0], [1, 1, 1], [0, 0, 0], L)),
    shin: make((b) => {
      b.add(capsule(0.066, SH - 0.1), W, [0, -SH / 2, 0], [1, 1, 1], [0, 0, 0], L);
      b.add(smooth, "#2a2220", [0, -SH + 0.005, 0.055], [0.062, 0.045, 0.125], [0, 0, 0], 0.012);
    }),
    apron: make((b) => {
      b.add(GEO.box, "#23262e", [0, -0.16, 0.135], [0.34, 0.48, 0.022], [0.06, 0, 0], 0.01);
      b.add(GEO.box, "#23262e", [0, 0.07, 0], [0.4, 0.05, 0.33], [0, 0, 0], 0.008);
    }),
    drink: make(drink),
    phone: make((b) => {
      b.add(GEO.box, "#1d1f26", [0, 0, 0], [0.075, 0.145, 0.014], [0, 0, 0], 0.007);
      b.add(GEO.box, "#9fd4ff", [0, 0, -0.008], [0.062, 0.125, 0.004], [0, 0, 0], 0);
    }),
    tray: make(tray),
    trayFull: make((b) => {
      tray(b);
      for (const [x, z] of [[0.08, 0.06], [-0.09, 0.03], [0, -0.1]] as const) b.group([x, 0.07, z], [0, 0, 0], () => drink(b));
    }),
  };
}

// ---- Gente ----
type Mood = "chat" | "drink" | "phone" | "listen";
type Guest = {
  x: number; z: number; tx: number; tz: number; yaw: number; table: number; mates: number[]; // índices en su terraza
  shirt: string; skin: string; hair: string; pants: string; long: boolean; seed: number;
  mood: Mood; t: number; sip: number; duck: number; hide: number; look: number; nod: number; phone: number; talk: number;
};
type Waiter = { leg: number; wait: number; x: number; z: number; yaw: number; ph: number; go: number; duck: number; hide: number; serve: number; full: boolean };
type Terrace = { spot: TerraceSpot; side: number; guests: Guest[]; speaker: [number, number]; turn: [number, number]; waiter: Waiter; alarm: number };
const SHIRTS = ["#c8402f", "#2d5c9e", "#e8b83a", "#3f9a68", "#d987b5", "#e9e4d8", "#6d4a96", "#2f8f93", "#46506a"];
const SKINS = ["#f1c7a5", "#e0a77a", "#f3d0b4", "#c68b5e", "#8d5a3b"];
const HAIRS = ["#2b1d14", "#5a3a22", "#a8a8a8", "#1a1a1a", "#b9863f", "#7a3a22"];
const PANTS = ["#3a3a48", "#2d3e5c", "#5a4a3a", "#39506e", "#4c5a48"];
// Recorrido del camarero: sale del local, sirve en las dos mesas y vuelve a entrar
const ROUTE: { u: number; z: number; stop?: number; table?: number }[] = [
  { u: 2.2, z: 0, stop: 5 }, { u: 0.4, z: 0 }, { u: -0.75, z: -0.05 }, { u: -1.3, z: -0.75, stop: 2.4, table: 0 }, { u: -1.3, z: 0.75, stop: 2.4, table: 1 }, { u: -0.75, z: 0.05 }, { u: 0.4, z: 0 },
];
const X0 = 18.6;

function makeTerrace(spot: TerraceSpot): Terrace {
  const side = Math.sign(spot.x);
  const r = rng(spot.k * 3 + 1);
  const guests: Guest[] = [];
  const seats = seatsOf(spot.k);
  // De vez en cuando una mesa vacía; en las demás, alguna silla libre
  const empty = r() < 0.22 ? (r() < 0.5 ? 0 : 1) : -1;
  for (const t of [0, 1]) {
    if (t === empty) continue;
    const list = seats.filter((s) => s.table === t);
    const drop = list.length > 2 && r() < 0.5 ? Math.floor(r() * list.length) : -1;
    const first = guests.length;
    list.forEach((s, i) => {
      if (i === drop) return;
      const x = spot.x + s.u * side, z = spot.z + s.z, tx = spot.x + s.tu * side, tz = spot.z + s.tz;
      const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
      guests.push({
        x, z, tx, tz, yaw: Math.atan2(tx - x, tz - z), table: t, mates: [], shirt: SHIRTS[(spot.k * 2 + guests.length * 5) % SHIRTS.length], skin: pick(SKINS), hair: pick(HAIRS), pants: pick(PANTS), long: r() < 0.5, seed: r() * 10,
        mood: "listen", t: r() * 3, sip: 0, duck: 0, hide: 0, look: 0, nod: 0, phone: 0, talk: 0,
      });
    });
    for (let i = first; i < guests.length; i++) guests[i].mates = Array.from({ length: guests.length - first }, (_, j) => first + j).filter((j) => j !== i);
  }
  const w: Waiter = { leg: 0, wait: 1 + r() * 5, x: spot.x + ROUTE[0].u * side, z: spot.z, yaw: 0, ph: 0, go: 0, duck: 0, hide: 0, serve: 0, full: true };
  return { spot, side, guests, speaker: [0, 0], turn: [r() * 3, r() * 3], waiter: w, alarm: 0 };
}

const v = () => new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
const ease = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, k);
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function Terraces({ spots, level }: { spots: TerraceSpot[]; level: number }) {
  const menu = MENUS[level];
  const sets = useMemo(() => [0, 1, 2, 3].map((k) => furniture(level, k)), [level]);
  const board = useMemo(() => new THREE.MeshToonMaterial({ map: menuTexture(menu) }), [menu]);
  const terraces = useMemo(() => spots.map(makeTerrace), [spots]);
  const CAP = 64;
  const meshes = useMemo(() => {
    const geos = bodyParts(level);
    const out = {} as Record<PartName, { solid: THREE.InstancedMesh; ink: THREE.InstancedMesh; n: number }>;
    for (const k of PARTS) {
      const twice = k === "upper" || k === "fore" || k === "thigh" || k === "shin";
      const mk = (g: THREE.BufferGeometry, material: THREE.Material) => {
        const im = new THREE.InstancedMesh(g, material, twice ? CAP * 2 : CAP);
        im.frustumCulled = false;
        im.layers.set(NO_REFLECT);
        im.count = 0;
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        return im;
      };
      const solid = mk(geos[k].solid, mat), ink = mk(geos[k].ink, inkMat);
      ink.instanceMatrix = solid.instanceMatrix;
      solid.castShadow = !["phone", "drink", "apron", "tray"].includes(k);
      solid.setColorAt(0, new THREE.Color(W));
      out[k] = { solid, ink, n: 0 };
    }
    return out;
  }, [level]);
  useEffect(() => () => Object.values(meshes).forEach((m) => (m.solid.geometry.dispose(), m.ink.geometry.dispose(), m.solid.dispose(), m.ink.dispose())), [meshes]);
  useEffect(() => () => sets.forEach((s) => (s.solid.dispose(), s.ink.dispose())), [sets]);
  useEffect(() => () => (board.map?.dispose(), board.dispose()), [board]);
  useEffect(() => {
    umbrellaSpots.length = 0;
    for (const s of spots) for (const [u, z] of TABLES) umbrellaSpots.push({ x: s.x + u * Math.sign(s.x), z: s.z + z });
    return () => void (umbrellaSpots.length = 0);
  }, [spots]);

  const T = useMemo(() => ({ root: new THREE.Matrix4(), torso: new THREE.Matrix4(), m: new THREE.Matrix4(), o: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, "YXZ"), p: v(), s: new THREE.Vector3(1, 1, 1), c: new THREE.Color(), a: v(), d: v(), pole: v(), mid: v(), end: v(), tip: v(), hand: v() }), []);

  const put = (k: PartName, m: THREE.Matrix4, color = W) => {
    const im = meshes[k];
    if (im.n >= im.solid.instanceMatrix.count) return;
    im.solid.setMatrixAt(im.n, m);
    im.solid.setColorAt(im.n, T.c.set(color));
    im.n++;
  };
  // Hueso de `from` a `to`: la pieza cuelga hacia abajo desde su origen
  const bone = (k: PartName, from: THREE.Vector3, to: THREE.Vector3, color: string) => {
    T.d.subVectors(to, from).normalize();
    T.m.compose(from, T.q.setFromUnitVectors(DOWN, T.d), T.s.set(1, 1, 1));
    put(k, T.o.multiplyMatrices(T.root, T.m), color);
  };
  // Dos huesos con codo o rodilla hacia `pole`; deja en T.end hasta dónde llega
  const limb = (k1: PartName, k2: PartName, a: THREE.Vector3, target: V3, l1: number, l2: number, pole: V3, c1: string, c2: string) => {
    T.end.set(...target).sub(a);
    const dist = Math.max(0.08, Math.min(l1 + l2 - 0.002, T.end.length()));
    T.end.normalize();
    const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    T.pole.set(...pole).addScaledVector(T.end, -T.pole.dot(T.end)).normalize();
    T.mid.copy(a).addScaledVector(T.end, along).addScaledVector(T.pole, out);
    T.end.multiplyScalar(dist).add(a);
    bone(k1, a, T.mid, c1);
    bone(k2, T.mid, T.end, c2);
  };
  type Pose = { x: number; z: number; yaw: number; hip: V3; lean: number; twist: number; roll?: number; headP: number; headY: number; handL: V3; handR: V3; footL: V3; footR: V3 };
  const person = (p: Pose, c: { shirt: string; skin: string; hair: string; pants: string; long: boolean }) => {
    T.e.set(0, p.yaw, 0);
    T.root.compose(T.p.set(p.x, 0, p.z), T.q.setFromEuler(T.e), T.s.set(1, 1, 1));
    T.e.set(p.lean, p.twist, p.roll ?? 0);
    T.torso.compose(T.p.set(...p.hip), T.q.setFromEuler(T.e), T.s.set(1, 1, 1));
    put("torso", T.o.multiplyMatrices(T.root, T.torso), c.shirt);
    // Cabeza: compensa la inclinación del tronco
    T.e.set(p.headP - p.lean, p.headY - p.twist, 0);
    T.m.compose(T.p.set(0, 0.71, 0.015), T.q.setFromEuler(T.e), T.s.set(1, 1, 1));
    T.m.premultiply(T.torso);
    T.o.multiplyMatrices(T.root, T.m);
    put("face", T.o, c.skin);
    put(c.long ? "hairL" : "hairS", T.o, c.hair);
    for (const s of [1, -1]) {
      T.a.set(s * 0.235, 0.43, 0).applyMatrix4(T.torso);
      limb("upper", "fore", T.a, s > 0 ? p.handL : p.handR, UP, FORE, [s * 0.7, -1, -0.45], c.shirt, c.skin);
      if (s < 0) T.hand.copy(T.end);
      else T.tip.copy(T.end);
      T.a.set(s * 0.1, p.hip[1] + 0.02, p.hip[2]);
      limb("thigh", "shin", T.a, s > 0 ? p.footL : p.footR, TH, SH, [s * 0.12, 0.35, 1], c.pants, c.pants);
    }
  };
  // Objeto en la mano (T.hand = derecha, T.tip = izquierda), siempre derecho
  const held = (k: PartName, at: THREE.Vector3, dy: number, dz: number, rx = 0) => {
    T.e.set(rx, 0, 0);
    T.m.compose(T.p.set(at.x, at.y + dy, at.z + dz), T.q.setFromEuler(T.e), T.s.set(1, 1, 1));
    put(k, T.o.multiplyMatrices(T.root, T.m));
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05), time = state.clock.elapsedTime, pz = playerWorldPosition.z;
    const game = useArcadeGame.getState();
    for (const k of PARTS) meshes[k].n = 0;
    for (const tr of terraces) {
      const { spot, side, guests, waiter: w } = tr;
      if (spot.z < pz - 16 || spot.z > pz + AHEAD + 6) continue;
      // Tiros o explosiones cerca: todos abajo un rato
      let danger = false;
      for (const b of game.bullets) if (Math.abs(b.position.x - spot.x) < 5.5 && Math.abs(b.position.z - spot.z) < 7) { danger = true; break; }
      if (!danger) for (const g of game.grenades) if (g.exploding && Math.hypot(g.position.x - spot.x, g.position.z - spot.z) < 12) { danger = true; break; }
      if (danger) tr.alarm = 3.2;
      else tr.alarm = Math.max(0, tr.alarm - dt);
      const scared = tr.alarm > 0;

      // Turnos de palabra en cada mesa
      for (const t of [0, 1] as const) {
        tr.turn[t] -= dt;
        if (tr.turn[t] > 0) continue;
        tr.turn[t] = 2.6 + Math.random() * 3.4;
        const at = guests.map((g, i) => i).filter((i) => guests[i].table === t && guests[i].mood !== "phone");
        if (at.length) tr.speaker[t] = at[Math.floor(Math.random() * at.length)];
      }

      guests.forEach((g, i) => {
        // Unos tardan más que otros en agacharse y en volver a sentarse
        g.hide = scared ? Math.min(1, g.hide + dt / (0.05 + (g.seed % 1) * 0.3)) : Math.max(0, g.hide - dt / (0.4 + (g.seed % 1) * 1.8));
        g.duck = ease(g.duck, g.hide > (scared ? 0.9 : 0.05) ? 1 : 0, dt * (scared ? 11 : 3.5));
        g.t -= dt;
        if (g.t <= 0) {
          const r = Math.random();
          g.mood = r < 0.4 ? "drink" : r < 0.4 + (g.mates.length ? 0.14 : 0.45) ? "phone" : "listen";
          g.t = g.mood === "drink" ? 2.6 : g.mood === "phone" ? 5 + Math.random() * 4 : 2.5 + Math.random() * 4;
        }
        const speaking = tr.speaker[g.table] === i && g.mood === "listen" && g.mates.length > 0;
        // Beber: sube la taza, sorbo y abajo
        const u = g.mood === "drink" ? 1 - g.t / 2.6 : 0;
        const sip = u > 0 ? Math.max(0, Math.min(1, Math.min(u / 0.3, (1 - u) / 0.3))) : 0;
        g.sip = ease(g.sip, sip * sip * (3 - 2 * sip), dt * 12);
        g.phone = ease(g.phone, g.mood === "phone" ? 1 : 0, dt * 5);
        g.talk = ease(g.talk, speaking ? 1 : 0, dt * 5);
        // Mira a quien habla (o, si habla él, a sus compañeros)
        const other = speaking ? g.mates[Math.floor(time * 0.45 + g.seed) % g.mates.length] : tr.speaker[g.table];
        const o = other === i ? undefined : guests[other];
        const want = o && o.table === g.table && g.mood !== "phone" ? Math.max(-1.05, Math.min(1.05, angle(Math.atan2(o.x - g.x, o.z - g.z) - g.yaw))) : 0;
        g.look = ease(g.look, want, dt * 5);

        const br = Math.sin(time * 1.5 + g.seed) * 0.012;
        const d = g.duck, k = 1 - d;
        const tk = g.talk * k, ph = g.phone * k, sp = g.sip * k;
        const g1 = Math.sin(time * 5.3 + g.seed * 3), g2 = Math.sin(time * 3.9 + g.seed * 5);
        const laugh = tk * Math.max(0, Math.sin(time * 0.9 + g.seed)) * Math.sin(time * 15) * 0.015;
        const mix = (a: V3, b: V3, q: number): V3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
        // Mano izquierda: en la mesa, gesticulando o sujetando el móvil
        let hl: V3 = [0.2, 0.82, 0.38];
        hl = mix(hl, [0.27 + g2 * 0.05, 1.02 + g1 * 0.09, 0.36 + g2 * 0.04], tk);
        hl = mix(hl, [0.05, 0.98, 0.33], ph);
        // Mano derecha: la bebida, en la mesa o en los labios
        let hr: V3 = [-0.19, 0.85, 0.4];
        hr = mix(hr, [-0.27, 0.98 + g2 * 0.07, 0.36 + g1 * 0.04], tk * 0.5);
        hr = mix(hr, [-0.045, 1.2, 0.215], sp);
        hr = mix(hr, [-0.1, 0.83, 0.36], ph);
        // Agachado: del asiento al suelo, encogido contra la mesa y con las manos en la cabeza
        hl = mix(hl, [0.12, 0.5, 0.52], d);
        hr = mix(hr, [-0.12, 0.5, 0.52], d);
        const lean = (0.06 + ph * 0.1 + tk * 0.08 + br - sp * 0.12) * k + d * 1.25;
        person(
          {
            x: g.x, z: g.z, yaw: g.yaw + d * Math.sin(g.seed * 7) * 0.25,
            hip: [0, 0.56 * k + 0.27 * d + laugh + Math.sin(Math.PI * d) * 0.04, -d * 0.1],
            lean, twist: g.look * 0.22 * k, headP: (0.02 + ph * 0.5 - sp * 0.16 + (o ? Math.max(0, Math.sin(time * 2.7 + g.seed)) * 0.09 : 0)) * k + d * 1.3 + Math.sin(time * 9 + g.seed) * 0.03 * d,
            headY: g.look * (1 - ph) * k,
            handL: hl, handR: hr,
            footL: [0.13, 0.05, 0.4 * k + 0.2 * d], footR: [-0.12, 0.05, (0.34 + Math.sin(g.seed) * 0.08) * k + 0.05 * d],
          },
          g,
        );
        if (d < 0.35) {
          held("drink", T.hand, 0.045 * (1 - sp) + 0.01, 0.03, -sp * 0.7);
          if (ph > 0.4) held("phone", T.tip, 0.05, 0.02, -0.75);
        }
      });

      // Camarero
      const goal = ROUTE[w.leg];
      w.hide = scared ? 1 : Math.max(0, w.hide - dt * 0.8);
      w.duck = ease(w.duck, w.hide > 0 ? 1 : 0, dt * 8);
      const gx = spot.x + goal.u * side, gz = spot.z + goal.z;
      const dx = gx - w.x, dz = gz - w.z, left = Math.hypot(dx, dz);
      let moving = false;
      let serving = false;
      if (w.duck < 0.1) {
        if (left > 0.05) {
          const step = Math.min(left, 1.15 * dt);
          w.x += (dx / left) * step;
          w.z += (dz / left) * step;
          w.ph += step * 4.6;
          moving = true;
          w.yaw += angle(Math.atan2(dx, dz) - w.yaw) * Math.min(1, dt * 9);
        } else if (goal.stop && w.wait > 0) {
          w.wait -= dt;
          if (goal.table !== undefined) {
            serving = w.wait > 0.5 && w.wait < 1.9;
            const [tu, tz] = TABLES[goal.table];
            w.yaw += angle(Math.atan2(spot.x + tu * side - w.x, spot.z + tz - w.z) - w.yaw) * Math.min(1, dt * 8);
            if (goal.table === 1 && w.wait < 1.1) w.full = false;
          } else w.full = true;
        } else {
          w.leg = (w.leg + 1) % ROUTE.length;
          w.wait = (ROUTE[w.leg].stop ?? 0) * (0.8 + Math.random() * 0.5);
        }
      }
      w.go = ease(w.go, moving ? 1 : 0, dt * 8);
      w.serve = ease(w.serve, serving ? 1 : 0, dt * 5);
      // Dentro del local no se dibuja
      if (Math.abs(w.x) < X0 + 1.75) {
        const s = Math.sin(w.ph), c = Math.cos(w.ph), d = w.duck, k = 1 - d, m = w.go * k, sv = w.serve * k;
        const foot = (q: number, up: number, x: number): V3 => [x, 0.05 + Math.max(0, up) * 0.1 * m, q * 0.27 * m + d * (x > 0 ? 0.22 : -0.02)];
        person(
          {
            x: w.x, z: w.z, yaw: w.yaw,
            hip: [0, (0.9 + Math.abs(c) * 0.02 * m - sv * 0.05) * k + 0.3 * d, 0],
            lean: 0.03 + sv * 0.38 + d * 0.95, twist: -s * 0.1 * m, headP: 0.03 + sv * 0.35 + d * 0.95, headY: 0,
            handL: [0.32 * k + 0.13 * d, (1.36 - sv * 0.06) * k + 0.68 * d, 0.2 * k + 0.38 * d],
            handR: [-0.3 * (1 - sv) * k - 0.12 * sv - 0.13 * d, (0.85 + sv * 0.12) * k + 0.68 * d, (-s * 0.2 * m) * (1 - sv) + sv * 0.62 + d * 0.38],
            footL: foot(s, c, 0.1), footR: foot(-s, -c, -0.1),
          },
          { shirt: "#f4f4f0", skin: SKINS[spot.k % SKINS.length], hair: HAIRS[(spot.k + 3) % HAIRS.length], pants: "#262932", long: spot.k % 3 === 1 },
        );
        T.m.compose(T.p.set(0, (0.9 - sv * 0.05) * k + 0.3 * d, 0), T.q.identity(), T.s.set(1, 1, 1));
        if (d < 0.4) {
          put("apron", T.o.multiplyMatrices(T.root, T.m));
          held(w.full ? "trayFull" : "tray", T.tip, 0.075, 0.03);
          if (sv > 0.2) held("drink", T.hand, 0.02, 0.05);
        }
      }
    }
    for (const k of PARTS) {
      const im = meshes[k];
      im.solid.count = im.ink.count = im.n;
      im.solid.visible = im.ink.visible = im.n > 0;
      im.solid.instanceMatrix.needsUpdate = true;
      if (im.solid.instanceColor) im.solid.instanceColor.needsUpdate = true;
    }
  });

  return (
    <>
      {spots.map((s) => {
        const side = Math.sign(s.x), f = sets[s.k % 4];
        return (
          <group key={s.k} position={[s.x, 0, s.z]}>
            <mesh geometry={f.solid} material={furnitureMat} castShadow receiveShadow layers={NO_REFLECT} />
            <mesh geometry={f.ink} material={inkMat} layers={NO_REFLECT} />
            <group position={[BOARD[0] * side, 0, BOARD[2]]} rotation={[0, Math.PI + side * 0.45, 0]}>
              <mesh geometry={boardGeo} material={board} position={[0, 0.575, 0.153]} rotation={[-0.22, 0, 0]} layers={NO_REFLECT} />
            </group>
          </group>
        );
      })}
      {PARTS.map((k) => (
        <group key={k}>
          <primitive object={meshes[k].solid} />
          <primitive object={meshes[k].ink} />
        </group>
      ))}
    </>
  );
}
