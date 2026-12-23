import { movingSolids } from "./solidMap";

const KERB = 12; // el bordillo está en 13,25 y el pulpo ocupa algo más de un metro a cada lado
const BODY = 1.3;
const RAMP = 5; // metros antes del coche en los que empieza a abrirse (más si hay que abrirse mucho)
type Box = { position: { x: number; z: number }; size: { x: number; z: number } };

// Balanceo de cada forma de moverse (metros a cada lado de su línea)
const AMP: Record<string, number> = { zigzag: 6, circular: 4, formation: 2, straight: 0 };

// Desplaza la línea por la que va el enemigo para que quepa entre los bordillos y los coches
// aparcados. Se mueve la línea entera, no se recorta: así no se queda pegado a una pared
export function roadX(pattern: string, line: number, x: number, z: number, obstacles: Box[]) {
  let lo = -KERB, hi = KERB;
  const dodge = (o: Box) => {
    const ox = Math.abs(o.position.x);
    if (ox < 9 || ox - o.size.x / 2 > 13.2) return; // solo lo que está en la calzada, junto al bordillo
    const gap = Math.abs(z - o.position.z) - o.size.z / 2 - BODY;
    const wide = KERB + BODY - (ox - o.size.x / 2); // cuánto hay que apartarse
    const ramp = Math.max(RAMP, wide * 2.2);
    if (wide <= 0 || gap >= ramp) return;
    const t = Math.min(1, 1 - gap / ramp);
    const k = t * t * (3 - 2 * t);
    const free = KERB + (ox - o.size.x / 2 - BODY - KERB) * k;
    if (o.position.x > 0) hi = Math.min(hi, free);
    else lo = Math.max(lo, -free);
  };
  obstacles.forEach(dodge);
  movingSolids.forEach((list) => list.forEach(dodge)); // puestos y corrillos del paseo
  const amp = AMP[pattern] ?? 0;
  const sway = pattern === "straight" ? 0 : x - line;
  return Math.max(lo + amp, Math.min(hi - amp, line)) + sway;
}
