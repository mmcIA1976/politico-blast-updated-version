import * as THREE from "three";
import { cityTheme, monumentZone } from "./cityThemes";

// Las farolas que alumbran al soldado. No son focos de la escena (serían decenas): cada farola se apunta aquí y
// se eligen las cuatro que más le llegan. El shader del soldado hace el resto
export type LampSpot = { x: number; y: number; z: number; on: boolean };
const spots = new Set<LampSpot>();
export function addLamp(x: number, y: number, z: number, on = true) {
  const l: LampSpot = { x, y, z, on };
  spots.add(l);
  return l;
}
export const keepLamp = (l: LampSpot) => void spots.add(l);
export const removeLamp = (l: LampSpot) => void spots.delete(l);

const N = 4, REACH = 20, SEG = 30;
export const uLampAt = { value: Array.from({ length: N }, () => new THREE.Vector4()) }; // dónde está y con qué fuerza llega
export const uLampColor = { value: Array.from({ length: N }, () => new THREE.Color()) };
// Cuánto se nota según la luz que ya haya: de noche, del todo; a pleno sol, nada
const POWER: Record<number, number> = { 1: 0.5, 3: 0.6, 4: 0.4, 5: 1.5, 6: 0.9 };
const WARM = new THREE.Color(1, 0.6, 0.26), FERIA = new THREE.Color(1, 0.5, 0.3);

const best = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, w: 0, c: WARM }));
function offer(x: number, y: number, z: number, w: number, c: THREE.Color) {
  for (let i = 0; i < N; i++) if (w > best[i].w) {
    const last = best.pop()!;
    Object.assign(last, { x, y, z, w, c });
    best.splice(i, 0, last);
    return;
  }
}
export function pickLamps(level: number, p: { x: number; z: number }, on: boolean) {
  for (const b of best) b.w = 0;
  const power = on ? POWER[level] ?? 0 : 0;
  if (power) {
    const near = (x: number, y: number, z: number, reach: number, k: number, c: THREE.Color) => {
      const d = Math.hypot(x - p.x, y - 1.6, z - p.z);
      if (d < reach) offer(x, y, z, power * k * Math.pow(1 - d / reach, 2), c);
    };
    spots.forEach((l) => l.on && near(l.x, l.y, l.z, REACH, 1.9, WARM));
    const theme = cityTheme(level), zone = monumentZone(level), k = Math.floor(p.z / SEG);
    for (let s = k - 1; s <= k + 1; s++) {
      const plaza = !!zone && Math.floor(zone.z / SEG) === s;
      // Guirnalda de farolillos de la Feria: cruza la calle entera, así que siempre alumbra desde encima
      if (theme?.feria && !plaza) near(p.x * 0.8, 6.3 - Math.cos((p.x / 39) * Math.PI) * 1.2, s * SEG + 12, 13, 1.7, FERIA);
      // Farolas del jardín del Turia
      if (theme?.park?.turia && !plaza) for (const z of [5, 15, 25]) for (const x of [-13.7, 13.7]) near(x, 3.4, s * SEG + z, REACH, 1.9, WARM);
    }
  }
  best.forEach((b, i) => (uLampAt.value[i].set(b.x, b.y, b.z, b.w), uLampColor.value[i].copy(b.c)));
}
