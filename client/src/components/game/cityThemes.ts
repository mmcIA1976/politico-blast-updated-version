// Ambiente de cada nivel de calle: colores de fachadas, cielo, luz y detalles propios
export type CityTheme = {
  name: string;
  sky: string;
  fog: [number, number];
  road: string;
  sidewalk: string;
  walls: string[];
  awnings: string[];
  litWindows: number; // proporción de ventanas encendidas
  hemi: [string, string, number];
  sun: { color: string; intensity: number; height: number; z?: number }; // z: de dónde viene el sol a lo largo de la calle
  greens: string[];
  oranges?: boolean; // naranjos de Sevilla
  treeShadows?: boolean; // los árboles de la acera y las casas dan sombra
  shadeTint?: [number, number, number]; // color de las sombras pintadas (azul frío si no se dice)
  shadeOpacity?: number; // fuerza de las sombras pintadas (1 si no se dice)
  monument?: { kind: "sagrada" | "giralda" | "santiago" | "alcala" | "serranos" | "vizcaya"; side: -1 | 1; layout: "side" | "roundabout" };
  // Niveles de parque: paseo de arena entre jardines
  park?: { path: string; lawn: string; lawnDark: string; flowers: string[]; palms?: boolean; river?: boolean; lake?: -1 | 1; alameda?: boolean; life?: boolean; turia?: boolean; ria?: -1 | 1; retiro?: boolean };
  bullring?: boolean; // nivel del jefe: plaza de toros
  style?: "default" | "galicia" | "eixample" | "andalucia" | "madrid" | "valencia" | "bilbao";
  trim?: string; // cornisas y marcos de ventana
  shutters?: string; // contraventanas
  plaza?: string; // color del pavimento de la plaza
  camino?: boolean; // Santiago: cruceiros y peregrinos del Camino
  // Edificios singulares a lo largo de la calle (at: metros desde el inicio del nivel)
  landmarks?: { at: number; kind: "batllo" | "pedrera" | "falla" | "artes" | "torreoro" | "plazaespana" | "guggenheim" | "zubizuri" | "carola" | "cristal" | "angel"; side: -1 | 1 }[];
  life?: "barcelona" | "sevilla";
  feria?: boolean; // farolillos de Feria, castañas y toldos
  txirimiri?: boolean; // lluvia fina intermitente (Bilbao)
  fallas?: boolean; // mascletà, confeti y banderines
  night?: boolean; // de noche: ventanas, farolillos y farolas con luz propia
};

export const CITY_THEMES: Record<number, CityTheme> = {
  1: {
    name: "Santiago de Compostela",
    sky: "#b9c3cd",
    fog: [24, 78],
    road: "#565a72",
    sidewalk: "#b9b2a2",
    walls: ["#a9a393", "#b5ae9d", "#9c968a", "#c9c2b0", "#e9e4d8", "#d9b98a"],
    awnings: ["#c4362f", "#2f7a55", "#2d5c9e", "#e0a021"],
    litWindows: 0.3,
    style: "galicia",
    trim: "#e9e4d8",
    // Llueve: el sol llega velado por las nubes, casi sin color, y las sombras quedan suaves
    hemi: ["#bccbea", "#656c86", 1.78],
    sun: { color: "#ede6d8", intensity: 1.4, height: 13, z: 10.5 },
    shadeOpacity: 0.65,
    greens: ["#4f9a4a", "#5aa84f", "#478f45"],
    treeShadows: true,
    monument: { kind: "santiago", side: -1, layout: "side" },
    camino: true,
  },
  3: {
    name: "Barcelona",
    // Atardecer mediterráneo: cielo melocotón y luz dorada
    sky: "#f4b07c",
    fog: [36, 96],
    road: "#4d4b60",
    sidewalk: "#c9c2b6",
    walls: ["#e39a6a", "#efd2a0", "#8fb8b0", "#d9806e", "#c9b6e0", "#f2e4bf", "#7f9ccc"],
    awnings: ["#2f7a55", "#c4362f", "#e0a021", "#6a4fb0"],
    litWindows: 0.45,
    style: "eixample",
    trim: "#f7ead0",
    // Cielo malva y sol bajo dorado: las sombras quedan violetas y algo alargadas
    hemi: ["#e2bfe6", "#74465a", 1.12],
    sun: { color: "#ffbf6e", intensity: 2.75, height: 10, z: 12 },
    treeShadows: true,
    shadeTint: [0.06, 0.012, 0.09],
    greens: ["#3f8a52", "#4a9a5c", "#367a48"],
    monument: { kind: "sagrada", side: -1, layout: "roundabout" },
    landmarks: [
      { at: 80, kind: "batllo", side: 1 },
      { at: 165, kind: "pedrera", side: -1 },
    ],
    life: "barcelona",
  },
  5: {
    name: "Sevilla",
    // Noche de Feria: cielo azul profundo, luna fría y farolillos encendidos
    sky: "#141a3c",
    fog: [40, 100],
    night: true,
    road: "#5d5f6e",
    sidewalk: "#e6d3b3",
    walls: ["#fbf6ea", "#f4e3b5", "#e9b949", "#f2d7a0", "#ffffff", "#e7a77a", "#c8553d"],
    awnings: ["#2a7d4f", "#e0a021", "#c4362f", "#2d5c9e"],
    litWindows: 0.55,
    style: "andalucia",
    trim: "#e9b949",
    shutters: "#2f7a3a",
    hemi: ["#8ea0e0", "#5a3a3a", 1.25],
    sun: { color: "#b8c8ff", intensity: 1.15, height: 22 },
    greens: ["#2f7a3a", "#3a8a44", "#2a6e35"],
    oranges: true,
    plaza: "#e3b04b", // albero
    monument: { kind: "giralda", side: 1, layout: "side" },
    landmarks: [
      { at: 85, kind: "torreoro", side: -1 },
      { at: 165, kind: "plazaespana", side: 1 },
    ],
    life: "sevilla",
    feria: true,
  },
};

// Parques (2, 4, 6) y plaza de toros (7)
Object.assign(CITY_THEMES, {
  2: {
    name: "Madrid",
    sky: "#8fd3ff",
    fog: [42, 100],
    road: "#e6cf9a",
    sidewalk: "#e6cf9a",
    walls: ["#b5532f", "#c8603a", "#e8d3b0", "#d9a86c", "#a84a30", "#f2e2c4"],
    style: "madrid",
    awnings: ["#c4362f", "#2f7a55", "#2d5c9e", "#e0a021"],
    litWindows: 0.12,
    hemi: ["#ffffff", "#7a8a5a", 1.6],
    // Tarde dorada de Madrid: sol bajo y cálido (sombras largas)
    sun: { color: "#ffd39a", intensity: 2.5, height: 12 },
    greens: ["#3f8f3f", "#4f9a4a", "#5aa84f"],
    trim: "#f2e6d0",
    monument: { kind: "alcala", side: 1, layout: "roundabout" },
    park: { path: "#e6cf9a", lawn: "#6cbf4a", lawnDark: "#5aa840", flowers: ["#ff4d6d", "#ffd34d", "#ffffff", "#b44dff"], lake: -1, alameda: true, life: true, retiro: true },
    landmarks: [
      { at: 75, kind: "cristal", side: 1 },
      { at: 140, kind: "angel", side: 1 },
    ],
  },
  4: {
    name: "Valencia",
    style: "valencia",
    // Atardecer mediterráneo: cielo melocotón, sol naranja muy bajo (sombras largas) y
    // relleno rosado; más ventanas encendidas
    sky: "#ffa877",
    fog: [44, 104],
    road: "#ecd5a2",
    sidewalk: "#ecd5a2",
    walls: ["#f4e3b5", "#e9b949", "#7fb0c8", "#ffffff", "#e7a77a", "#f2c9a0"],
    awnings: ["#2d5c9e", "#e0a021", "#c4362f", "#2a7d4f"],
    litWindows: 0.4,
    hemi: ["#ffd9c4", "#7a4f5a", 1.35],
    sun: { color: "#ffb070", intensity: 2.35, height: 8.5 },
    greens: ["#3f8f3f", "#4f9a4a", "#2f7a3a"],
    trim: "#ffffff",
    shutters: "#2d5c9e",
    oranges: true,
    monument: { kind: "serranos", side: -1, layout: "side" },
    // Jardín del Turia: el antiguo cauce del río, con muros de piedra, puentes y carril bici
    park: { path: "#ecd5a2", lawn: "#7cc457", lawnDark: "#69b048", flowers: ["#ff8a1a", "#ff4d6d", "#ffd34d"], palms: true, turia: true, life: true },
    landmarks: [
      { at: 95, kind: "falla", side: 1 },
      { at: 175, kind: "artes", side: -1 },
    ],
    fallas: true,
  },
  6: {
    name: "Bilbao",
    sky: "#86929e",
    fog: [24, 78],
    road: "#d8cfb8",
    sidewalk: "#d8cfb8",
    walls: ["#e6d9b8", "#c98f4a", "#5f8a6a", "#4f6f9a", "#8e3b3b", "#d9c9a3", "#5d5852", "#6b645b"],
    awnings: ["#2f7a55", "#c4362f", "#2d5c9e"],
    litWindows: 0.35,
    hemi: ["#c8d3de", "#4b5850", 1.2],
    sun: { color: "#dde6ee", intensity: 1.05, height: 18 },
    greens: ["#2f7a3a", "#3a8a44", "#2a6e35"],
    style: "bilbao",
    trim: "#ffffff",
    monument: { kind: "vizcaya", side: 1, layout: "side" },
    // Paseo junto a la ría (a la derecha), con la ciudad al otro lado
    park: { path: "#aca697", lawn: "#41893f", lawnDark: "#377935", flowers: ["#ffffff", "#ff4d6d", "#ffd34d"], river: true, ria: -1, life: true },
    landmarks: [
      { at: 70, kind: "guggenheim", side: 1 },
      { at: 140, kind: "zubizuri", side: -1 },
      { at: 200, kind: "carola", side: -1 },
    ],
    txirimiri: true,
  },
  7: {
    name: "Plaza de toros",
    sky: "#1c1a4a",
    fog: [85, 230],
    road: "#e2b56a",
    sidewalk: "#e2b56a",
    walls: ["#b5532f"],
    awnings: ["#c4362f"],
    litWindows: 0,
    hemi: ["#8f9cff", "#8a5a4a", 1.25],
    sun: { color: "#ffdcae", intensity: 1.45, height: 24 },
    greens: ["#3f8f3f"],
    bullring: true,
  },
} as Record<number, CityTheme>);

export function cityTheme(level: number): CityTheme | undefined {
  return CITY_THEMES[level];
}

// Plaza-rotonda con el monumento: centro en la calle, a unos 25 m del inicio del nivel
export const MONUMENT_SEG = 30;
export const MONUMENT_RADIUS = 9.2;
export const SIDE_MONUMENT_X = 19;
export function monumentZone(level: number): { x: number; z: number; r: number } | null {
  if (!CITY_THEMES[level]?.monument) return null;
  const index = Math.floor((59 * (level - 1) + 25) / MONUMENT_SEG);
  const m = CITY_THEMES[level].monument!;
  const z = index * MONUMENT_SEG + MONUMENT_SEG / 2;
  // En rotonda va en el centro de la calle; en plaza lateral, junto a la acera de su lado
  return m.layout === "roundabout" ? { x: 0, z, r: MONUMENT_RADIUS } : { x: m.side * SIDE_MONUMENT_X, z, r: 6.5 };
}

// Estanque grande (Retiro): el tramo siguiente al del monumento, en un lado del paseo
export function lakeZone(level: number): { x: number; z: number; side: -1 | 1 } | null {
  const side = CITY_THEMES[level]?.park?.lake;
  const m = monumentZone(level);
  if (!side || !m) return null;
  return { x: side * 27, z: m.z + MONUMENT_SEG, side };
}
