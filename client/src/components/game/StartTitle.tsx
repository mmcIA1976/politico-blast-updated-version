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
  return (
    <div style={{ position: "fixed", top: "14%", left: 0, right: 0, display: "flex", justifyContent: "center", pointerEvents: "none", zIndex: 900 }}>
      <ComicTitleCard level={1} name={cityTheme(1)?.name ?? ""} fadeOut />
    </div>
  );
}

// Cartel de cómic reutilizable: "NIVEL N" y el nombre, con un pequeño rebote al entrar
export function ComicTitleCard({ level, name, subtitle, fadeOut }: { level: number; name: string; subtitle?: string | null; fadeOut?: boolean }) {
  return (
    <div style={{ animation: `${fadeOut ? "comicCardFade" : "comicCardIn"} ${fadeOut ? 3 : 2.5}s ease-out forwards` }}>
      <style>{`@keyframes comicCardIn {
        0% { transform: scale(0.3) rotate(-8deg); opacity: 0 }
        14% { transform: scale(1.12) rotate(-3deg); opacity: 1 }
        24% { transform: scale(1) rotate(-3deg) }
        100% { transform: scale(1) rotate(-3deg) }
      }
      @keyframes comicCardFade {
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
        <div style={{ fontSize: "clamp(14px, 2vw, 20px)", letterSpacing: 4 }}>NIVEL {level}</div>
        <div style={{ fontSize: "clamp(26px, 5vw, 56px)", lineHeight: 1.05, textTransform: "uppercase" }}>{name}</div>
        {subtitle && (
          <div style={{ marginTop: 8, display: "inline-block", background: "#e8392f", color: "#fff", border: "3px solid #140d12", padding: "2px 14px", fontSize: "clamp(16px, 2.4vw, 26px)", transform: "rotate(2deg)" }}>{subtitle}</div>
        )}
      </div>
    </div>
  );
}
