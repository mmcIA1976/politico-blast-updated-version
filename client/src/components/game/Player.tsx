import { FALL, holeUnder, startFall } from "./holes";
import { sfxBottom, sfxFall, sfxClank, sfxEnemyHit } from "@/lib/retroSfx";
import { hasSolidMap, playerBump, slideMove, trackPlayer } from "./solidMap";
import { pushOut, resetGrab, stepGrab } from "./grab";
import { stepFly } from "./fly";
import { arrival, stepArrival } from "./arrival";
import { scene } from "./introScene";
import { PowerGlow } from "./PowerGlow";
import React, { useRef, useEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls, Html } from "@react-three/drei";
import * as THREE from "three";
import { blockadeZ, hasRide } from "./rideConfig";
import { cityTheme } from "./cityThemes";
import { Soldier } from "./Soldier";
import { BULLRING_CENTER_Z, BULLRING_RADIUS } from "./Bullring";
import { useArcadeGame, type Vec3 } from "@/lib/stores/useArcadeGame";
import { updatePlayerWorldPosition, updatePlayerWorldDirection, playerDodge, playerFall, playerFly, playerGrab, playerJump, playerSlip } from "@/lib/stores/playerPositionRef";
import { useAudio } from "@/lib/stores/useAudio";

// Voltereta lateral (esquivar)
const DOUBLE_TAP = 0.3; // segundos entre los dos toques
const ROLL_TIME = 0.42;
const ROLL_DIST = 4.2;
const ROLL_COOLDOWN = 0.55;
const ROLL_PIVOT = 0.9;
// Tamaño del soldado: en las ciudades, un 15 % más grande; en la plaza, más, porque la cámara está lejos
const playerSize = (level: number) => (level === 7 || level === 14 ? 1.4 : 1.15);
const flyAxis = new THREE.Vector3();

enum Controls {
  forward = "forward",
  back = "back",
  left = "left",
  right = "right",
  shoot = "shoot",
  grenade = "grenade",
}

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

const BACK_LIMIT = 40; // metros que se puede retroceder

export function Player() {
  const meshRef = useRef<THREE.Group>(null);
  // Nace donde diga la partida: al volver de una transición no puede aparecer un instante en z = 0
  const localPos = useRef({ ...useArcadeGame.getState().playerPosition });
  const best = useRef({ level: 0, z: 0 }); // lo más lejos que ha llegado en este nivel
  const localDir = useRef({ x: 0, y: 0, z: 1 });
  const frameCount = useRef(0);
  const lastSyncedZ = useRef(0);
  
  const phase = useArcadeGame(s => s.phase);
  const activePowerUps = useArcadeGame(s => s.activePowerUps);
  const obstacles = useArcadeGame(s => s.obstacles);
  const stretch = useArcadeGame(s => Math.round(s.playerPosition.z / 4)); // a cada imagen no: solo cada 4 m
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
  const { playDodge, playPlayerDamage } = useAudio();
  const grabFx = useMemo(() => ({
    grabbed: () => sfxEnemyHit(),
    shake: () => sfxClank(),
    loose: () => playDodge(),
    hurt: () => {
      sfxBottom();
      playPlayerDamage();
      const st = useArcadeGame.getState();
      if (!st.consumeArmorCharge()) st.loseLife();
    },
  }), [playDodge, playPlayerDamage]);
  // Al cambiar de nivel, subir al vehículo o acabar la partida, nada de agarres a medias
  const stop = launching || phase === "menu" || phase === "ended";
  useEffect(() => {
    resetGrab();
    playerGrab.safe = 0;
  }, [level, stop]);
  
  useEffect(() => {
    // Se mira la posición de ahora, no la de cuando se dibujó: al cargar otra ciudad puede llegar tarde
    // y devolvería al soldado al sitio de antes
    if (playerJump.to) return;
    const p = useArcadeGame.getState().playerPosition;
    if (Math.abs(p.z - localPos.current.z) > 10) {
      localPos.current = { ...p };
      updatePlayerWorldPosition(p.x, p.y, p.z);
      meshRef.current?.position.set(p.x, p.y, p.z);
    }
  }, [stretch, lives]);
  
  useFrame((state, delta) => {
    if (playerJump.to) {
      localPos.current = { ...playerJump.to };
      playerJump.to = null;
      const { x, y, z } = localPos.current;
      updatePlayerWorldPosition(x, y, z);
      meshRef.current?.position.set(x, y, z);
      setPlayerPosition({ x, y, z });
    }
    if (phase === "cinema" && meshRef.current) {
      // Escena inicial: ya está en su sitio, y se le ve cuando la cámara sube por encima
      const { x, y, z } = localPos.current;
      meshRef.current.position.set(x, y, z);
      meshRef.current.visible = scene.soldier;
      if (level === 7 && rollRef.current) {
        // La escena final puede pillarlo rodando o por los aires
        rollRef.current.rotation.set(0, 0, 0);
        rollRef.current.position.y = ROLL_PIVOT;
      }
      updatePlayerWorldPosition(x, y, z);
      return;
    }
    // ----- Por los aires de un coletazo (fly.ts) -----
    const fly = playerFly;
    if (fly.on && (phase === "ended" ? !fly.dead : phase === "playing" && fly.dead)) {
      if (phase === "ended") fly.dead = true;
      else fly.on = false; // partida nueva
      if (!fly.on) rollRef.current?.rotation.set(0, 0, 0);
    }
    if (fly.on && level !== 7) fly.on = false;
    if (fly.on && meshRef.current && (phase === "playing" || phase === "ended")) {
      const pos = localPos.current, dtf = Math.min(delta, 0.05);
      stepFly(pos, dtf);
      playerSlip.t = 0;
      playerDodge.active = false;
      playerDodge.request = 0;
      lastTap.current = { left: -9, right: -9 };
      meshRef.current.visible = true;
      meshRef.current.position.set(pos.x, pos.y + fly.y, pos.z);
      if (rollRef.current) {
        rollRef.current.quaternion.setFromAxisAngle(flyAxis.set(fly.ax, 0, fly.az), fly.ang);
        rollRef.current.position.y = ROLL_PIVOT - fly.low * 0.6;
        if (!fly.on) {
          rollRef.current.rotation.set(0, 0, 0);
          rollRef.current.position.y = ROLL_PIVOT;
        }
      }
      updatePlayerWorldPosition(pos.x, pos.y, pos.z);
      trackPlayer(pos.x, pos.z, dtf);
      if (++frameCount.current % 5 === 0) setPlayerPosition({ ...pos });
      return;
    }
    if (phase !== "playing" || !meshRef.current || isLevelTransitioning || launching) return;
    
    const dt = Math.min(delta, 0.1); // hasta 10 fps el personaje no se frena aunque haya tirones
    
    const keys = getKeys();
    const { touchControls } = useArcadeGame.getState();
    
    // ----- Un pulpo te agarra (grab.ts) -----
    const grabbed = stepGrab(localPos.current, {
      dt, now: state.clock.elapsedTime, level, left: keys.left || touchControls.left, right: keys.right || touchControls.right,
      free: !playerFall.on && !arrival.run, zMax: hasRide(level) ? blockadeZ(level) - 1.2 : Infinity,
    }, grabFx);
    if (grabbed) {
      const pos = localPos.current, b = grabbed;
      playerDodge.request = 0;
      playerDodge.active = false;
      playerSlip.t = 0;
      lastTap.current = { left: -9, right: -9 };
      prevLR.current = { left: keys.left || touchControls.left, right: keys.right || touchControls.right };
      meshRef.current.visible = true;
      meshRef.current.position.set(b.x, b.y, b.z);
      if (rollRef.current) {
        rollRef.current.rotation.set(0, b.spin, b.tilt);
        rollRef.current.position.y = ROLL_PIVOT;
      }
      updatePlayerWorldPosition(pos.x, pos.y, pos.z);
      trackPlayer(pos.x, pos.z, dt);
      if (++frameCount.current % 5 === 0) setPlayerPosition({ ...pos });
      return;
    }
    if (rollRef.current && !playerDodge.active) rollRef.current.rotation.y = 0;

    // ----- Alcantarilla abierta: se cae, pierde una vida y sale de un salto -----
    const fall = playerFall;
    if (!fall.on && !playerDodge.active && fall.safe <= 0 && !arrival.run) {
      const h = holeUnder(localPos.current.x, localPos.current.z, state.clock.elapsedTime);
      if (h) {
        startFall(h, localPos.current.x, localPos.current.z, obstacles, hasRide(level) ? blockadeZ(level) - 1.2 : Infinity);
        playerSlip.t = 0;
        sfxFall();
      }
    }
    if (fall.on) {
      fall.t += dt;
      const f = fall.t, pos = localPos.current, body = meshRef.current;
      let y = 0.5, spin = 0;
      if (f < FALL.slide) {
        // Pierde pie: queda un instante en el aire, sobre el agujero
        const k = f / FALL.slide;
        pos.x = fall.fx + (fall.hx - fall.fx) * k;
        pos.z = fall.fz + (fall.hz - fall.fz) * k;
        y += Math.sin(k * Math.PI * 0.5) * 0.25;
      } else if (f < FALL.out) {
        const k = Math.min(1, (f - FALL.slide) / (FALL.down - FALL.slide));
        pos.x = fall.hx;
        pos.z = fall.hz;
        y = 0.75 - 4.2 * k * k;
        spin = k * Math.PI * 3;
        if (k >= 1 && !fall.hurt) {
          fall.hurt = true;
          sfxBottom();
          playPlayerDamage();
          useArcadeGame.getState().loseLife(); // del porrazo no libra la armadura
        }
      } else {
        const k = Math.min(1, (f - FALL.out) / (FALL.end - FALL.out));
        pos.x = fall.hx + (fall.tx - fall.hx) * k;
        pos.z = fall.hz + (fall.tz - fall.hz) * k;
        y = 0.5 - 3.4 * (1 - k) * (1 - k) + Math.sin(k * Math.PI) * 2.6;
        spin = k * Math.PI * 2;
      }
      if (f >= FALL.end) {
        fall.on = false;
        fall.safe = 1.4;
        y = 0.5;
        spin = 0;
        playDodge();
      }
      body.visible = f < FALL.down || f > FALL.out;
      body.position.set(pos.x, y, pos.z);
      if (rollRef.current) rollRef.current.rotation.set(0, spin, 0);
      playerDodge.request = 0;
      updatePlayerWorldPosition(pos.x, pos.y, pos.z);
      trackPlayer(pos.x, pos.z, dt);
      if (++frameCount.current % 5 === 0) setPlayerPosition({ ...pos });
      return;
    }
    if (fall.safe > 0 || playerGrab.safe > 0) {
      // Recién salido: parpadea y nada le hace daño
      fall.safe = Math.max(0, fall.safe - dt);
      playerGrab.safe = Math.max(0, playerGrab.safe - dt);
      const left = Math.max(fall.safe, playerGrab.safe);
      meshRef.current.visible = left <= 0 || Math.sin(left * 34) > -0.35;
    } else if (!meshRef.current.visible) meshRef.current.visible = true;

    const playerScale = playerSize(level);
    meshRef.current.scale.set(playerScale, playerScale, playerScale);
    
    const baseSpeed = 10.8; // más ágil (antes 8,6; al principio 7)
    const speedMultiplier = hasActivePowerUp("speedBoost") ? 1.3 : 1; // con la poción 14 (antes 12)
    const normalSpeed = baseSpeed * speedMultiplier;
    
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
    
    // Llegada a la ciudad: entra corriendo solo hasta que el jugador pulse algo
    const pressed = [forward, back, left, right, keys.shoot || touchControls.shooting, keys.grenade || touchControls.throwingGrenade, playerDodge.request !== 0]
      .reduce((m, on, i) => (on ? m | (1 << i) : m), 0);
    const auto = arrival.on ? stepArrival(dt, pressed) : 0;
    // Al apartar a alguien pierde ritmo un instante
    playerBump.slow = Math.max(0, playerBump.slow - dt);
    const speed = arrival.run ? auto : normalSpeed * (playerBump.slow > 0 ? 0.65 : 1);
    if (arrival.run) {
      dx = 0;
      dz = auto > 0 ? 1 : 0;
    }
    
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
    if (dg.request && !dg.active && dg.cooldown <= 0 && !arrival.run) {
      dg.active = true;
      dg.t = 0;
      dg.dir = dg.request;
      lastTap.current = { left: -9, right: -9 };
      playDodge();
    }
    dg.request = 0;
    if (arrival.run) dg.active = false; // en la llegada no hay voltereta (ni la que venga a medias)
    if (dg.active) {
      dg.t += dt / ROLL_TIME;
      if (dg.t >= 1) {
        dg.active = false;
        dg.cooldown = ROLL_COOLDOWN;
      }
      // Durante la voltereta se desplaza de lado a toda velocidad (y conserva el avance)
      dx = dg.dir * (ROLL_DIST / ROLL_TIME) / Math.max(speed, 1);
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
        // Ni volver hacia atrás más de BACK_LIMIT metros desde donde hayas llegado
        const b = best.current, z = localPos.current.z;
        if (b.level !== level || b.z - z > BACK_LIMIT + 5) (b.level = level), (b.z = z); // nivel nuevo, o te han movido
        b.z = Math.max(b.z, z);
        newZ = Math.max(b.z - BACK_LIMIT, newZ);
      }
      
      if (hasSolidMap(level) && Number.isFinite(newX) && Number.isFinite(newZ)) {
        // Choca con lo que se ve y se desliza por el borde
        slideMove(localPos.current, newX - localPos.current.x, newZ - localPos.current.z, obstacles, playerBump.jammed);
        localPos.current.x = Math.max(-18, Math.min(18, localPos.current.x));
        newX = localPos.current.x;
        newZ = localPos.current.z;
      }
      const testPos: Vec3 = { x: newX, y: localPos.current.y, z: newZ };
      
      // Nunca una posición imposible: dejaría el juego colgado
      if (Number.isFinite(newX) && Number.isFinite(newZ) && !hasSolidMap(level) && !checkCollision(testPos, obstacles)) {
        localPos.current.x = newX;
        localPos.current.z = newZ;
      }
    }
    
    // Pulpos, cangrejos y la jefa no se atraviesan
    if (pushOut(localPos.current, now, level) && level !== 7) {
      localPos.current.x = Math.max(-18, Math.min(18, localPos.current.x));
      if (hasRide(level)) localPos.current.z = Math.min(blockadeZ(level) - 1.2, localPos.current.z);
    }

    meshRef.current.position.x = localPos.current.x;
    meshRef.current.position.y = localPos.current.y;
    meshRef.current.position.z = localPos.current.z;
    
    updatePlayerWorldPosition(localPos.current.x, localPos.current.y, localPos.current.z);
    trackPlayer(localPos.current.x, localPos.current.z, dt);
    playerBump.jammed.length = 0; // la gente lo vuelve a llenar en este fotograma
    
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
        {/* Al agrandarlo, los pies siguen a ras de suelo */}
        <group position={[0, 0.5 - 0.5 / playerSize(level), 0]}>
          <group ref={rollRef} position={[0, ROLL_PIVOT, 0]}>
            <group position={[0, -ROLL_PIVOT, 0]}>
              <Soldier />
            </group>
          </group>
        </group>
      </group>
      
      {activePowerUps.map((pu, i) => (
        <PowerGlow key={pu.type} powerUp={pu} slot={i} target={meshRef} />
      ))}
      
      {/* Armor effect desactivado - solo se muestra texto flotante */}
      {/* {showArmorUpEffect && (
        <ArmorUpEffect playerMeshRef={meshRef} amount={armorUpAmount} />
      )} */}
    </>
  );
}
