import { useEffect } from "react";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { continueGame, newGame, placeName } from "./continueGame";

// Sin vidas: continuar en el mismo nivel perdiendo los puntos, o partida nueva desde Santiago
const box: React.CSSProperties = { border: "5px solid #140d12", boxShadow: "8px 8px 0 #140d12", color: "#140d12", fontFamily: "Inter, sans-serif", fontWeight: 900, textAlign: "center", boxSizing: "border-box" };
const small: React.CSSProperties = { fontSize: "clamp(12px, 1.5vw, 16px)", fontWeight: 700, marginTop: 8, lineHeight: 1.35 };

export function GameOver() {
  const score = useArcadeGame((s) => s.score), level = useArcadeGame((s) => s.level);
  const touch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat || (e.target as HTMLElement)?.tagName === "BUTTON") return; // con un botón enfocado, INTRO ya lo pulsa
      if (e.code === "Enter") continueGame();
      else if (e.code === "KeyR") newGame();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const pts = score.toLocaleString("es-ES"), first = level <= 1;
  const btn = (bg: string, turn: number): React.CSSProperties => ({ ...box, background: bg, padding: "16px 22px", cursor: "pointer", flex: "1 1 300px", maxWidth: 420, transform: `rotate(${turn}deg)` });
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 30, padding: 20, boxSizing: "border-box", background: "rgba(20,13,18,.82)", animation: "overIn .5s ease-out" }}>
      <style>{"@keyframes overIn { 0% { opacity: 0 } 100% { opacity: 1 } }"}</style>
      <div style={{ ...box, background: "#e8392f", color: "#fff", padding: "10px 34px 14px", transform: "rotate(-3deg)" }}>
        <div style={{ fontSize: "clamp(34px, 7vw, 76px)", lineHeight: 1, WebkitTextStroke: "2px #140d12" }}>GAME OVER</div>
        <div style={{ fontSize: "clamp(16px, 2.4vw, 26px)", marginTop: 8 }}>{pts} puntos</div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 26, justifyContent: "center", width: "100%", maxWidth: 920 }}>
        {!first && (
          <button onClick={continueGame} style={btn("#ffd23a", 1)}>
            <div style={{ fontSize: "clamp(22px, 3vw, 34px)", lineHeight: 1.05 }}>CONTINUAR</div>
            <div style={{ fontSize: "clamp(14px, 1.8vw, 20px)" }}>en {placeName(level)}</div>
            <div style={{ ...small, background: "#e8392f", color: "#fff", padding: "6px 10px" }}>{score > 0 ? `Pierdes tus ${pts} puntos para el ranking global y sigues desde 0` : "Sigues con 0 puntos"}</div>
            {!touch && <div style={{ ...small, opacity: 0.7 }}>Tecla INTRO</div>}
          </button>
        )}
        <button onClick={newGame} style={btn("#f4f1e6", -1)}>
          <div style={{ fontSize: "clamp(22px, 3vw, 34px)", lineHeight: 1.05 }}>{first ? "VOLVER A EMPEZAR" : "REINICIAR"}</div>
          <div style={{ fontSize: "clamp(14px, 1.8vw, 20px)" }}>desde Santiago</div>
          <div style={small}>Partida nueva: empiezas en 0 y vas sumando puntos en todos los niveles</div>
          {!touch && <div style={{ ...small, opacity: 0.7 }}>Tecla R</div>}
        </button>
      </div>
    </div>
  );
}
