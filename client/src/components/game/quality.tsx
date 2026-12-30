import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { create } from "zustand";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { setRest } from "@/lib/pace";
import { setSurfaceLevel } from "./surface";

// Calidad de las texturas: 0 completa · 1 sin relieve, brillos ni resplandor nuevo · 2 básica (como antes).
// Baja sola si el ordenador no llega a 44 imágenes por segundo; Mayús+Q la cambia a mano.
export const useQuality = create<{ level: number; manual: boolean; set: (level: number, manual?: boolean) => void }>((set) => ({
  level: 0,
  manual: false,
  set: (level, manual = false) => {
    setSurfaceLevel(level);
    set((s) => ({ level, manual: s.manual || manual }));
  },
}));
const MIN_FPS = 44; // por debajo del ritmo menor que marca lib/pace.ts en monitores de 144 Hz (48)
const WINDOW = 3; // segundos por medida

// En los menús y en pausa no hace falta ir a todo ritmo
const RESTS = ["menu", "paused", "ended"];
useArcadeGame.subscribe((s) => setRest(RESTS.includes(s.phase)));
setRest(true);

export function AutoQuality({ mobile }: { mobile: boolean }) {
  const m = useRef({ t: 0, n: 0, bad: 0, scene: "" });
  useEffect(() => {
    if (mobile && useQuality.getState().level < 1) useQuality.getState().set(1);
  }, [mobile]);
  useFrame((_, dt) => {
    (window as unknown as { __quality?: number }).__quality = useQuality.getState().level; // solo pruebas
    const q = useQuality.getState();
    const st = useArcadeGame.getState();
    const s = m.current;
    // Al cambiar de escena se empieza de cero: los tirones de carga no cuentan
    const scene = `${st.level}|${st.ride?.from ?? 0}|${st.phase}`;
    if (scene !== s.scene || dt > 0.9 || document.hidden) {
      if (scene !== s.scene) s.bad = 0;
      s.scene = scene;
      s.t = s.n = 0;
      return;
    }
    if (q.manual || q.level >= 2 || st.phase !== "playing") return;
    s.t += dt;
    s.n++;
    if (s.t < WINDOW) return;
    s.bad = s.n / s.t < MIN_FPS ? s.bad + 1 : 0;
    s.t = s.n = 0;
    if (s.bad >= 2) {
      s.bad = 0;
      q.set(q.level + 1);
    }
  });
  return null;
}

// Aviso breve al cambiarla con Mayús+Q
export function QualityKey() {
  const [msg, setMsg] = useState("");
  useEffect(() => {
    let timer = 0;
    const h = (e: KeyboardEvent) => {
      if (e.code !== "KeyQ" || !e.shiftKey) return;
      const q = useQuality.getState();
      const next = (q.level + 1) % 3;
      q.set(next, true);
      setMsg(["Texturas: completas", "Texturas: sin relieve ni brillos", "Texturas: básicas"][next]);
      clearTimeout(timer);
      timer = window.setTimeout(() => setMsg(""), 1800);
    };
    window.addEventListener("keydown", h);
    return () => {
      window.removeEventListener("keydown", h);
      clearTimeout(timer);
    };
  }, []);
  if (!msg) return null;
  return <div style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", background: "#ffd23a", border: "4px solid #140d12", padding: "8px 18px", font: "700 18px Inter, sans-serif", color: "#140d12", zIndex: 60 }}>{msg}</div>;
}
