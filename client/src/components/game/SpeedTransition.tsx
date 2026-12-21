import { useEffect, useRef } from "react";

// Efecto de velocidad para la transición a la huida en moto: desenfoque del lienzo 3D y
// líneas de velocidad que salen del centro. Lo animan Blockade (al acelerar) y RideStage
// (al empezar, se va quitando).
export const speedFx = { blur: 0, lines: 0 };
// Telón de luz para salir de la transición: tapa el cambio al nivel (que tarda un momento en
// montarse) y se retira cuando el nivel ya está dibujado
export const curtain = { target: 0, value: 0 };

export function SpeedTransition() {
  const lines = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const veilT = useRef(0);
  useEffect(() => {
    let raf = 0;
    let last = -1;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const canvas = document.querySelector("canvas");
      const b = Math.round(speedFx.blur * 10) / 10;
      if (canvas && b !== last) {
        canvas.style.filter = b > 0.05 ? `blur(${b}px) saturate(${1 + b * 0.04})` : "";
        last = b;
      }
      // El telón sube rápido (0,35 s) y baja algo más despacio (0,5 s)
      const now = performance.now();
      const dt = Math.min(0.05, (now - (veilT.current || now)) / 1000);
      veilT.current = now;
      const d = curtain.target - curtain.value;
      curtain.value += Math.sign(d) * Math.min(Math.abs(d), dt * (d > 0 ? 2.9 : 2));
      if (veil.current) veil.current.style.opacity = String(curtain.value);
      if (lines.current) {
        lines.current.style.opacity = String(Math.min(1, speedFx.lines));
        lines.current.style.transform = `scale(${1 + ((performance.now() / 90) % 1) * 0.08})`;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <>
    <div
      ref={veil}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 801,
        pointerEvents: "none",
        opacity: 0,
        background: "radial-gradient(circle at 50% 45%, #ffffff 0%, #fff6e0 45%, #f2e2c0 100%)",
      }}
    />
    <div
      ref={lines}
      style={{
        position: "fixed",
        inset: "-10%",
        zIndex: 800,
        pointerEvents: "none",
        opacity: 0,
        // Rayas blancas finas en abanico desde el centro, más visibles en los bordes
        background:
          "repeating-conic-gradient(from 0deg at 50% 45%, rgba(255,255,255,0) 0deg 4deg, rgba(255,255,255,0.55) 4deg 4.6deg, rgba(255,255,255,0) 4.6deg 9deg)",
        WebkitMaskImage: "radial-gradient(circle at 50% 45%, transparent 0%, transparent 22%, black 60%)",
        maskImage: "radial-gradient(circle at 50% 45%, transparent 0%, transparent 22%, black 60%)",
      }}
    />
    </>
  );
}
