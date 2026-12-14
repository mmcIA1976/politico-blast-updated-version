import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { useAttack } from "./AttackFx";

// Cuerpo de pulpo para los enemigos políticos: manto redondo y 8 tentáculos de dos tramos
// que se mueven sin parar. Las geometrías y el material del contorno se comparten.
const TENTACLES = 8;
const SEG1 = 0.62;
const SEG2 = 0.62;
const geo = {
  mantle: new THREE.SphereGeometry(0.62, 18, 14),
  seg1: new THREE.CapsuleGeometry(0.17, SEG1, 4, 10).translate(0, SEG1 / 2, 0),
  seg2: new THREE.CapsuleGeometry(0.1, SEG2, 4, 8).translate(0, SEG2 / 2, 0),
  eyeWhite: new THREE.SphereGeometry(0.1, 10, 8),
};
const inkMat = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });

function Inked({ geometry, material, ink = 1.18 }: { geometry: THREE.BufferGeometry; material: THREE.Material; ink?: number }) {
  return (
    <>
      <mesh geometry={geometry} material={material} castShadow />
      <mesh geometry={geometry} material={inkMat} scale={ink} />
    </>
  );
}

export function OctopusBody({ color, emissive, emissiveIntensity }: { color: string; emissive: string; emissiveIntensity: number }) {
  const skin = useMemo(() => new THREE.MeshToonMaterial({ gradientMap: toonRamp }), []);
  const tip = useMemo(() => new THREE.MeshToonMaterial({ gradientMap: toonRamp }), []);
  useEffect(() => {
    skin.color.set(color);
    tip.color.set(color).lerp(new THREE.Color("#ffd2c2"), 0.45);
    for (const m of [skin, tip]) {
      m.emissive.set(emissive);
      m.emissiveIntensity = emissiveIntensity;
    }
  }, [color, emissive, emissiveIntensity, skin, tip]);

  const phase = useMemo(() => Math.random() * Math.PI * 2, []);
  const speed = useMemo(() => 4 + Math.random() * 2, []);
  const roots = useRef<(THREE.Group | null)[]>([]);
  const tips = useRef<(THREE.Group | null)[]>([]);
  const mantle = useRef<THREE.Group>(null);
  const attack = useAttack();

  useFrame((state) => {
    const t = state.clock.elapsedTime * speed + phase;
    const at = attack?.current;
    const wind = at ? at.wind * at.wind * (3 - 2 * at.wind) : 0;
    const kick = at ? (1 - at.rec) * (1 - at.rec) : 0;
    for (let i = 0; i < TENTACLES; i++) {
      const w = t + i * 0.9;
      const r = roots.current[i];
      const s = tips.current[i];
      // Los tentáculos de delante (los que miran al jugador, hacia -z) se recogen hacia
      // arriba al cargar el disparo y dan un latigazo al soltarlo
      const a = (i / TENTACLES) * Math.PI * 2 + Math.PI / TENTACLES;
      const front = Math.max(0, -Math.cos(a));
      if (r) {
        r.rotation.x = 1.95 + Math.sin(w) * 0.2 * (1 - wind) - front * (wind * 1.25 - kick * 0.9) + (1 - front) * wind * 0.25;
        r.rotation.z = Math.sin(w * 0.7) * 0.15;
      }
      if (s) s.rotation.x = -0.75 + Math.sin(w - 1.2) * 0.55 * (1 - wind) - front * wind * 0.9 + front * kick * 0.8;
    }
    if (mantle.current) {
      const b = Math.sin(t * 0.5);
      mantle.current.scale.set(1.1 - b * 0.04, 0.82 + b * 0.05, 1.1 - b * 0.04);
    }
  });

  return (
    <group>
      <group ref={mantle} position={[0, 0.62, 0.05]}>
        <Inked geometry={geo.mantle} material={skin} ink={1.1} />
      </group>
      {Array.from({ length: TENTACLES }, (_, i) => {
        const a = (i / TENTACLES) * Math.PI * 2 + Math.PI / TENTACLES;
        return (
          <group key={i} position={[Math.sin(a) * 0.4, 0.5, Math.cos(a) * 0.4]} rotation={[0, a, 0]}>
            <group ref={(el) => (roots.current[i] = el)}>
              <Inked geometry={geo.seg1} material={skin} />
              <group position={[0, SEG1, 0]} ref={(el) => (tips.current[i] = el)}>
                <Inked geometry={geo.seg2} material={tip} ink={1.25} />
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
}
