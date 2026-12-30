import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame, type Vec3 } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { ComicPowerUp, PowerUpFontWarmup } from "./ComicPowerUp";

function vec3Distance(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function PowerUps() {
  const powerUps = useArcadeGame((s) => s.powerUps);
  const { removePowerUp, activatePowerUp, addPowerUp, addGrenadeToInventory, addScorePopup } = useArcadeGame.getState();
  const cinema = useArcadeGame((s) => s.phase === "cinema" && s.level !== 1);
  const { playGrenadePickup, playPowerUpPickup } = useAudio();
  
  const spawnTimer = useRef(0);
  const grenadeSpawnTimer = useRef(0);
  const lastSpawnPosition = useRef(0);
  const lastGrenadeSpawnPosition = useRef(0);
  const nextPowerUpType = useRef<"tripleShot" | "speedBoost" | "powerShot" | "rapidFire">("tripleShot");
  const nextPowerUpX = useRef(0);
  const powerUpRotation = useRef(0);
  
  useFrame((state, delta) => {
    const { powerUps, playerPosition, scrollPosition, level } = useArcadeGame.getState();
    spawnTimer.current += delta;
    grenadeSpawnTimer.current += delta;
    
    const isBossLevel = level === 7 || level === 14;
    
    const currentPowerUpCount = powerUps.filter(p => p.type !== "grenade" && !p.collected).length;
    const currentGrenadeCount = powerUps.filter(p => p.type === "grenade" && !p.collected).length;
    
    const powerUpLimitReached = isBossLevel && currentPowerUpCount >= 3;
    const grenadeLimitReached = isBossLevel && currentGrenadeCount >= 2;
    
    // En la plaza de toros los lanza el público (PlazaStage)
    const shouldSpawnPowerUp = isBossLevel
      ? (level !== 7 && !powerUpLimitReached && spawnTimer.current > 15)
      : (spawnTimer.current > 15 && scrollPosition - lastSpawnPosition.current > 10);
    
    if (shouldSpawnPowerUp) {
      spawnTimer.current = 0;
      lastSpawnPosition.current = scrollPosition;
      
      const spawnX = isBossLevel
        ? ((state.clock.getElapsedTime() * 137) % 36) - 18
        : nextPowerUpX.current;
      const spawnZ = isBossLevel
        ? 265 + ((state.clock.getElapsedTime() * 53) % 80)
        : scrollPosition + 15;
      
      addPowerUp({
        id: `powerup-${state.clock.getElapsedTime()}-${scrollPosition}`,
        position: { x: spawnX, y: 0.5, z: spawnZ },
        type: nextPowerUpType.current,
        collected: false,
      });
      
      const types: Array<"tripleShot" | "speedBoost" | "powerShot" | "rapidFire"> = ["tripleShot", "speedBoost", "powerShot", "rapidFire"];
      powerUpRotation.current = (powerUpRotation.current + 1) % types.length;
      nextPowerUpType.current = types[powerUpRotation.current];
      nextPowerUpX.current = ((state.clock.getElapsedTime() * 137) % 24) - 12;
    }
    
    const shouldSpawnGrenade = isBossLevel
      ? (level !== 7 && !grenadeLimitReached && grenadeSpawnTimer.current > 20)
      : (grenadeSpawnTimer.current > 25 && scrollPosition - lastGrenadeSpawnPosition.current > 20);
    
    if (shouldSpawnGrenade) {
      grenadeSpawnTimer.current = 0;
      lastGrenadeSpawnPosition.current = scrollPosition;
      
      const grenadeX = isBossLevel
        ? ((state.clock.getElapsedTime() * 97) % 30) - 15
        : ((state.clock.getElapsedTime() * 97) % 20) - 10;
      const grenadeZ = isBossLevel
        ? 270 + ((state.clock.getElapsedTime() * 71) % 70)
        : scrollPosition + 18;
      
      addPowerUp({
        id: `grenade-${state.clock.getElapsedTime()}-${scrollPosition}`,
        position: { x: grenadeX, y: 0.5, z: grenadeZ },
        type: "grenade",
        collected: false,
      });
    }
    
    powerUps.forEach(powerUp => {
      if (!powerUp.collected) {
        const distance = vec3Distance(powerUp.position, playerPosition);
        
        if (distance < 1) {
          if (powerUp.type === "grenade") {
            addGrenadeToInventory(1);
            playGrenadePickup();
            removePowerUp(powerUp.id);
          } else {
            let duration = 10;
            if (powerUp.type === "tripleShot") duration = 10;
            else if (powerUp.type === "speedBoost") duration = 8;
            else if (powerUp.type === "powerShot") duration = 12;
            else if (powerUp.type === "rapidFire") duration = 8;
            
            activatePowerUp(powerUp.type, duration, state.clock.getElapsedTime());
            
            // Reproducir sonido de power-up
            playPowerUpPickup();
            
            // Mostrar texto "POWER UP!" estilo arcade
            addScorePopup({
              id: `powerup-text-${state.clock.getElapsedTime()}`,
              position: { x: powerUp.position.x, y: powerUp.position.y + 2, z: powerUp.position.z },
              points: -1, // Valor especial para indicar que es texto de power-up
              lifetime: 1.0,
              maxLifetime: 1.0,
            });
            
            removePowerUp(powerUp.id);
          }
        }
      }
    });
  });
  
  // En la escena de Valencia no se ven (hay uno justo donde se transforma)
  return (
    <group visible={!cinema}>
      <PowerUpFontWarmup />
      {powerUps.map((powerUp) => (
        <group 
          key={powerUp.id} 
          position={[powerUp.position.x, powerUp.position.y, powerUp.position.z]}
        >
          <ComicPowerUp kind={powerUp.type} />
        </group>
      ))}
    </group>
  );
}
