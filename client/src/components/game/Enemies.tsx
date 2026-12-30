import { ActivistaEnemy } from "./ActivistaEnemy";
import { LiberadoEnemy } from "./Mariscada";
import { PetarderoEnemy } from "./Petarderos";
import { useArcadeGame, type Enemy } from "@/lib/stores/useArcadeGame";
import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { memo, useLayoutEffect, useMemo, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import * as THREE from "three";
import { PhotoHead } from "./PhotoHead";
import { PulpoPolitico, PulpoReady } from "./PulpoPolitico";
import { CangrejoVivo, VivoReady } from "./CangrejoVivo";
import { CangrejoPolitico, CangrejoReady } from "./CangrejoPolitico";
import { Jefa, JefaReady } from "./JefaViva";
import { PatinadorEnemy } from "./PatinadorEnemy";
import { BoothStand } from "./BoothStand";
import { cityTheme } from "./cityThemes";
import { SpawnFx } from "./SpawnFx";
import { PulpoFx } from "./PulpoFx";
import { AttackPose } from "./AttackFx";

// Función para calcular el color según el porcentaje de vida
function getHealthColor(healthPercent: number): string {
  if (healthPercent > 0.66) return "#ffff00"; // Amarillo (>66% vida)
  if (healthPercent > 0.33) return "#ff8800"; // Naranja (33-66% vida)
  return "#ff0000"; // Rojo (<33% vida)
}

function PoliticianEnemy({ level, isSpecial, health, maxHealth, dying }: { level: number; isSpecial?: boolean; health: number; maxHealth: number; dying?: boolean }) {
  const healthPercent = health / maxHealth;
  const hitColor = getHealthColor(healthPercent);
  // Pulpos en general; en Valencia y Bilbao, el cangrejo de la escena; en Sevilla, el dibujado
  const Politico = level === 4 || level === 6 ? CangrejoVivo : level === 5 ? CangrejoPolitico : PulpoPolitico;
  return <Politico health={health} maxHealth={maxHealth} special={isSpecial} dying={dying} hitColor={hitColor} />;
}

function GorillaEnemy({ faceTexture, isSpecial, health, maxHealth }: { faceTexture: THREE.Texture; isSpecial?: boolean; health: number; maxHealth: number }) {
  const healthPercent = health / maxHealth;
  const hitColor = getHealthColor(healthPercent);
  const showHitEffect = health < maxHealth;
  
  const bodyColor = isSpecial ? "#ffd700" : "#3d2914";
  const headColor = isSpecial ? "#e6c200" : "#2a1d0d";
  const emissiveColor = showHitEffect ? hitColor : (isSpecial ? "#ffd700" : "#000000");
  const emissiveIntensity = showHitEffect ? 0.8 : (isSpecial ? 0.4 : 0);
  
  return (
    <>
      <mesh position={[0, 0.6, 0]} castShadow>
        <boxGeometry args={[1.0, 1.2, 0.9]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} />
      </mesh>
      <mesh position={[0, 1.5, 0]} castShadow>
        <sphereGeometry args={[0.5, 12, 12]} />
        <meshStandardMaterial color={headColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity * 0.5} />
      </mesh>
      <PhotoHead texture={faceTexture} radius={0.85} position={[0, 2.05, -0.1]} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} health={health} />
      <mesh position={[-0.65, 0.4, 0]} castShadow>
        <boxGeometry args={[0.35, 1.0, 0.35]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} />
      </mesh>
      <mesh position={[0.65, 0.4, 0]} castShadow>
        <boxGeometry args={[0.35, 1.0, 0.35]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} />
      </mesh>
      <mesh position={[-0.3, -0.2, 0]} castShadow>
        <boxGeometry args={[0.3, 0.5, 0.3]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} />
      </mesh>
      <mesh position={[0.3, -0.2, 0]} castShadow>
        <boxGeometry args={[0.3, 0.5, 0.3]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} />
      </mesh>
    </>
  );
}

function PenguinEnemy({ faceTexture, isSpecial, health, maxHealth }: { faceTexture: THREE.Texture; isSpecial?: boolean; health: number; maxHealth: number }) {
  const healthPercent = health / maxHealth;
  const hitColor = getHealthColor(healthPercent);
  const showHitEffect = health < maxHealth;
  
  const bodyColor = isSpecial ? "#ffd700" : "#1a1a1a";
  const emissiveColor = showHitEffect ? hitColor : (isSpecial ? "#ffd700" : "#000000");
  const emissiveIntensity = showHitEffect ? 0.8 : (isSpecial ? 0.4 : 0);
  
  return (
    <>
      <mesh position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[0.6, 1.0, 0.5]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} />
      </mesh>
      <mesh position={[0, 0.5, -0.2]} castShadow>
        <boxGeometry args={[0.4, 0.8, 0.1]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0, 1.2, 0]} castShadow>
        <sphereGeometry args={[0.3, 12, 12]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity * 0.5} />
      </mesh>
      <PhotoHead texture={faceTexture} radius={0.8} position={[0, 1.75, -0.05]} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} health={health} />
      <mesh position={[-0.4, 0.5, 0]} rotation={[0, 0, -0.4]} castShadow>
        <boxGeometry args={[0.35, 0.12, 0.2]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} />
      </mesh>
      <mesh position={[0.4, 0.5, 0]} rotation={[0, 0, 0.4]} castShadow>
        <boxGeometry args={[0.35, 0.12, 0.2]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} />
      </mesh>
      <mesh position={[-0.15, -0.15, 0]} castShadow>
        <boxGeometry args={[0.2, 0.3, 0.25]} />
        <meshStandardMaterial color="#ff8c00" emissive={emissiveColor} emissiveIntensity={emissiveIntensity * 0.3} />
      </mesh>
      <mesh position={[0.15, -0.15, 0]} castShadow>
        <boxGeometry args={[0.2, 0.3, 0.25]} />
        <meshStandardMaterial color="#ff8c00" emissive={emissiveColor} emissiveIntensity={emissiveIntensity * 0.3} />
      </mesh>
    </>
  );
}

function ToucanEnemy({ faceTexture, enraged, enragedProgress }: { faceTexture: THREE.Texture; enraged?: boolean; enragedProgress?: number }) {
  // Colores cuando está enraged
  const bodyColor = enraged ? "#ff0000" : "#1a1a1a";
  const emissiveColor = enraged ? "#ff0000" : "#000000";
  const emissiveIntensity = enraged ? 0.8 : 0;
  
  // Generar posiciones de tucanes fantasma para el modo SUMAR
  const ghostPositions = enraged && enragedProgress !== undefined ? [
    { x: -3, z: 0, opacity: 0.6 },
    { x: 3, z: 0, opacity: 0.6 },
    { x: -1.5, z: -2, opacity: 0.4 },
    { x: 1.5, z: -2, opacity: 0.4 },
  ] : [];
  
  const renderToucanBody = (isGhost: boolean, opacity: number = 1) => (
    <>
      <mesh position={[0, 0.8, 0]} castShadow>
        <boxGeometry args={[1.4, 1.6, 1.2]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} transparent={isGhost} opacity={opacity} />
      </mesh>
      <mesh position={[0, 0.8, -0.5]} castShadow>
        <boxGeometry args={[1.0, 1.2, 0.2]} />
        <meshStandardMaterial color="#ffffff" transparent={isGhost} opacity={opacity} />
      </mesh>
      <mesh position={[0, 2.0, 0]} castShadow>
        <sphereGeometry args={[0.7, 12, 12]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} transparent={isGhost} opacity={opacity} />
      </mesh>
      <PhotoHead texture={faceTexture} radius={1.6} position={[0, 3.0, -0.2]} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} opacity={opacity} />
      <mesh position={[0, 1.8, -1.0]} rotation={[0.2, 0, 0]}>
        <boxGeometry args={[0.5, 0.35, 1.4]} />
        <meshStandardMaterial color="#ff6600" transparent={isGhost} opacity={opacity} />
      </mesh>
      <mesh position={[0, 1.85, -1.6]}>
        <boxGeometry args={[0.35, 0.25, 0.25]} />
        <meshStandardMaterial color="#ffff00" transparent={isGhost} opacity={opacity} />
      </mesh>
      <mesh position={[-0.9, 0.6, 0]} rotation={[0, 0, -0.5]} castShadow>
        <boxGeometry args={[0.25, 1.2, 0.6]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} transparent={isGhost} opacity={opacity} />
      </mesh>
      <mesh position={[0.9, 0.6, 0]} rotation={[0, 0, 0.5]} castShadow>
        <boxGeometry args={[0.25, 1.2, 0.6]} />
        <meshStandardMaterial color={bodyColor} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} transparent={isGhost} opacity={opacity} />
      </mesh>
      <mesh position={[-1.0, 3.8, -0.4]}>
        <coneGeometry args={[0.3, 0.7, 8]} />
        <meshStandardMaterial color="#ffd700" emissive="#ffd700" emissiveIntensity={enraged ? 1.5 : 0.5} transparent={isGhost} opacity={opacity} />
      </mesh>
      <mesh position={[1.0, 3.8, -0.4]}>
        <coneGeometry args={[0.3, 0.7, 8]} />
        <meshStandardMaterial color="#ffd700" emissive="#ffd700" emissiveIntensity={enraged ? 1.5 : 0.5} transparent={isGhost} opacity={opacity} />
      </mesh>
    </>
  );
  
  return (
    <group>
      {renderToucanBody(false)}
      {ghostPositions.map((pos, i) => (
        <group key={i} position={[pos.x, 0, pos.z]}>
          {renderToucanBody(true, pos.opacity)}
        </group>
      ))}
    </group>
  );
}

function BoothEnemy({ health, maxHealth }: { health: number; maxHealth: number }) {
  return <BoothStand health={health} maxHealth={maxHealth} hitColor={getHealthColor(health / maxHealth)} />;
}

const FACES = {
  gorilla: "/textures/oscar_puente_face.png",
  penguin: "/textures/felix_bolanos_face.jpg",
  toucan: "/textures/yolanda_diaz_face.png",
  liberado: "/textures/sindicalista_face.png",
};
// La lista solo se rehace cuando entra o sale un enemigo; cada uno, cuando cambia algo que se ve (vida, muerte…).
// Lo que cambia a cada imagen (dónde está, cómo cae) se le pone directamente, sin pasar por React.
export function Enemies() {
  // Se cargan aquí, al empezar, y no con el primer enemigo
  const faces = useFaces();
  const ids = useArcadeGame(useShallow((s) => s.enemies.map((e) => e.id)));
  return (
    <group>
      <PulpoReady />
      <CangrejoReady />
      <VivoReady />
      <JefaReady />
      {ids.map((id) => <Foe key={id} id={id} faces={faces} />)}
    </group>
  );
}

const look = (e: Enemy) => ({
  type: e.type, health: e.health, maxHealth: e.maxHealth, isSpecial: e.isSpecial, dying: e.dying, fx: e.fx, spawnTime: e.spawnTime,
  enraged: e.enraged, enragedProgress: e.enragedProgress,
});
// (las activistas y el del patinete tienen su propia caída)
const ownFall = (e: Enemy) => e.type === "militante" || e.type === "scooter" || e.type === "boss";

const Foe = memo(function Foe({ id, faces }: { id: string; faces: Faces }) {
  const level = useArcadeGame((s) => s.level);
  const last = useRef<Enemy>(useArcadeGame.getState().enemies.find((e) => e.id === id)!);
  const enemy = useArcadeGame(useShallow((s) => look(s.enemies.find((e) => e.id === id) ?? last.current)));
  const start = useMemo(() => ({ ...last.current.position, side: Math.sign(last.current.initialX) || 1 }), []);
  const box = useRef<THREE.Group>(null);
  const place = () => {
    const e = useArcadeGame.getState().enemies.find((q) => q.id === id), g = box.current;
    if (!e || !g) return;
    last.current = e;
    // Al morir cae hacia adelante, con la cara hacia arriba
    const k = e.dying && !ownFall(e) ? e.dyingProgress || 0 : 0;
    g.position.set(e.position.x, e.position.y - k * 0.8, e.position.z);
    g.rotation.x = k * (Math.PI / 2);
  };
  useLayoutEffect(place);
  useFrame(place);

  return (
    <group ref={box}>
      <FoeBody enemy={{ ...enemy, id, ...start }} level={level} faces={faces} />
    </group>
  );
});
type Faces = Record<keyof typeof FACES, THREE.Texture>;
export const useFaces = (): Faces => useTexture(FACES);
export const ENTRANCES_WARM = ["drop", "leap", "bounce", "manhole"] as const; // Warmup.tsx monta uno de cada

// El dibujo de un enemigo, sin su sitio
type Drawn = Partial<ReturnType<typeof look>> & Pick<Enemy, "id" | "type" | "health" | "maxHealth" | "spawnTime"> & { x?: number; z?: number; side?: number };
export function FoeBody({ enemy, level, faces }: { enemy: Drawn; level: number; faces: Faces }) {
  const { id, x = 0, z = 0, side = 1 } = enemy;
  return (
    <>
      {enemy.type === "politician" && enemy.fx && enemy.fx !== "drop" && (
        <PulpoFx id={id} fx={enemy.fx} spawnTime={enemy.spawnTime} side={side} x={x} z={z}>
          <AttackPose id={id} style="hop">
            <PoliticianEnemy level={level} isSpecial={enemy.isSpecial} health={enemy.health} maxHealth={enemy.maxHealth} dying={enemy.dying} />
          </AttackPose>
        </PulpoFx>
      )}
      {enemy.type === "politician" && (!enemy.fx || enemy.fx === "drop") && (
        <SpawnFx kind={level >= 4 && level <= 6 ? "dig" : "drop"} spawnTime={enemy.spawnTime}>
          <AttackPose id={id} style={level >= 4 && level <= 6 ? "orb" : "hop"}>
            <PoliticianEnemy level={level} isSpecial={enemy.isSpecial} health={enemy.health} maxHealth={enemy.maxHealth} dying={enemy.dying} />
          </AttackPose>
        </SpawnFx>
      )}
      {enemy.type === "boss" && (
        <Jefa id={id} />
      )}
      {enemy.type === "gorilla" && (
        <AttackPose id={id} mouth={[0, 1.6, -1.1]}>
          <GorillaEnemy faceTexture={faces.gorilla} isSpecial={enemy.isSpecial} health={enemy.health} maxHealth={enemy.maxHealth} />
        </AttackPose>
      )}
      {enemy.type === "penguin" && (
        <AttackPose id={id} mouth={[0, 1.5, -0.9]}>
          <PenguinEnemy faceTexture={faces.penguin} isSpecial={enemy.isSpecial} health={enemy.health} maxHealth={enemy.maxHealth} />
        </AttackPose>
      )}
      {enemy.type === "toucan" && (
        <ToucanEnemy faceTexture={faces.toucan} enraged={enemy.enraged} enragedProgress={enemy.enragedProgress} />
      )}
      {enemy.type === "scooter" && (
        <PatinadorEnemy id={id} look={level % 2 ? "gorra" : "pelo"} />
      )}
      {enemy.type === "liberado" && (
        <group rotation={[0, Math.PI, 0]}>
          <LiberadoEnemy id={id} face={faces.liberado} health={enemy.health} />
        </group>
      )}
      {enemy.type === "petardero" && (
        <group rotation={[0, Math.PI, 0]}>
          <PetarderoEnemy id={id} />
        </group>
      )}
      {enemy.type === "militante" && <ActivistaEnemy id={id} />}
      {enemy.type === "booth" && (
        <BoothEnemy health={enemy.health} maxHealth={enemy.maxHealth} />
      )}
    </>
  );
}
