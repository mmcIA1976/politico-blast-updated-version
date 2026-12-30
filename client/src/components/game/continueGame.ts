import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { updatePlayerWorldPosition } from "@/lib/stores/playerPositionRef";
import { startArrival } from "./arrival";
import { cityTheme } from "./cityThemes";
import { entryZ } from "./rideConfig";
import { curtain } from "./SpeedTransition";

// Al quedarse sin vidas se elige:
//  · continuar: el mismo nivel desde su principio, con las vidas llenas y la puntuación a 0. Los puntos que llevaba se
//    pierden y la partida queda marcada (continues), para que un ranking pueda distinguirla;
//  · reiniciar: partida nueva desde Santiago, sumando desde 0 (restart del almacén).
const WAIT = 900; // ms: que no se elija sin querer por seguir disparando
let endedAt = 0;
useArcadeGame.subscribe((s, p) => {
  if (s.phase === "ended" && p.phase !== "ended") endedAt = performance.now();
});
export const canChoose = () => useArcadeGame.getState().phase === "ended" && performance.now() - endedAt > WAIT;

export const placeName = (level: number) => {
  const t = cityTheme(level);
  return t?.bullring ? "la plaza de toros" : (t?.name ?? `el nivel ${level}`).replace("Santiago de Compostela", "Santiago");
};

export function continueGame() {
  if (!canChoose()) return;
  const st = useArcadeGame.getState();
  if (st.level <= 1) return st.restart(); // en Santiago, continuar y empezar de nuevo es lo mismo
  const z = entryZ(st.level), at = { x: 0, y: 0.5, z };
  curtain.value = curtain.target = 1; // telón echado mientras se monta (lo quita LevelReveal)
  updatePlayerWorldPosition(0, 0.5, z);
  startArrival(st.level);
  st.continueLevel(at);
}
export function newGame() {
  if (canChoose()) useArcadeGame.getState().restart();
}
