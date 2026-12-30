import { useEffect, useState } from "react";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { rideAmmo, rideInfo } from "./RideStage";
import { RIDES, rideNames } from "./rideConfig";

// Marcador de la minifase en moto: recorrido de ciudad a ciudad, cartel de salida
// y cartel de choque antes de repetir el tramo.
const card: React.CSSProperties = {
  background: "#ffd23a",
  border: "4px solid #140d12",
  boxShadow: "6px 6px 0 #140d12",
  color: "#140d12",
  fontFamily: "'Inter', system-ui, sans-serif",
  fontWeight: 900,
  textAlign: "center",
};

export function RideHUD() {
  const ride = useArcadeGame((s) => s.ride);
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!ride) return;
    const id = setInterval(() => setTick((n) => n + 1), 80);
    return () => clearInterval(id);
  }, [ride]);
  if (!ride) return null;

  const { from, to } = rideNames(ride.from);
  const p = rideInfo.progress;
  const since = performance.now() - rideInfo.startedAt;
  const scooter = RIDES[ride.from]?.vehicle === "patin";
  const car = RIDES[ride.from]?.vehicle === "coche";
  const heli = RIDES[ride.from]?.vehicle === "heli";
  const avion = RIDES[ride.from]?.vehicle === "avion";
  const touch = typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
  const showIntro = rideInfo.phase !== "crash" && rideInfo.cut < 0 && since < ((scooter || car || heli || avion) && rideInfo.attempt === 1 ? (heli || avion ? 6500 : 5200) : 2600);

  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 900 }}>
      {rideInfo.cut >= 0 && <PackScene t={rideInfo.cut} touch={touch} />}
      {rideInfo.hint > 0 && rideInfo.phase === "go" && (
        <div style={{ position: "absolute", bottom: "9%", left: "50%", transform: "translateX(-50%) rotate(-1.5deg)", ...card, padding: "8px 20px", fontSize: 18, whiteSpace: "nowrap" }}>
          {touch ? "◀ ◀  ▶ ▶" : "← ←  o  → →"} <span style={{ color: "#c4362f" }}>EMPUJA</span> · {touch ? "▲" : "↑"} <span style={{ color: "#c4362f" }}>SALTA</span> y fallan
        </div>
      )}
      {/* Recorrido */}
      <div style={{ visibility: rideInfo.cut >= 0 ? "hidden" : "visible", position: "absolute", top: 14, left: "50%", transform: "translateX(-50%)", width: "min(560px, 70vw)", ...card, padding: "6px 14px 10px", fontSize: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", letterSpacing: 1 }}>
          <span>{from.toUpperCase()}</span>
          <span>{to.toUpperCase()}</span>
        </div>
        <div style={{ position: "relative", height: 12, marginTop: 6, background: "#fff6d6", border: "3px solid #140d12", borderRadius: 8 }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${p * 100}%`, background: "#e8392f", borderRadius: 5 }} />
          <div style={{ position: "absolute", top: -14, left: `calc(${p * 100}% - 14px)`, fontSize: 24, transform: "scaleX(-1)" }}>{scooter ? "🛴" : car ? "🚗" : heli ? "🚁" : avion ? "✈️" : "🏍️"}</div>
        </div>
      </div>

      {avion && (
        <div style={{ position: "absolute", bottom: 18, right: 18, ...card, padding: "6px 14px", fontSize: 22, display: "flex", alignItems: "center", gap: 8, opacity: rideAmmo.missiles > 0 ? 1 : 0.55 }}>
          <span style={{ fontSize: 26 }}>🚀</span>× {rideAmmo.missiles}
          <span style={{ fontSize: 12, letterSpacing: 1, marginLeft: 4 }}>{touch ? "GRANADA" : "Z"}</span>
        </div>
      )}
      {showIntro && (
        <div style={{ position: "absolute", top: "34%", left: "50%", transform: "translate(-50%, -50%) rotate(-3deg)", ...card, padding: "14px 28px", animation: "ridePop 0.35s ease-out" }}>
          <div style={{ fontSize: 40, lineHeight: 1 }}>{scooter ? "¡HUYE EN PATINETE!" : car ? "¡HUYE EN COCHE!" : heli ? "¡HUYE EN HELICÓPTERO!" : avion ? "¡HUYE EN AVIÓN!" : "¡HUYE EN MOTO!"}</div>
          {avion ? (
            <>
              <div style={{ fontSize: 13, letterSpacing: 2, color: "#c4362f", marginTop: 10 }}>¡A LOS MANDOS!</div>
              <div style={{ fontSize: 15, marginTop: 4, fontWeight: 800 }}>
                Muévete por toda la pantalla con <b>{touch ? "las flechas" : "↑ ↓ ← → (o W A S D)"}</b>, también en diagonal
                <br />
                Doble toque <b>{touch ? "◀ ◀ o ▶ ▶" : "← ← o → →"}</b>: tonel completo para esquivar
                <br />
                {touch ? "DISPARO" : "ESPACIO"} dispara · recoge las cajas de misiles y lánzalos con <b>{touch ? "GRANADA" : "Z"}</b>
              </div>
            </>
          ) : heli ? (
            <>
              <div style={{ fontSize: 13, letterSpacing: 2, color: "#c4362f", marginTop: 10 }}>¡MOVIMIENTOS NUEVOS!</div>
              <div style={{ fontSize: 15, marginTop: 4, fontWeight: 800 }}>
                Mantén <b>{touch ? "▲" : "↑ (o W)"}</b> para volar raso y pasar por debajo de los puentes
                <br />
                Doble toque <b>{touch ? "◀ ◀ o ▶ ▶" : "← ← o → →"}</b>: alabeo rápido para esquivar misiles y obuses
                <br />
                Tanques y lanzamisiles · {touch ? "DISPARO" : "ESPACIO"} dispara
              </div>
            </>
          ) : car ? (
            <div style={{ fontSize: 15, marginTop: 8, fontWeight: 800 }}>
              ¡Te persigue la policía! Esquiva sus disparos · 5 impactos y la patrulla salta por los aires
              <br />
              Esquiva barricadas y fuego · Salta por las rampas · {touch ? "DISPARO" : "ESPACIO"} dispara
            </div>
          ) : scooter ? (
            <>
              <div style={{ fontSize: 13, letterSpacing: 2, color: "#c4362f", marginTop: 10 }}>¡MOVIMIENTO NUEVO!</div>
              <div style={{ fontSize: 22, lineHeight: 1.1 }}>SALTO {touch ? "▲" : "↑"}</div>
              <div style={{ fontSize: 15, marginTop: 4, fontWeight: 800 }}>
                {touch ? <>Pulsa <b>▲</b> para saltar</> : <>Pulsa <b>↑ (o W)</b> para saltar</>} las cadenas de pinchos de la policía
                <br />
                Esquiva barricadas y fuego · Salta por las rampas · {touch ? "DISPARO" : "ESPACIO"} dispara
              </div>
            </>
          ) : (
            <div style={{ fontSize: 15, marginTop: 8, fontWeight: 800 }}>Esquiva barricadas y fuego · Salta por las rampas · ESPACIO dispara</div>
          )}
          {rideInfo.attempt > 1 && <div style={{ fontSize: 14, marginTop: 6, color: "#e8392f" }}>INTENTO {rideInfo.attempt}</div>}
          {rideInfo.warn && <div style={{ fontSize: 15, marginTop: 6, background: "#e8392f", color: "#fff", padding: "4px 12px" }}>{rideInfo.warn}</div>}
        </div>
      )}

      {rideInfo.phase === "crash" && (
        <div style={{ position: "absolute", top: "36%", left: "50%", transform: "translate(-50%, -50%) rotate(4deg)", ...card, background: "#e8392f", color: "#fff", padding: "14px 30px", animation: "ridePop 0.3s ease-out" }}>
          <div style={{ fontSize: 50, lineHeight: 1, WebkitTextStroke: "2px #140d12" }}>{rideInfo.crash}</div>
          <div style={{ fontSize: 16, marginTop: 8 }}>¡Otra vez desde el principio!</div>
          {rideInfo.penalty && <div style={{ fontSize: 19, marginTop: 10, background: "#ffd23a", color: "#140d12", border: "3px solid #140d12", padding: "6px 14px" }}>{rideInfo.penalty}</div>}
        </div>
      )}
      <style>{`@keyframes ridePop { 0% { transform: translate(-50%, -50%) scale(0.3) } 70% { transform: translate(-50%, -50%) scale(1.12) } 100% { transform: translate(-50%, -50%) scale(1) } }`}</style>
    </div>
  );
}

// Texto de la escena de los patinadores (las viñetas las pinta SkatePack.tsx sobre el juego)
function PackScene({ t, touch }: { t: number; touch: boolean }) {
  useEffect(() => {
    const skip = (e: KeyboardEvent) => e.code === "Enter" && (rideInfo.cut = -1);
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, []);
  return (
    <div onPointerDown={() => (rideInfo.cut = -1)} style={{ position: "fixed", inset: 0, pointerEvents: "auto", fontFamily: "'Inter', system-ui, sans-serif", fontWeight: 900, color: "#140d12", textAlign: "center" }}>
      {t > 0.25 && <div style={{ position: "absolute", left: "max(110px, 11%)", top: "6%", background: "#fff6d6", border: "4px solid #140d12", boxShadow: "5px 5px 0 #140d12", padding: "8px 16px", fontSize: "clamp(15px, 2vw, 26px)", transform: "rotate(-1.5deg)" }}>Mientras tanto, por detrás…</div>}
      {t > 1.0 && <div style={{ position: "absolute", left: "5%", bottom: "6%", background: "#fff", border: "4px solid #140d12", borderRadius: 18, padding: "6px 16px", fontSize: "clamp(14px, 1.8vw, 24px)", transform: "rotate(2deg)" }}>¡A por él!</div>}
      {t > 1.55 && (
        <div style={{ position: "absolute", left: "52%", right: "4%", bottom: "4%", height: "33%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "1vh" }}>
          <div style={{ fontSize: "clamp(26px, 5vw, 72px)", lineHeight: 1, color: "#e8392f", WebkitTextStroke: "0.16em #140d12", paintOrder: "stroke fill", transform: "rotate(-3deg)" }}>¡A EMPUJONES!</div>
          <div style={{ fontSize: "clamp(13px, 1.7vw, 24px)" }}>Doble toque {touch ? "◀ ◀ o ▶ ▶" : "← ← o → →"}: empuja</div>
          <div style={{ fontSize: "clamp(12px, 1.4vw, 19px)", fontWeight: 800 }}>Estámpalos contra las barricadas</div>
        </div>
      )}
      <div style={{ position: "absolute", right: "max(76px, 7%)", top: "5.5%", fontSize: 13, background: "#fff6d6", border: "2px solid #140d12", padding: "2px 8px" }}>{touch ? "Toca" : "INTRO"}: saltar</div>
    </div>
  );
}
