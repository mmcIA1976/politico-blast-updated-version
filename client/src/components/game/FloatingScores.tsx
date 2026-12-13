import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { Text, Billboard } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import scoreFont from "@fontsource/inter/files/inter-latin-800-normal.woff?url";

// Todos los caracteres que pueden aparecer; así la fuente se prepara una sola vez al inicio
const SCORE_CHARS = "+-0123456789 ARMOx2POWERUP!¡ZSBKCHT";

const MAX_VISIBLE_POPUPS = 15;
const WORDS = ["¡PAM!", "¡ZAS!", "¡BOOM!", "¡KAPOW!", "¡CRASH!", "¡POW!"];
const BURST_COLORS = [
  ["#ffd400", "#ff3b1f"],
  ["#ffffff", "#ffb000"],
  ["#7fe0ff", "#ffd400"],
];

// Estrella de cómic con puntas irregulares
function starGeometry(spikes: number, outer: number, inner: number, seed: number) {
  const shape = new THREE.Shape();
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? outer * (0.85 + rnd() * 0.3) : inner;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad * 0.8;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

const STARS = [7, 13, 29].map((seed) => ({
  ink: starGeometry(11, 1.25, 0.82, seed),
  outer: starGeometry(11, 1.12, 0.72, seed),
  inner: starGeometry(11, 0.72, 0.5, seed + 1),
}));

function hash(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function FloatingScores() {
  const scorePopups = useArcadeGame((state) => state.scorePopups);

  // Limitar cantidad de popups visibles para mejorar rendimiento
  const visiblePopups = useMemo(() => scorePopups.slice(-MAX_VISIBLE_POPUPS), [scorePopups]);

  return (
    <group>
      {/* Texto invisible que fuerza la carga de la fuente durante la carga inicial */}
      <Text font={scoreFont} characters={SCORE_CHARS} visible={false}>0</Text>
      {visiblePopups.map((popup) => {
        const progress = 1 - popup.lifetime / popup.maxLifetime;
        const opacity = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;

        // Si points es 0, mostrar "ARMOR x2" (blindaje de caseta)
        // Si points es -1, mostrar "POWER UP!"
        const isArmorText = popup.points === 0;
        const isPowerUpText = popup.points === -1;

        if (isArmorText || isPowerUpText) {
          const textScale = 1 + progress * 0.8;
          return (
            <Billboard key={popup.id} position={[popup.position.x, popup.position.y, popup.position.z]}>
              <Text
                fontSize={1.2 * textScale}
                color={isArmorText ? "#00bfff" : "#00ff00"}
                anchorX="center"
                anchorY="middle"
                font={scoreFont}
                characters={SCORE_CHARS}
                outlineWidth={isPowerUpText ? 0.1 : 0.06}
                outlineColor="#000000"
                fillOpacity={opacity}
                outlineOpacity={opacity}
                letterSpacing={isPowerUpText ? 0.05 : 0}
              >
                {isArmorText ? "ARMOR x2" : "POWER UP!"}
              </Text>
            </Billboard>
          );
        }

        // Enemigo eliminado: estallido de cómic con onomatopeya y puntos
        const h = hash(popup.id);
        const word = WORDS[h % WORDS.length];
        const star = STARS[h % STARS.length];
        const [fill, core] = BURST_COLORS[(h >> 3) % BURST_COLORS.length];
        const pop = progress < 0.12 ? (progress / 0.12) * 1.25 : progress < 0.22 ? 1.25 - ((progress - 0.12) / 0.1) * 0.25 : 1 + (progress - 0.22) * 0.15;
        const tiltZ = ((h % 7) - 3) * 0.06;

        return (
          <Billboard key={popup.id} position={[popup.position.x, popup.position.y + progress * 0.6, popup.position.z]}>
            <group scale={pop * 1.5} rotation={[0, 0, tiltZ]}>
              <mesh geometry={star.ink} position={[0, 0, -0.03]} renderOrder={10}>
                <meshBasicMaterial color="#140d12" transparent opacity={opacity} depthWrite={false} toneMapped={false} />
              </mesh>
              <mesh geometry={star.outer} position={[0, 0, -0.02]} renderOrder={11}>
                <meshBasicMaterial color={fill} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
              </mesh>
              <mesh geometry={star.inner} position={[0, 0, -0.01]} renderOrder={12}>
                <meshBasicMaterial color={core} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
              </mesh>
              <Text
                fontSize={0.52}
                color="#ffffff"
                anchorX="center"
                anchorY="middle"
                font={scoreFont}
                characters={SCORE_CHARS}
                outlineWidth={0.07}
                outlineColor="#140d12"
                fillOpacity={opacity}
                outlineOpacity={opacity}
                renderOrder={13}
              >
                {word}
              </Text>
              <Text
                position={[0, -0.95, 0]}
                fontSize={0.42}
                color="#ffd400"
                anchorX="center"
                anchorY="middle"
                font={scoreFont}
                characters={SCORE_CHARS}
                outlineWidth={0.06}
                outlineColor="#140d12"
                fillOpacity={opacity}
                outlineOpacity={opacity}
                renderOrder={13}
              >
                {`+${popup.points}`}
              </Text>
            </group>
          </Billboard>
        );
      })}
    </group>
  );
}
