import { cityTheme } from "./cityThemes";

// Minifases en vehículo entre ciudades. Al final de cada nivel de calle (1 a 6) un
// bloqueo corta la calle y hay que subir al vehículo para escapar a la siguiente ciudad.
export type Vehicle = "moto" | "patin" | "coche" | "heli" | "avion";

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
// chopper: en el tramo final (lo que alarga lengthMul) no hay obstáculos y sale el helicóptero de la policía
// pack: al 30 % del recorrido te alcanza una banda de patinadores que va a empujones (packMoves.ts)
// chase: patrullas que te adelantan, se ponen delante y disparan hacia atrás (5 impactos)
export const RIDES: Record<number, { vehicle: Vehicle; seed: number; police?: boolean; spikes?: boolean; chase?: boolean; lengthMul?: number; chopper?: boolean; pack?: boolean }> = {
  1: { vehicle: "moto", seed: 11, police: true, chopper: true, lengthMul: 1.5 },
  2: { vehicle: "patin", seed: 23, spikes: true, pack: true, lengthMul: 1.3 },
  3: { vehicle: "coche", seed: 37, chase: true, lengthMul: 1.69 },
  4: { vehicle: "heli", seed: 41, lengthMul: 1.3 },
  5: { vehicle: "avion", seed: 59, lengthMul: 1.56 }, // un 20 % más larga que la del helicóptero
  6: { vehicle: "moto", seed: 67 },
};

export const hasRide = (level: number) => !!RIDES[level];
// Longitud de cada transición (la del helicóptero es un 30 % más larga)
export const rideLength = (from: number) => Math.round(RIDE_LENGTH * (RIDES[from]?.lengthMul ?? 1));

// Hasta dónde llegan los obstáculos: con helicóptero al final, el tramo añadido queda libre para el combate
export const courseLength = (from: number) => (RIDES[from]?.chopper ? RIDE_LENGTH : rideLength(from));

// Recorrido a pie de cada ciudad hasta la moto: el triple de 77 (el nivel original de 59
// más un 30 %). Después quedan BIKE_GAP metros de carrerilla hasta la barricada. Cada ciudad
// empieza donde siempre; al terminar, la moto te deja en la siguiente.
export const LONG_LEVEL = Math.round(LEVEL_LENGTH * 1.3) * 3; // 231
export const BIKE_GAP = 24;
export const levelLength = (level: number) => (hasRide(level) ? LONG_LEVEL : LEVEL_LENGTH);
export const levelStart = (level: number) => LEVEL_LENGTH * (level - 1);
// Entrada a la ciudad: al llegar de una transición (niveles 2 a 6) hay unos metros extra por delante
// del nivel, sin enemigos ni tráfico, para ver la calle antes de llegar al monumento. El resto del
// nivel sigue donde estaba.
export const ENTRY = 40;
const hasEntry = (level: number) => level > 1 && hasRide(level);
export const entryZ = (level: number) => levelStart(level) + 2 - (hasEntry(level) ? ENTRY : 0);
export const inEntry = (level: number, z: number) => hasEntry(level) && z < entryZ(level) + ENTRY;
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
  | { kind: "tank"; z: number; x: number; hp?: number } // tanque en la calzada (helicóptero y avión)
  | { kind: "sam"; z: number; x: number } // batería lanzamisiles (en cualquier punto del ancho)
  | { kind: "bridge"; z: number } // puente por encima: hay que pasar por debajo en vuelo raso
  | { kind: "pwave"; z: number; pattern: "dive" | "behind" | "arc" | "loop" | "stalker" | "scissor" | "bomber"; x: number } // avión enemigo con su maniobra
  | { kind: "eheli"; z: number; x: number } // helicóptero enemigo
  | { kind: "mkit"; z: number; x: number }; // caja de tres misiles (avión)

// Recorrido del helicóptero: sin barricadas ni ríos; tanques, baterías y puentes
// Helicóptero: puede moverse por todo el ancho; antes de cada puente unas montañas
// estrechan el paso hasta la carretera para obligar a pasar por debajo
export const HELI_LIMIT = 18;
// Avión: vista cenital; se mueve por toda la pantalla
export const PLANE_LIMIT = 17;
export const PLANE_Y = 6;
export const PLANE_OZ: [number, number] = [-8, 9]; // cuánto puede ir por detrás/delante del centro de la vista
export const HELI_NARROW = 7.6;
const FUNNEL_IN = 30; // empieza a estrecharse
const NARROW_IN = 17; // ya sólo queda la carretera
const NARROW_OUT = 5;
const FUNNEL_OUT = 13;
export function heliCorridor(z: number, bridges: number[]) {
  let w = HELI_LIMIT;
  for (const bz of bridges) {
    const d = z - bz;
    let c = HELI_LIMIT;
    if (d > -FUNNEL_IN && d < -NARROW_IN) c = HELI_LIMIT + (HELI_NARROW - HELI_LIMIT) * ((d + FUNNEL_IN) / (FUNNEL_IN - NARROW_IN));
    else if (d >= -NARROW_IN && d <= NARROW_OUT) c = HELI_NARROW;
    else if (d > NARROW_OUT && d < FUNNEL_OUT) c = HELI_NARROW + (HELI_LIMIT - HELI_NARROW) * ((d - NARROW_OUT) / (FUNNEL_OUT - NARROW_OUT));
    w = Math.min(w, c);
  }
  return w;
}
export const HELI_MOUNTAIN_SPAN = [-FUNNEL_IN - 4, FUNNEL_OUT + 4] as const;

export function buildHeliCourse(seed: number, length: number): RideEvent[] {
  let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const pick = (a: number, b: number) => a + rnd() * (b - a);
  // Primero los puentes, repartidos; luego los enemigos por todo el ancho libre
  const bridges: number[] = [];
  for (let z = 120; z < length - 50; z += pick(120, 150)) bridges.push(Math.round(z));
  const out: RideEvent[] = bridges.map((z) => ({ kind: "bridge" as const, z }));
  const xAt = (z: number, pad: number) => {
    const w = heliCorridor(z, bridges) - pad;
    return pick(-w, w);
  };
  const pattern = ["tank", "sam", "tank2", "sam", "tank", "tank", "sam2", "tank2"] as const;
  let z = 45;
  let k = 0;
  while (z < length - 40) {
    const kind = pattern[k++ % pattern.length];
    if (kind === "tank") out.push({ kind: "tank", z, x: xAt(z, 1.6) });
    else if (kind === "tank2") {
      const x = xAt(z, 1.6);
      out.push({ kind: "tank", z, x });
      let x2 = xAt(z + 5, 1.6);
      if (Math.abs(x2 - x) < 4) x2 = x > 0 ? x - 5 : x + 5;
      out.push({ kind: "tank", z: z + 5, x: x2 });
    } else if (kind === "sam") out.push({ kind: "sam", z, x: xAt(z, 2) });
    else {
      const w = heliCorridor(z, bridges) - 2;
      out.push({ kind: "sam", z, x: -pick(w * 0.4, w) });
      out.push({ kind: "sam", z: z + 6, x: pick(w * 0.4, w) });
    }
    z += pick(22, 28);
  }
  // Nada justo detrás de un puente: el tablero taparía al enemigo y sus disparos
  return out.filter((e) => e.kind === "bridge" || !bridges.some((bz) => e.z > bz - 4 && e.z < bz + 42));
}

export const RAMP_W = 4.6;
export const RAMP_L = 3.2;
export const GAP_START = 4.2; // desde el inicio de la rampa
export const GAP_END = 13.5;

// wide: huecos de las barricadas más anchos (para el coche, que es más ancho que la moto)
// spread: separa más los obstáculos (la transición en coche es más larga y con más hueco
// entre puentes y barricadas para la persecución)
// free: metros libres mínimos entre una barricada o rampa y la siguiente, para que una
// patrulla tenga sitio de adelantarte (transición en coche). Ese hueco se llena con bidones y
// punkis, y el reparto se repite hasta completar el recorrido.
export function buildCourse(seed: number, spikes = false, wide = false, length = RIDE_LENGTH, spread = 1, free = 0): RideEvent[] {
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
  const end = length - 45;
  let lastBlock = -1e9; // fin de la última barricada o rampa
  let filler = 0;
  for (let i = 0; free || i < plan.length; ) {
    if (z > end) break;
    let k0 = plan[i % plan.length];
    // Antes de un río hacen falta 30 m más: la patrulla tiene que ir ya por delante para saltarlo
    const room = lastBlock + free + (k0 === "jump" ? 30 : 0);
    if (free && (k0 === "barricade" || k0 === "jump") && z < room) {
      if (room - z > 16) k0 = filler++ % 2 ? "punks" : "barrels"; // aún falta: relleno
      else {
        z = room;
        i++;
      }
    } else i++;
    if (z > end) break;
    // Con policías de pinchos: uno de cada dos grupos de punkis y de bidones pasan a ser policías
    let kind: RideEvent["kind"] = k0;
    if (spikes && (k0 === "punks" || k0 === "barrels") && sp++ % 2 === 1) kind = "spikes";
    if (kind === "spikes") {
      out.push({ kind, z, side: rnd() < 0.5 ? -1 : 1, full: rnd() < 0.6 });
      z += pick(18, 22) * spread;
    } else if (kind === "barrels") {
      const n = 2 + Math.floor(rnd() * 2);
      const xs: number[] = [];
      for (let i = 0; i < n; i++) xs.push(lane());
      out.push({ kind, z, xs });
      z += pick(17, 22) * spread;
    } else if (kind === "punks") {
      const sides: (-1 | 1)[] = rnd() < 0.5 ? [-1, 1] : [rnd() < 0.5 ? -1 : 1];
      out.push({ kind, z, sides });
      z += pick(16, 20) * spread;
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
      lastBlock = z;
      z += pick(20, 25) * spread;
    } else {
      out.push({ kind: "jump", z, x: pick(-4.5, 4.5) });
      lastBlock = z + GAP_END;
      z += GAP_END + pick(18, 22) * spread;
    }
  }
  return out;
}

// Patín: el primer 30 % es el de siempre; luego un respiro para la escena de cómic y, hasta el final,
// barricadas cada poco con el paso ancho (caben dos), bidones entre medias y dos ríos. Sin pinchos ni punkis
export const PACK_AT = 0.3;
export function buildPackCourse(seed: number, length: number): RideEvent[] {
  const start = length * PACK_AT;
  const out = buildCourse(seed, true, false, RIDE_LENGTH).filter((e) => e.z < start - (e.kind === "jump" ? 28 : 8));
  let r = seed * 6271 + 911;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const pick = (a: number, b: number) => a + rnd() * (b - a);
  const plan = ["wall", "barrels", "wall", "wall", "jump", "wall", "barrels", "wall", "barrels", "wall", "jump", "wall"];
  let z = start + 62, side = 1;
  for (let i = 0; z < length - 40; i++) {
    const k = plan[i % plan.length];
    if (k === "wall") {
      out.push({ kind: "barricade", z, gaps: [{ x: side * pick(0.6, 3.6), w: pick(6.4, 7.6) }] });
      side = -side;
      z += pick(19, 22);
    } else if (k === "barrels") {
      out.push({ kind: "barrels", z, xs: [pick(4, 7), pick(-7, -4)] });
      z += pick(16, 19);
    } else {
      z += 8;
      if (z > length - 60) break;
      out.push({ kind: "jump", z, x: pick(-3.5, 3.5) });
      z += GAP_END + pick(24, 28);
    }
  }
  return out;
}

// Puesto de policía al otro lado de un río: dos coches cruzados a los lados y cuatro
// agentes (dos por coche). El centro queda libre para pasar.
export const POLICE_AFTER_GAP = 13; // metros después de la orilla de llegada
export const COP_SHOT_SPEED = 15;

// Recorrido del avión: escuadrillas que entran por arriba, helicópteros que se quedan a
// disparar y baterías antiaéreas en tierra (z: punto de la carretera donde aparecen)
export function buildPlaneCourse(seed: number, length: number): RideEvent[] {
  let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const pick = (a: number, b: number) => a + rnd() * (b - a);
  const out: RideEvent[] = [];
  // Maniobras mezcladas al azar (sin repetir la anterior); de vez en cuando dos a la vez
  const kinds = ["dive", "behind", "arc", "loop", "stalker", "scissor"] as const; // el bombardero va aparte
  type K = (typeof kinds)[number];
  let bag: K[] = [];
  let last: K | null = null;
  const next = (): K => {
    if (!bag.length) {
      bag = [...kinds];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag[bag.length - 1] === last) bag.unshift(bag.pop()!);
    }
    return (last = bag.pop()!);
  };
  let z = 45;
  let n = 0;
  let hs = 0;
  let behinds = 0;
  while (z < length - 45) {
    let k = next();
    // Los que salen por detrás, limitados (son los más difíciles de esquivar)
    while (k === "behind" && behinds >= 4) k = next();
    if (k === "behind") behinds++;
    out.push({ kind: "pwave", z, pattern: k, x: 0 });
    if (k !== "stalker" && rnd() < 0.3) {
      const k2 = (["dive", "arc", "loop"] as const).filter((q) => q !== k)[Math.floor(rnd() * 2)];
      out.push({ kind: "pwave", z: z + pick(4, 8), pattern: k2, x: 0 });
    }
    n++;
    if (n % 3 === 0) {
      if ((n / 3) % 2 === 1) {
        out.push({ kind: "sam", z: z + 10, x: pick(-14, -5) });
        if (rnd() < 0.6) out.push({ kind: "sam", z: z + 16, x: pick(5, 14) });
      } else {
        // Huecos de helicóptero: el 2º y el 4º son para los dos únicos bombarderos (así
        // nunca coinciden un bombardero y un helicóptero en pantalla)
        hs++;
        if (hs === 2 || hs === 4) out.push({ kind: "pwave", z: z + 8, pattern: "bomber", x: 0 });
        else out.push({ kind: "eheli", z: z + 8, x: pick(-8, 8) });
      }
    }
    z += pick(20, 27);
  }
  // Un 30% menos de aviones (los dos bombarderos se quedan): se quitan 3 de cada 10, repartidos
  let idx = 0;
  const kept = out.filter((e) => !(e.kind === "pwave" && e.pattern !== "bomber" && [1, 4, 7].includes(idx++ % 10)));
  // Seis tanques parados en la carretera, lejos de los bombarderos
  const bz = kept.filter((e) => e.kind === "pwave" && e.pattern === "bomber").map((e) => e.z);
  for (let i = 0; i < 6; i++) {
    let tz = length * (0.12 + i * 0.15);
    while (bz.some((b) => Math.abs(b - tz) < 70)) tz += 20;
    if (tz < length - 30) kept.push({ kind: "tank", z: tz, x: pick(-4, 4), hp: 6 });
  }
  // Exactamente tres cajas de misiles repartidas por el recorrido
  // (la primera, antes del primer helicóptero, para poder usarla contra él)
  const heli1 = kept.find((e) => e.kind === "eheli")?.z ?? length * 0.25;
  kept.push({ kind: "mkit", z: Math.max(60, heli1 - 40), x: pick(-10, 10) });
  for (const f of [0.5, 0.78]) kept.push({ kind: "mkit", z: length * f, x: pick(-10, 10) });
  return kept.sort((p, q) => p.z - q.z);
}
