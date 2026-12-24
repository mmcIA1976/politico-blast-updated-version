import { useEffect, useState } from "react";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

// Lo primero que se ve: la granada y «PULSAR». Los navegadores no dejan sonar nada hasta que se
// pulsa algo, así que aquí arranca la música, y detrás aparece la portada (ya cargada debajo)
const OUT = 550; // ms que tarda en irse
const CSS = `
@keyframes intro-in { from { opacity: 0; transform: scale(0.8) rotate(-7deg); } to { opacity: 1; transform: none; } }
@keyframes intro-rock { 0%, 100% { transform: rotate(-2.5deg); } 50% { transform: rotate(2.5deg) scale(1.03); } }
@keyframes intro-blink { 0%, 55%, 100% { opacity: 1; } 78% { opacity: 0.25; } }
@keyframes intro-go { 0% { transform: scale(1); } 25% { transform: scale(0.92) rotate(-5deg); } 100% { transform: scale(1.9) rotate(9deg); } }
@media (prefers-reduced-motion: reduce) { .intro * { animation: none !important; } }`;

export function IntroScreen() {
  const intro = useArcadeGame((s) => s.intro);
  const endIntro = useArcadeGame((s) => s.endIntro);
  const [gone, setGone] = useState(!intro);

  // También vale cualquier tecla
  useEffect(() => {
    if (!intro) return;
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || ["Shift", "Control", "Alt", "Meta", "Escape"].includes(e.key) || /^F\d/.test(e.key)) return;
      endIntro();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [intro, endIntro]);
  useEffect(() => {
    if (intro) return;
    const id = window.setTimeout(() => setGone(true), OUT);
    return () => clearTimeout(id);
  }, [intro]);
  if (gone) return null;

  return (
    <button
      className="intro"
      aria-label="Pulsar para empezar"
      onClick={endIntro}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 10,
        width: "100%",
        height: "100%",
        padding: "3vh 16px",
        border: 0,
        background: "#000",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "3.5vh",
        overflow: "hidden",
        fontFamily: "'Inter', sans-serif",
        opacity: intro ? 1 : 0,
        pointerEvents: intro ? "auto" : "none",
        transition: `opacity ${OUT}ms ease-in`,
      }}
    >
      <style>{CSS}</style>
      <span style={{ display: "block", animation: intro ? "intro-in 0.6s ease-out" : `intro-go ${OUT}ms ease-in forwards` }}>
        <img
          src="/textures/intro_granada.webp"
          alt=""
          draggable={false}
          style={{ display: "block", maxHeight: "66vh", maxWidth: "84vw", animation: intro ? "intro-rock 2.6s ease-in-out infinite" : undefined }}
        />
      </span>
      <span
        style={{
          fontSize: "clamp(2rem, 7vh, 4.2rem)",
          fontWeight: 900,
          lineHeight: 1,
          color: "#ffdd00",
          letterSpacing: "0.18em",
          marginRight: "-0.18em",
          textShadow: "3px 3px 0 #c00",
          animation: intro ? "intro-blink 1.4s ease-in-out infinite" : undefined,
        }}
      >
        PULSAR
      </span>
    </button>
  );
}
