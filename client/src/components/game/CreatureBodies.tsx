import { kinded } from "./surface";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toonRamp } from "./comic";

// Cuerpo de bicho para la jefa final: el ciempiés.
// La cara (cabezón con foto) va aparte, encima. El frente mira a -z (hacia el jugador).
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const G = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  pincer: new THREE.ConeGeometry(0.12, 0.7, 8).translate(0, 0.35, 0),
  antenna: new THREE.CapsuleGeometry(0.04, 1.1, 3, 6).translate(0, 0.55, 0),
  bugLeg: new THREE.CapsuleGeometry(0.08, 0.8, 3, 8).translate(0, 0.4, 0),
  bugLeg2: new THREE.CapsuleGeometry(0.06, 0.7, 3, 8).translate(0, 0.35, 0),
};

function useBodyMaterials(color: string, emissive: string, emissiveIntensity: number, lighten = "#ffd2c2") {
  const main = useMemo(() => kinded(new THREE.MeshToonMaterial({ gradientMap: toonRamp }), "skin"), []);
  const light = useMemo(() => kinded(new THREE.MeshToonMaterial({ gradientMap: toonRamp }), "skin"), []);
  useEffect(() => {
    main.color.set(color);
    light.color.set(color).lerp(new THREE.Color(lighten), 0.45);
    for (const m of [main, light]) {
      m.emissive.set(emissive);
      m.emissiveIntensity = emissiveIntensity;
    }
  }, [color, emissive, emissiveIntensity, lighten, main, light]);
  return { main, light };
}

function Inked({ geometry, material, scale = [1, 1, 1], ink: k = 1.15 }: { geometry: THREE.BufferGeometry; material: THREE.Material; scale?: [number, number, number]; ink?: number }) {
  return (
    <>
      <mesh geometry={geometry} material={material} scale={scale} castShadow />
      <mesh geometry={geometry} material={ink} scale={scale.map((v) => v * k) as [number, number, number]} />
    </>
  );
}

// ---------- Ciempiés ----------
const SEGMENTS = 11;
export function CentipedeBody({ color, emissive, emissiveIntensity, scale = 1 }: { color: string; emissive: string; emissiveIntensity: number; scale?: number }) {
  const { main, light } = useBodyMaterials(color, emissive, emissiveIntensity, "#ffd34d");
  const legMat = useBodyMaterials("#ffb020", emissive, emissiveIntensity, "#ffffff");
  const segs = useRef<(THREE.Group | null)[]>([]);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const antennas = useRef<(THREE.Group | null)[]>([]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // El cuerpo serpentea y las patas se mueven en ola, de delante atrás
    segs.current.forEach((g, i) => {
      if (!g) return;
      g.position.x = Math.sin(t * 3 - i * 0.55) * 0.35 * (i / SEGMENTS + 0.2);
      g.position.y = 0.62 + Math.abs(Math.sin(t * 6 - i * 0.6)) * 0.05;
    });
    legs.current.forEach((g, i) => {
      if (!g) return;
      const seg = Math.floor(i / 2);
      const side = i % 2 ? 1 : -1;
      const w = t * 10 - seg * 0.8 + (side > 0 ? Math.PI : 0);
      g.rotation.y = Math.sin(w) * 0.5;
      g.rotation.z = side * (1.0 + Math.max(0, Math.cos(w)) * 0.35);
    });
    antennas.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.z = (i ? -1 : 1) * (0.5 + Math.sin(t * 4 + i) * 0.15);
      g.rotation.x = -0.7 + Math.sin(t * 3 + i * 2) * 0.12;
    });
  });

  return (
    <group scale={scale}>
      {/* Antenas, sobre la cabeza */}
      {[-1, 1].map((s, i) => (
        <group key={s} position={[s * 0.5, 2.9, -0.6]}>
          <group ref={(el) => (antennas.current[i] = el)}>
            <Inked geometry={G.antenna} material={main} ink={1.3} />
            <mesh geometry={G.sphere} material={light} position={[0, 1.15, 0]} scale={0.12} />
          </group>
        </group>
      ))}
      {/* Colmillos del ciempiés asomando bajo la cara */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.35, 0.75, -0.95]} rotation={[-1.3, 0, s * 0.6]}>
          <Inked geometry={G.pincer} material={light} ink={1.2} />
        </group>
      ))}
      {/* Segmentos del cuerpo hacia atrás, cada uno con un par de patas */}
      {Array.from({ length: SEGMENTS }, (_, i) => {
        const r = 0.62 - i * 0.025;
        return (
          <group key={i} ref={(el) => (segs.current[i] = el)} position={[0, 0.62, -0.2 + i * 0.95]}>
            <Inked geometry={G.sphere} material={i % 2 ? light : main} scale={[r * 1.15, r * 0.8, r]} ink={1.1} />
            {[-1, 1].map((s, j) => (
              <group key={s} position={[s * r * 1.05, -0.1, 0]}>
                <group ref={(el) => (legs.current[i * 2 + j] = el)}>
                  <Inked geometry={G.bugLeg} material={legMat.main} />
                  <group position={[0, 0.85, 0]} rotation={[0, 0, s * 1.2]}>
                    <Inked geometry={G.bugLeg2} material={legMat.light} />
                  </group>
                </group>
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
}
