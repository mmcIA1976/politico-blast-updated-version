import { cityTheme } from "./cityThemes";

// Minifases en vehículo entre ciudades. Al final de cada nivel de calle (1 a 6) un
// bloqueo corta la calle y hay que subir al vehículo para escapar a la siguiente ciudad.
export type Vehicle = "moto" | "patin" | "coche" | "heli";

export const LEVEL_LENGTH = 59;
export const RIDE_SECONDS = 30;
export const RIDE_SPEED = 18; // unidades por segundo
export const RIDE_LENGTH = RIDE_SECONDS * RIDE_SPEED;
export const ROAD_HALF = 8.6; // mitad del ancho del asfalto
export const BIKE_LIMIT = 7.4; // hasta dónde puede ir la moto de lado
export const RAIL_X = 9.4; // quitamiedos
export const PUNK_X = 10.6; // los punkis se asoman tras el quitamiedos

// police: patrullas de policía al otro lado de cada río, disparando desde los coches
// spikes: policías en los arcenes que tiran cadenas de pinchos (hay que saltarlas)
// chase: patrullas que te adelantan, se ponen delante y disparan hacia atrás (5 impactos)
export const RIDES: Record<number, { vehicle: Vehicle; seed: number; police?: boolean; spikes?: boolean; chase?: boolean; lengthMul?: number }> = {
  1: { vehicle: "moto", seed: 11, police: true },
  2: { vehicle: "patin", seed: 23, spikes: true },
  3: { vehicle: "coche", seed: 37, chase: true },
  4: { vehicle: "heli", seed: 41, lengthMul: 1.3 },
  5: { vehicle: "moto", seed: 59 },
  6: { vehicle: "moto", seed: 67 },
};

export const hasRide = (level: number) => !!RIDES[level];
// Longitud de cada transición (la del helicóptero es un 30 % más larga)
export const rideLength = (from: number) => Math.round(RIDE_LENGTH * (RIDES[from]?.lengthMul ?? 1));

// Recorrido a pie de cada ciudad hasta la moto: el triple de 77 (el nivel original de 59
// más un 30 %). Después quedan BIKE_GAP metros de carrerilla hasta la barricada. Cada ciudad
// empieza donde siempre; al terminar, la moto te deja en la siguiente.
export const LONG_LEVEL = Math.round(LEVEL_LENGTH * 1.3) * 3; // 231
export const BIKE_GAP = 24;
export const levelLength = (level: number) => (hasRide(level) ? LONG_LEVEL : LEVEL_LENGTH);
export const levelStart = (level: number) => LEVEL_LENGTH * (level - 1);
export const parkedBike = (level: number) => ({ x: 0, z: levelStart(level) + levelLength(level) });
export const blockadeZ = (level: number) => parkedBike(level).z + BIKE_GAP;
export const LAUNCH_RAMP = { w: 4.6, l: 3.6, h: 1.4, back: 7.5 }; // back: distancia a la barricada

export function rideNames(from: number) {
  const a = cityTheme(from);
  const b = cityTheme(from + 1);
  const short = (n?: string) => (n ?? "").replace("Santiago de Compostela", "Santiago");
  const to = b?.bullring ? "Plaza de toros" : short(b?.name);
  return { from: short(a?.name), to };
}

// Recorrido: lista de obstáculos fija para cada tramo (al chocar se repite igual)
export type RideEvent =
  | { kind: "barricade"; z: number; gaps: { x: number; w: number }[] }
  | { kind: "barrels"; z: number; xs: number[] }
  | { kind: "punks"; z: number; sides: (-1 | 1)[] }
  | { kind: "jump"; z: number; x: number } // rampa en x; después, el puente roto
  | { kind: "spikes"; z: number; side: -1 | 1; full: boolean } // policía que tira una cadena de pinchos
  | { kind: "tank"; z: number; x: number } // tanque en la calzada (helicóptero)
  | { kind: "sam"; z: number; side: -1 | 1 } // batería lanzamisiles en el arcén
  | { kind: "bridge"; z: number }; // puente por encima: hay que pasar por debajo en vuelo raso

// Recorrido del helicóptero: sin barricadas ni ríos; tanques, baterías y puentes
export function buildHeliCourse(seed: number, length: number): RideEvent[] {
  let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const pick = (a: number, b: number) => a + rnd() * (b - a);
  const out: RideEvent[] = [];
  // Cada tramo: un puente cada cierto tiempo y, entre medias, tanques y baterías mezclados
  const pattern = ["tank", "sam2", "tank2", "bridge", "sam", "tank3", "sam2", "bridge", "tank2", "sam", "tank", "bridge"] as const;
  let z = 50;
  let k = 0;
  while (z < length - 40) {
    const kind = pattern[k++ % pattern.length];
    if (kind === "tank") out.push({ kind: "tank", z, x: pick(-5, 5) });
    else if (kind === "tank2") {
      out.push({ kind: "tank", z, x: pick(-6, -2.5) });
      out.push({ kind: "tank", z: z + 5, x: pick(2.5, 6) });
    } else if (kind === "tank3") {
      out.push({ kind: "tank", z, x: pick(-6, -3.5) });
      out.push({ kind: "tank", z: z + 3, x: pick(-1, 1) });
      out.push({ kind: "tank", z: z + 6, x: pick(3.5, 6) });
    } else if (kind === "sam") out.push({ kind: "sam", z, side: rnd() < 0.5 ? -1 : 1 });
    else if (kind === "sam2") {
      out.push({ kind: "sam", z, side: -1 });
      out.push({ kind: "sam", z: z + 7, side: 1 });
    } else out.push({ kind: "bridge", z });
    z += kind === "bridge" ? pick(16, 20) : pick(17, 22);
  }
  return out;
}

export const RAMP_W = 4.6;
export const RAMP_L = 3.2;
export const GAP_START = 4.2; // desde el inicio de la rampa
export const GAP_END = 13.5;

// wide: huecos de las barricadas más anchos (para el coche, que es más ancho que la moto)
export function buildCourse(seed: number, spikes = false, wide = false): RideEvent[] {
  let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const pick = (a: number, b: number) => a + rnd() * (b - a);
  const lane = () => pick(-BIKE_LIMIT + 1.2, BIKE_LIMIT - 1.2);
  const plan: RideEvent["kind"][] = [
    "barrels", "punks", "barricade", "barrels", "jump", "punks", "barricade", "barrels",
    "punks", "jump", "barricade", "punks", "barrels", "barricade", "jump", "punks", "barrels", "barricade", "punks",
  ];
  const out: RideEvent[] = [];
  let z = 55;
  let sp = 0;
  const end = RIDE_LENGTH - 45;
  for (const k0 of plan) {
    if (z > end) break;
    // Con policías de pinchos: uno de cada dos grupos de punkis y de bidones pasan a ser policías
    let kind: RideEvent["kind"] = k0;
    if (spikes && (k0 === "punks" || k0 === "barrels") && sp++ % 2 === 1) kind = "spikes";
    if (kind === "spikes") {
      out.push({ kind, z, side: rnd() < 0.5 ? -1 : 1, full: rnd() < 0.6 });
      z += pick(18, 22);
    } else if (kind === "barrels") {
      const n = 2 + Math.floor(rnd() * 2);
      const xs: number[] = [];
      for (let i = 0; i < n; i++) xs.push(lane());
      out.push({ kind, z, xs });
      z += pick(17, 22);
    } else if (kind === "punks") {
      const sides: (-1 | 1)[] = rnd() < 0.5 ? [-1, 1] : [rnd() < 0.5 ? -1 : 1];
      out.push({ kind, z, sides });
      z += pick(16, 20);
    } else if (kind === "barricade") {
      const two = rnd() < 0.35;
      const gaps = two
        ? wide
          ? [{ x: pick(-4.6, -3.4), w: 5.4 }, { x: pick(3.4, 4.6), w: 5.4 }]
          : [{ x: pick(-5.5, -2.5), w: 3.6 }, { x: pick(2.5, 5.5), w: 3.6 }]
        : wide
          ? [{ x: pick(-BIKE_LIMIT + 3.4, BIKE_LIMIT - 3.4), w: 6.6 }]
          : [{ x: lane(), w: 4 }];
      out.push({ kind, z, gaps });
      z += pick(20, 25);
    } else {
      out.push({ kind: "jump", z, x: pick(-4.5, 4.5) });
      z += GAP_END + pick(18, 22);
    }
  }
  return out;
}

// Puesto de policía al otro lado de un río: dos coches cruzados a los lados y cuatro
// agentes (dos por coche). El centro queda libre para pasar.
export const POLICE_AFTER_GAP = 13; // metros después de la orilla de llegada
export const COP_SHOT_SPEED = 15;
