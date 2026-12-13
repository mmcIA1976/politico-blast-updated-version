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
  sun: { color: string; intensity: number; height: number };
  greens: string[];
  oranges?: boolean; // naranjos de Sevilla
  monument?: { kind: "sagrada" | "giralda" | "santiago"; side: -1 | 1 };
  camino?: boolean; // flechas amarillas del Camino de Santiago
};

export const CITY_THEMES: Record<number, CityTheme> = {
  1: {
    name: "Santiago de Compostela",
    sky: "#f5a26c",
    fog: [38, 95],
    road: "#565a72",
    sidewalk: "#cbb29a",
    walls: ["#d9644a", "#e8a23d", "#4f8f8b", "#c9c0a8", "#8a5a83", "#b8483e", "#5c78a8"],
    awnings: ["#c4362f", "#2f7a55", "#2d5c9e", "#e0a021"],
    litWindows: 0.28,
    hemi: ["#dfe6ff", "#8a5a6a", 1.5],
    sun: { color: "#ffd3a1", intensity: 2.1, height: 16 },
    greens: ["#4f9a4a", "#5aa84f", "#478f45"],
    monument: { kind: "santiago", side: -1 },
    camino: true,
  },
  3: {
    name: "Barcelona",
    sky: "#3b3672",
    fog: [34, 90],
    road: "#45465f",
    sidewalk: "#b9a08c",
    walls: ["#d98c5f", "#e3c28f", "#7fa7a3", "#c76a5a", "#b9a6d6", "#e8d9b0", "#5f7fb0"],
    awnings: ["#2f7a55", "#c4362f", "#e0a021", "#6a4fb0"],
    litWindows: 0.65,
    hemi: ["#9a95e8", "#4a2f52", 1.15],
    sun: { color: "#ff9a6a", intensity: 1.5, height: 9 },
    greens: ["#3f8a52", "#4a9a5c", "#367a48"],
    monument: { kind: "sagrada", side: -1 },
  },
  5: {
    name: "Sevilla",
    sky: "#8fd3ff",
    fog: [42, 100],
    road: "#5d5f6e",
    sidewalk: "#e6d3b3",
    walls: ["#fbf6ea", "#f4e3b5", "#e9b949", "#f2d7a0", "#ffffff", "#e7a77a", "#c8553d"],
    awnings: ["#2a7d4f", "#e0a021", "#c4362f", "#2d5c9e"],
    litWindows: 0.08,
    hemi: ["#ffffff", "#b08a5a", 1.7],
    sun: { color: "#fff2d0", intensity: 2.3, height: 20 },
    greens: ["#2f7a3a", "#3a8a44", "#2a6e35"],
    oranges: true,
    monument: { kind: "giralda", side: 1 },
  },
};

export function cityTheme(level: number): CityTheme | undefined {
  return CITY_THEMES[level];
}

// Plaza-rotonda con el monumento: centro en la calle, a unos 25 m del inicio del nivel
export const MONUMENT_SEG = 30;
export const MONUMENT_RADIUS = 9.2;
export function monumentZone(level: number): { x: number; z: number; r: number } | null {
  if (!CITY_THEMES[level]?.monument) return null;
  const index = Math.floor((59 * (level - 1) + 25) / MONUMENT_SEG);
  return { x: 0, z: index * MONUMENT_SEG + MONUMENT_SEG / 2, r: MONUMENT_RADIUS };
}
