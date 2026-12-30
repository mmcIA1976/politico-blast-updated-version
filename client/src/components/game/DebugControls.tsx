import { arrival, startArrival } from "./arrival";
import { entryZ } from "./rideConfig";
import { playerDodge, playerJump, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import React, { useEffect } from "react";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

export function DebugControls() {
  const phase = useArcadeGame((s) => s.phase);
  const { setLevel, setScrollPosition, clearBattlefield, setPlayerPosition } = useArcadeGame.getState();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (phase !== "playing") return;
      
      const levelMap: Record<string, { level: number; scroll: number; playerZ: number }> = {
        "Digit1": { level: 1, scroll: 0, playerZ: 0 },
        "Digit2": { level: 2, scroll: entryZ(2), playerZ: entryZ(2) },
        "Digit3": { level: 3, scroll: entryZ(3), playerZ: entryZ(3) },
        "Digit4": { level: 4, scroll: entryZ(4), playerZ: entryZ(4) },
        "Digit5": { level: 5, scroll: entryZ(5), playerZ: entryZ(5) },
        "Digit6": { level: 6, scroll: entryZ(6), playerZ: entryZ(6) },
        "Digit7": { level: 7, scroll: 356, playerZ: 358 },
        "Digit8": { level: 8, scroll: 320, playerZ: 320 },
        "Digit9": { level: 9, scroll: 365, playerZ: 365 },
        "Digit0": { level: 14, scroll: 590, playerZ: 290 },
        "Minus": { level: 10, scroll: 410, playerZ: 410 },
        "Equal": { level: 11, scroll: 455, playerZ: 455 },
        "BracketLeft": { level: 12, scroll: 500, playerZ: 500 },
        "BracketRight": { level: 13, scroll: 545, playerZ: 545 },
      };

      // Mayúsculas + 1…6: directo a la transición que sale de esa ciudad (1→2, 2→3, …, 6→7)
      if (e.shiftKey && /^Digit[1-6]$/.test(e.code)) {
        const { level, scroll, playerZ } = levelMap[e.code];
        const st = useArcadeGame.getState();
        st.setRide(null);
        clearBattlefield();
        setScrollPosition(scroll);
        setPlayerPosition({ x: 0, y: 0.5, z: playerZ });
        playerJump.to = { x: 0, y: 0.5, z: playerZ };
        setLevel(level);
        // Un instante después, para que la transición anterior se desmonte del todo
        setTimeout(() => st.setRide({ from: level }), st.ride ? 120 : 0);
        return;
      }
      if (e.code === "KeyT") {
        const st = useArcadeGame.getState();
        if (!st.ride && st.level >= 1 && st.level <= 6) {
          st.clearBattlefield();
          st.setRide({ from: st.level });
        }
        return;
      }
      if (levelMap[e.code]) {
        useArcadeGame.getState().setRide(null);
        const { level, scroll, playerZ } = levelMap[e.code];
        console.log(`DEBUG: Jumping to level ${level}`);
        clearBattlefield();
        setScrollPosition(scroll);
        setPlayerPosition({ x: 0, y: 0.5, z: playerZ });
        playerJump.to = { x: 0, y: 0.5, z: playerZ };
        setLevel(level);
        startArrival(level);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    // Solo para pruebas automáticas: colocar al jugador en un punto de la calle
    (window as unknown as { __st?: unknown }).__st = useArcadeGame;
    (window as unknown as { __arr?: unknown }).__arr = arrival;
    (window as unknown as { __pz?: () => number }).__pz = () => playerWorldPosition.z;
    (window as unknown as { __dodge?: (d: number) => void }).__dodge = (d) => {
      playerDodge.request = d;
    };
    (window as unknown as { __tp?: (x: number, z: number) => void }).__tp = (x, z) => {
      const st = useArcadeGame.getState();
      st.setScrollPosition(z);
      st.setPlayerPosition({ x, y: 0.5, z });
    };
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [phase, setLevel, setScrollPosition, clearBattlefield, setPlayerPosition]);

  return null;
}
