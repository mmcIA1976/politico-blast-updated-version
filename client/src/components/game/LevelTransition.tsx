import React, { useState, useEffect, useRef } from "react";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { cityTheme } from "./cityThemes";
import { ComicTitleCard } from "./StartTitle";
import { useWarm } from "./Warmup";

export function LevelTransition() {
  const level = useArcadeGame((s) => s.level);
  const { setIsLevelTransitioning, clearBattlefield } = useArcadeGame.getState();
  const [showTransition, setShowTransition] = useState(false);
  const [displayLevel, setDisplayLevel] = useState(1);
  const prevLevelRef = useRef(1);
  const turn = useArcadeGame((s) => s.turn), prevTurn = useRef(turn); // al continuar, el mismo cartel

  useEffect(() => {
    const again = turn !== prevTurn.current;
    prevTurn.current = turn;
    if ((again || level !== prevLevelRef.current) && level > 1) {
      setDisplayLevel(level);
      setShowTransition(true);
      setIsLevelTransitioning(true); // Pausar el juego
      
      // Limpiar balas y enemigos inmediatamente al cambiar de nivel
      clearBattlefield();
      
      prevLevelRef.current = level;

      // Dos segundos y medio de cartel, y algo más si aún se está preparando el nivel (Warmup.tsx)
      const from = performance.now();
      const timer = setInterval(() => {
        if (performance.now() - from < 2500 || !useWarm.getState().ready) return;
        clearInterval(timer);
        setShowTransition(false);
        setIsLevelTransitioning(false); // Reanudar el juego
      }, 50);

      return () => {
        clearInterval(timer);
      };
    } else if (level === 1) {
      prevLevelRef.current = 1;
      setShowTransition(false);
      setIsLevelTransitioning(false);
    }
  }, [level, turn, setIsLevelTransitioning]);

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
