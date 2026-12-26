import { useEffect, useState } from "react";
import { grab } from "./grab";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

// Aviso del movimiento nuevo al empezar la partida: la voltereta lateral para esquivar.
// Sale unos segundos cada vez que se empieza a jugar desde el menú (o tras reiniciar).
const SHOW_MS = 7000;

export function DodgeHint() {
  const phase = useArcadeGame((s) => s.phase);
  const [until, setUntil] = useState(0);
  const [, tick] = useState(0);
  const [prev, setPrev] = useState(phase);
  const touch = typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);

  useEffect(() => {
    // De menú o fin de partida a jugar: partida nueva (no al volver de la pausa)
    const start = prev !== "cinema" || useArcadeGame.getState().level === 1; // al acabar las escenas de otros niveles no se repite
    if (phase === "playing" && start && prev !== "playing" && prev !== "paused") setUntil(performance.now() + SHOW_MS);
    setPrev(phase);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!until) return;
    const id = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(id);
  }, [until]);

  const left = until - performance.now();
  if (phase !== "playing" || left <= 0 || grab.phase === "hold") return null; // agarrado, lo que toca es soltarse
  const fade = Math.min(1, left / 600, (SHOW_MS - left) / 300);

  return (
    <div style={{ position: "fixed", left: "50%", bottom: "16%", transform: `translateX(-50%) scale(${0.9 + fade * 0.1})`, opacity: fade, pointerEvents: "none", zIndex: 880 }}>
      <div
        style={{
          background: "#ffd23a",
          border: "4px solid #140d12",
          boxShadow: "6px 6px 0 #140d12",
          color: "#140d12",
          fontFamily: "'Inter', system-ui, sans-serif",
          fontWeight: 900,
          textAlign: "center",
          padding: "10px 18px 12px",
          maxWidth: "min(620px, 88vw)",
        }}
      >
        <div style={{ fontSize: 13, letterSpacing: 2, color: "#c4362f" }}>¡MOVIMIENTO NUEVO!</div>
        <div style={{ fontSize: 26, lineHeight: 1.1, margin: "2px 0 6px" }}>VOLTERETA LATERAL 🤸</div>
        <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.35 }}>
          {touch ? (
            <>Pulsa <b>dos veces seguidas ◀ o ▶</b> para rodar de lado.</>
          ) : (
            <>
              Pulsa <b>dos veces seguidas ← / → (o A / D)</b> para rodar de lado.
              <br />
              En el mando: <b>LB / RB</b>.
            </>
          )}
          <br />
          Mientras ruedas, las balas y los coches no te tocan.
        </div>
      </div>
    </div>
  );
}
