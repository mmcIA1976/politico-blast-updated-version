import type { Obstacle } from "@/lib/stores/useArcadeGame";

const KERB = 12; // el bordillo está en 13,25 y el pulpo ocupa algo más de un metro a cada lado
const BODY = 1.3;
const RAMP = 5; // metros antes del coche en los que empieza a abrirse

// Balanceo de cada forma de moverse (metros a cada lado de su línea)
const AMP: Record<string, number> = { zigzag: 6, circular: 4, formation: 2, straight: 0 };

// Desplaza la línea por la que va el enemigo para que quepa entre los bordillos y los coches
// aparcados. Se mueve la línea entera, no se recorta: así no se queda pegado a una pared
export function roadX(pattern: string, line: number, x: number, z: number, obstacles: Obstacle[]) {
  let lo = -KERB, hi = KERB;
  for (const o of obstacles) {
    const ox = Math.abs(o.position.x);
    if (ox < 9 || ox - o.size.x / 2 > 13.2) continue; // solo lo que está en la calzada, junto al bordillo
    const gap = Math.abs(z - o.position.z) - o.size.z / 2 - BODY;
    if (gap >= RAMP) continue;
    const t = Math.min(1, 1 - gap / RAMP);
    const k = t * t * (3 - 2 * t);
    const free = KERB + (ox - o.size.x / 2 - BODY - KERB) * k;
    if (o.position.x > 0) hi = Math.min(hi, free);
    else lo = Math.max(lo, -free);
  }
  const amp = AMP[pattern] ?? 0;
  const sway = pattern === "straight" ? 0 : x - line;
  return Math.max(lo + amp, Math.min(hi - amp, line)) + sway;
}
