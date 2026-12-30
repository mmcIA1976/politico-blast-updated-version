import { continueGame, newGame } from "./continueGame";
import { FIN, endFinale, finale } from "./finaleMoves";
import { endShow, show } from "./plaza";
import { playerDodge } from "@/lib/stores/playerPositionRef";
import { useEffect, useRef, useState } from "react";
import { useArcadeGame, type TouchControls } from "@/lib/stores/useArcadeGame";
import { rideInfo } from "./RideStage";
import { crab, endCrabScene } from "./crabPlan";
import { endScene, scene, startGame } from "./introMoves";

// Mando (Xbox, PlayStation o cualquiera con mapeo estándar) mediante la Gamepad API.
// Escribe en los mismos controles que usan los botones táctiles, así que vale para la
// partida a pie y para la huida en moto.
//   Stick izquierdo o cruceta: mover
//   A / Cruz, RT / R2: disparar
//   B / Círculo, X / Cuadrado, LB / L1, RB / R1: granada
//   Start / Options: empezar, pausa y reintentar
const DEAD = 0.35;
const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

type Pad = Gamepad & { vibrationActuator?: { playEffect?: (type: string, params: Record<string, number>) => Promise<unknown> } };

function rumble(pad: Pad | null, strong = 0.8, ms = 220) {
  try {
    pad?.vibrationActuator?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6, startDelay: 0 });
  } catch {
    /* algunos mandos no vibran */
  }
}

export function GamepadControls() {
  const [toast, setToast] = useState<string | null>(null);
  const phase = useArcadeGame((s) => s.phase);
  const last = useRef<Partial<TouchControls>>({});
  const prevButtons = useRef<boolean[]>([]);
  const padIndex = useRef<number | null>(null);
  const lastLives = useRef(useArcadeGame.getState().lives);
  const lastArmor = useRef(useArcadeGame.getState().armorCharges);
  const lastRide = useRef(rideInfo.phase);

  useEffect(() => {
    const onConnect = (e: GamepadEvent) => {
      padIndex.current = e.gamepad.index;
      setToast(`🎮 Mando conectado — A dispara · B granada · Start pausa`);
      setTimeout(() => setToast(null), 4000);
    };
    const onDisconnect = (e: GamepadEvent) => {
      if (padIndex.current === e.gamepad.index) padIndex.current = null;
      setToast("🎮 Mando desconectado");
      setTimeout(() => setToast(null), 2500);
      // Suelta todo lo que estuviera pulsado
      const st = useArcadeGame.getState();
      (Object.keys(last.current) as (keyof TouchControls)[]).forEach((k) => last.current[k] && st.setTouchControl(k, false));
      last.current = {};
    };
    // Esc también pausa con el teclado
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Escape") return;
      const st = useArcadeGame.getState();
      if (st.phase === "playing") st.setPhase("paused");
      else if (st.phase === "paused") st.setPhase("playing");
    };
    window.addEventListener("gamepadconnected", onConnect);
    window.addEventListener("gamepaddisconnected", onDisconnect);
    window.addEventListener("keydown", onKey);

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let pad: Pad | null = null;
      if (padIndex.current !== null) pad = (pads[padIndex.current] as Pad) ?? null;
      if (!pad) for (const p of pads) if (p && p.connected) { pad = p as Pad; padIndex.current = p.index; break; }
      const st = useArcadeGame.getState();

      // Vibración al recibir daño (vida o armadura) y al chocar con la moto
      if (st.lives < lastLives.current || st.armorCharges < lastArmor.current) rumble(pad, 0.9, 260);
      if (rideInfo.phase === "crash" && lastRide.current !== "crash") rumble(pad, 1, 450);
      lastLives.current = st.lives;
      lastArmor.current = st.armorCharges;
      lastRide.current = rideInfo.phase;

      if (!pad) return;
      const pressed = pad.buttons.map((b) => b.pressed || b.value > 0.5);
      const down = (i: number) => !!pressed[i];
      const tapped = (i: number) => down(i) && !prevButtons.current[i];

      if (tapped(B.B) && st.phase === "ended") newGame();
      // Empezar, pausar, reanudar y continuar
      if (tapped(B.START) || (tapped(B.A) && st.phase !== "playing" && st.phase !== "paused")) {
        if (st.phase === "menu" && st.intro) st.endIntro(); // primero la granada
        else if (st.phase === "menu") startGame();
        else if (st.phase === "cinema") st.level === 7 && finale.on ? finale.t > FIN.skip && endFinale(true) : st.level === 7 ? show.t > 0.6 && endShow(true) : st.level === 4 ? crab.t > 0.6 && endCrabScene(true) : scene.t > 0.6 && endScene(); // se la salta
        else if (st.phase === "playing") st.setPhase("paused");
        else if (st.phase === "paused") st.setPhase("playing");
        else if (st.phase === "ended") continueGame();
        else st.restart();
      }

      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      const playing = st.phase === "playing";
      const want: TouchControls = {
        forward: playing && (ay < -DEAD || down(B.UP)),
        back: playing && (ay > DEAD || down(B.DOWN)),
        left: playing && (ax < -DEAD || down(B.LEFT)),
        right: playing && (ax > DEAD || down(B.RIGHT)),
        shooting: playing && (down(B.A) || down(B.RT)),
        throwingGrenade: playing && (down(B.B) || down(B.X)),
      };
      // LB / RB: voltereta lateral a la izquierda / derecha
      if (playing && tapped(B.LB)) playerDodge.request = 1;
      if (playing && tapped(B.RB)) playerDodge.request = -1;
      // Solo se escribe lo que cambia, para no pisar los botones táctiles
      (Object.keys(want) as (keyof TouchControls)[]).forEach((k) => {
        if (!!last.current[k] !== want[k]) {
          st.setTouchControl(k, want[k]);
          last.current[k] = want[k];
        }
      });
      prevButtons.current = pressed;
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("gamepadconnected", onConnect);
      window.removeEventListener("gamepaddisconnected", onDisconnect);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <>
      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: 24,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 1200,
            background: "#ffd23a",
            color: "#140d12",
            border: "3px solid #140d12",
            boxShadow: "4px 4px 0 #140d12",
            padding: "8px 18px",
            fontFamily: "'Inter', system-ui, sans-serif",
            fontWeight: 900,
            fontSize: 15,
            pointerEvents: "none",
          }}
        >
          {toast}
        </div>
      )}
      {phase === "paused" && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1100,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(20,13,18,0.55)",
            fontFamily: "'Inter', system-ui, sans-serif",
            pointerEvents: "none",
          }}
        >
          <div style={{ background: "#ffd23a", border: "4px solid #140d12", boxShadow: "6px 6px 0 #140d12", padding: "14px 36px", fontWeight: 900, fontSize: 44, transform: "rotate(-3deg)" }}>PAUSA</div>
          <div style={{ color: "#fff", fontWeight: 800, marginTop: 18, fontSize: 16 }}>Start / Esc para seguir</div>
        </div>
      )}
    </>
  );
}
