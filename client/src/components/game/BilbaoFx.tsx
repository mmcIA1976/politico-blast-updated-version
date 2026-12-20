import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { cityTheme, monumentZone } from "./cityThemes";
import { levelStart } from "./rideConfig";

// Bilbao con txirimiri: farolas encendidas con halo y su reflejo en el paseo mojado, y bancos
// de bruma baja que se mueven despacio sobre la ría.

const SEG = 30; // tramo del parque (ParkLevel)
const LAMP_X = 13.7;
const LAMP_Y = 3.4;

const radial = (inner: string, outer: string, size = 128) => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
// Bruma: varias manchas suaves superpuestas
const mistTexture = () => {
  const W = 256, H = 128;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  let s = 31;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 14; i++) {
    const x = W * (0.15 + rnd() * 0.7), y = H * (0.35 + rnd() * 0.3), r = 22 + rnd() * 34;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(230,236,242,0.55)");
    grad.addColorStop(1, "rgba(230,236,242,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const LAMPS = 12;
// Tranvía de Bilbao por la otra orilla de la ría: tres coches verdes y blancos
const TRAM_X = -54.2;
const tramBox = new THREE.BoxGeometry(1, 1, 1);
const tm = (c: string) => new THREE.MeshToonMaterial({ color: c });
const TM = { green: tm("#2f8a4a"), white: tm("#f2f2ee"), glass: new THREE.MeshBasicMaterial({ color: "#ffe9a8", toneMapped: false }), dark: tm("#2a2d33"), grey: tm("#8c8f94"), rail: tm("#6b6e73"), quay: tm("#9b968a") };
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
function TramCar({ z, front }: { z: number; front?: boolean }) {
  const L = 8.2;
  return (
    <group position={[0, 0, z]}>
      <mesh geometry={tramBox} material={TM.white} position={[0, 1.75, 0]} scale={[2.4, 2.5, L]} />
      <mesh geometry={tramBox} material={ink} position={[0, 1.75, 0]} scale={[2.48, 2.58, L + 0.08]} />
      <mesh geometry={tramBox} material={TM.green} position={[0, 0.9, 0]} scale={[2.44, 0.9, L + 0.02]} />
      <mesh geometry={tramBox} material={TM.green} position={[0, 3.05, 0]} scale={[2.3, 0.15, L - 0.2]} />
      {/* Ventanas iluminadas a los dos lados */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} geometry={tramBox} material={TM.glass} position={[sd * 1.22, 2.05, 0]} scale={[0.04, 0.9, L - 1]} />
      ))}
      {[-3, -1, 1, 3].map((k) => [-1, 1].map((sd) => <mesh key={`${k}${sd}`} geometry={tramBox} material={TM.white} position={[sd * 1.24, 2.05, k * (L / 8)]} scale={[0.05, 0.92, 0.12]} />))}
      {/* Pantógrafo en el coche delantero */}
      {front && <mesh geometry={tramBox} material={TM.dark} position={[0, 3.45, 0]} rotation={[0.6, 0, 0]} scale={[0.6, 0.06, 1.4]} />}
      {front && <mesh geometry={tramBox} material={TM.glass} position={[0, 1.9, L / 2 + 0.02]} scale={[2.0, 1.0, 0.04]} />}
    </group>
  );
}
const MISTS = 7;

export function BilbaoAmbience({ level }: { level: number }) {
  const theme = cityTheme(level);
  // Tramos sin farolas en el lado de la ciudad: la plaza del monumento y los de los edificios singulares
  const skip = useMemo(() => {
    const out = new Set<number>();
    const z = monumentZone(level);
    if (z) out.add(Math.floor(z.z / SEG));
    (theme?.landmarks ?? []).forEach((l) => l.side === 1 && out.add(Math.floor((levelStart(level) + l.at) / SEG)));
    return out;
  }, [level, theme]);
  const glowTex = useMemo(() => radial("rgba(255,226,150,1)", "rgba(255,226,150,0)"), []);
  const poolTex = useMemo(() => radial("rgba(255,214,140,0.85)", "rgba(255,214,140,0)"), []);
  const mistTex = useMemo(() => mistTexture(), []);
  const glowMat = useMemo(() => new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85, toneMapped: false }), [glowTex]);
  const poolMat = useMemo(() => new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.42, toneMapped: false }), [poolTex]);
  const streakMat = useMemo(() => new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3, toneMapped: false }), [poolTex]);
  const mistMat = useMemo(() => new THREE.SpriteMaterial({ map: mistTex, transparent: true, depthWrite: false, opacity: 0.45, fog: true }), [mistTex]);
  const lamps = useRef<(THREE.Group | null)[]>([]);
  const tram = useRef<THREE.Group>(null);
  const quay = useRef<THREE.Group>(null);
  const tramZ = useRef(NaN);
  const mists = useRef<(THREE.Sprite | null)[]>([]);
  const mistState = useMemo(() => Array.from({ length: MISTS }, (_, i) => ({ x: -26 - Math.random() * 16, z: NaN, dz: i * 12 - 18, v: 0.3 + Math.random() * 0.5, s: 14 + Math.random() * 10 })), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const pz = playerWorldPosition.z;
    // Farolas alrededor del jugador (de un tramo por detrás a tres por delante)
    const first = Math.floor(pz / SEG) - 1;
    let n = 0;
    for (let k = first; k < first + 5 && n < LAMPS; k++) {
      if (skip.has(k)) continue;
      for (const lz of [5, 15, 25]) {
        const g = lamps.current[n++];
        if (!g) continue;
        g.visible = true;
        g.position.set(LAMP_X, 0, k * SEG + lz);
        // Parpadeo muy suave de la llama del gas
        g.children[0].scale.setScalar(2.4 + Math.sin(t * 7 + lz) * 0.05);
        if (n >= LAMPS) break;
      }
    }
    for (; n < LAMPS; n++) if (lamps.current[n]) lamps.current[n]!.visible = false;
    // Muelle de la otra orilla con las vías, y el tranvía que pasa cada poco en sentido contrario
    if (quay.current) quay.current.position.z = Math.floor(pz / 20) * 20;
    if (Number.isNaN(tramZ.current)) tramZ.current = pz + 90;
    tramZ.current -= 9 * dt;
    if (tramZ.current < pz - 60) tramZ.current = pz + 120 + Math.random() * 80;
    if (tram.current) tram.current.position.set(TRAM_X, 0, tramZ.current);
    // Bruma sobre la ría: avanza despacio de lado y se recicla delante del jugador
    mistState.forEach((m, i) => {
      m.x += m.v * dt;
      if (m.x > -20) m.x = -46;
      const sp = mists.current[i];
      if (!sp) return;
      if (Number.isNaN(m.z)) m.z = pz + m.dz;
      if (m.z < pz - 22) m.z += 84; // se recicla por delante
      const z = m.z;
      sp.position.set(m.x, 1.6 + Math.sin(t * 0.3 + i) * 0.3, z);
      sp.scale.set(m.s, m.s * 0.4, 1);
      sp.material.opacity = 0.36 + Math.sin(t * 0.2 + i * 1.7) * 0.1;
    });
  });

  return (
    <>
      {Array.from({ length: LAMPS }, (_, i) => (
        <group key={i} ref={(el) => (lamps.current[i] = el)} visible={false}>
          <sprite material={glowMat} position={[0, LAMP_Y, 0]} scale={2.4} />
          {/* Charco de luz en el suelo mojado y su reflejo alargado hacia la cámara */}
          <mesh material={poolMat} rotation={[-Math.PI / 2, 0, 0]} position={[-0.8, 0.03, 0]}>
            <planeGeometry args={[7, 7]} />
          </mesh>
          <mesh material={streakMat} rotation={[-Math.PI / 2, 0, 0]} position={[-0.9, 0.035, -2.6]}>
            <planeGeometry args={[1.3, 6]} />
          </mesh>
        </group>
      ))}
      <group ref={quay}>
        <mesh geometry={tramBox} material={TM.quay} position={[-54.3, -0.1, 40]} scale={[4.6, 0.4, 200]} />
        {[-0.72, 0.72].map((d) => (
          <mesh key={d} geometry={tramBox} material={TM.rail} position={[TRAM_X + d, 0.12, 40]} scale={[0.1, 0.06, 200]} />
        ))}
      </group>
      <group ref={tram} rotation={[0, Math.PI, 0]}>
        <TramCar z={0} front />
        <TramCar z={-8.6} />
        <TramCar z={-17.2} />
      </group>
      {Array.from({ length: MISTS }, (_, i) => (
        <sprite key={i} ref={(el) => (mists.current[i] = el)} material={mistMat.clone()} />
      ))}
    </>
  );
}
