import { Color, Vector3 } from "three";
import { useArcadeGame, type Enemy } from "@/lib/stores/useArcadeGame";
import { stopSceneSfx } from "@/lib/retroSfx";

// Estado compartido de la plaza de toros (nivel 7): el ánimo del público, la furia del jefe, los
// focos y la escena de entrada. Lo escribe PlazaStage y lo leen el público, las luces y la cámara.
export const PLAZA_LEVEL = 7;
export const CZ = 59 * 6 + 25, RING = 34; // centro y radio del ruedo
export const ROWS = 10;
export const rowR = (i: number) => RING + 2.55 + i * 1.5, rowY = (i: number) => 2.45 + i * 0.85;
export const GATE = { half: 3.2, h: 6.3 }; // puerta de toriles, al fondo, bajo el palco

// Escaleras y vomitorios de los tendidos, en ángulo (x = cos, z = sen; la puerta, en 90°), y galería de arcos
export const AISLE_W = 1.6;
export const AISLES = Array.from({ length: 14 }, (_, k) => Math.PI / 2 + ((k + 0.5) / 14) * Math.PI * 2);
export const VOMS = Array.from({ length: 13 }, (_, k) => Math.PI / 2 + ((k + 1) / 14) * Math.PI * 2).filter((_, k) => k % 2 === 1 && k !== 6);
export const GALLERY = { n: 60, r: RING + 17.4, y: 10.35, h: 5.1, w: ((RING + 17.4) * Math.PI * 2) / 60 };
// ¿Cae ahí una escalera o una boca? (a: ángulo; r: radio; fila)
const off = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
export const taken = (a: number, r: number, row: number) => AISLES.some((q) => off(a, q) * r < AISLE_W / 2 + 0.45) || (row >= 3 && row <= 7 && VOMS.some((q) => off(a, q) * r < 2.3));

// Luz de la plaza. key y fill: los focos de dos torres (hacia dónde están); flood: lo encendidos que están;
// fire: el resplandor de cohetes y explosiones, con su color y la dirección de la que viene
const from = (a: number, up: number) => new Vector3(Math.sin(a), up, Math.cos(a)).normalize();
export const glare = { key: from(2.35, 1), fill: from(-0.6, 0.75), flood: 1, fire: new Color(0, 0, 0), dir: new Vector3(0, 1, 0) };
// Fogonazo suelto (una explosión): ilumina desde ahí y se apaga solo
export function flash(color: string, k: number, dx: number, dy: number, dz: number) {
  glare.fire.set(color).multiplyScalar(k);
  glare.dir.set(dx, dy, dz).normalize();
}

// Caras: 0 normal · 1 contento · 2 asustado · 3 abucheo · 4 alucinado
export type Mood = { jump: number; arms: number; boo: number; scare: number; face: number; faceWas: number; faceAt: number; until: number };
const mood = (): Mood => ({ jump: 0, arms: 0, boo: 0, scare: 0, face: 0, faceWas: 0, faceAt: -9, until: 0 });
// Sol (izquierda de la pantalla) va contigo; sombra, con el jefe
export const plaza = {
  t: 0, friend: mood(), foe: mood(), rage: 0, night: 1,
  wave: -9, // cuándo empezó la última ola
  boss: { x: 0, y: 0, z: CZ + 12, on: false }, party: -99, gate: 0, smoke: 0, shake: 0,
};
export type Feel = "cheer" | "boo" | "scare" | "wow" | "calm";
const SET: Record<Feel, Partial<Mood>> = {
  cheer: { jump: 1, arms: 1, boo: 0, scare: 0, face: 1 },
  boo: { jump: 0.12, arms: 0.45, boo: 1, scare: 0, face: 3 },
  scare: { jump: 0, arms: 0.62, boo: 0, scare: 1, face: 2 },
  wow: { jump: 0.1, arms: 0.2, boo: 0, scare: 0.25, face: 4 },
  calm: { jump: 0.05, arms: 0.08, boo: 0, scare: 0, face: 0 },
};
export function feel(who: "friend" | "foe", f: Feel, secs: number) {
  const m = plaza[who], face = SET[f].face!;
  if (face !== m.face) {
    m.faceWas = m.face;
    m.face = face;
    m.faceAt = plaza.t;
  }
  goal[who] = SET[f];
  m.until = plaza.t + secs;
}
const goal = { friend: SET.calm, foe: SET.calm };
export function stepMood(dt: number) {
  for (const who of ["friend", "foe"] as const) {
    const m = plaza[who], g = goal[who];
    if (g !== SET.calm && plaza.t > m.until) feel(who, "calm", 0);
    for (const k of ["jump", "arms", "boo", "scare"] as const) m[k] += (goal[who][k]! - m[k]) * Math.min(1, dt * (goal[who][k]! > m[k] ? 7 : 2.2));
  }
}
export function resetPlaza() {
  Object.assign(plaza, { rage: 0, wave: -9, party: -99, gate: 0, smoke: 0, shake: 0 });
  Object.assign(plaza.friend, mood());
  Object.assign(plaza.foe, mood());
  goal.friend = goal.foe = SET.calm;
  glare.flood = 1;
  glare.fire.set(0, 0, 0);
}

// ---- Escena de entrada ---- segundos en que pasa cada cosa
export const S7 = { horns: 3.5, open: 5.5, out: 6.3, stop: 8.4, roar: 9.5, back: 11.1, end: 12.8 };
export const show = { t: 0, on: false, seen: false, music: false, spoke: false };
export const isBoss = (e: Enemy) => e.type === "boss" && !e.dying;
export function startShow() {
  Object.assign(show, { t: 0, on: true, seen: true, music: false, spoke: false });
  useArcadeGame.getState().setPhase("cinema");
}
export function endShow(skip = false) {
  const st = useArcadeGame.getState();
  show.on = false;
  if (skip) {
    show.t = S7.end;
    stopSceneSfx();
  }
  if (st.phase === "cinema") st.setPhase("playing");
}
