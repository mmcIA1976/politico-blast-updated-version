import type { Entrance, EntranceFx } from "@/components/game/entrances";
import type { Skate } from "@/components/game/scooterMoves";
import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import * as THREE from "three";

export type GamePhase = "menu" | "cinema" /* escena inicial */ | "playing" | "paused" | "ended" | "victory";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type PlayerBulletStyle = "default" | "triple" | "power" | "rapid";

export interface Bullet {
  id: string;
  position: Vec3;
  direction: Vec3;
  speed: number;
  fromPlayer: boolean;
  damage?: number;
  style?: PlayerBulletStyle;
}

export interface Grenade {
  id: string;
  position: Vec3;
  targetPosition: Vec3;
  startPosition: Vec3;
  direction: Vec3;
  progress: number;
  exploding: boolean;
  explosionProgress: number;
}

export interface Enemy {
  id: string;
  position: Vec3;
  health: number;
  maxHealth: number;
  type: "politician" | "boss" | "gorilla" | "penguin" | "toucan" | "scooter" | "booth" | "militante" | "petardero" | "liberado";
  shootTimer: number;
  movePattern: "straight" | "zigzag" | "circular" | "formation";
  spawnTime: number;
  initialX: number;
  isSpecial?: boolean;
  dying?: boolean;
  dyingProgress?: number;
  enraged?: boolean;
  enragedProgress?: number;
  lastEnrageTime?: number;
  enrageMode?: "jump" | "shake";
  chargeDirX?: number;
  chargeDirZ?: number;
  charging?: boolean;
  skate?: Skate; // patinete: en qué maniobra está (scooterMoves.ts)
  lastHitTime?: number;
  scooterPhraseTime?: number;
  lastShotTime?: number; // para la animación de disparo (AttackFx)
  fx?: EntranceFx; // cómo aparece (entrances.ts)
  ent?: Entrance; // su entrada, mientras dura
  moveAt?: number; // cuándo empezó a moverse por su cuenta
}

export interface PowerUp {
  id: string;
  position: Vec3;
  type: "tripleShot" | "speedBoost" | "powerShot" | "rapidFire" | "grenade";
  collected: boolean;
}

export interface ActivePowerUp {
  type: "tripleShot" | "speedBoost" | "powerShot" | "rapidFire";
  expiresAt: number;
  startedAt: number;
  duration: number;
}

export interface Obstacle {
  position: Vec3;
  size: Vec3;
}

export interface Debris {
  id: string;
  position: Vec3;
  velocity: Vec3;
  color: string;
  size: number;
  lifetime: number;
}

const MAX_DEBRIS = 250;

export interface ScorePopup {
  id: string;
  position: Vec3;
  points: number;
  lifetime: number;
  maxLifetime: number;
}

export interface TouchControls {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  shooting: boolean;
  throwingGrenade: boolean;
}

interface ArcadeGameState {
  phase: GamePhase;
  lives: number;
  score: number;
  level: number;
  scrollPosition: number;
  playerPosition: Vec3;
  playerDirection: Vec3;
  bullets: Bullet[];
  enemies: Enemy[];
  powerUps: PowerUp[];
  activePowerUps: ActivePowerUp[];
  obstacles: Obstacle[];
  lastShootTime: number;
  lastGrenadeTime: number;
  grenades: Grenade[];
  grenadeCount: number;
  touchControls: TouchControls;
  armorCharges: number;
  isLevelTransitioning: boolean;
  showArmorUpEffect: boolean;
  armorUpAmount: number;
  // Minifase en vehículo entre ciudades (null = se juega a pie)
  ride: { from: number } | null;
  setRide: (ride: { from: number } | null) => void;
  // Arranque en moto y salto de la barricada (el soldado a pie se oculta)
  launching: boolean;
  setLaunching: (v: boolean) => void;
  
  setPhase: (phase: GamePhase) => void;
  intro: boolean; // la pantalla de la granada, solo al abrir el juego
  endIntro: () => void;
  setTouchControl: (control: keyof TouchControls, value: boolean) => void;
  setLives: (lives: number) => void;
  addScore: (points: number) => void;
  setScore: (score: number) => void;
  setLevel: (level: number) => void;
  setIsLevelTransitioning: (transitioning: boolean) => void;
  setScrollPosition: (position: number) => void;
  setPlayerPosition: (position: Vec3) => void;
  setPlayerDirection: (direction: Vec3) => void;
  addBullet: (bullet: Bullet) => void;
  removeBullet: (id: string) => void;
  updateBullets: (bullets: Bullet[]) => void;
  mutateEnemies: (mutator: (enemies: Enemy[]) => Enemy[]) => void;
  addPowerUp: (powerUp: PowerUp) => void;
  removePowerUp: (id: string) => void;
  mutatePowerUps: (mutator: (powerUps: PowerUp[]) => PowerUp[]) => void;
  activatePowerUp: (type: "tripleShot" | "speedBoost" | "powerShot" | "rapidFire", duration: number, currentTime: number) => void;
  updateActivePowerUps: (currentTime: number) => void;
  hasActivePowerUp: (type: "tripleShot" | "speedBoost" | "powerShot" | "rapidFire") => boolean;
  getTimeRemaining: (type: "tripleShot" | "speedBoost" | "powerShot" | "rapidFire", currentTime: number) => number;
  setObstacles: (obstacles: Obstacle[]) => void;
  setLastShootTime: (time: number) => void;
  setLastGrenadeTime: (time: number) => void;
  addGrenade: (grenade: Grenade) => void;
  removeGrenade: (id: string) => void;
  updateGrenades: (grenades: Grenade[]) => void;
  useGrenadeFromInventory: () => boolean;
  addGrenadeToInventory: (count?: number) => void;
  loseLife: () => void;
  addArmorCharges: (amount: number) => void;
  consumeArmorCharge: () => boolean;
  setShowArmorUpEffect: (show: boolean) => void;
  restart: () => void;
  continueLevel: (at: Vec3) => void;
  turn: number; // sube con cada partida nueva o continuación: vuelve a montar el nivel de cero
  continues: number; // veces que se ha continuado en esta partida (para el ranking)
  clearBattlefield: () => void;
  debris: Debris[];
  addDebris: (debris: Debris[]) => void;
  updateDebris: (delta: number) => void;
  scorePopups: ScorePopup[];
  addScorePopup: (popup: ScorePopup) => void;
  updateScorePopups: (delta: number) => void;
}

const initialPlayerPosition: Vec3 = { x: 0, y: 0, z: -5 };
const initialPlayerDirection: Vec3 = { x: 0, y: 0, z: 1 };

export const useArcadeGame = create<ArcadeGameState>()(
  subscribeWithSelector((set, get) => ({
    phase: "menu",
    lives: 4,
    score: 0,
    level: 1,
    scrollPosition: 0,
    playerPosition: { ...initialPlayerPosition },
    playerDirection: { ...initialPlayerDirection },
    bullets: [],
    enemies: [],
    powerUps: [],
    activePowerUps: [],
    obstacles: [],
    lastShootTime: 0,
    lastGrenadeTime: 0,
    grenades: [],
    grenadeCount: 3,
    touchControls: { forward: false, back: false, left: false, right: false, shooting: false, throwingGrenade: false },
    armorCharges: 0,
    debris: [],
    scorePopups: [],
    isLevelTransitioning: false,
    showArmorUpEffect: false,
    armorUpAmount: 0,
    ride: null,
    setRide: (ride) => set({ ride }),
    launching: false,
    setLaunching: (launching) => set({ launching }),
    
    setPhase: (phase) => set({ phase }),
    intro: true,
    endIntro: () => set({ intro: false }),
    
    setTouchControl: (control, value) => set((state) => ({
      touchControls: { ...state.touchControls, [control]: value }
    })),
    
    setLives: (lives) => set({ lives }),
    
    addScore: (points) => set((state) => ({ score: state.score + points })),
    
    setScore: (score) => set({ score }),
    
    setLevel: (level) => set({ level }),
    
    setIsLevelTransitioning: (transitioning) => set({ isLevelTransitioning: transitioning }),
    
    setScrollPosition: (position) => set({ scrollPosition: position }),
    
    setPlayerPosition: (position) => set({ playerPosition: position }),
    
    setPlayerDirection: (direction) => set({ playerDirection: direction }),
    
    addBullet: (bullet) => set((state) => ({ bullets: [...state.bullets, bullet] })),
    
    removeBullet: (id) => set((state) => ({
      bullets: state.bullets.filter(b => b.id !== id)
    })),
    
    updateBullets: (bullets) => set({ bullets }),
    
    mutateEnemies: (mutator) => set((state) => ({
      enemies: mutator(state.enemies)
    })),
    
    addPowerUp: (powerUp) => set((state) => ({ 
      powerUps: [...state.powerUps, powerUp] 
    })),
    
    removePowerUp: (id) => set((state) => ({
      powerUps: state.powerUps.filter(p => p.id !== id)
    })),
    
    mutatePowerUps: (mutator) => set((state) => ({
      powerUps: mutator(state.powerUps)
    })),
    
    activatePowerUp: (type, duration, currentTime) => set((state) => {
      const existingIndex = state.activePowerUps.findIndex(p => p.type === type);
      let newActivePowerUps;
      
      if (existingIndex >= 0) {
        newActivePowerUps = [...state.activePowerUps];
        newActivePowerUps[existingIndex] = { 
          type, 
          startedAt: currentTime,
          duration: duration,
          expiresAt: currentTime + duration 
        };
      } else {
        newActivePowerUps = [...state.activePowerUps, { 
          type, 
          startedAt: currentTime,
          duration: duration,
          expiresAt: currentTime + duration 
        }];
      }
      
      return { activePowerUps: newActivePowerUps };
    }),
    
    updateActivePowerUps: (currentTime) => {
      const state = get();
      const hasExpired = state.activePowerUps.some(p => currentTime >= p.expiresAt);
      if (hasExpired) {
        set({ activePowerUps: state.activePowerUps.filter(p => currentTime < p.expiresAt) });
      }
    },
    
    hasActivePowerUp: (type) => {
      const state = get();
      return state.activePowerUps.some(p => p.type === type);
    },
    
    getTimeRemaining: (type, currentTime) => {
      const state = get();
      const powerUp = state.activePowerUps.find(p => p.type === type);
      if (!powerUp) return 0;
      return Math.max(0, powerUp.expiresAt - currentTime);
    },
    
    setObstacles: (obstacles) => set({ obstacles }),
    
    setLastShootTime: (time) => set({ lastShootTime: time }),
    
    setLastGrenadeTime: (time) => set({ lastGrenadeTime: time }),
    
    addGrenade: (grenade) => set((state) => ({ grenades: [...state.grenades, grenade] })),
    
    removeGrenade: (id) => set((state) => ({
      grenades: state.grenades.filter(g => g.id !== id)
    })),
    
    updateGrenades: (grenades) => set({ grenades }),
    
    useGrenadeFromInventory: () => {
      const state = get();
      if (state.grenadeCount > 0) {
        set({ grenadeCount: state.grenadeCount - 1 });
        return true;
      }
      return false;
    },
    
    addGrenadeToInventory: (count = 1) => set((state) => ({
      grenadeCount: Math.min(6, state.grenadeCount + count)
    })),
    
    addArmorCharges: (amount) => set((state) => {
      // Activar el efecto visual
      set({ showArmorUpEffect: true, armorUpAmount: amount });
      // Desactivar después de 1.3 segundos
      setTimeout(() => {
        set({ showArmorUpEffect: false });
      }, 1300);
      
      return {
        armorCharges: Math.min(4, state.armorCharges + amount)
      };
    }),
    
    setShowArmorUpEffect: (show) => set({ showArmorUpEffect: show }),
    
    consumeArmorCharge: () => {
      const state = get();
      if (state.armorCharges > 0) {
        set({ armorCharges: state.armorCharges - 1 });
        return true;
      }
      return false;
    },
    
    loseLife: () => set((state) => {
      const newLives = state.lives - 1;
      if (newLives <= 0) {
        return { lives: 0, phase: "ended" as GamePhase };
      }
      return { lives: newLives };
    }),
    
    turn: 0,
    continues: 0,
    restart: () => set((state) => ({
      turn: state.turn + 1,
      continues: 0,
      phase: "menu",
      lives: 4,
      score: 0,
      level: 1,
      scrollPosition: 0,
      playerPosition: { ...initialPlayerPosition },
      playerDirection: { ...initialPlayerDirection },
      bullets: [],
      enemies: [],
      powerUps: [],
      activePowerUps: [],
      obstacles: [],
      lastShootTime: 0,
      lastGrenadeTime: 0,
      grenades: [],
      grenadeCount: 3,
      armorCharges: 0,
      touchControls: { forward: false, back: false, left: false, right: false, shooting: false, throwingGrenade: false },
      debris: [],
      scorePopups: [],
      isLevelTransitioning: false,
      showArmorUpEffect: false,
      armorUpAmount: 0,
      ride: null,
      launching: false,
    })),

    // El mismo nivel desde el principio, con 0 puntos
    continueLevel: (at) => set((state) => ({
      turn: state.turn + 1,
      continues: state.continues + 1,
      phase: "playing",
      lives: 4,
      score: 0,
      scrollPosition: at.z,
      playerPosition: { ...at },
      playerDirection: { ...initialPlayerDirection },
      bullets: [],
      enemies: [],
      powerUps: [],
      activePowerUps: [],
      grenades: [],
      grenadeCount: 3,
      armorCharges: 0,
      debris: [],
      scorePopups: [],
      ride: null,
      launching: false,
    })),
    
    clearBattlefield: () => set({
      bullets: [],
      enemies: [],
      powerUps: [],
      grenades: [],
      debris: [],
      scorePopups: [],
      // NO limpiar activePowerUps - conservar poderes activos entre niveles
    }),
    
    addDebris: (newDebris) => set((state) => {
      if (!newDebris.length) return { debris: state.debris };
      // Optimización: evitar crear array si no es necesario
      if (state.debris.length + newDebris.length <= MAX_DEBRIS) {
        return { debris: [...state.debris, ...newDebris] };
      }
      const merged = [...state.debris, ...newDebris];
      merged.splice(0, merged.length - MAX_DEBRIS);
      return { debris: merged };
    }),
    
    updateDebris: (delta) => set((state) => {
      // Optimización: actualizar in-place cuando sea posible
      const updated = [];
      for (let i = 0; i < state.debris.length; i++) {
        const d = state.debris[i];
        const newLifetime = d.lifetime - delta;
        if (newLifetime > 0) {
          updated.push({
            ...d,
            position: {
              x: d.position.x + d.velocity.x * delta,
              y: Math.max(0, d.position.y + d.velocity.y * delta),
              z: d.position.z + d.velocity.z * delta,
            },
            velocity: {
              x: d.velocity.x * 0.98,
              y: d.velocity.y - 15 * delta,
              z: d.velocity.z * 0.98,
            },
            lifetime: newLifetime,
          });
        }
      }
      return { debris: updated };
    }),
    
    addScorePopup: (popup) => set((state) => ({
      scorePopups: [...state.scorePopups, popup]
    })),
    
    updateScorePopups: (delta) => set((state) => {
      // Optimización: actualizar in-place cuando sea posible
      const updated = [];
      for (let i = 0; i < state.scorePopups.length; i++) {
        const p = state.scorePopups[i];
        const newLifetime = p.lifetime - delta;
        if (newLifetime > 0) {
          updated.push({
            ...p,
            position: {
              x: p.position.x,
              y: p.position.y + 2.5 * delta,
              z: p.position.z,
            },
            lifetime: newLifetime,
          });
        }
      }
      return { scorePopups: updated };
    }),
  }))
);
