import { useState, useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

export function BossHealthBar() {
  const boss = useArcadeGame(useShallow((s) => {
    const e = s.enemies.find((e) => e.type === "boss" || e.type === "toucan");
    return e ? { type: e.type, health: e.health, maxHealth: e.maxHealth } : null;
  }));
  const cinema = useArcadeGame((s) => s.phase === "cinema");
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
        window.innerWidth <= 1024
      );
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  if (!boss || cinema) return null;

  const isToucan = boss.type === "toucan";
  const maxHealth = boss.maxHealth;
  const healthPercentage = (boss.health / maxHealth) * 100;
  const bossName = isToucan ? "YOLANDA DÍAZ" : "LA JEFA";

  if (isMobile) {
    return (
      <div style={{
        position: "fixed",
        top: "6px",
        left: "50%",
        transform: "translateX(-50%)",
        width: "180px",
        zIndex: 500,
        background: "rgba(0, 0, 0, 0.75)",
        padding: "4px 8px",
        borderRadius: "6px",
        border: "1px solid #ffd700",
        pointerEvents: "none",
        touchAction: "none",
      }}>
        <div style={{
          color: "#ffd700",
          fontSize: "10px",
          fontWeight: "bold",
          textAlign: "center",
          letterSpacing: "1px",
          marginBottom: "2px",
        }}>
          {bossName}
        </div>
        <div style={{
          width: "100%",
          height: "10px",
          background: "#333",
          borderRadius: "3px",
          overflow: "hidden",
          border: "1px solid #666"
        }}>
          <div style={{
            width: `${healthPercentage}%`,
            height: "100%",
            background: healthPercentage > 50 ? "#ef4444" : healthPercentage > 25 ? "#f59e0b" : "#dc2626",
            transition: "width 0.3s ease",
          }}></div>
        </div>
        <div style={{
          color: "#fff",
          fontSize: "9px",
          marginTop: "1px",
          textAlign: "center"
        }}>
          {boss.health}/{maxHealth}
        </div>
      </div>
    );
  }

  // Fino y pegado arriba, para que no tape al jefe cuando está al fondo
  return (
    <div style={{ position: "fixed", top: "10px", left: "50%", transform: "translateX(-50%)", width: "420px", maxWidth: "50vw", zIndex: 500, display: "flex", alignItems: "center", gap: "10px", background: "rgba(0, 0, 0, 0.7)", padding: "5px 12px", borderRadius: "8px", border: "2px solid #ffd700", pointerEvents: "none", touchAction: "none" }}>
      <div style={{ color: "#ffd700", fontSize: "14px", fontWeight: "bold", letterSpacing: "1.5px", whiteSpace: "nowrap" }}>{bossName}</div>
      <div style={{ flex: 1, height: "14px", background: "#333", borderRadius: "4px", overflow: "hidden", border: "1px solid #666" }}>
        <div style={{ width: `${healthPercentage}%`, height: "100%", background: healthPercentage > 50 ? "#ef4444" : healthPercentage > 25 ? "#f59e0b" : "#dc2626", transition: "width 0.3s ease" }}></div>
      </div>
      <div style={{ color: "#fff", fontSize: "13px", whiteSpace: "nowrap" }}>{Math.max(0, boss.health)} / {maxHealth}</div>
    </div>
  );
}
