import { useEffect, useState } from "react";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { cityTheme } from "./cityThemes";

// Cartel de cómic con el nombre de la ciudad al empezar la partida (no detiene el juego)
export function StartTitle() {
  const phase = useArcadeGame((s) => s.phase);
  const level = useArcadeGame((s) => s.level);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (phase !== "playing" || level !== 1) return;
    setShow(true);
    const t = setTimeout(() => setShow(false), 3000);
    return () => clearTimeout(t);
    // Solo al empezar a jugar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  if (!show) return null;
  const name = cityTheme(1)?.name ?? "";
  return (
    <div
      style={{
        position: "fixed",
        top: "14%",
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        zIndex: 900,
        animation: "startTitle 3s ease-out forwards",
      }}
    >
      <style>{`@keyframes startTitle {
        0% { transform: scale(0.3) rotate(-8deg); opacity: 0 }
        12% { transform: scale(1.12) rotate(-3deg); opacity: 1 }
        20% { transform: scale(1) rotate(-3deg) }
        80% { opacity: 1 }
        100% { transform: scale(1) rotate(-3deg) translateY(-30px); opacity: 0 }
      }`}</style>
      <div
        style={{
          background: "#ffd400",
          border: "5px solid #140d12",
          boxShadow: "8px 8px 0 #140d12",
          padding: "10px 28px 14px",
          textAlign: "center",
          fontFamily: "'Inter', sans-serif",
          fontWeight: 900,
          color: "#140d12",
        }}
      >
        <div style={{ fontSize: "clamp(14px, 2vw, 20px)", letterSpacing: 4 }}>NIVEL 1</div>
        <div style={{ fontSize: "clamp(26px, 5vw, 56px)", lineHeight: 1.05, textTransform: "uppercase" }}>{name}</div>
      </div>
    </div>
  );
}
