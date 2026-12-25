import { useArcadeGame } from "@/lib/stores/useArcadeGame";

// Escena inicial, entre COMENZAR y el nivel 1: el soldado abre los ojos tirado en la calle y ve a
// un político convertirse en pulpo, huir y reventar en muchos más. Solo la primera vez que se pulsa COMENZAR; se puede saltar.
export const SCENE = {
  first: 2.1, // hasta aquí, negro
  sharp: 7.0, // tercer parpadeo: ya se ve nítido
  morph: 7.7, // empieza a transformarse
  octopus: 11.8, // ya es un pulpo
  flee: 12.7, // se da la vuelta y huye
  stand: 12.5, // el soldado se levanta
  burst: 13.95, // a media carrera revienta y salen muchos
  rise: 16.5, // la cámara sube a la vista del juego
  end: 18.6,
};
export const scene = { t: 0, seen: false, soldier: false, low: false }; // low: cámara a ras de suelo

// Lo que se lee, como en los recuadros del narrador de un cómic
export const NARRATION = [
  { from: 0.9, to: 4.1, text: "El día ha llegado…" },
  { from: 5.6, to: 9.4, text: "Por fin sale lo que los políticos llevan dentro." },
  { from: 10.9, to: 14.6, text: "¡Están sacando a su alien!" },
];

export const smooth = (v: number, a: number, b: number) => {
  const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const track = (t: number, keys: [number, number][]) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * smooth(t, keys[i - 1][0], keys[i][0]);
  return keys[keys.length - 1][1];
};
// Párpados: 0 cerrados, 1 los bordes de la pantalla, 1,7 del todo abiertos
const LIDS: [number, number][] = [[2.1, 0], [2.7, 0.3], [3.3, 0.34], [3.6, 0], [4.0, 0], [4.6, 0.66], [5.3, 0.7], [5.6, 0], [5.85, 0], [6.6, 1.7]];
export const lids = (t: number) => track(t, LIDS);
// Desenfoque en píxeles para una pantalla de 1080 de alto. Fijo en cada parpadeo, y al final se va
export const blurAt = (t: number) => (t < 2.1 ? 0 : t < 3.8 ? 22 : t < 5.7 ? 9 : t < SCENE.sharp ? Math.round(5 * (1 - smooth(t, 6, SCENE.sharp))) : 0);
export const morphAt = (t: number) => track(t, [[SCENE.morph, 0], [9.0, 0.28], [9.3, 0.35], [10.6, 0.7], [11.0, 0.76], [SCENE.octopus, 1]]);

export function startGame() {
  const st = useArcadeGame.getState();
  if (scene.seen || st.level !== 1) return st.setPhase("playing");
  scene.seen = true;
  scene.t = 0;
  scene.soldier = false;
  st.setPhase("cinema");
}
export function endScene() {
  const st = useArcadeGame.getState();
  if (st.phase === "cinema") st.setPhase("playing");
}
