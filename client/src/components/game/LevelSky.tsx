import React, { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { cityTheme } from "./cityThemes";

const SKY_SEQUENCE = [
  "#f5a26c", // amanecer
  "#8fd3ff", // mediodía
  "#314068", // atardecer
  "#050914", // noche
];

const BAND_POSITIONS = [-32, 32];
const BAND_SIZE: [number, number] = [220, 45];

export function LevelSky() {
  const level = useArcadeGame((state) => state.level);
  // Empieza ya con el cielo del nivel (antes arrancaba naranja y tardaba en cambiar)
  const startColor = cityTheme(level)?.sky ?? SKY_SEQUENCE[0];
  const currentColor = useRef(new THREE.Color(startColor));
  const targetColor = useRef(new THREE.Color(startColor));
  const sky = useRef<THREE.Color>(null);
  const bandMaterials = useRef<THREE.MeshStandardMaterial[]>([]);

  useEffect(() => {
    const idx = ((level - 1) % SKY_SEQUENCE.length + SKY_SEQUENCE.length) % SKY_SEQUENCE.length;
    targetColor.current.set(cityTheme(level)?.sky ?? SKY_SEQUENCE[idx]);
    if (cityTheme(level)) currentColor.current.copy(targetColor.current); // al llegar a una ciudad, su cielo desde el principio
  }, [level]);

  useFrame(() => {
    currentColor.current.lerp(targetColor.current, 0.02);
    sky.current?.copy(currentColor.current); // el de la escena (antes se actualizaba una copia y no cambiaba nunca)
    bandMaterials.current.forEach((mat) => {
      mat.color.copy(currentColor.current);
      mat.emissive.copy(currentColor.current);
    });
  });

  return (
    <>
      <color ref={sky} attach="background" args={[startColor]} />
      {!cityTheme(level) && BAND_POSITIONS.map((x, idx) => (
        <mesh key={idx} position={[x, 20, 60]} rotation={[0, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}> 
          <planeGeometry args={BAND_SIZE} />
          <meshStandardMaterial
            side={THREE.DoubleSide}
            transparent
            opacity={0.85}
            emissiveIntensity={0.15}
            ref={(mat) => {
              if (mat) bandMaterials.current[idx] = mat;
            }}
          />
        </mesh>
      ))}
    </>
  );
}
