import { kinded } from "./surface";
import { useAttack } from "./AttackFx";
import { useContext, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { DigContext } from "./SpawnFx";

// Cuerpos de bicho para los enemigos: cangrejo con pinzas y ciempiés.
// La cara (cabezón con foto) va aparte, encima. El frente mira a -z (hacia el jugador).
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const G = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  leg: new THREE.CapsuleGeometry(0.07, 0.55, 3, 8).translate(0, 0.275, 0),
  leg2: new THREE.CapsuleGeometry(0.055, 0.5, 3, 8).translate(0, 0.25, 0),
  arm: new THREE.CapsuleGeometry(0.12, 0.5, 3, 10).translate(0, 0.25, 0),
  claw: new THREE.SphereGeometry(1, 16, 12),
  pincer: new THREE.ConeGeometry(0.12, 0.7, 8).translate(0, 0.35, 0),
  antenna: new THREE.CapsuleGeometry(0.04, 1.1, 3, 6).translate(0, 0.55, 0),
  crabLeg: new THREE.CapsuleGeometry(0.1, 0.75, 3, 8).translate(0, 0.375, 0),
  crabLeg2: new THREE.CapsuleGeometry(0.075, 0.7, 3, 8).translate(0, 0.35, 0),
  crabArm: new THREE.CapsuleGeometry(0.15, 0.7, 3, 10).translate(0, 0.35, 0),
  crabPincer: new THREE.ConeGeometry(0.17, 1.0, 8).translate(0, 0.5, 0),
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

// ---------- Cangrejo ----------
export function CrabBody({ color, emissive, emissiveIntensity }: { color: string; emissive: string; emissiveIntensity: number }) {
  const { main, light } = useBodyMaterials(color, emissive, emissiveIntensity);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const claws = useRef<(THREE.Group | null)[]>([]);
  const pincers = useRef<(THREE.Group | null)[]>([]);
  const shell = useRef<THREE.Group>(null);
  const phase = useMemo(() => Math.random() * 10, []);
  const dig = useContext(DigContext);
  const attack = useAttack();

  useFrame((state) => {
    const t = state.clock.elapsedTime + phase;
    legs.current.forEach((g, i) => {
      if (!g) return;
      const w = t * 9 + i * 1.3;
      g.rotation.z = (g.userData.side as number) * (1.25 + Math.sin(w) * 0.22);
      g.rotation.y = Math.cos(w) * 0.25;
    });
    const d = dig?.current;
    if (d?.mode === "dig") {
      // Saliendo del suelo: pinzas levantadas que escarban a golpes alternos, apartando tierra
      claws.current.forEach((g, i) => {
        if (!g) return;
        const stroke = Math.sin(d.t * 14 + i * Math.PI);
        g.rotation.x = 0.1 + stroke * 0.75;
        g.rotation.z = (i ? 1 : -1) * (0.6 + Math.max(0, stroke) * 0.3);
      });
      pincers.current.forEach((g, i) => {
        if (!g) return;
        g.rotation.z = (i % 2 ? -1 : 1) * (0.15 + Math.abs(Math.sin(d.t * 18 + i)) * 0.5);
      });
    } else if (d?.mode === "cheer") {
      // Fuera del agujero: pinzas bien arriba, chasqueando de alegría
      claws.current.forEach((g, i) => {
        if (!g) return;
        g.rotation.x = 0.15 + Math.sin(d.t * 16 + i) * 0.15;
        g.rotation.z = (i ? 1 : -1) * 0.75;
      });
      pincers.current.forEach((g, i) => {
        if (!g) return;
        g.rotation.z = (i % 2 ? -1 : 1) * (0.1 + Math.max(0, Math.sin(d.t * 22)) * 0.55);
      });
    } else {
    // Pinzas en alto que se abren y cierran. Al cargar el disparo las echa atrás y arriba con
    // las pinzas bien abiertas; al disparar las lanza hacia delante y las cierra de golpe.
    const at = attack?.current;
    const wind = at ? at.wind * at.wind * (3 - 2 * at.wind) : 0;
    const kick = at ? (1 - at.rec) * (1 - at.rec) : 0;
    claws.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.x = -0.7 + Math.sin(t * 2.5 + i * 1.7) * 0.18 * (1 - wind) - wind * 0.85 + kick * 1.3;
      g.rotation.z = (i ? 1 : -1) * wind * 0.35;
    });
    pincers.current.forEach((g, i) => {
      if (!g) return;
      const snap = Math.max(0, Math.sin(t * 4 + Math.floor(i / 2) * 2));
      const open = wind > 0.05 ? 0.7 * wind : kick > 0.05 ? 0 : 0.1 + snap * 0.45;
      g.rotation.z = (i % 2 ? -1 : 1) * open;
    });
    }
    if (shell.current) shell.current.position.y = 0.62 + Math.abs(Math.sin(t * 9)) * 0.04;
  });

  return (
    <group>
      {/* Caparazón ancho con manchas */}
      <group ref={shell} position={[0, 0.62, 0.25]}>
        <Inked geometry={G.sphere} material={main} scale={[1.35, 0.5, 1.0]} ink={1.1} />
        {[[-0.65, 0.3], [0.6, 0.35], [0, 0.65], [-0.3, -0.2], [0.4, -0.3], [-0.9, -0.1], [0.95, 0]].map(([x, z], i) => (
          <mesh key={i} geometry={G.sphere} material={light} position={[x, 0.36, z]} scale={[0.15, 0.07, 0.13]} />
        ))}
      </group>
      {/* Ocho patas, cuatro por lado */}
      {[-1, 1].map((s) =>
        [0, 1, 2, 3].map((k) => (
          <group key={`${s}${k}`} position={[s * 1.15, 0.55, 0.85 - k * 0.38]}>
            <group
              ref={(el) => {
                if (el) el.userData.side = -s;
                legs.current[(s + 1) * 2 + k] = el;
              }}
            >
              <Inked geometry={G.crabLeg} material={main} />
              <group position={[0, 0.8, 0]} rotation={[0, 0, s * 1.5]}>
                <Inked geometry={G.crabLeg2} material={light} />
              </group>
            </group>
          </group>
        )),
      )}
      {/* Dos pinzas grandes delante */}
      {[-1, 1].map((s, i) => (
        <group key={s} position={[s * 1.1, 0.75, -0.35]} rotation={[0, s * 0.5, s * -0.95]}>
          <group ref={(el) => (claws.current[i] = el)}>
            <Inked geometry={G.crabArm} material={main} />
            <group position={[0, 0.85, 0]}>
              <Inked geometry={G.claw} material={main} scale={[0.48, 0.55, 0.38]} ink={1.1} />
              <group position={[0, 0.35, 0]}>
                {[0, 1].map((j) => (
                  <group key={j} position={[j ? -0.15 : 0.15, 0, 0]} ref={(el) => (pincers.current[i * 2 + j] = el)}>
                    <Inked geometry={G.crabPincer} material={j ? light : main} ink={1.15} />
                  </group>
                ))}
              </group>
            </group>
          </group>
        </group>
      ))}
    </group>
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
