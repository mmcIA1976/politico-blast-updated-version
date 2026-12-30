import React, { useState, useEffect, useRef } from "react";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { cityTheme } from "./cityThemes";
import { ComicTitleCard } from "./StartTitle";

export function LevelTransition() {
  const level = useArcadeGame((s) => s.level);
  const { setIsLevelTransitioning, clearBattlefield } = useArcadeGame.getState();
  const [showTransition, setShowTransition] = useState(false);
  const [displayLevel, setDisplayLevel] = useState(1);
  const prevLevelRef = useRef(1);

  useEffect(() => {
    if (level !== prevLevelRef.current && level > 1) {
      setDisplayLevel(level);
      setShowTransition(true);
      setIsLevelTransitioning(true); // Pausar el juego
      
      // Limpiar balas y enemigos inmediatamente al cambiar de nivel
      clearBattlefield();
      
      prevLevelRef.current = level;

      const timer = setTimeout(() => {
        setShowTransition(false);
        setIsLevelTransitioning(false); // Reanudar el juego
      }, 2500); // 2.5 segundos para dar tiempo de carga

      return () => {
        clearTimeout(timer);
      };
    } else if (level === 1) {
      prevLevelRef.current = 1;
      setShowTransition(false);
      setIsLevelTransitioning(false);
    }
  }, [level, setIsLevelTransitioning]);

  if (!showTransition) return null;

  // Cartel de cómic con el número de nivel y la ciudad
  const theme = cityTheme(displayLevel);
  const name = theme?.bullring ? "Plaza de toros" : theme?.name ?? "";
  const subtitle = displayLevel === 7 || displayLevel === 14 ? "¡JEFE FINAL!" : null;
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        pointerEvents: "all",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(circle, rgba(20,13,18,0.35) 0%, rgba(20,13,18,0.8) 100%)",
        animation: "levelCardBg 2.5s ease-in-out forwards",
      }}
    >
      <ComicTitleCard level={displayLevel} name={name} subtitle={subtitle} />
      <style>{`@keyframes levelCardBg { 0% { opacity: 0 } 10% { opacity: 1 } 85% { opacity: 1 } 100% { opacity: 0 } }`}</style>
    </div>
  );
}
