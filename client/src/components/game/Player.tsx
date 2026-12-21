import React, { useRef, useEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls, Html } from "@react-three/drei";
import * as THREE from "three";
import { blockadeZ, hasRide } from "./rideConfig";
import { cityTheme } from "./cityThemes";
import { Soldier } from "./Soldier";
import { BULLRING_CENTER_Z, BULLRING_RADIUS } from "./Bullring";
import { useArcadeGame, type Vec3, type ActivePowerUp } from "@/lib/stores/useArcadeGame";
import { updatePlayerWorldPosition, updatePlayerWorldDirection, playerDodge, playerSlip } from "@/lib/stores/playerPositionRef";
import { useAudio } from "@/lib/stores/useAudio";

// Voltereta lateral (esquivar)
const DOUBLE_TAP = 0.3; // segundos entre los dos toques
const ROLL_TIME = 0.42;
const ROLL_DIST = 4.2;
const ROLL_COOLDOWN = 0.55;
const ROLL_PIVOT = 0.9;

enum Controls {
  forward = "forward",
  back = "back",
  left = "left",
  right = "right",
  shoot = "shoot",
}

const POWER_UP_COLORS: Record<string, THREE.Color> = {
  speedBoost: new THREE.Color(0x00ff00),
  powerShot: new THREE.Color(0xff0000),
  rapidFire: new THREE.Color(0xff8800),
  tripleShot: new THREE.Color(0x0088ff),
};

const HALO_CONFIG: Record<string, { radius: number; speed: number; yOffset: number }> = {
  speedBoost: { radius: 1.3, speed: 2, yOffset: -0.2 },
  powerShot: { radius: 1.3, speed: -2.5, yOffset: -0.1 },
  rapidFire: { radius: 1.3, speed: 3, yOffset: 0.0 },
  tripleShot: { radius: 1.3, speed: -3.5, yOffset: 0.1 },
};

const DEFAULT_COLOR = new THREE.Color(0xffffff);

function ArmorUpEffect({ playerMeshRef, amount }: { playerMeshRef: React.RefObject<THREE.Object3D>; amount: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const shieldRef = useRef<THREE.Mesh>(null);
  const innerShieldRef = useRef<THREE.Mesh>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(0);

  useFrame((state, delta) => {
    if (!groupRef.current || !shieldRef.current || !innerShieldRef.current || !outerRingRef.current) return;

    if (playerMeshRef.current) {
      groupRef.current.position.copy(playerMeshRef.current.position);
    }

    // Animación de aparición y desaparición (1.3 segundos total) - usando ref en lugar de state
    progressRef.current = Math.min(progressRef.current + delta / 1.3, 1);
    const progress = progressRef.current;

    const scale = progress < 0.15 ? progress / 0.15 : progress > 0.85 ? (1 - progress) / 0.15 : 1;
    shieldRef.current.scale.setScalar(scale * 2.5);
    innerShieldRef.current.scale.setScalar(scale * 2.2);
    outerRingRef.current.scale.setScalar(scale * 2.8);
    
    // Rotación del escudo
    shieldRef.current.rotation.y += delta * 3;
    innerShieldRef.current.rotation.y -= delta * 2;
    outerRingRef.current.rotation.y += delta * 4;
    
    // Opacidad
    const mat = shieldRef.current.material as THREE.MeshStandardMaterial;
    const innerMat = innerShieldRef.current.material as THREE.MeshStandardMaterial;
    const outerMat = outerRingRef.current.material as THREE.MeshStandardMaterial;
    mat.opacity = scale * 0.7;
    innerMat.opacity = scale * 0.5;
    outerMat.opacity = scale * 0.8;
  });

  return (
    <group ref={groupRef}>
      {/* Escudo hexagonal exterior */}
      <mesh ref={shieldRef} position={[0, 1, 0]}>
        <cylinderGeometry args={[1.5, 1.5, 0.15, 6]} />
        <meshStandardMaterial
          color="#00ffff"
          emissive="#00ffff"
          emissiveIntensity={3}
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>
      
      {/* Escudo hexagonal interior */}
      <mesh ref={innerShieldRef} position={[0, 1, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 0.1, 6]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#00ffff"
          emissiveIntensity={2}
          transparent
          opacity={0.5}
          side={THREE.DoubleSide}
        />
      </mesh>
      
      {/* Anillo exterior giratorio */}
      <mesh ref={outerRingRef} position={[0, 1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.8, 0.1, 6, 6]} />
        <meshStandardMaterial
          color="#00ffff"
          emissive="#00ffff"
          emissiveIntensity={4}
          transparent
          opacity={0.8}
        />
      </mesh>
      
      {/* Luz del escudo más intensa */}
      <pointLight position={[0, 1, 0]} intensity={8} distance={8} color="#00ffff" />
      <pointLight position={[0, 1.5, 0]} intensity={6} distance={6} color="#ffffff" />
      
      {/* Texto "ARMOR UP X2" más grande */}
      <Html position={[0, 3, 0]} center>
        <div
          style={{
            color: "#00ffff",
            fontSize: "36px",
            fontWeight: "bold",
            textShadow: "0 0 15px #00ffff, 0 0 30px #00ffff, 0 0 45px #00ffff",
            whiteSpace: "nowrap",
            animation: "pulse 0.5s ease-in-out infinite",
            userSelect: "none",
            letterSpacing: "2px",
          }}
        >
          ARMOR UP X{amount}
        </div>
      </Html>
    </group>
  );
}

function PowerUpHalo({ powerUp, playerMeshRef }: { powerUp: ActivePowerUp; playerMeshRef: React.RefObject<THREE.Object3D> }) {
  const groupRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const config = HALO_CONFIG[powerUp.type] || { radius: 1.0, speed: 2, yOffset: 0 };
  const color = POWER_UP_COLORS[powerUp.type] || DEFAULT_COLOR;

  useFrame((state, delta) => {
    if (!groupRef.current || !ringRef.current) return;

    if (playerMeshRef.current) {
      groupRef.current.position.copy(playerMeshRef.current.position);
    }

    const now = state.clock.getElapsedTime();
    const remaining = powerUp.expiresAt - now;
    const total = powerUp.duration;
    const ratio = Math.max(0, Math.min(1, remaining / total));

    if (ratio <= 0) {
      ringRef.current.visible = false;
      return;
    }

    const blinkThreshold = total * 0.25;
    let intensity = ratio;

    if (remaining < blinkThreshold && remaining > 0) {
      const blinkSpeed = remaining < blinkThreshold * 0.5 ? 12 : 6;
      const blink = Math.sin(now * blinkSpeed * Math.PI) * 0.5 + 0.5;
      intensity = ratio * blink;
    }


    const mat = ringRef.current.material as THREE.MeshStandardMaterial;
    mat.emissive.copy(color);
    mat.emissiveIntensity = intensity * 2.5;
    mat.opacity = intensity * 0.7;
    ringRef.current.visible = true;
    ringRef.current.rotation.x = Math.PI / 2;
    ringRef.current.rotation.z += delta * config.speed;
  });

  return (
    <group ref={groupRef}>
      <mesh ref={ringRef} position={[0, config.yOffset, 0]} visible={false}>
        <torusGeometry args={[config.radius, 0.08, 8, 32]} />
        <meshStandardMaterial
          color="#000000"
          emissive="#ffffff"
          emissiveIntensity={2}
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

function checkCollision(pos: Vec3, obstacles: Array<{ position: Vec3; size: Vec3 }>): boolean {
  const playerSize = { x: 0.8, y: 1, z: 0.8 };
  
  for (const obstacle of obstacles) {
    const dx = Math.abs(pos.x - obstacle.position.x);
    const dz = Math.abs(pos.z - obstacle.position.z);
    
    if (dx < (playerSize.x + obstacle.size.x) / 2 && 
        dz < (playerSize.z + obstacle.size.z) / 2) {
      return true;
    }
  }
  
  return false;
}

export function Player() {
  const meshRef = useRef<THREE.Group>(null);
  const localPos = useRef({ x: 0, y: 0.5, z: 0 });
  const localDir = useRef({ x: 0, y: 0, z: 1 });
  const frameCount = useRef(0);
  const lastSyncedZ = useRef(0);
  
  const phase = useArcadeGame(s => s.phase);
  const activePowerUps = useArcadeGame(s => s.activePowerUps);
  const obstacles = useArcadeGame(s => s.obstacles);
  const playerPosition = useArcadeGame(s => s.playerPosition);
  const lives = useArcadeGame(s => s.lives);
  const level = useArcadeGame(s => s.level);
  const isLevelTransitioning = useArcadeGame(s => s.isLevelTransitioning);
  const launching = useArcadeGame(s => s.launching);
  const setPlayerPosition = useArcadeGame(s => s.setPlayerPosition);
  const setPlayerDirection = useArcadeGame(s => s.setPlayerDirection);
  const hasActivePowerUp = useArcadeGame(s => s.hasActivePowerUp);
  const [, getKeys] = useKeyboardControls<Controls>();
  const rollRef = useRef<THREE.Group>(null);
  const prevLR = useRef({ left: false, right: false });
  const lastTap = useRef({ left: -9, right: -9 });
  const { playDodge } = useAudio();
  
  useEffect(() => {
    const distanceFromLocal = Math.abs(playerPosition.z - localPos.current.z);
    if (distanceFromLocal > 10) {
      localPos.current = { ...playerPosition };
      updatePlayerWorldPosition(playerPosition.x, playerPosition.y, playerPosition.z);
      if (meshRef.current) {
        meshRef.current.position.set(playerPosition.x, playerPosition.y, playerPosition.z);
      }
    }
  }, [playerPosition.z, lives]);
  
  useFrame((state, delta) => {
    if (phase !== "playing" || !meshRef.current || isLevelTransitioning || launching) return;
    
    const dt = Math.min(delta, 0.1); // hasta 10 fps el personaje no se frena aunque haya tirones
    
    const keys = getKeys();
    const { touchControls } = useArcadeGame.getState();
    
    const playerScale = (level === 7 || level === 14) ? 1.4 : 1;
    meshRef.current.scale.set(playerScale, playerScale, playerScale);
    
    const baseSpeed = 10.8; // más ágil (antes 8,6; al principio 7)
    const speedMultiplier = hasActivePowerUp("speedBoost") ? 1.3 : 1; // con la poción 14 (antes 12)
    const speed = baseSpeed * speedMultiplier;
    
    let dx = 0;
    let dz = 0;
    
    const forward = keys.forward || touchControls.forward;
    const back = keys.back || touchControls.back;
    const left = keys.left || touchControls.left;
    const right = keys.right || touchControls.right;
    
    if (forward) dz = 1;
    if (back) dz = -1;
    if (left) dx = 1;
    if (right) dx = -1;
    
    if (forward && left) { dx = 1; dz = 1; }
    if (forward && right) { dx = -1; dz = 1; }
    if (back && left) { dx = 1; dz = -1; }
    if (back && right) { dx = -1; dz = -1; }
    
    // ----- Voltereta lateral: doble toque a izquierda o derecha (o LB/RB en el mando) -----
    const now = state.clock.elapsedTime;
    const dg = playerDodge;
    if (left && !prevLR.current.left) {
      if (now - lastTap.current.left < DOUBLE_TAP) dg.request = 1;
      lastTap.current.left = now;
    }
    if (right && !prevLR.current.right) {
      if (now - lastTap.current.right < DOUBLE_TAP) dg.request = -1;
      lastTap.current.right = now;
    }
    prevLR.current = { left, right };
    dg.cooldown = Math.max(0, dg.cooldown - dt);
    if (dg.request && !dg.active && dg.cooldown <= 0) {
      dg.active = true;
      dg.t = 0;
      dg.dir = dg.request;
      lastTap.current = { left: -9, right: -9 };
      playDodge();
    }
    dg.request = 0;
    if (dg.active) {
      dg.t += dt / ROLL_TIME;
      if (dg.t >= 1) {
        dg.active = false;
        dg.cooldown = ROLL_COOLDOWN;
      }
      // Durante la voltereta se desplaza de lado a toda velocidad (y conserva el avance)
      dx = dg.dir * (ROLL_DIST / ROLL_TIME) / speed;
    }
    if (rollRef.current) {
      const p = dg.active ? dg.t : 0;
      // Rueda de lado sobre su centro y se eleva un poco a mitad del giro
      rollRef.current.rotation.z = dg.active ? -dg.dir * p * Math.PI * 2 : 0;
      rollRef.current.position.y = ROLL_PIVOT + (dg.active ? Math.sin(p * Math.PI) * 0.55 : 0);
    }

    // Resbalón en una cáscara de plátano: patina de lado sin control y da vueltas
    if (playerSlip.t > 0) {
      playerSlip.t -= dt;
      dx = playerSlip.dir * 0.9;
      dz = 0.25;
      if (rollRef.current) rollRef.current.rotation.y = playerSlip.t > 0 ? (0.7 - playerSlip.t) * 14 : 0;
    }
    const hasMovement = dx !== 0 || dz !== 0;
    
    if (hasMovement) {
      if (!dg.active) {
        const length = Math.sqrt(dx * dx + dz * dz);
        dx /= length;
        dz /= length;
        localDir.current = { x: dx, y: 0, z: dz };
        updatePlayerWorldDirection(dx, 0, dz);
      }
      
      let newX = localPos.current.x + dx * speed * dt;
      let newZ = localPos.current.z + dz * speed * dt;
      
      if (level === 7 || level === 14) {
        newX = Math.max(-28, Math.min(28, newX));
        const bossLevelStart = 59 * (level - 1);
        newZ = Math.max(bossLevelStart - 5, Math.min(bossLevelStart + 55, newZ));
        // En la plaza de toros el jugador no puede saltar la barrera
        if (level === 7) {
          const rx = newX;
          const rz = newZ - BULLRING_CENTER_Z;
          const d = Math.hypot(rx, rz);
          const max = BULLRING_RADIUS - 2;
          if (d > max) {
            newX = (rx / d) * max;
            newZ = BULLRING_CENTER_Z + (rz / d) * max;
          }
        }
      } else {
        newX = Math.max(-18, Math.min(18, newX));
        newZ = Math.max(-5, newZ);
        // Junto a la ría (Bilbao) no se puede pasar del muelle
        const ria = cityTheme(level)?.park?.ria;
        if (ria) newX = ria < 0 ? Math.max(-13, newX) : Math.min(13, newX);
        // La barricada del final de la ciudad no se puede cruzar a pie
        if (hasRide(level)) newZ = Math.min(blockadeZ(level) - 1.2, newZ);
      }
      
      const testPos: Vec3 = { x: newX, y: localPos.current.y, z: newZ };
      
      if (!checkCollision(testPos, obstacles)) {
        localPos.current.x = newX;
        localPos.current.z = newZ;
      }
    }
    
    meshRef.current.position.x = localPos.current.x;
    meshRef.current.position.y = localPos.current.y;
    meshRef.current.position.z = localPos.current.z;
    
    updatePlayerWorldPosition(localPos.current.x, localPos.current.y, localPos.current.z);
    
    frameCount.current++;
    if (frameCount.current % 5 === 0) {
      setPlayerPosition({ ...localPos.current });
      if (hasMovement) {
        setPlayerDirection({ ...localDir.current });
      }
    }
    
  });
  
  return (
    <>
      <group ref={meshRef} position={[0, 0.5, 0]} visible={!launching}>
        {/* Pivote a media altura para la voltereta lateral */}
        <group ref={rollRef} position={[0, ROLL_PIVOT, 0]}>
          <group position={[0, -ROLL_PIVOT, 0]}>
            <Soldier />
          </group>
        </group>
      </group>
      
      {activePowerUps.map((pu) => (
        <PowerUpHalo key={pu.type} powerUp={pu} playerMeshRef={meshRef} />
      ))}
      
      {/* Armor effect desactivado - solo se muestra texto flotante */}
      {/* {showArmorUpEffect && (
        <ArmorUpEffect playerMeshRef={meshRef} amount={armorUpAmount} />
      )} */}
    </>
  );
}
