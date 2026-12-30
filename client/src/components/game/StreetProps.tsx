import { BCN_PARKED, KenneyCar, KENNEY_CARS, SVQ_PARKED } from './KenneyCar';
import { inSideStreet } from './CityLevel1';
import { BIKE_GAP, blockadeZ, hasRide } from "./rideConfig";
import { useGoal } from "./reveal";
import React, { useMemo, useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame, type Obstacle } from "@/lib/stores/useArcadeGame";
import * as THREE from "three";
import { ComicLamp, ComicBench, ComicCar, ComicPlanter, ComicFountain, ComicParkBench } from "./ComicProps";
import { Terraces } from "./Terraces";
import { casetaAt } from "./FeriaLife";
import { cityTheme, monumentZone } from "./cityThemes";

function StreetLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.5, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 3, 8]} />
        <meshStandardMaterial color="#2c3e50" />
      </mesh>
      
      <mesh position={[0, 3.2, 0]}>
        <boxGeometry args={[0.4, 0.4, 0.4]} />
        <meshStandardMaterial 
          color="#ffd700" 
          emissive="#ffd700" 
          emissiveIntensity={1.5} 
        />
      </mesh>
    </group>
  );
}

function Bench({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[1.2, 0.08, 0.5]} />
        <meshStandardMaterial color="#8B4513" />
      </mesh>
      
      <mesh position={[0, 0.6, -0.2]}>
        <boxGeometry args={[1.2, 0.5, 0.08]} />
        <meshStandardMaterial color="#8B4513" />
      </mesh>
      
      <mesh position={[-0.5, 0.15, 0]}>
        <boxGeometry args={[0.08, 0.3, 0.4]} />
        <meshStandardMaterial color="#696969" />
      </mesh>
      
      <mesh position={[0.5, 0.15, 0]}>
        <boxGeometry args={[0.08, 0.3, 0.4]} />
        <meshStandardMaterial color="#696969" />
      </mesh>
    </group>
  );
}

function Planter({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[1.0, 0.6, 1.0]} />
        <meshStandardMaterial color="#8B4513" />
      </mesh>
      
      <mesh position={[0, 0.7, 0]}>
        <boxGeometry args={[0.9, 0.1, 0.9]} />
        <meshStandardMaterial color="#654321" />
      </mesh>
      
      <mesh position={[0.3, 1.0, 0.3]}>
        <sphereGeometry args={[0.15, 8, 8]} />
        <meshStandardMaterial color="#ff69b4" emissive="#ff69b4" emissiveIntensity={0.5} />
      </mesh>
      
      <mesh position={[-0.3, 1.0, 0.3]}>
        <sphereGeometry args={[0.15, 8, 8]} />
        <meshStandardMaterial color="#ff1493" emissive="#ff1493" emissiveIntensity={0.5} />
      </mesh>
      
      <mesh position={[0.3, 1.0, -0.3]}>
        <sphereGeometry args={[0.15, 8, 8]} />
        <meshStandardMaterial color="#ffff00" emissive="#ffff00" emissiveIntensity={0.5} />
      </mesh>
      
      <mesh position={[-0.3, 1.0, -0.3]}>
        <sphereGeometry args={[0.15, 8, 8]} />
        <meshStandardMaterial color="#ff4500" emissive="#ff4500" emissiveIntensity={0.5} />
      </mesh>
      
      <mesh position={[0, 1.1, 0]}>
        <sphereGeometry args={[0.15, 8, 8]} />
        <meshStandardMaterial color="#ff69b4" emissive="#ff69b4" emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}

function Fountain({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[1.5, 1.5, 0.4, 16]} />
        <meshStandardMaterial color="#e0e0e0" />
      </mesh>
      
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[1.3, 1.3, 0.1, 16]} />
        <meshStandardMaterial color="#87ceeb" transparent opacity={0.7} />
      </mesh>
      
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.6, 16]} />
        <meshStandardMaterial color="#c0c0c0" />
      </mesh>
      
      <mesh position={[0, 1.2, 0]}>
        <sphereGeometry args={[0.35, 16, 16]} />
        <meshStandardMaterial color="#c0c0c0" />
      </mesh>
      
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const angle = (i * Math.PI * 2) / 8;
        const yOffset = 1.3 + (i * 0.07);
        return (
          <mesh key={i} position={[Math.cos(angle) * 0.3, yOffset, Math.sin(angle) * 0.3]}>
            <sphereGeometry args={[0.08, 8, 8]} />
            <meshStandardMaterial color="#87ceeb" transparent opacity={0.8} />
          </mesh>
        );
      })}
      
    </group>
  );
}

function BigFountain({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[4, 4.5, 0.6, 24]} />
        <meshStandardMaterial color="#d4d4d4" />
      </mesh>
      
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[3.5, 3.5, 0.15, 24]} />
        <meshStandardMaterial color="#4a90d9" transparent opacity={0.7} />
      </mesh>
      
      <mesh position={[0, 1.0, 0]}>
        <cylinderGeometry args={[0.6, 0.6, 1.2, 16]} />
        <meshStandardMaterial color="#c0c0c0" />
      </mesh>
      
      <mesh position={[0, 1.8, 0]}>
        <cylinderGeometry args={[1.5, 1.5, 0.3, 16]} />
        <meshStandardMaterial color="#d4d4d4" />
      </mesh>
      
      <mesh position={[0, 2.0, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 0.1, 16]} />
        <meshStandardMaterial color="#4a90d9" transparent opacity={0.7} />
      </mesh>
      
      <mesh position={[0, 2.3, 0]}>
        <cylinderGeometry args={[0.25, 0.25, 0.6, 12]} />
        <meshStandardMaterial color="#c0c0c0" />
      </mesh>
      
      <mesh position={[0, 2.8, 0]}>
        <sphereGeometry args={[0.4, 16, 16]} />
        <meshStandardMaterial color="#c0c0c0" />
      </mesh>
      
    </group>
  );
}

function ParkBench({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[1.5, 0.1, 0.6]} />
        <meshStandardMaterial color="#228B22" />
      </mesh>
      
      <mesh position={[0, 0.7, -0.25]}>
        <boxGeometry args={[1.5, 0.6, 0.1]} />
        <meshStandardMaterial color="#228B22" />
      </mesh>
      
      <mesh position={[-0.6, 0.15, 0]}>
        <boxGeometry args={[0.1, 0.3, 0.5]} />
        <meshStandardMaterial color="#2F4F2F" />
      </mesh>
      
      <mesh position={[0.6, 0.15, 0]}>
        <boxGeometry args={[0.1, 0.3, 0.5]} />
        <meshStandardMaterial color="#2F4F2F" />
      </mesh>
      
      <mesh position={[-0.75, 0.5, -0.25]}>
        <boxGeometry args={[0.1, 0.6, 0.1]} />
        <meshStandardMaterial color="#2F4F2F" />
      </mesh>
      
      <mesh position={[0.75, 0.5, -0.25]}>
        <boxGeometry args={[0.1, 0.6, 0.1]} />
        <meshStandardMaterial color="#2F4F2F" />
      </mesh>
    </group>
  );
}

function Car({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[1.5, 0.5, 2.5]} />
        <meshStandardMaterial color={color} />
      </mesh>
      
      <mesh position={[0, 0.7, -0.3]}>
        <boxGeometry args={[1.4, 0.5, 1.2]} />
        <meshStandardMaterial color={color} />
      </mesh>
      
      <mesh position={[-0.6, 0.15, 0.8]}>
        <cylinderGeometry args={[0.25, 0.25, 0.2, 16]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
      
      <mesh position={[0.6, 0.15, 0.8]}>
        <cylinderGeometry args={[0.25, 0.25, 0.2, 16]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
      
      <mesh position={[-0.6, 0.15, -0.8]}>
        <cylinderGeometry args={[0.25, 0.25, 0.2, 16]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
      
      <mesh position={[0.6, 0.15, -0.8]}>
        <cylinderGeometry args={[0.25, 0.25, 0.2, 16]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
      
      <mesh position={[0, 0.9, -0.8]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.2, 0.4]} />
        <meshStandardMaterial color="#87ceeb" transparent opacity={0.6} />
      </mesh>
    </group>
  );
}

function ZooCage({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[3, 0.1, 3]} />
        <meshStandardMaterial color="#808080" />
      </mesh>
      
      {[-1.2, -0.6, 0, 0.6, 1.2].map((x, i) => (
        <mesh key={`bar-front-${i}`} position={[x, 1, 1.4]}>
          <cylinderGeometry args={[0.05, 0.05, 2, 8]} />
          <meshStandardMaterial color="#4a4a4a" />
        </mesh>
      ))}
      
      {[-1.2, -0.6, 0, 0.6, 1.2].map((x, i) => (
        <mesh key={`bar-back-${i}`} position={[x, 1, -1.4]}>
          <cylinderGeometry args={[0.05, 0.05, 2, 8]} />
          <meshStandardMaterial color="#4a4a4a" />
        </mesh>
      ))}
      
      <mesh position={[0, 2.05, 0]}>
        <boxGeometry args={[3.2, 0.1, 3.2]} />
        <meshStandardMaterial color="#5a5a5a" />
      </mesh>
    </group>
  );
}

function ZooRock({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.4, 0]}>
        <dodecahedronGeometry args={[0.6, 0]} />
        <meshStandardMaterial color="#6b6b6b" flatShading />
      </mesh>
      <mesh position={[0.5, 0.25, 0.3]}>
        <dodecahedronGeometry args={[0.35, 0]} />
        <meshStandardMaterial color="#7a7a7a" flatShading />
      </mesh>
    </group>
  );
}

function ZooPond({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.5, 24]} />
        <meshStandardMaterial color="#4a90d9" transparent opacity={0.8} />
      </mesh>
      
      <mesh position={[0, 0.08, 0]}>
        <torusGeometry args={[2.5, 0.15, 8, 24]} />
        <meshStandardMaterial color="#8B4513" />
      </mesh>
    </group>
  );
}

function TropicalPlant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 0.8, 8]} />
        <meshStandardMaterial color="#8B4513" />
      </mesh>
      
      {[0, 1, 2, 3, 4].map((i) => {
        const angle = (i * Math.PI * 2) / 5;
        return (
          <mesh key={i} position={[Math.cos(angle) * 0.3, 0.9, Math.sin(angle) * 0.3]} rotation={[0.5, angle, 0]}>
            <coneGeometry args={[0.25, 0.8, 4]} />
            <meshStandardMaterial color="#228B22" />
          </mesh>
        );
      })}
    </group>
  );
}

function ZooAnimal({ position, animalType }: { position: [number, number, number]; animalType: 'lion' | 'penguin' | 'elephant' }) {
  const getColor = () => {
    if (animalType === 'lion') return '#d4a574';
    if (animalType === 'penguin') return '#1a1a1a';
    return '#808080';
  };
  
  return (
    <group position={position}>
      <mesh position={[0, 0.4, 0]}>
        <boxGeometry args={[0.6, 0.5, 0.8]} />
        <meshStandardMaterial color={getColor()} />
      </mesh>
      
      <mesh position={[0, 0.8, 0.3]}>
        <sphereGeometry args={[0.25, 12, 12]} />
        <meshStandardMaterial color={getColor()} />
      </mesh>
      
      {animalType === 'penguin' && (
        <mesh position={[0, 0.4, 0.01]}>
          <boxGeometry args={[0.35, 0.4, 0.1]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      )}
      
      {animalType === 'lion' && (
        <mesh position={[0, 0.85, 0.3]}>
          <sphereGeometry args={[0.35, 12, 12]} />
          <meshStandardMaterial color="#c4944a" />
        </mesh>
      )}
    </group>
  );
}

function BossArenaTree({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.5, 0]}>
        <cylinderGeometry args={[0.3, 0.4, 3, 8]} />
        <meshStandardMaterial color="#5D4037" />
      </mesh>
      
      <mesh position={[0, 3.5, 0]}>
        <sphereGeometry args={[1.5, 12, 12]} />
        <meshStandardMaterial color="#2E7D32" />
      </mesh>
    </group>
  );
}

function RedFlag({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.5, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 3, 8]} />
        <meshStandardMaterial color="#4a3728" />
      </mesh>
      
      <mesh position={[0.5, 2.5, 0]}>
        <boxGeometry args={[1.0, 0.7, 0.05]} />
        <meshStandardMaterial color="#cc0000" emissive="#cc0000" emissiveIntensity={0.3} />
      </mesh>
      
      <mesh position={[0.5, 2.5, 0.03]}>
        <circleGeometry args={[0.15, 16]} />
        <meshStandardMaterial color="#ffcc00" />
      </mesh>
    </group>
  );
}

export function StreetProps() {
  const level = useArcadeGame(s => s.level);
  const setObstacles = useArcadeGame(s => s.setObstacles);
  
  const props = useMemo(() => {
    let items: Array<{ 
      type: 'lamp' | 'bench' | 'terrace' | 'car' | 'planter' | 'fountain' | 'parkbench' | 'bigfountain' | 'zoocage' | 'zoorock' | 'zoopond' | 'tropicalplant' | 'zooanimal' | 'bossarenatree' | 'redflag'; 
      position: [number, number, number]; 
      color?: string;
      animalType?: 'lion' | 'penguin' | 'elephant';
      seed?: number;
    }> = [];
    
    const maxZ = (level === 7 || level === 14) ? 340 : 600;
    
    const getZooOffset = () => {
      if (level === 8) return 59 * 7;
      if (level === 9) return 59 * 8;
      if (level === 10) return 59 * 9;
      if (level === 11) return 59 * 10;
      if (level === 12) return 59 * 11;
      if (level === 13) return 59 * 12;
      if (level === 14) return 59 * 13;
      return 0;
    };
    const zooOffset = getZooOffset();
    
    if (level === 7) {
      for (let z = -10; z < 340; z += 30) {
        items.push({ type: 'lamp', position: [-25, 0, z] });
        items.push({ type: 'lamp', position: [25, 0, z] });
      }
      
      items.push({ type: 'bigfountain', position: [0, 0, 384] });
      
      items.push({ type: 'parkbench', position: [-18, 0, 285] });
      items.push({ type: 'parkbench', position: [18, 0, 305] });
      items.push({ type: 'parkbench', position: [-18, 0, 330] });
      items.push({ type: 'parkbench', position: [18, 0, 355] });
      
      items.push({ type: 'planter', position: [-22, 0, 280] });
      items.push({ type: 'planter', position: [22, 0, 310] });
      items.push({ type: 'planter', position: [-22, 0, 340] });
      items.push({ type: 'planter', position: [22, 0, 365] });
      
      for (let z = 320; z < 370; z += 30) {
        items.push({ type: 'lamp', position: [-25, 0, z] });
        items.push({ type: 'lamp', position: [25, 0, z] });
      }
    } else if (level === 1 || level === 3 || level === 5) {
      for (let z = -10; z < maxZ; z += 20) {
        items.push({ type: 'lamp', position: [-15, 0, z] });
        items.push({ type: 'lamp', position: [15, 0, z] });
      }
      
      const carColors = ['#ff0000', '#0000ff', '#ffff00', '#ffffff', '#000000', '#00ff00'];
      for (let z = -5; z < maxZ; z += 40) {
        const side = z % 80 === 5 ? -11.6 : 11.6;
        const colorIndex = Math.floor(z / 40) % carColors.length;
        items.push({ type: 'car', position: [side, 0, z], color: carColors[colorIndex] });
      }
      
      // Terrazas de bar junto a las fachadas, en vez de bancos sueltos en la acera
      // (en z = 15 de cada tramo de 30: ahí las copas de los árboles no las tapan desde la cámara)
      for (let z = 15, k = 0; z < maxZ; z += 30, k++) {
        const side = k % 2 ? -18.6 : 18.6;
        if (level === 5 && casetaAt(side, z)) continue;
        items.push({ type: 'terrace', position: [side, 0, z], seed: k });
      }
    } else if (level === 2 || level === 4 || level === 6) {
      // Paseo despejado: sin fuentes en el eje ni jardineras sueltas sobre la arena o la
      // balaustrada; en el Retiro los bancos de forja ya están junto al paseo.
      if (!cityTheme(level)?.park?.retiro) {
        for (let z = -5; z < maxZ; z += 34) {
          const side = z % 68 === 5 ? -11 : 11;
          items.push({ type: 'parkbench', position: [side, 0, z] });
        }
      }
    } else if (level === 8 || level === 10 || level === 12) {
      for (let z = -5; z < 50; z += 18) {
        items.push({ type: 'zoocage', position: [-14, 0, zooOffset + z] });
        items.push({ type: 'zoocage', position: [14, 0, zooOffset + z] });
      }
      
      for (let z = 5; z < 50; z += 22) {
        items.push({ type: 'zoorock', position: [-8, 0, zooOffset + z] });
        items.push({ type: 'zoorock', position: [8, 0, zooOffset + z] });
      }
      
      for (let z = 0; z < 50; z += 30) {
        items.push({ type: 'zooanimal', position: [-14, 0, zooOffset + z + 3], animalType: 'lion' });
        items.push({ type: 'zooanimal', position: [14, 0, zooOffset + z + 3], animalType: 'elephant' });
      }
      
      for (let z = -10; z < 55; z += 12) {
        items.push({ type: 'tropicalplant', position: [-18, 0, zooOffset + z] });
        items.push({ type: 'tropicalplant', position: [18, 0, zooOffset + z] });
      }
    } else if (level === 9 || level === 11 || level === 13) {
      for (let z = 5; z < 50; z += 25) {
        items.push({ type: 'zoopond', position: [0, 0, zooOffset + z] });
      }
      
      for (let z = 0; z < 50; z += 18) {
        items.push({ type: 'zooanimal', position: [-8, 0, zooOffset + z], animalType: 'penguin' });
        items.push({ type: 'zooanimal', position: [8, 0, zooOffset + z], animalType: 'penguin' });
      }
      
      for (let z = -5; z < 55; z += 12) {
        items.push({ type: 'tropicalplant', position: [-16, 0, zooOffset + z] });
        items.push({ type: 'tropicalplant', position: [16, 0, zooOffset + z] });
      }
      
      for (let z = 10; z < 50; z += 22) {
        items.push({ type: 'zoorock', position: [-12, 0, zooOffset + z] });
        items.push({ type: 'zoorock', position: [12, 0, zooOffset + z] });
      }
    } else if (level === 14) {
      const bossArenaOffset = 59 * 12;
      
      for (let z = -10; z < 110; z += 18) {
        items.push({ type: 'bossarenatree', position: [-25, 0, bossArenaOffset + z] });
        items.push({ type: 'bossarenatree', position: [25, 0, bossArenaOffset + z] });
      }
      
      for (let z = -5; z < 110; z += 26) {
        items.push({ type: 'redflag', position: [-20, 0, bossArenaOffset + z] });
        items.push({ type: 'redflag', position: [20, 0, bossArenaOffset + z] });
      }
      
      for (let z = 0; z < 100; z += 22) {
        items.push({ type: 'zoocage', position: [-16, 0, bossArenaOffset + z] });
        items.push({ type: 'zoocage', position: [16, 0, bossArenaOffset + z] });
      }
      
      items.push({ type: 'zoopond', position: [0, 0, bossArenaOffset + 95] });
      
      for (let z = 5; z < 100; z += 30) {
        items.push({ type: 'zoorock', position: [-12, 0, bossArenaOffset + z] });
        items.push({ type: 'zoorock', position: [12, 0, bossArenaOffset + z] });
      }
      
      for (let z = -8; z < 115; z += 15) {
        items.push({ type: 'tropicalplant', position: [-22, 0, bossArenaOffset + z] });
        items.push({ type: 'tropicalplant', position: [22, 0, bossArenaOffset + z] });
      }
    }
    
    // La plaza de toros no lleva farolas, bancos ni fuentes en el ruedo
    if (cityTheme(level)?.bullring) return [];
    // Junto a la ría no hay nada más allá del muelle
    const ria = cityTheme(level)?.park?.ria;
    if (ria) items = items.filter((it) => !(Math.sign(it.position[0]) === ria && Math.abs(it.position[0]) > 12.5));
    // Nada de coches ni mobiliario encima de la barricada del final ni de la moto aparcada
    if (hasRide(level)) {
      const bz = blockadeZ(level);
      items = items.filter((it) => !(it.position[2] > bz - BIKE_GAP - 4 && it.position[2] < bz + 5 && (it.type === 'car' || Math.abs(it.position[0]) < 6 || Math.abs(it.position[2] - bz) < 3)));
    }
    // Cruces del Eixample: la boca de la calle lateral queda libre (ni farolas, ni terrazas,
    // ni coches aparcados delante)
    items = items.filter((it) => !(Math.abs(it.position[0]) > 10 && inSideStreet(level, it.position[2], it.type === 'car' ? 3.5 : 2)));
    // En la plaza del monumento no hay farolas, bancos ni fuentes encima
    const zone = monumentZone(level);
    if (zone && zone.x !== 0) {
      const river = !!cityTheme(level)?.park?.river;
      return items.filter(
        (it) =>
          !(Math.sign(it.position[0]) === Math.sign(zone.x) && Math.abs(it.position[2] - zone.z) < 12) &&
          !(river && Math.abs(it.position[2] - zone.z) < 6),
      );
    }
    if (zone) return items.filter((it) => !(Math.abs(it.position[0]) < zone.r + 2.5 && Math.abs(it.position[2] - zone.z) < zone.r + 3));
    return items;
  }, [level]);
  
  const terraces = useMemo(() => props.filter((p) => p.type === 'terrace').map((p) => ({ x: p.position[0], z: p.position[2], k: p.seed ?? 0 })), [props]);

  useEffect(() => {
    const obstacles: Obstacle[] = props.map(prop => {
      const [x, y, z] = prop.position;
      let size = { x: 1, y: 1, z: 1 };
      
      switch (prop.type) {
        case 'lamp':
          size = { x: 0.3, y: 3.5, z: 0.3 };
          break;
        case 'bench':
          size = { x: 1.2, y: 1, z: 0.6 };
          break;
        case 'terrace':
          size = { x: 2.2, y: 1, z: 5 };
          break;
        case 'car':
          size = { x: 2.2, y: 1, z: 4.4 }; // coches a escala real
          break;
        case 'planter':
          size = { x: 1, y: 1.2, z: 1 };
          break;
        case 'fountain':
          size = { x: 4.6, y: 1.5, z: 4.6 }; // pilón de unos 5 m
          break;
        case 'parkbench':
          size = { x: 1.5, y: 1, z: 0.7 };
          break;
        case 'bigfountain':
          size = { x: 8, y: 3, z: 8 };
          break;
        case 'zoocage':
          size = { x: 3, y: 2, z: 3 };
          break;
        case 'zoorock':
          size = { x: 1.2, y: 0.8, z: 1.2 };
          break;
        case 'zoopond':
          size = { x: 5, y: 0.2, z: 5 };
          break;
        case 'tropicalplant':
          size = { x: 0.6, y: 1.2, z: 0.6 };
          break;
        case 'zooanimal':
          size = { x: 0.8, y: 1, z: 1 };
          break;
        case 'bossarenatree':
          size = { x: 1, y: 4, z: 1 };
          break;
      }
      
      return {
        position: { x, y, z },
        size
      };
    });
    
    // La plaza del monumento también es un obstáculo (hay que rodearla)
    const zone = monumentZone(level);
    if (zone) obstacles.push({ position: { x: zone.x, y: 0, z: zone.z }, size: zone.x === 0 ? { x: 12.4, y: 5, z: 12.4 } : { x: 10, y: 5, z: 13 } });
    setObstacles(obstacles);
  }, [props, setObstacles, level]);
  
  // Solo se montan los objetos cercanos al jugador (de 30 m por detrás a 110 m por delante):
  // antes estaban todos los del recorrido a la vez, cientos de mallas que no se veían. La
  // ventana avanza a saltos de 20 m. Los obstáculos (choques) siguen siendo todos.
  const [bucket, setBucket] = useState(() => Math.floor(playerWorldPosition.z / 20));
  useFrame(() => {
    const b = Math.floor(playerWorldPosition.z / 20);
    if (b !== bucket) setBucket(b);
  });
  const zMin = bucket * 20 - 30;
  const zMax = bucket * 20 + (useGoal() ? 200 : 130); // en la recta final se ve toda la calle

  if (level < 1 || level > 14) return null;
  const isCity = !!cityTheme(level);
  const isPark = !!cityTheme(level)?.park;
  
  return (
    <group>
      {(level === 1 || level === 3 || level === 5) && <Terraces key={`terraces-${level}`} spots={terraces} level={level} />}
      {props.map((prop, index) => {
        if (prop.position[2] < zMin || prop.position[2] > zMax) return null;
        if (isCity && prop.type === 'lamp') {
          return <ComicLamp key={`lamp-${index}`} position={prop.position} variant={cityTheme(level)?.style === "eixample" ? "modernista" : undefined} night={!!cityTheme(level)?.night} />;
        } else if (isCity && prop.type === 'terrace') {
          return null; // las dibuja todas juntas <Terraces>
        } else if (isCity && prop.type === 'bench') {
          return <ComicBench key={`bench-${index}`} position={prop.position} />;
        } else if (isPark && prop.type === 'planter') {
          return <ComicPlanter key={`planter-${index}`} position={prop.position} variant={cityTheme(level)?.park?.turia ? "naranjo" : cityTheme(level)?.park?.ria ? "hortensias" : undefined} />;
        } else if (isPark && prop.type === 'fountain') {
          return <ComicFountain key={`fountain-${index}`} position={prop.position} variant={cityTheme(level)?.park?.ria ? "escultura" : undefined} />;
        } else if (isPark && prop.type === 'parkbench') {
          return <ComicParkBench key={`parkbench-${index}`} position={prop.position} />;
        } else if (isCity && prop.type === 'car') {
          if (level === 1 || level === 3 || level === 5) {
            // Santiago y Barcelona: coches de artista (Kenney), aparcados mirando en el sentido del carril
            const k = Math.abs(Math.round(prop.position[2] / 13));
            const model = level === 3 ? BCN_PARKED[k % BCN_PARKED.length] : level === 5 ? SVQ_PARKED[k % SVQ_PARKED.length] : KENNEY_CARS[k % KENNEY_CARS.length];
            return <KenneyCar key={`car-${index}`} parked model={model} position={prop.position} rotationY={prop.position[0] > 0 ? Math.PI : 0} />;
          }
          return <ComicCar key={`car-${index}`} position={prop.position} color={prop.color || '#ff0000'} />;
        } else if (prop.type === 'lamp') {
          return <StreetLamp key={`lamp-${index}`} position={prop.position} />;
        } else if (prop.type === 'bench') {
          return <Bench key={`bench-${index}`} position={prop.position} />;
        } else if (prop.type === 'car') {
          return <Car key={`car-${index}`} position={prop.position} color={prop.color || '#ff0000'} />;
        } else if (prop.type === 'planter') {
          return <Planter key={`planter-${index}`} position={prop.position} />;
        } else if (prop.type === 'fountain') {
          return <Fountain key={`fountain-${index}`} position={prop.position} />;
        } else if (prop.type === 'parkbench') {
          return <ParkBench key={`parkbench-${index}`} position={prop.position} />;
        } else if (prop.type === 'bigfountain') {
          return <BigFountain key={`bigfountain-${index}`} position={prop.position} />;
        } else if (prop.type === 'zoocage') {
          return <ZooCage key={`zoocage-${index}`} position={prop.position} />;
        } else if (prop.type === 'zoorock') {
          return <ZooRock key={`zoorock-${index}`} position={prop.position} />;
        } else if (prop.type === 'zoopond') {
          return <ZooPond key={`zoopond-${index}`} position={prop.position} />;
        } else if (prop.type === 'tropicalplant') {
          return <TropicalPlant key={`tropicalplant-${index}`} position={prop.position} />;
        } else if (prop.type === 'zooanimal') {
          return <ZooAnimal key={`zooanimal-${index}`} position={prop.position} animalType={prop.animalType || 'lion'} />;
        } else if (prop.type === 'bossarenatree') {
          return <BossArenaTree key={`bossarenatree-${index}`} position={prop.position} />;
        } else if (prop.type === 'redflag') {
          return <RedFlag key={`redflag-${index}`} position={prop.position} />;
        }
        return null;
      })}
    </group>
  );
}
