import { BL, BR, BODY, BURST } from "./crabMorph";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { arrival } from "./arrival";
import { stopSceneSfx } from "@/lib/retroSfx";
import { scene } from "./introScene";

// Escena de Valencia: al llegar, un político se convierte en cangrejo, y de él salen de un salto
// muchos más que se reparten por la ciudad. Solo la primera vez, y se puede saltar.
export const CRAB_END = 11.6, GONE = 15.5; // fin de la escena y cuándo se han ido ya todos
export const crab = { t: 0, seen: false, on: false, skipped: false };

export function startCrabScene() {
  crab.t = 0;
  crab.seen = crab.on = true;
  crab.skipped = false;
  arrival.on = arrival.run = false;
  scene.soldier = true;
  useArcadeGame.getState().setPhase("cinema");
}
export function endCrabScene(skip = false) {
  const st = useArcadeGame.getState();
  crab.on = false;
  if (skip) {
    crab.skipped = true;
    stopSceneSfx();
  }
  if (st.phase === "cinema") st.setPhase("playing");
}

// ---- Los que salen: cada uno con su salto y su carrera ----
export const COPIES = 18;
const rnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
export const copies = Array.from({ length: COPIES }, (_, i) => {
  // Reparto en abanico por toda la calle; el último es él mismo
  const last = i === COPIES - 1, a = last ? 0.15 : i * 2.4 + rnd(i, 1) * 0.6, far = 5 + rnd(i, 2) * 9;
  const x = Math.max(-11.5, Math.min(11.5, Math.sin(a) * far)), z = Math.cos(a) * far * (Math.cos(a) < 0 ? 0.75 : 1.3);
  return {
    at: BURST + (last ? 1.25 : (i / (COPIES - 1)) * 1.1), fly: 0.75 + rnd(i, 3) * 0.35, high: 4 + rnd(i, 4) * 4, x, z,
    spin: rnd(i, 5) < 0.4 ? (rnd(i, 6) < 0.5 ? -1 : 1) : 0, // algunos dan una voltereta en el aire
    dir: z < -3 ? -1 : 1, drift: (rnd(i, 7) - 0.5) * 3.5, speed: 13 + rnd(i, 8) * 6, side: rnd(i, 9) < 0.5 ? -1 : 1, size: last ? 1 : 0.72 + rnd(i, 10) * 0.25, ph: rnd(i, 11) * 6.28, last,
  };
});

// ---- Humo y jirones de tela ---- (x, y, z en metros del político, sin escalar)
export const BANGS = [
  { t: BL, x: 0.3, y: 1.05, z: 0.5, puffs: 6, rags: 9, power: 0.5 },
  { t: BR, x: -0.3, y: 1.05, z: 0.5, puffs: 6, rags: 9, power: 0.5 },
  { t: BODY, x: 0, y: 0.45, z: 0.1, puffs: 16, rags: 20, power: 1.4 },
  { t: BURST, x: 0, y: 0.9, z: 0, puffs: 18, rags: 0, power: 1.7 },
  { t: BURST + 1.25, x: 0, y: 0.5, z: 0, puffs: 12, rags: 0, power: 1.4 },
];
const bits = (key: "puffs" | "rags", k: number) =>
  BANGS.flatMap((b, j) => Array.from({ length: b[key] }, (_, i) => {
    const n = i + j * 40 + k, a = rnd(n, 1) * 6.28, up = rnd(n, 2) * 1.1 - 0.15;
    return { t: b.t, x: b.x, y: b.y, z: b.z, vx: Math.cos(a) * b.power * (0.4 + rnd(n, 3) * 0.6), vy: up * b.power, vz: Math.sin(a) * b.power * (0.4 + rnd(n, 4) * 0.6), size: (0.6 + rnd(n, 5) * 0.8) * (b.power < 1 ? 0.6 : 1), r: rnd(n, 6) * 6.28, spin: (rnd(n, 7) - 0.5) * 22, white: rnd(n, 8) < 0.2 };
  }));
export const puffs = bits("puffs", 0), rags = bits("rags", 500);
export const shakeAt = (t: number) => {
  let s = 0;
  for (const b of BANGS) if (t > b.t && t < b.t + 0.45) s += (1 - (t - b.t) / 0.45) * 0.14 * b.power;
  if (t > 5.95 && t < 6.9) s += 0.05; // el rugido
  return Math.sin(t * 75) * s;
};

// ---- Sonidos ---- elegidos de oído: [segundo, sonido, volumen, tono, lado]
export const SOUNDS: [number, string, number, number, number][] = [
  [BL - 0.65, "latidos", 0.5, 1, 0.2],
  [BL, "pinza", 0.7, 1, 0.2],
  [BR - 0.62, "latidos", 0.5, 1.12, -0.2],
  [BR, "pinza", 0.7, 0.92, -0.2],
  [BODY, "caparazon", 0.8, 1, 0],
  [5.92, "rugido", 0.8, 1, 0],
  [6.85, "hincha", 0.5, 1, 0],
  ...copies.map((c, i): [number, string, number, number, number] => (c.last ? [c.at, "salto", 0.6, 0.75, 0] : [c.at, "salto", 0.26, 0.8 + ((i * 7) % 10) / 18, -c.x / 14])),
  [8.8, "patas", 0.35, 1, 0],
];
