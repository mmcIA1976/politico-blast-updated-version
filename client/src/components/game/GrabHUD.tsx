import { useEffect, useRef, useState } from "react";
import { GRAB, grab } from "./grab";

// Aviso mientras te tiene agarrado: qué hacer, la barra que se llena al sacudirte y el tiempo que queda
export function GrabHUD() {
  const [on, setOn] = useState(false);
  const bar = useRef<HTMLDivElement>(null), time = useRef<HTMLDivElement>(null), l = useRef<HTMLSpanElement>(null), r = useRef<HTMLSpanElement>(null), box = useRef<HTMLDivElement>(null);
  const touch = typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
  useEffect(() => {
    let raf = 0, was = false;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const now = grab.phase === "hold";
      if (now !== was) setOn((was = now));
      if (!now || !bar.current || !time.current || !l.current || !r.current || !box.current) return;
      bar.current.style.transform = `scaleX(${Math.min(1, grab.meter)})`;
      time.current.style.transform = `scaleX(${Math.max(0, 1 - grab.t / GRAB.hold)})`;
      box.current.style.transform = `translateX(calc(-50% + ${(-grab.lean * 9).toFixed(1)}px)) rotate(${(-grab.lean * 1.6).toFixed(2)}deg)`;
      // Se enciende la que toca ahora (al principio, las dos por turnos)
      const want = grab.side ? -grab.side : Math.sin(grab.t * 14) > 0 ? 1 : -1;
      for (const [e, s] of [[l.current, 1], [r.current, -1]] as const) {
        e.style.background = want === s ? "#c4362f" : "#fff";
        e.style.color = want === s ? "#fff" : "#140d12";
        e.style.transform = want === s ? "scale(1.14)" : "scale(1)";
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  if (!on) return null;
  const key = { display: "inline-grid", placeItems: "center", width: 54, height: 50, border: "4px solid #140d12", fontSize: 28, lineHeight: 1 } as const;
  return (
    <div ref={box} style={{ position: "fixed", left: "50%", bottom: touch ? "34%" : "11%", transform: "translateX(-50%)", pointerEvents: "none", zIndex: 890, background: "#ffd400", border: "4px solid #140d12", boxShadow: "7px 7px 0 #140d12", color: "#140d12", padding: "12px 20px 14px", fontFamily: "'Inter', system-ui, sans-serif", fontWeight: 900, textAlign: "center", width: "min(400px, 88vw)", boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
        <span ref={l} style={key}>{touch ? "◀" : "←"}</span>
        <span style={{ fontSize: 28 }}>¡SUÉLTATE!</span>
        <span ref={r} style={key}>{touch ? "▶" : "→"}</span>
      </div>
      <div style={{ height: 20, border: "4px solid #140d12", background: "#fff", marginTop: 12, overflow: "hidden" }}>
        <div ref={bar} style={{ height: "100%", background: "#2f9e44", transformOrigin: "left", transform: "scaleX(0)" }} />
      </div>
      <div style={{ height: 6, background: "rgba(20,13,18,0.18)", marginTop: 6, overflow: "hidden" }}>
        <div ref={time} style={{ height: "100%", background: "#c4362f", transformOrigin: "left" }} />
      </div>
    </div>
  );
}
