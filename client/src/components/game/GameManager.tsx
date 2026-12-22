import { blockadeZ, hasRide } from "./rideConfig";
import { sfxPlayerShot, sfxEnemyShot, sfxEnemyHit, sfxGrenade } from "@/lib/retroSfx";
import { vfx } from "./Vfx";
import { playerDodge } from "@/lib/stores/playerPositionRef";
import { useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";
import { cityTheme, monumentZone } from "./cityThemes";
import { useArcadeGame, type Vec3, type Enemy, type PlayerBulletStyle } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { getNextLevel } from "./systems/progressionSystem";
import { levelLength as levelLengthOf, levelStart } from "./rideConfig";
import { throwBarreno, BARRENOS } from "./Petarderos";
import { throwPepino } from "./ActivistaEnemy";
import { throwMarisco, MESAS_VOLCADAS } from "./Mariscada";

enum Controls {
  forward = "forward",
  back = "back",
  left = "left",
  right = "right",
  shoot = "shoot",
  grenade = "grenade",
}

const tempVec3A = new THREE.Vector3();
const tempVec3B = new THREE.Vector3();
const tempVec3C = new THREE.Vector3();

function isBossEnemyType(type: Enemy["type"]): boolean {
  return type === "boss" || type === "toucan";
}

function vec3DistanceSq(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

let bulletCounter = 0;
let enemySpawnCounter = 0;
let grenadeCounter = 0;
const GRENADE_DISTANCE = 15;
const GRENADE_COOLDOWN = 2.0;
const EXPLOSION_RADIUS = 8;
const EXPLOSION_RADIUS_SQ = EXPLOSION_RADIUS * EXPLOSION_RADIUS;
const HIT_RADIUS_SQ = 1.0;
const BOSS_ENRAGE_INTERVAL = 10; // Cada 10 segundos (para pruebas)
const BOSS_ENRAGE_DURATION = 2.5; // Duración del ataque especial
const SCOOTER_INVULNERABILITY_DURATION = 1.5;
const SCOOTER_FAR = 54; // de aquí para allá la niebla lo tapa
const SCOOTER_ENTRY_SPEED = 18; // el jugador anda a unos 11 (14 con el turbo)

const POWER_UP_TYPES: Array<"tripleShot" | "speedBoost" | "powerShot" | "rapidFire"> = ["tripleShot", "speedBoost", "powerShot", "rapidFire"];
const BOSS_LEVELS = new Set([7, 14]);

const enemyPool: Enemy[] = [];

interface EnemySpawnSeed {
  id: string;
  position: Vec3;
  health: number;
  maxHealth: number;
  type: Enemy["type"];
  shootTimer: number;
  movePattern: Enemy["movePattern"];
  spawnTime: number;
  initialX: number;
  isSpecial?: boolean;
  enraged?: boolean;
  enragedProgress?: number;
  enrageMode?: Enemy["enrageMode"];
  chargeDirX?: number;
  chargeDirZ?: number;
  charging?: boolean;
  lastHitTime?: number;
  scooterPhraseTime?: number;
  entry?: Enemy["entry"];
}

const createEmptyEnemy = (): Enemy => ({
  id: "",
  position: { x: 0, y: 0, z: 0 },
  health: 1,
  maxHealth: 1,
  type: "politician",
  shootTimer: 1,
  movePattern: "straight",
  spawnTime: 0,
  initialX: 0,
});

const acquireEnemy = (): Enemy => {
  return enemyPool.pop() ?? createEmptyEnemy();
};

const resetEnemyForPool = (enemy: Enemy) => {
  enemy.dying = false;
  enemy.dyingProgress = 0;
  enemy.enraged = false;
  enemy.enragedProgress = 0;
  enemy.lastEnrageTime = undefined;
  enemy.enrageMode = undefined;
  enemy.chargeDirX = undefined;
  enemy.chargeDirZ = undefined;
  enemy.charging = false;
  enemy.entry = undefined;
  enemy.lastHitTime = undefined;
  enemy.scooterPhraseTime = undefined;
};

const releaseEnemyToPool = (enemy: Enemy) => {
  resetEnemyForPool(enemy);
  enemyPool.push(enemy);
};

const spawnEnemyFromSeed = (seed: EnemySpawnSeed): Enemy => {
  const enemy = acquireEnemy();
  enemy.id = seed.id;
  enemy.position.x = seed.position.x;
  enemy.position.y = seed.position.y;
  enemy.position.z = seed.position.z;
  enemy.health = seed.health;
  enemy.maxHealth = seed.maxHealth;
  enemy.type = seed.type;
  enemy.shootTimer = seed.shootTimer;
  enemy.movePattern = seed.movePattern;
  enemy.spawnTime = seed.spawnTime;
  enemy.initialX = seed.initialX;
  enemy.isSpecial = seed.isSpecial;
  enemy.enraged = seed.enraged;
  enemy.enragedProgress = seed.enragedProgress;
  enemy.enrageMode = seed.enrageMode;
  enemy.chargeDirX = seed.chargeDirX;
  enemy.chargeDirZ = seed.chargeDirZ;
  enemy.charging = seed.charging;
  enemy.entry = seed.entry;
  enemy.lastHitTime = seed.lastHitTime;
  enemy.scooterPhraseTime = seed.scooterPhraseTime;
  enemy.dying = false;
  enemy.dyingProgress = 0;
  return enemy;
};

const releaseAllEnemies = () => {
  const current = useArcadeGame.getState().enemies;
  current.forEach(releaseEnemyToPool);
};

const DEBRIS_SHARDS_PER_ENEMY = 2; // Reducido de 4 a 2 para mejor rendimiento

// Max enemies per level (not boss levels)
// Ciudades casi cuatro veces más largas que al principio: enemigos en proporción
const BASE_MAX_ENEMIES: Record<number, number> = {
  1: 50, // los niveles 1 a 6 se quedan en 50 (getMaxEnemiesForLevel)
  2: 60,
  3: 69,
  4: 78,
  5: 87,
  6: 99,
  8: 15,
  9: 18,
  10: 20,
  11: 22,
  12: 25,
  13: 28,
};

const getMaxEnemiesForLevel = (level: number): number => {
  const base = BASE_MAX_ENEMIES[level] ?? 0;
  if (!base) return 0;
  // Niveles 1 a 6 (pulpos y cangrejos): 50 enemigos en total cada uno
  // Barcelona (nivel 3): 30, porque allí también salen los gorilas
  if (level === 3) return 30;
  if (level >= 1 && level <= 6) return 50;
  const reduced = Math.max(1, Math.floor(base * 0.8));
  return reduced;
};

// Busca en la acera un sitio despejado para la caseta: lejos de las farolas (cada 20 m),
// justo delante de un árbol del bordillo (z = 5, 15 y 25 de cada tramo de 30 m) para que
// ninguno la tape desde la cámara, lejos de las terrazas
// (cada 30 m, alternando lado), de las paradas de autobús y quioscos (z ≈ 20-26 del tramo)
// y de la plaza lateral del monumento
const BOOTH_X = 17.2;
// Puntos de reunión de las militantes: delante de la glorieta del monumento principal y
// junto a cada edificio singular del parque (Palacio de Cristal, Ángel Caído...)
function militanteSpots(level: number): { x: number; z: number; side: number }[] {
  const out: { x: number; z: number; side: number }[] = [];
  const m = monumentZone(level);
  if (m) out.push({ x: 0, z: m.z - m.r - 2.5, side: 0 });
  for (const l of cityTheme(level)?.landmarks ?? []) {
    const mid = Math.floor((levelStart(level) + l.at) / 30) * 30 + 15;
    out.push({ x: l.side * 8.5, z: mid - 4, side: -l.side });
  }
  return out;
}

function boothSidewalkSpot(level: number, from: number): { x: number; z: number } {
  const zone = monumentZone(level);
  const near = (v: number, c: number, r: number) => Math.abs(v - c) < r;
  const mod = (v: number, n: number) => ((v % n) + n) % n;
  // Quioscos de flores (lado +1) y paradas de autobús (lado -1) de los tramos de calle
  const kioskAt = (z: number, side: number) => {
    const k = mod(Math.floor(z / 30), 4);
    const m = mod(z, 30);
    return m > 19.5 && m < 26 && (side > 0 ? k === 1 || k === 3 : k === 1);
  };
  const terraceAt = (z: number, side: number) => {
    const k = Math.round((z - 15) / 30);
    return (k % 2 ? -1 : 1) === side && near(z, 15 + k * 30, 3.8);
  };
  for (let d = 0; d < 60; d += 0.5) {
    const z = from + d;
    const m20 = mod(z, 20);
    if (m20 < 2.6 || m20 > 17.4) continue;
    const m30 = mod(z, 30);
    // Justo antes de un árbol (el árbol queda detrás de la caseta y no la tapa)
    // (antes de los de z = 5 y 15: así el de delante nunca es una de las palmeras de z = 15)
    const beforeTree = [5, 15].some((t) => m30 > t - 4.4 && m30 < t - 1.8);
    if (!beforeTree) continue;
    for (const side of [1, -1]) {
      if (zone && zone.x !== 0 && Math.sign(zone.x) === side && near(z, zone.z, 14)) continue;
      // La acera tiene que estar despejada por delante (de donde llega el jugador) y en el sitio
      let clear = true;
      for (let q = z - 26; q <= z + 2.5 && clear; q += 0.5) if (terraceAt(q, side) || kioskAt(q, side)) clear = false;
      if (clear) return { x: side * BOOTH_X, z };
    }
  }
  return { x: BOOTH_X, z: from };
}

export function GameManager() {
  const {
    phase,
    playerPosition,
    bullets,
    scrollPosition,
    lastShootTime,
    lastGrenadeTime,
    grenades,
    grenadeCount,
    useGrenadeFromInventory,
    addGrenadeToInventory,
    addBullet,
    removeBullet,
    setScrollPosition,
    setLastShootTime,
    setLastGrenadeTime,
    addGrenade,
    updateGrenades,
    addScore,
    loseLife,
    setLives,
    lives,
    setPhase,
    level,
    setLevel,
    mutateEnemies,
    mutatePowerUps,
    addPowerUp,
    hasActivePowerUp,
    updateActivePowerUps,
    clearBattlefield,
    enemies,
    addDebris,
    updateDebris,
    addScorePopup,
    updateScorePopups,
    addArmorCharges,
    consumeArmorCharge,
  } = useArcadeGame();
  
  const [, getKeys] = useKeyboardControls<Controls>();
  const { playHit, playPlayerDamage, playEnemyScream, playBossEntrance, playGrenadeExplosion, playGrenadePickup, stopBossMusic, playBoothDestruction } = useAudio();
  const enemySpawnTimer = useRef(0);
  const lastLevel = useRef(1);
  const frameCounter = useRef(0);
  const lastScrollUpdate = useRef(0);
  const levelEnemiesSpawned = useRef(0);
  const scooterSpawnedForLevel = useRef(0);
  const boothSpawnedLevels = useRef<Record<number, boolean>>({});
  const militantesSpawned = useRef<Record<string, boolean>>({});
  const lastPetardero = useRef(0);

  const boothActive = useRef(false);

  const getLevelRangeStart = (lvl: number) => {
    if (lvl <= 1) return 0;
    return 59 * (lvl - 1);
  };
  const enemyPhraseTimer = useRef(0);
  
  // Resetear contadores cuando el juego se reinicia
  const prevPhase = useRef(phase);
  useEffect(() => {
    // (al volver de la pausa no se reinicia nada)
    const fromPause = prevPhase.current === "paused";
    prevPhase.current = phase;
    if (phase === "playing" && level === 1 && !fromPause) {
      levelEnemiesSpawned.current = 0;
      scooterSpawnedForLevel.current = 0;
      boothSpawnedLevels.current = {};
      militantesSpawned.current = {};
      BARRENOS.forEach((b) => (b.on = false));
      boothActive.current = false;
      lastLevel.current = 1;
      // console.log("Game restarted - counters reset");
    }
  }, [phase, level]);
  
  useFrame((state, rawDelta) => {
    if (phase !== "playing") return;
    
    // Pausar el juego durante transiciones de nivel
    const { isLevelTransitioning, launching } = useArcadeGame.getState();
    if (isLevelTransitioning || launching) return;
    
    const delta = Math.min(rawDelta, 0.05);
    const currentTime = state.clock.getElapsedTime();
    
    frameCounter.current++;
    
    // Reducir frecuencia de actualizaciones costosas
    const shouldUpdateCollisions = frameCounter.current % 2 === 0;
    const shouldUpdatePowerUps = frameCounter.current % 3 === 0;
    
    updateActivePowerUps(currentTime);
    
    // Actualizar debris y popups con menos frecuencia
    if (shouldUpdateCollisions) {
      updateDebris(delta * 2);
      updateScorePopups(delta * 2);
    }
    
    const newScrollPosition = Math.max(scrollPosition, playerPosition.z);
    if (Math.abs(newScrollPosition - lastScrollUpdate.current) > 0.5) {
      setScrollPosition(newScrollPosition);
      lastScrollUpdate.current = newScrollPosition;
    }
    
    const keys = getKeys();
    const { touchControls } = useArcadeGame.getState();
    const isShooting = keys.shoot || touchControls.shooting;
    
    const hasRapidFire = hasActivePowerUp("rapidFire");
    const shootInterval = hasRapidFire ? 0.12 : 0.5;
    
    if (isShooting && currentTime - lastShootTime > shootInterval) {
      // Siempre disparar hacia arriba (adelante en el juego)
      tempVec3A.set(0, 0, 1);
      tempVec3B.set(playerPosition.x, playerPosition.y, playerPosition.z);
      tempVec3B.addScaledVector(tempVec3A, 0.5);
      
      const hasTripleShot = hasActivePowerUp("tripleShot");
      const hasPowerShot = hasActivePowerUp("powerShot");
      const bulletDamage = hasPowerShot ? 2 : 1;
      
      if (hasTripleShot) {
        const angleSpread = Math.PI / 12;
        tempVec3C.set(-tempVec3A.z, 0, tempVec3A.x).normalize();
        
        const offsets = [-0.4, 0, 0.4];
        const angles = [-angleSpread, 0, angleSpread];
        const tripleStyle: PlayerBulletStyle = "triple";
        
        for (let i = 0; i < 3; i++) {
          bulletCounter++;
          const bulletId = `b${bulletCounter}`;
          
          const rotDir = tempVec3A.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angles[i]);
          const bulletPos = tempVec3B.clone().addScaledVector(tempVec3C, offsets[i]);
          
          addBullet({
            id: bulletId,
            position: { x: bulletPos.x, y: bulletPos.y, z: bulletPos.z },
            direction: { x: rotDir.x, y: rotDir.y, z: rotDir.z },
            speed: 24,
            fromPlayer: true,
            damage: bulletDamage,
            style: tripleStyle,
          });
        }
      } else {
        bulletCounter++;
        const bulletId = `b${bulletCounter}`;
        const style: PlayerBulletStyle = hasPowerShot ? "power" : hasRapidFire ? "rapid" : "default";
        
        addBullet({
          id: bulletId,
          position: { x: tempVec3B.x, y: tempVec3B.y, z: tempVec3B.z },
          direction: { x: tempVec3A.x, y: tempVec3A.y, z: tempVec3A.z },
          speed: 24,
          fromPlayer: true,
          damage: bulletDamage,
          style,
        });
      }
      
      sfxPlayerShot(hasPowerShot ? "power" : hasRapidFire ? "rapid" : "default");
      setLastShootTime(currentTime);
    }
    
    const isThrowingGrenade = keys.grenade || touchControls.throwingGrenade;
    if (isThrowingGrenade && currentTime - lastGrenadeTime > GRENADE_COOLDOWN && grenadeCount > 0) {
      const canThrow = useGrenadeFromInventory();
      if (canThrow) {
        // Siempre lanzar granadas hacia arriba (adelante en el juego)
        const dx = 0;
        const dz = 1;
        
        grenadeCounter++;
        const grenadeId = `g${grenadeCounter}`;
        
        const startPos = { x: playerPosition.x, y: playerPosition.y + 0.5, z: playerPosition.z };
        const targetPos = { 
          x: playerPosition.x + dx * GRENADE_DISTANCE, 
          y: 0.3, 
          z: playerPosition.z + dz * GRENADE_DISTANCE 
        };
        
        addGrenade({
          id: grenadeId,
          position: { ...startPos },
          targetPosition: targetPos,
          startPosition: startPos,
          direction: { x: dx, y: 0, z: dz },
          progress: 0,
          exploding: false,
          explosionProgress: 0,
        });
        
        setLastGrenadeTime(currentTime);
        console.log("Grenade thrown!", grenadeId, "direction:", dx, dz);
      }
    }
    
    if (grenades.length > 0) {
      const updatedGrenades = grenades.map(grenade => {
        if (grenade.exploding) {
          const newExplosionProgress = grenade.explosionProgress + delta * 2;
          if (newExplosionProgress >= 1) {
            return null;
          }
          return { ...grenade, explosionProgress: newExplosionProgress };
        }
        
        const newProgress = grenade.progress + delta * 2;
        
        if (newProgress >= 1) {
          const explosionPos = grenade.targetPosition;
          
          const nearbyEnemies = enemies
            .map((enemy, idx) => ({
              enemy,
              idx,
              distSq: vec3DistanceSq(enemy.position, explosionPos)
            }))
            .filter(e => e.distSq < EXPLOSION_RADIUS_SQ)
            .sort((a, b) => a.distSq - b.distSq)
            .slice(0, 6);
          
          if (nearbyEnemies.length > 0) {
            let scoreToAdd = 0;
            const killIds: string[] = [];
            const bossDamage: { id: string; damage: number }[] = [];
            
            const newDebris: Array<{id: string; position: {x: number; y: number; z: number}; velocity: {x: number; y: number; z: number}; color: string; size: number; lifetime: number}> = [];
            let debrisCounter = 0;
            
            nearbyEnemies.forEach(({ enemy }) => {
              // Scooter invulnerable durante 1.5s
              if (enemy.type === "scooter" && (currentTime - enemy.spawnTime) < SCOOTER_INVULNERABILITY_DURATION) return;
              const isBoss = isBossEnemyType(enemy.type);
              
              if (isBoss) {
                // Bosses reciben 3 puntos de daño por granada
                bossDamage.push({ id: enemy.id, damage: 3 });
                console.log("Grenade hit boss, dealing 3 damage");
              } else {
                // Enemigos normales mueren con la granada - crear debris
                killIds.push(enemy.id);
                
                // Crear trozos que salen disparados (NO para booth - optimización)
                if (enemy.type !== "booth") {
                  const colors = ["#dc2626", "#7f1d1d", "#991b1b", "#450a0a", "#fef08a"];
                  for (let i = 0; i < DEBRIS_SHARDS_PER_ENEMY; i++) {
                    debrisCounter++;
                    const angle = (i / DEBRIS_SHARDS_PER_ENEMY) * Math.PI * 2 + Math.random() * 0.5;
                    const speed = 8 + Math.random() * 12;
                    newDebris.push({
                      id: `debris_${enemy.id}_${debrisCounter}`,
                      position: { 
                        x: enemy.position.x, 
                        y: enemy.position.y + 0.5 + Math.random() * 0.5, 
                        z: enemy.position.z 
                      },
                      velocity: {
                        x: Math.cos(angle) * speed,
                        y: 5 + Math.random() * 8,
                        z: Math.sin(angle) * speed,
                      },
                      color: colors[Math.floor(Math.random() * colors.length)],
                      size: 0.15 + Math.random() * 0.2,
                      lifetime: 1.5 + Math.random() * 0.5,
                    });
                  }
                }
                
                let grenadeKillScore = 25;
                if (enemy.type === "scooter") {
                  grenadeKillScore = 200;
                  scoreToAdd += 200;
                  bulletCounter++;
                  addPowerUp({
                    id: `pu${bulletCounter}`,
                    position: { x: enemy.position.x, y: 0.5, z: enemy.position.z },
                    type: "tripleShot",
                    collected: false,
                  });
                  const deathUtt = new SpeechSynthesisUtterance("¡¡Tu racista!!");
                  deathUtt.lang = "es-ES";
                  deathUtt.rate = 1.2;
                  deathUtt.pitch = 0.8;
                  speechSynthesis.speak(deathUtt);
                } else if (enemy.type === "booth") {
                  grenadeKillScore = 150;
                  scoreToAdd += 150;
                  addArmorCharges(2);
                  playBoothDestruction(); // Sonido de explosión
                  bulletCounter++;
                  addScorePopup({
                    id: `armor${bulletCounter}`,
                    position: { x: enemy.position.x, y: enemy.position.y + 2.5, z: enemy.position.z },
                    points: 0,
                    lifetime: 1.5,
                    maxLifetime: 1.5,
                  });
                } else if (enemy.isSpecial) {
                  grenadeKillScore = 75;
                  scoreToAdd += 75;
                } else {
                  grenadeKillScore = 25;
                  scoreToAdd += 25;
                }
                
                bulletCounter++;
                addScorePopup({
                  id: `sp${bulletCounter}`,
                  position: { x: enemy.position.x, y: enemy.position.y + 2, z: enemy.position.z },
                  points: grenadeKillScore,
                  lifetime: 1.2,
                  maxLifetime: 1.2,
                });
              }
            });
            
            // Añadir debris al estado
            if (newDebris.length > 0) {
              addDebris(newDebris);
            }
            
            if (scoreToAdd > 0) {
              addScore(scoreToAdd);
            }
            
            // Aplicar daño a bosses y matar enemigos normales
            mutateEnemies(currentEnemies => {
              const result: typeof currentEnemies = [];
              const killIdSet = new Set(killIds);
              const bossDamageById = new Map(bossDamage.map(({ id, damage }) => [id, damage]));
              for (const e of currentEnemies) {
                if (killIdSet.has(e.id)) {
                  releaseEnemyToPool(e);
                  continue;
                }
                
                const damage = bossDamageById.get(e.id);
                if (damage !== undefined) {
                  const newHealth = e.health - damage;
                  if (newHealth <= 0) {
                    let bossKillScore = 0;
                    if (e.type === "boss") {
                      bossKillScore = 500;
                      addScore(500);
                      stopBossMusic();
                      setTimeout(() => {
                        releaseAllEnemies();
                        clearBattlefield();
                        setScrollPosition(315);
                        setLevel(8);
                      }, 1500);
                    } else if (e.type === "toucan") {
                      bossKillScore = 750;
                      addScore(750);
                      stopBossMusic();
                      setTimeout(() => {
                        releaseAllEnemies();
                        setPhase("victory");
                      }, 1500);
                    }
                    if (bossKillScore > 0) {
                      bulletCounter++;
                      addScorePopup({
                        id: `sp${bulletCounter}`,
                        position: { x: e.position.x, y: e.position.y + 3, z: e.position.z },
                        points: bossKillScore,
                        lifetime: 2.0,
                        maxLifetime: 2.0,
                      });
                    }
                    const isBoss1 = e.type === "boss";
                    const isBoss2 = e.type === "toucan";
                    const isZooPhase = level >= 8;
                    playEnemyScream(isBoss1, isZooPhase, isBoss2, level);
                    releaseEnemyToPool(e);
                    continue;
                  }
                  result.push({ ...e, health: newHealth });
                } else {
                  result.push(e);
                }
              }
              return result;
            });
            
            console.log("Grenade explosion hit", nearbyEnemies.length, "enemies!");
          }
          
          sfxGrenade();
          vfx("explosion", explosionPos.x, 0.6, explosionPos.z, 0, 1, 1.5);
          
          return { 
            ...grenade, 
            progress: 1, 
            position: { ...explosionPos },
            exploding: true, 
            explosionProgress: 0 
          };
        }
        
        const t = newProgress;
        const arcHeight = 3;
        const y = grenade.startPosition.y + arcHeight * 4 * t * (1 - t);
        
        return {
          ...grenade,
          progress: newProgress,
          position: {
            x: grenade.startPosition.x + (grenade.targetPosition.x - grenade.startPosition.x) * t,
            y: y,
            z: grenade.startPosition.z + (grenade.targetPosition.z - grenade.startPosition.z) * t,
          }
        };
      }).filter(g => g !== null);
      
      updateGrenades(updatedGrenades);
    }
    
    const enemiesToSpawn: Enemy[] = [];
    
    // Reset enemy counter when level changes
    if (lastLevel.current !== level) {
      if (level < lastLevel.current) {
        boothSpawnedLevels.current = {};
        boothActive.current = false;
      }
      levelEnemiesSpawned.current = 0;
    }
    
    if (level === 7 && lastLevel.current !== 7) {
      releaseAllEnemies();
      clearBattlefield();
      bulletCounter++;
      enemiesToSpawn.push(
        spawnEnemyFromSeed({
          id: `boss${bulletCounter}`,
          position: { x: 0, y: 0.7, z: 384 },
          health: 15,
          maxHealth: 15,
          type: "boss",
          shootTimer: 1.5,
          movePattern: "circular",
          spawnTime: currentTime,
          initialX: 0,
        })
      );
      playBossEntrance();
    }
    
    if (level === 14 && lastLevel.current !== 14) {
      releaseAllEnemies();
      clearBattlefield();
      bulletCounter++;
      enemiesToSpawn.push(
        spawnEnemyFromSeed({
          id: `boss2${bulletCounter}`,
          position: { x: 0, y: 0.8, z: 797 },
          health: 20,
          maxHealth: 20,
          type: "toucan",
          shootTimer: 1.2,
          movePattern: "circular",
          spawnTime: currentTime,
          initialX: 0,
        })
      );
      playBossEntrance(true);
    }
    
    lastLevel.current = level;
    
    const isPhase1 = level >= 1 && level < 7;
    const isPhase2 = level >= 8 && level < 14;
    
    if (isPhase1 || isPhase2) {
      enemySpawnTimer.current += delta;
    }
    
    if (BOSS_LEVELS.has(level)) {
      enemyPhraseTimer.current += delta;
      if (enemyPhraseTimer.current > 8) {
        enemyPhraseTimer.current = 0;
        playEnemyScream(level === 7, false, level === 14, level);
      }
    }
    
    const maxEnemies = getMaxEnemiesForLevel(level);
    const remainingToSpawn = maxEnemies - levelEnemiesSpawned.current;
    // Contar TODOS los enemigos excepto bosses para el límite de 4 en pantalla
    // (la caseta no cuenta: es un objeto fijo del nivel)
    const currentEnemyCount = enemies.filter(e => e.type !== "boss" && e.type !== "toucan" && e.type !== "booth" && e.type !== "militante" && e.type !== "petardero" && e.type !== "liberado").length;
    const currentRegularEnemyCount = enemies.filter(e => e.type !== "boss" && e.type !== "toucan" && e.type !== "scooter" && e.type !== "booth" && e.type !== "militante" && e.type !== "petardero" && e.type !== "liberado").length;
    
    // Límite de 4 enemigos en pantalla (excepto bosses)
    // Caseta de armadura: está ya colocada desde que empieza el nivel, a mitad de recorrido,
    // como cualquier otro objeto de la calle. En la ciudad va en la acera, en un hueco con la
    // acera despejada por delante; en el parque, en el paseo, sin fuentes que la tapen.
    if (level >= 3 && level % 3 === 0 && !boothSpawnedLevels.current[level]) {
      const midZ = getLevelRangeStart(level) + levelLengthOf(level) * 0.45;
      let bx = 0;
      let bz = midZ;
      if (cityTheme(level)?.park) {
        const next = 80 + Math.ceil((midZ - 16 - 80) / 58) * 58;
        if (next - 7 >= midZ - 4) bz = Math.min(midZ, next - 7);
        else {
          bz = next + 10;
          bx = 6;
        }
      } else {
        const spot = boothSidewalkSpot(level, midZ);
        bx = spot.x;
        bz = spot.z;
      }
      boothSpawnedLevels.current[level] = true;
      boothActive.current = true;
      bulletCounter++;
      enemiesToSpawn.push(
        spawnEnemyFromSeed({
          id: `booth-${level}-${bulletCounter}`,
          position: { x: bx, y: 0.5, z: bz },
          health: 4,
          maxHealth: 4,
          type: "booth",
          shootTimer: 5,
          movePattern: "straight",
          spawnTime: currentTime,
          initialX: bx,
        })
      );
    }
    
    // Madrid: caseta de armadura extra casi al final, en medio del paseo, a la vista antes
    // de que aparezca el patinete de la transición
    if (level === 2 && !boothSpawnedLevels.current[102]) {
      boothSpawnedLevels.current[102] = true;
      const bz = getLevelRangeStart(level) + levelLengthOf(level) - 26;
      bulletCounter++;
      enemiesToSpawn.push(
        spawnEnemyFromSeed({
          id: `booth-${level}-fin-${bulletCounter}`,
          position: { x: 0, y: 0.5, z: bz },
          health: 4,
          maxHealth: 4,
          type: "booth",
          shootTimer: 5,
          movePattern: "straight",
          spawnTime: currentTime,
          initialX: 0,
        })
      );
    }

    // Límite de 4 enemigos en pantalla - spawn más frecuente para mejor distribución
    const spawnInterval = level === 1 ? 1.6 : 2.0; // Nivel 1 ligeramente más rápido
    const levelLength = levelLengthOf(level);
    const levelStart = getLevelRangeStart(level);
    const levelProgress = Math.max(0, newScrollPosition - levelStart);
    const segmentSize = levelLength / 4;
    const segmentIndex = Math.min(3, Math.floor(levelProgress / segmentSize));

    // Nivel 1 (el triple de largo): total 39 enemigos repartidos 10 / 10 / 10 / 9
    const level1SegmentCaps = [13, 25, 38, 50];
    const level1SegmentMaxSimultaneous = [2, 3, 2, 3];
    const level1SpawnCap = level1SegmentCaps[segmentIndex] ?? 50;
    const level1MaxOnScreen = level1SegmentMaxSimultaneous[segmentIndex] ?? 3;
    
    // En niveles con booth (3, 6, 9, 12...), limitar enemigos al principio
    const isBoothLevel = level % 3 === 0 && level >= 3 && level < 7;
    const boothLevelEnemiesSpawned = levelEnemiesSpawned.current;
    const maxEnemiesAtStart = isBoothLevel && boothLevelEnemiesSpawned < 6 ? 2 : 4; // Solo 2 al principio en niveles con booth
    
    const level1CanSpawn = level !== 1 || levelEnemiesSpawned.current < level1SpawnCap;
    const level1OnScreenLimit = level === 1 ? level1MaxOnScreen : maxEnemiesAtStart;

    if (
      isPhase1 &&
      enemySpawnTimer.current > spawnInterval &&
      remainingToSpawn > 0 &&
      level1CanSpawn &&
      currentEnemyCount < level1OnScreenLimit
    ) {
      enemySpawnTimer.current = 0;
      
      // Spawnar de 1 en 1 para mejor distribución
      let numEnemies = Math.min(1, remainingToSpawn);
      let enemyHealth = 1;
      
      if (level >= 3) enemyHealth = 2;
      if (level >= 5) enemyHealth = 3;
      
      const patterns: Array<"straight" | "zigzag" | "circular" | "formation"> = ["straight", "zigzag", "circular", "formation"];
      const patternIndex = Math.floor(newScrollPosition / 10) % patterns.length;
      
      for (let i = 0; i < numEnemies; i++) {
        bulletCounter++;
        enemySpawnCounter++;
        levelEnemiesSpawned.current++;
        const xPos = ((currentTime * 13 + i * 5) % 24) - 12;
        const isSpecial = enemySpawnCounter % 15 === 0;
        
        enemiesToSpawn.push(
          spawnEnemyFromSeed({
            id: `e${bulletCounter}`,
            // El 70 % nace por encima del borde de arriba de la pantalla y entra andando; el
            // 30 % aparece de golpe a media pantalla, como antes, para variar la sensación
            position: { x: xPos, y: 0.5, z: newScrollPosition + (Math.random() < 0.3 ? 15 : 50) },
            health: isSpecial ? enemyHealth + 1 : enemyHealth,
            maxHealth: isSpecial ? enemyHealth + 1 : enemyHealth,
            type: "politician",
            // El pulpo (niveles 1-3) dispara enseguida al asomar; el resto como siempre
            shootTimer: level <= 3 ? 0.5 + Math.random() * 0.6 : (currentTime % 3) + 1,
            movePattern: patterns[patternIndex],
            spawnTime: currentTime,
            initialX: xPos,
            isSpecial,
          })
        );
      }
      playEnemyScream(false, false, false, level);
    }
    
    // Límite de 4 enemigos en pantalla también para fase 2
    if (isPhase2 && enemySpawnTimer.current > 2.5 && remainingToSpawn > 0 && currentEnemyCount < 4) {
      enemySpawnTimer.current = 0;
      
      let numEnemies = Math.min(2, remainingToSpawn);
      let enemyHealth = 2;
      
      if (level >= 10) enemyHealth = 3;
      if (level >= 12) enemyHealth = 4;
      
      const patterns: Array<"straight" | "zigzag" | "circular" | "formation"> = ["straight", "zigzag", "circular", "formation"];
      const patternIndex = Math.floor(newScrollPosition / 10) % patterns.length;
      
      for (let i = 0; i < numEnemies; i++) {
        bulletCounter++;
        enemySpawnCounter++;
        levelEnemiesSpawned.current++;
        const xPos = ((currentTime * 13 + i * 5) % 24) - 12;
        const enemyType = i % 2 === 0 ? "gorilla" : "penguin";
        const isSpecial = enemySpawnCounter % 15 === 0;
        
        enemiesToSpawn.push(
          spawnEnemyFromSeed({
            id: `z${bulletCounter}`,
            position: { x: xPos, y: 0.5, z: newScrollPosition + 15 },
            health: isSpecial ? enemyHealth + 1 : enemyHealth,
            maxHealth: isSpecial ? enemyHealth + 1 : enemyHealth,
            type: enemyType,
            shootTimer: (currentTime % 3) + 1,
            movePattern: patterns[patternIndex],
            spawnTime: currentTime,
            initialX: xPos,
            isSpecial,
          })
        );
      }
      playEnemyScream(false, true, false, level);
    }
    
    // Valencia: punkis petarderos que aparecen andando por los laterales del paseo
    if (level === 4 && currentTime - lastPetardero.current > 3.5 && playerPosition.z < levelStart + levelLength - 30) {
      const pets = enemies.filter((e) => e.type === "petardero");
      const recent = pets.some((e) => currentTime - e.spawnTime < 4) || enemiesToSpawn.some((e) => e.type === "petardero");
      if (pets.length < 4 && !recent) {
        lastPetardero.current = currentTime;
        bulletCounter++;
        const side = Math.random() < 0.5 ? -1 : 1;
        const x = side * (14.2 + Math.random() * 2.2);
        // Nacen justo por encima del borde superior de la pantalla y entran andando hacia ti
        const z = Math.min(playerPosition.z + 43 + Math.random() * 2, levelStart + levelLength - 4);
        enemiesToSpawn.push(
          spawnEnemyFromSeed({
            id: `pet${bulletCounter}`,
            position: { x, y: 0.5, z },
            health: 2,
            maxHealth: 2,
            type: "petardero",
            shootTimer: 2.2 + Math.random(),
            movePattern: "straight",
            spawnTime: currentTime,
            initialX: x,
          })
        );
      }
    }

    // Sevilla: liberados sindicales sentados a su mesa de mariscada en las aceras. Ya están
    // ahí (se crean fuera de pantalla, por arriba) y no se levantan
    if (level === 5) {
      const zone = monumentZone(level);
      const lms = (cityTheme(level)?.landmarks ?? []).map((l) => ({ z0: Math.floor((levelStart + l.at) / 30) * 30, side: l.side }));
      for (let k = 0, z = levelStart + 32; z < levelStart + levelLength - 22; z += 31, k++) {
        const side = k % 2 ? 1 : -1;
        const key = `lib-${k}`;
        if (militantesSpawned.current[key] || playerPosition.z < z - 46 || playerPosition.z > z - 10) continue;
        militantesSpawned.current[key] = true;
        // No en la plaza de la Giralda ni delante de la Torre del Oro o la Plaza de España
        if (zone && Math.sign(zone.x) === side && Math.abs(z - zone.z) < 18) continue;
        if (lms.some((l) => l.side === side && z > l.z0 - 3 && z < l.z0 + 33)) continue;
        bulletCounter++;
        const x = side * 16.0;
        enemiesToSpawn.push(
          spawnEnemyFromSeed({
            id: `lib${bulletCounter}`,
            position: { x, y: 0.5, z },
            health: 3,
            maxHealth: 3,
            type: "liberado",
            shootTimer: 1.6 + Math.random(),
            movePattern: "straight",
            spawnTime: currentTime,
            initialX: x,
          })
        );
      }
    }

    // Madrid: grupos de dos o tres militantes junto a cada monumento al acercarse
    if (level === 2) {
      const spots = militanteSpots(level);
      spots.forEach((sp, gi) => {
        const key = `${level}-${gi}`;
        if (militantesSpawned.current[key] || playerPosition.z < sp.z - 70 || playerPosition.z > sp.z - 6) return;
        militantesSpawned.current[key] = true;
        const n = gi % 2 === 0 ? 3 : 2;
        for (let i = 0; i < n; i++) {
          bulletCounter++;
          const x = sp.x + (sp.side === 0 ? (i - (n - 1) / 2) * 3 : sp.side * i * 1.4);
          const z = sp.z + (sp.side === 0 ? (i % 2) * 0.8 : -i * 2.2);
          enemiesToSpawn.push(
            spawnEnemyFromSeed({
              id: `mil${bulletCounter}`,
              position: { x, y: 0.5, z },
              health: 2,
              maxHealth: 2,
              type: "militante",
              shootTimer: 1.4 + i * 0.8,
              movePattern: "straight",
              spawnTime: currentTime,
              initialX: x,
            })
          );
        }
      });
    }

    // Spawn scooter when regular enemies are cleared (not on boss levels)
    const isBossLevel = BOSS_LEVELS.has(level);
    const scooterCount = enemies.filter(e => e.type === "scooter").length;
    const enoughEnemiesSpawned = levelEnemiesSpawned.current >= 4;
    if (!isBossLevel && (isPhase1 || isPhase2) && enoughEnemiesSpawned && currentEnemyCount === 0 && scooterSpawnedForLevel.current !== level) {
      scooterSpawnedForLevel.current = level;
      bulletCounter++;
      // Entra patinando desde fuera de la pantalla: en unos niveles te adelanta desde atrás y en
      // otros baja desde el fondo de la calle. Por el lado contrario al tuyo, para no arrollarte
      const side = playerPosition.x > 0 ? -1 : 1;
      const fromAhead = level % 2 === 0 && !(hasRide(level) && playerPosition.z + SCOOTER_FAR > blockadeZ(level) - 4);
      const startX = side * 7;
      enemiesToSpawn.push(
        spawnEnemyFromSeed({
          id: `scooter${bulletCounter}`,
          position: { x: startX, y: 0.5, z: playerPosition.z + (fromAhead ? SCOOTER_FAR : -14) },
          entry: fromAhead ? "ahead" : "behind",
          chargeDirX: 0,
          chargeDirZ: fromAhead ? -1 : 1,
          health: 2,
          maxHealth: 2,
          scooterPhraseTime: currentTime,
          type: "scooter",
          shootTimer: 2.5,
          movePattern: "zigzag",
          spawnTime: currentTime,
          initialX: startX,
        })
      );
      
      const scooterPhrases = [
        "¡¡Un segarro amego!!",
        "¡¡De las pagas cobro más que tú pringao!!",
      ];
      const lastP = useAudio.getState().lastPhrase;
      const available = scooterPhrases.filter(p => p !== lastP);
      const chosen = available[Math.floor(Math.random() * available.length)] || scooterPhrases[0];
      useAudio.setState({ lastPhrase: chosen, lastPhraseTime: Date.now() });
      const utterance = new SpeechSynthesisUtterance(chosen);
      utterance.lang = "es-ES";
      utterance.rate = 1.1;
      utterance.pitch = 0.9;
      speechSynthesis.speak(utterance);
      console.log(`SCOOTER SPAWNED level ${level}! Total scooters: ${scooterCount + 1}`);
    }
    
    const enemyBulletsToAdd: Array<{
      id: string;
      position: Vec3;
      direction: Vec3;
      speed: number;
      fromPlayer: boolean;
    }> = [];
    const bulletsToRemove: string[] = [];
    let scoreToAdd = 0;
    let shouldEndGame = false;
    
    let enemyBulletCount = 0;
    for (let i = 0; i < bullets.length; i++) {
      if (!bullets[i].fromPlayer) enemyBulletCount++;
    }
    // Límite de balas enemigas: 6 para niveles normales, 8 para bosses
    const maxEnemyBullets = (BOSS_LEVELS.has(level)) ? 8 : 6;
    
    // Actualizar power-ups con menos frecuencia
    if (shouldUpdatePowerUps) {
      mutatePowerUps((currentPowerUps) => {
        let changed = false;
        const result = [];
        for (let i = 0; i < currentPowerUps.length; i++) {
          const p = currentPowerUps[i];
          const newZ = p.position.z - delta * 3;
          if (newZ > -15) {
            if (newZ !== p.position.z) changed = true;
            result.push({
              ...p,
              position: { x: p.position.x, y: p.position.y, z: newZ }
            });
          } else {
            changed = true;
          }
        }
        return changed ? result : currentPowerUps;
      });
    }
    
    const monument = monumentZone(level);
    mutateEnemies((currentEnemies) => {
      let enemies = enemiesToSpawn.length > 0 ? [...currentEnemies, ...enemiesToSpawn] : currentEnemies;
      const enemiesToRemove: string[] = [];
      const enemiesToRemoveSet = new Set<string>();
      const bulletsToRemoveSet = new Set<string>();
      const enragedUpdates: Array<{ id: string; enraged: boolean; enragedProgress: number; lastEnrageTime?: number; enrageMode?: "jump" | "shake" }> = [];
      
      enemies = enemies.map(enemy => {
        // Actualizar animación de muerte
        if (enemy.dying) {
          const newDyingProgress = (enemy.dyingProgress || 0) + delta * (enemy.type === "militante" ? 1 : enemy.type === "scooter" ? 1.1 : 2);
          if (newDyingProgress >= 1) {
            enemiesToRemove.push(enemy.id);
            enemiesToRemoveSet.add(enemy.id);
            return enemy;
          }
          return { ...enemy, dyingProgress: newDyingProgress };
        }
        
        if (enemy.type === "booth") {
          return enemy;
        }
        
        const age = currentTime - enemy.spawnTime;
        let newX = enemy.position.x;
        let newZ = enemy.position.z;
        
        // Scooter: traza dirección del jugador y carga en línea recta
        if (enemy.type === "scooter" && enemy.entry) {
          // Entrada patinando: serpentea por su carril y, ya delante de ti, se da la vuelta en curva
          let entry: Enemy["entry"] = enemy.entry;
          const lane = enemy.initialX;
          const ahead = enemy.position.z - playerPosition.z;
          if (entry === "behind" && ahead > 13) entry = "turn";
          let dirX = enemy.chargeDirX || 0, dirZ = enemy.chargeDirZ || 1;
          let speed = SCOOTER_ENTRY_SPEED, turnRate = 2.6;
          let tx = lane + Math.sin(age * 4.2) * 2, tz = enemy.position.z + (entry === "ahead" ? -7 : 7);
          // Rodea la plaza si está en medio de la calle
          if (monument && Math.abs(monument.x) < 1 && Math.abs(tz - monument.z) < monument.r + 5) tx = Math.sign(lane) * (monument.r + 2);
          if (entry === "turn") {
            speed = 12;
            turnRate = 4.2;
            tx = 0;
            tz = playerPosition.z + 6;
          }
          const want = Math.atan2(tx - enemy.position.x, tz - enemy.position.z);
          const now = Math.atan2(dirX, dirZ);
          const diff = Math.atan2(Math.sin(want - now), Math.cos(want - now));
          const h = now + Math.max(-turnRate * delta, Math.min(turnRate * delta, diff));
          dirX = Math.sin(h);
          dirZ = Math.cos(h);
          newX += dirX * speed * delta;
          newZ += dirZ * speed * delta;
          // Termina la entrada cuando ya viene de cara y lo tienes delante
          const done = entry === "turn" ? Math.abs(diff) < 0.35 : entry === "ahead" && ahead < 13;
          return { ...enemy, entry: done ? undefined : entry, chargeDirX: dirX, chargeDirZ: dirZ, position: { x: newX, y: enemy.position.y, z: newZ } };
        }
        if (enemy.type === "scooter") {
          const chargeSpeed = 12;
          const approachSpeed = 8;
          const distToPlayerX = playerPosition.x - enemy.position.x;
          const distToPlayerZ = playerPosition.z - enemy.position.z;
          const distToPlayer = Math.sqrt(distToPlayerX * distToPlayerX + distToPlayerZ * distToPlayerZ);
          
          if (!enemy.charging) {
            // Fase de aproximación: ir rápido hacia posición delante del jugador
            const targetX = Math.sin(age * 1.5) * 5;
            const targetZ = playerPosition.z + 10;
            const dxTarget = targetX - enemy.position.x;
            const dzTarget = targetZ - enemy.position.z;
            const distTarget = Math.sqrt(dxTarget * dxTarget + dzTarget * dzTarget);
            if (distTarget > 0.5) {
              newX = enemy.position.x + (dxTarget / distTarget) * approachSpeed * delta;
              newZ = enemy.position.z + (dzTarget / distTarget) * approachSpeed * delta;
            } else {
              newX = targetX;
              newZ = targetZ;
            }
            
            // Iniciar carga cuando: está cerca de su posición objetivo, delante del jugador, y visible
            const nearTarget = distTarget < 3;
            const aheadOfPlayer = enemy.position.z > playerPosition.z + 5;
            const withinView = Math.abs(enemy.position.x) < 12;
            if (nearTarget && aheadOfPlayer && withinView && age > 1.5) {
              const dx = playerPosition.x - enemy.position.x;
              const dz = playerPosition.z - enemy.position.z;
              const mag = Math.sqrt(dx * dx + dz * dz);
              console.log("SCOOTER CARGA! dirección fijada hacia jugador");
              return {
                ...enemy,
                position: { x: newX, y: enemy.position.y, z: newZ },
                charging: true,
                chargeDirX: mag > 0.1 ? dx / mag : 0,
                chargeDirZ: mag > 0.1 ? dz / mag : -1,
                shootTimer: enemy.shootTimer - delta <= 0 ? 2.5 : enemy.shootTimer - delta,
              };
            }
          } else {
            // Fase de carga: seguir en LÍNEA RECTA con la dirección fijada
            const dirX = enemy.chargeDirX || 0;
            const dirZ = enemy.chargeDirZ || -1;
            newX = enemy.position.x + dirX * chargeSpeed * delta;
            newZ = enemy.position.z + dirZ * chargeSpeed * delta;
            
            // Si ya pasó de largo al jugador o se fue lejos, volver a aproximación
            const passedPlayer = enemy.position.z < playerPosition.z - 8;
            const tooFarSide = Math.abs(enemy.position.x) > 20;
            const tooFarAhead = enemy.position.z > playerPosition.z + 25;
            if (passedPlayer || tooFarSide || tooFarAhead) {
              return {
                ...enemy,
                position: { x: newX, y: enemy.position.y, z: newZ },
                charging: false,
                chargeDirX: 0,
                chargeDirZ: 0,
                shootTimer: enemy.shootTimer - delta <= 0 ? 2.5 : enemy.shootTimer - delta,
              };
            }
          }
          
          // Scooter dispara al jugador (cada 2.5 segundos)
          const newShootTimer = enemy.shootTimer - delta;
          if (newShootTimer <= 0 && enemyBulletCount < maxEnemyBullets) {
            const dx = playerPosition.x - newX;
            const dz = playerPosition.z - newZ;
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (dist > 0.1) {
              bulletCounter++;
              sfxEnemyShot();
              vfx("muzzle", newX, enemy.position.y + 1, newZ, dx / dist, dz / dist);
              enemyBulletsToAdd.push({
                id: `sb${bulletCounter}`,
                position: { x: newX, y: enemy.position.y + 1, z: newZ },
                direction: { x: dx / dist, y: 0, z: dz / dist },
                speed: 16, // antes 8: iban demasiado lentas
                fromPlayer: false,
              });
            }
          }
          
          // Colisión con el jugador (atropello) - daña pero sigue su curso
          const lastHit = enemy.lastHitTime || 0;
          const hitCooldown = currentTime - lastHit > 2.0;
          let newLastHitTime = lastHit;
          if (distToPlayer < 1.8 && (currentTime - enemy.spawnTime) > 1.5 && hitCooldown) {
            playPlayerDamage();
            if (!consumeArmorCharge()) {
              loseLife();
            }
            newLastHitTime = currentTime;
            console.log("SCOOTER HIT PLAYER! daño absorbido?",);
          }
          
          let newScooterPhraseTime = enemy.scooterPhraseTime || enemy.spawnTime;
          if (currentTime - newScooterPhraseTime > 8) { // Aumentado de 5s a 8s
            newScooterPhraseTime = currentTime;
            // Optimización: Frases de scooter comentadas para mejor rendimiento
            // const scooterPhrases = [
            //   "¡¡Un segarro amego!!",
            //   "¡¡De las pagas cobro más que tú pringao!!",
            // ];
            // const lastP = useAudio.getState().lastPhrase;
            // const available = scooterPhrases.filter(p => p !== lastP);
            // const chosen = available[Math.floor(Math.random() * available.length)] || scooterPhrases[0];
            // useAudio.setState({ lastPhrase: chosen, lastPhraseTime: Date.now() });
            // const utt = new SpeechSynthesisUtterance(chosen);
            // utt.lang = "es-ES";
            // utt.rate = 1.1;
            // utt.pitch = 0.9;
            // speechSynthesis.speak(utt);
          }
          
          return {
            ...enemy,
            position: { x: newX, y: enemy.position.y, z: newZ },
            shootTimer: newShootTimer <= 0 ? 2.5 : newShootTimer,
            lastHitTime: newLastHitTime,
            scooterPhraseTime: newScooterPhraseTime,
          };
        }
        
        // Petarderos: caminan por el lateral hacia ti (se paran mientras encienden y lanzan)
        if (enemy.type === "petardero") {
          if (enemy.shootTimer > 0.7) newZ -= delta * 2.2;
        } else if (enemy.type === "liberado") {
          // Sentado a su mesa: no se mueve
        } else if (enemy.type === "militante") {
          newX = enemy.initialX + Math.sin(age * 1.1 + enemy.initialX) * 0.9;
        } else switch (enemy.movePattern) {
          case "zigzag":
            newX = enemy.initialX + Math.sin(age * 2) * 6;
            newZ -= delta * 1.5;
            break;
          case "circular":
            if (isBossEnemyType(enemy.type)) {
              const dx = playerPosition.x - enemy.position.x;
              const dz = playerPosition.z - enemy.position.z;
              const distanceToPlayer = Math.sqrt(dx * dx + dz * dz);
              const bossSpeed = enemy.type === "toucan" ? 4 : 3;
              
              // Lógica de Enrage para La Chiki (Boss 1)
              if (enemy.type === "boss") {
                const lastEnrage = enemy.lastEnrageTime || enemy.spawnTime;
                const timeSinceLastEnrage = currentTime - lastEnrage;
                
                if (enemy.enraged) {
                  // Actualizar progreso del enrage
                  const newProgress = (enemy.enragedProgress || 0) + delta / BOSS_ENRAGE_DURATION;
                  
                  if (newProgress >= 1) {
                    // Terminar enrage - resetear lastEnrageTime para próximo ciclo
                    enragedUpdates.push({ id: enemy.id, enraged: false, enragedProgress: 0, lastEnrageTime: currentTime });
                  } else {
                    // Mantener estado de enrage
                    // En modo shake, disparar balas continuamente durante el temblor
                    if (enemy.enrageMode === "shake" && Math.floor(newProgress * 10) > Math.floor((enemy.enragedProgress || 0) * 10)) {
                      const numBullets = 6;
                      for (let b = 0; b < numBullets; b++) {
                        const angle = (b / numBullets) * Math.PI * 2 + newProgress * Math.PI;
                        bulletCounter++;
                        enemyBulletsToAdd.push({
                          id: `shake${bulletCounter}`,
                          position: { x: enemy.position.x, y: enemy.position.y + 1, z: enemy.position.z },
                          direction: { x: Math.sin(angle), y: 0, z: Math.cos(angle) },
                          speed: 18,
                          fromPlayer: false,
                        });
                      }
                    }
                    enragedUpdates.push({ id: enemy.id, enraged: true, enragedProgress: newProgress, enrageMode: enemy.enrageMode });
                  }
                } else if (timeSinceLastEnrage >= BOSS_ENRAGE_INTERVAL) {
                  // Alternar entre modo jump y shake
                  const nextMode: "jump" | "shake" = enemy.enrageMode === "jump" ? "shake" : "jump";
                  
                  // Iniciar nuevo enrage
                  enragedUpdates.push({ id: enemy.id, enraged: true, enragedProgress: 0, lastEnrageTime: currentTime, enrageMode: nextMode });
                  
                  if (nextMode === "jump") {
                    // Modo salto: dispara ráfaga al inicio
                    const numBullets = 8;
                    for (let b = 0; b < numBullets; b++) {
                      const angle = (b / numBullets) * Math.PI * 2;
                      bulletCounter++;
                      enemyBulletsToAdd.push({
                        id: `rage${bulletCounter}`,
                        position: { x: enemy.position.x, y: enemy.position.y + 1, z: enemy.position.z },
                        direction: { x: Math.sin(angle), y: 0, z: Math.cos(angle) },
                        speed: 20,
                        fromPlayer: false,
                      });
                    }
                    
                    // Frase del modo salto
                    const utterance = new SpeechSynthesisUtterance("¡Me cago en la mar llena de fascistas!");
                    utterance.lang = "es-ES";
                    utterance.rate = 1.1;
                    utterance.pitch = 1.3;
                    speechSynthesis.speak(utterance);
                    console.log("LA CHIKI ENRAGED (JUMP)! ¡Me cago en la mar llena de fascistas!");
                  } else {
                    // Modo temblor: frase YO MOPONGOO dos veces
                    const utterance1 = new SpeechSynthesisUtterance("¡YO MOPONGOO!");
                    utterance1.lang = "es-ES";
                    utterance1.rate = 1.3;
                    utterance1.pitch = 1.5;
                    const utterance2 = new SpeechSynthesisUtterance("¡YO MOPONGOO!");
                    utterance2.lang = "es-ES";
                    utterance2.rate = 1.3;
                    utterance2.pitch = 1.5;
                    speechSynthesis.speak(utterance1);
                    speechSynthesis.speak(utterance2);
                    console.log("LA CHIKI ENRAGED (SHAKE)! ¡YO MOPONGOO! ¡YO MOPONGOO!");
                  }
                }
              }
              
              // Lógica de Enrage para Yolanda Díaz (Tucán - Boss 2)
              if (enemy.type === "toucan") {
                const lastEnrage = enemy.lastEnrageTime || enemy.spawnTime;
                const timeSinceLastEnrage = currentTime - lastEnrage;
                
                if (enemy.enraged) {
                  // Actualizar progreso del enrage
                  const newProgress = (enemy.enragedProgress || 0) + delta / BOSS_ENRAGE_DURATION;
                  
                  if (newProgress >= 1) {
                    // Terminar enrage
                    enragedUpdates.push({ id: enemy.id, enraged: false, enragedProgress: 0, lastEnrageTime: currentTime });
                  } else {
                    // Disparar balas en abanico durante el modo SUMAR
                    if (Math.floor(newProgress * 8) > Math.floor((enemy.enragedProgress || 0) * 8)) {
                      const numBullets = 5;
                      for (let b = 0; b < numBullets; b++) {
                        const angle = ((b - 2) / 4) * Math.PI * 0.6; // Abanico frontal
                        bulletCounter++;
                        enemyBulletsToAdd.push({
                          id: `sumar${bulletCounter}`,
                          position: { x: enemy.position.x, y: enemy.position.y + 1, z: enemy.position.z },
                          direction: { x: Math.sin(angle), y: 0, z: -Math.cos(angle) },
                          speed: 22,
                          fromPlayer: false,
                        });
                      }
                    }
                    enragedUpdates.push({ id: enemy.id, enraged: true, enragedProgress: newProgress });
                  }
                } else if (timeSinceLastEnrage >= BOSS_ENRAGE_INTERVAL) {
                  // Iniciar enrage SUMAR
                  enragedUpdates.push({ id: enemy.id, enraged: true, enragedProgress: 0, lastEnrageTime: currentTime });
                  
                  // Frase SUMAR dos veces
                  const utterance1 = new SpeechSynthesisUtterance("¡SUMAR!");
                  utterance1.lang = "es-ES";
                  utterance1.rate = 1.2;
                  utterance1.pitch = 1.4;
                  const utterance2 = new SpeechSynthesisUtterance("¡SUMAR!");
                  utterance2.lang = "es-ES";
                  utterance2.rate = 1.2;
                  utterance2.pitch = 1.4;
                  speechSynthesis.speak(utterance1);
                  speechSynthesis.speak(utterance2);
                  console.log("YOLANDA ENRAGED (SUMAR)! ¡SUMAR! ¡SUMAR!");
                }
              }
              
              // Movimiento horizontal orgánico
              const strafePhase = Math.sin(age * 1.2) * 6 + Math.sin(age * 0.5) * 3;
              
              // Seguir al jugador horizontalmente
              const followStrength = 0.15;
              newX += strafePhase * delta * 2;
              newX += dx * followStrength * delta * bossSpeed;
              
              // Boss siempre se mantiene por encima del jugador (a distancia fija)
              const targetZ = playerPosition.z + 12; // Siempre 12 unidades adelante del jugador
              const zDiff = targetZ - newZ;
              newZ += zDiff * delta * 2; // Suavemente acercarse a la posición objetivo
              
              newX = Math.max(-18, Math.min(18, newX));
            } else {
              // Antes ponía la z absoluta (12 - …): el enemigo saltaba al principio del recorrido
              // y desaparecía. Ahora gira en círculos mientras avanza hacia el jugador
              newX = enemy.initialX + Math.cos(age * 1.5) * 4;
              newZ += (Math.cos(age * 1.5) * 4 * 1.5 - 1.5) * delta;
            }
            break;
          case "formation":
            newX = enemy.initialX + Math.sin(age * 2) * 2;
            newZ -= delta * 2;
            break;
          default:
            newZ -= delta * 2.5;
        }
        
        // Políticos que aún están lejos (recién salidos por arriba): bajan más deprisa hasta
        // entrar en juego, en vez de aparecer de golpe en mitad de la pantalla
        if (enemy.type === "politician" && newZ - playerPosition.z > 24) newZ -= delta * 5;
        const isBossType = isBossEnemyType(enemy.type);
        if (newZ < playerPosition.z - 8 && !isBossType) {
          enemiesToRemove.push(enemy.id);
          enemiesToRemoveSet.add(enemy.id);
          return enemy;
        }
        
        let newShootTimer = Math.max(0, enemy.shootTimer - delta);
        
        // Los enemigos rodean la plaza del monumento en lugar de atravesarlo
        if (monument && enemy.type !== "boss" && enemy.type !== "toucan") {
          const mdx = newX - monument.x;
          const mdz = newZ - monument.z;
          const md = Math.hypot(mdx, mdz);
          if (md < monument.r) {
            const k = monument.r / (md || 1);
            newX = monument.x + (md ? mdx * k : monument.r);
            newZ = monument.z + (md ? mdz * k : 0);
          }
        }
        // Las militantes están ahí como gente más: no atacan hasta que te acercas
        if (enemy.type === "militante" && newZ - playerPosition.z > 24) newShootTimer = Math.max(newShootTimer, 1.2);
        if (enemy.type === "petardero" && newZ - playerPosition.z > 23) newShootTimer = Math.max(newShootTimer, 1.0);
        // El liberado tampoco: lanza gambas y pinzas de bogavante en parábola
        if (enemy.type === "liberado" && newZ - playerPosition.z > 24) newShootTimer = Math.max(newShootTimer, 0.9);
        if (enemy.type === "liberado") {
          if (newShootTimer <= 0 && newZ > playerPosition.z - 1) {
            throwMarisco(newX - Math.sign(newX) * 0.4, newZ - 0.6, playerPosition.x + (Math.random() - 0.5) * 0.6, playerPosition.z + 0.5);
            return { ...enemy, shootTimer: 1.9 + Math.random() * 1.2, position: { x: newX, y: enemy.position.y, z: newZ }, lastShotTime: currentTime };
          }
          return { ...enemy, shootTimer: newShootTimer, position: { x: newX, y: enemy.position.y, z: newZ } };
        }
        // Las activistas lanzan pepinos rectos, como un disparo, hacia donde estás
        if (enemy.type === "militante" && newShootTimer <= 0 && newZ > playerPosition.z - 1) {
          throwPepino(newX, newZ, playerPosition.x + (Math.random() - 0.5) * 0.6, playerPosition.z);
          return { ...enemy, shootTimer: 2.2 + Math.random() * 1.8, position: { x: newX, y: enemy.position.y, z: newZ }, lastShotTime: currentTime };
        }
        // El petardero no dispara balas: lanza un barreno en parábola a donde estás
        if (enemy.type === "petardero" && newShootTimer <= 0 && newZ > playerPosition.z - 1) {
          throwBarreno(newX, newZ, playerPosition.x + (Math.random() - 0.5) * 1.2, playerPosition.z + 1.2 + Math.random() * 1.5);
          return { ...enemy, shootTimer: 2.6 + Math.random() * 1.6, position: { x: newX, y: enemy.position.y, z: newZ }, lastShotTime: currentTime };
        }
        const isAheadOfPlayer = newZ > playerPosition.z - 3 && (enemy.type !== "politician" || newZ - playerPosition.z < 46) // disparan en cuanto asoman por arriba;
        
        if (newShootTimer <= 0 && isAheadOfPlayer) {
          if (enemyBulletCount + enemyBulletsToAdd.length < maxEnemyBullets) {
            const dirX = playerPosition.x - enemy.position.x;
            const dirZ = playerPosition.z - enemy.position.z;
            const mag = Math.sqrt(dirX * dirX + dirZ * dirZ) || 1;
            
            bulletCounter++;
            let bulletId = `eb${bulletCounter}`;
            if (enemy.type === "gorilla") bulletId = `banana${bulletCounter}`;
            else if (enemy.type === "penguin") bulletId = `rose${bulletCounter}`;
            
            // La bala sale de delante de la boca, con chispas
            sfxEnemyShot();
            vfx("muzzle", enemy.position.x + (dirX / mag) * 0.5, enemy.position.y + 0.9, enemy.position.z + (dirZ / mag) * 0.5, dirX / mag, dirZ / mag);
            enemyBulletsToAdd.push({
              id: bulletId,
              position: { x: enemy.position.x + (dirX / mag) * 0.5, y: enemy.position.y + 0.9, z: enemy.position.z + (dirZ / mag) * 0.5 },
              direction: { x: dirX / mag, y: 0, z: dirZ / mag },
              speed: enemy.type === "gorilla" ? 19 : 16, // antes 10 y 8: iban demasiado lentas
              fromPlayer: false,
            });
          }
          
          return {
            ...enemy,
            // El pulpo dispara el doble de rápido (de 2-4 s a 1,1-1,9 s): le da para dos o tres disparos
            shootTimer: isBossType ? 1.2 : enemy.type === "gorilla" ? 1.5 + Math.random() : enemy.type === "politician" && level <= 3 ? 1.1 + Math.random() * 0.8 : 2 + Math.random() * 2,
            position: { x: newX, y: enemy.position.y, z: newZ },
            lastShotTime: currentTime,
          };
        }
        
        return {
          ...enemy,
          shootTimer: newShootTimer,
          position: { x: newX, y: enemy.position.y, z: newZ },
        };
      });
      
      // Optimización: solo verificar colisiones cada 2 frames
      if (shouldUpdateCollisions) {
        for (let i = 0; i < bullets.length; i++) {
          const bullet = bullets[i];
          if (bullet.fromPlayer) {
            for (let j = 0; j < enemies.length; j++) {
              const enemy = enemies[j];
              if (!enemiesToRemoveSet.has(enemy.id)) {
                // Scooter tiene 1.5s de invulnerabilidad al aparecer
                if (enemy.type === "scooter" && (currentTime - enemy.spawnTime) < SCOOTER_INVULNERABILITY_DURATION) continue;
                const distanceSq = vec3DistanceSq(bullet.position, enemy.position);
                if (distanceSq < HIT_RADIUS_SQ && !bulletsToRemoveSet.has(bullet.id)) {
                const damage = bullet.damage || 1;
                vfx("hitEnemy", bullet.position.x, bullet.position.y + 0.8, bullet.position.z, -bullet.direction.x, -bullet.direction.z);
                enemies[j] = { ...enemy, health: enemy.health - damage };
                bulletsToRemove.push(bullet.id);
                bulletsToRemoveSet.add(bullet.id);
                sfxEnemyHit();
                
                if (enemies[j].health <= 0 && !enemies[j].dying) {
                  enemies[j] = { ...enemies[j], dying: true, dyingProgress: 0 };
                  
                  // Reproducir sonido de explosión para booth
                  if (enemy.type === "booth") {
                    playBoothDestruction();
                  }
                  
                  let killScore = 0;
                  if (enemy.type === "boss") {
                    killScore = 500;
                    scoreToAdd += 500;
                    stopBossMusic();
                    setTimeout(() => {
                      releaseAllEnemies();
                      clearBattlefield();
                      setScrollPosition(315);
                      setLevel(8);
                    }, 1500);
                  } else if (enemy.type === "toucan") {
                    killScore = 1000;
                    scoreToAdd += 1000;
                    stopBossMusic();
                    shouldEndGame = true;
                  } else if (enemy.type === "scooter") {
                    killScore = 200;
                    scoreToAdd += 200;
                    bulletCounter++;
                    addPowerUp({
                      id: `pu${bulletCounter}`,
                      position: { x: enemy.position.x, y: 0.5, z: enemy.position.z },
                      type: "tripleShot",
                      collected: false,
                    });
                    const deathUtt = new SpeechSynthesisUtterance("¡¡Tu racista!!");
                    deathUtt.lang = "es-ES";
                    deathUtt.rate = 1.2;
                    deathUtt.pitch = 0.8;
                    speechSynthesis.speak(deathUtt);
                  } else if (enemy.type === "booth") {
                    killScore = 150;
                    scoreToAdd += 150;
                    boothActive.current = false;
                    addArmorCharges(2);
                    playBoothDestruction(); // Sonido de explosión
                    bulletCounter++;
                    addScorePopup({
                      id: `armor${bulletCounter}`,
                      position: { x: enemy.position.x, y: enemy.position.y + 2.5, z: enemy.position.z },
                      points: 0,
                      lifetime: 1.5,
                      maxLifetime: 1.5,
                    });
                  } else if (enemy.type === "liberado") {
                    // Vuelca la mesa y suelta un premio
                    killScore = 200;
                    scoreToAdd += 200;
                    MESAS_VOLCADAS.push({ x: enemy.position.x, z: enemy.position.z, rot: Math.random() * 6 });
                    if (MESAS_VOLCADAS.length > 10) MESAS_VOLCADAS.shift();
                    bulletCounter++;
                    if (Math.random() < 0.35) {
                      addGrenadeToInventory(1);
                      playGrenadePickup();
                    } else
                      addPowerUp({
                        id: `pu${bulletCounter}`,
                        position: { x: enemy.position.x - Math.sign(enemy.position.x) * 2.5, y: 0.5, z: enemy.position.z },
                        type: POWER_UP_TYPES[Math.floor(Math.random() * POWER_UP_TYPES.length)],
                        collected: false,
                      });
                  } else if (enemy.type === "gorilla" || enemy.type === "penguin" || enemy.type === "militante" || enemy.type === "petardero") {
                    killScore = 150;
                    scoreToAdd += 150;
                  } else {
                    killScore = 100;
                    scoreToAdd += 100;
                  }
                  
                  bulletCounter++;
                  addScorePopup({
                    id: `sp${bulletCounter}`,
                    position: { x: enemy.position.x, y: enemy.position.y + 2, z: enemy.position.z },
                    points: killScore,
                    lifetime: 1.2,
                    maxLifetime: 1.2,
                  });
                  
                  // Special enemy drops reward
                  if (enemy.isSpecial) {
                    const roll = Math.random();
                    if (roll < 0.33) {
                      setLives(Math.min(lives + 1, 6));
                    } else if (roll < 0.66) {
                      addGrenadeToInventory(1);
                      playGrenadePickup();
                    } else {
                      const randomType = POWER_UP_TYPES[Math.floor(Math.random() * POWER_UP_TYPES.length)];
                      bulletCounter++;
                      addPowerUp({
                        id: `pu${bulletCounter}`,
                        position: { x: enemy.position.x, y: 0.5, z: enemy.position.z },
                        type: randomType,
                        collected: false,
                      });
                    }
                  }
                  }
                }
              }
            }
          } else {
            const dx = bullet.position.x - playerPosition.x;
            const dz = bullet.position.z - playerPosition.z;
            const distance2DSq = dx * dx + dz * dz;
            // En plena voltereta las balas pasan de largo
            if (distance2DSq < HIT_RADIUS_SQ && !playerDodge.active && !bulletsToRemoveSet.has(bullet.id)) {
              vfx("hitPlayer", bullet.position.x, 1.2, bullet.position.z, bullet.direction.x, bullet.direction.z);
              bulletsToRemove.push(bullet.id);
              bulletsToRemoveSet.add(bullet.id);
              if (!consumeArmorCharge()) {
                loseLife();
                playPlayerDamage();
              }
            }
          }
        }
      }
      
      // Aplicar actualizaciones de enrage a los enemigos
      if (enragedUpdates.length > 0) {
        const enragedUpdatesById = new Map(enragedUpdates.map((update) => [update.id, update]));
        enemies = enemies.map((e) => {
          const update = enragedUpdatesById.get(e.id);
          if (update) {
            return {
              ...e,
              enraged: update.enraged,
              enragedProgress: update.enragedProgress,
              lastEnrageTime: update.lastEnrageTime !== undefined ? update.lastEnrageTime : e.lastEnrageTime,
              enrageMode: update.enrageMode !== undefined ? update.enrageMode : e.enrageMode,
            };
          }
          return e;
        });
      }
      
      if (enemiesToRemove.length > 0) {
        const survivors: typeof enemies = [];
        for (const e of enemies) {
          if (enemiesToRemoveSet.has(e.id)) {
            if (e.type === "booth") {
              boothActive.current = false;
            }
            releaseEnemyToPool(e);
          } else {
            survivors.push(e);
          }
        }
        return survivors;
      }
      return enemies;
    });
    
    for (let i = 0; i < enemyBulletsToAdd.length; i++) {
      addBullet(enemyBulletsToAdd[i]);
    }
    for (let i = 0; i < bulletsToRemove.length; i++) {
      removeBullet(bulletsToRemove[i]);
    }
    
    if (scoreToAdd > 0) {
      addScore(scoreToAdd);
    }
    
    if (shouldEndGame) {
      releaseAllEnemies();
      setPhase("victory");
    }
    
    const nextLevel = getNextLevel(level, scrollPosition);
    if (nextLevel !== null) {
      setLevel(nextLevel);
    }
  });
  
  return null;
}
