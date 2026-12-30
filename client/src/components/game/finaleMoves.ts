import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { stopSceneSfx } from "@/lib/retroSfx";
import { playerDodge, playerFly, playerSlip } from "@/lib/stores/playerPositionRef";

// Final de la pelea con la jefa: último golpe a cámara lenta, caída, «¡Oooh!», silencio y fiesta.
// Segundos en que pasa cada cosa
export const FIN = { fall: 1.8, talk: 2.1, down: 5.1, oh: 5.25, crowd: 5.6, hush: 7.1, party: 8.7, wide: 10.4, sky: 10.2, end: 17, skip: 2.5 };
// done: lo que hay que hacer al acabar (pasar de nivel); lo deja puesto GameManager cuando muere la jefa
export const finale = { on: false, t: 0, done: null as null | (() => void) };

export function startFinale() {
  Object.assign(finale, { on: true, t: 0 });
  playerFly.on = playerDodge.active = false;
  playerSlip.t = 0;
  const st = useArcadeGame.getState();
  st.updateBullets([]); // ya has ganado: nada te puede dar
  useAudio.setState({ speechQueue: [] });
  window.speechSynthesis?.cancel();
  st.setPhase("cinema");
}
export function endFinale(skip = false) {
  if (!finale.on) return;
  finale.on = false;
  if (skip) stopSceneSfx();
  finale.done?.();
  finale.done = null;
  const st = useArcadeGame.getState();
  if (st.phase === "cinema") st.setPhase("playing");
}
// La pose de la jefa mientras cae
export const fallPose = () => (finale.t < FIN.fall ? { clip: "Golpe_recibido" as const, time: 0.12 + Math.sin((finale.t / FIN.fall) * Math.PI * 0.5) * 0.5 } : { clip: "Muerte" as const, time: Math.min(3.32, finale.t - FIN.fall) });
