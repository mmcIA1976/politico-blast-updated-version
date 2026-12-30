import { fadeLate, useGoal } from "./reveal";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { cityTheme, monumentZone } from "./cityThemes";
import { addLamp, keepLamp, removeLamp } from "./lampLights";
import { levelStart } from "./rideConfig";
import { COLGANTE } from "./bilbao2";
import { Fuse } from "./fuse";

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

export const tramInfo = { z: -999 }; // posición del tranvía (para la parada: BilbaoLife)
const LAMPS = 24;
// Tranvía de Bilbao: tres coches verdes y blancos por una vía de césped en el jardín, entre el
// paseo y las casas (como el de Abandoibarra)
const TRAM_X = 20;
const tramBox = new THREE.BoxGeometry(1, 1, 1);
const tm = (c: string) => new THREE.MeshToonMaterial({ color: c });
const TM = { green: tm("#2f8a4a"), white: tm("#f2f2ee"), glass: new THREE.MeshBasicMaterial({ color: "#ffe9a8", toneMapped: false }), dark: tm("#2a2d33"), grey: tm("#8c8f94"), rail: tm("#9a9ea5"), quay: tm("#9b968a"), sleeper: tm("#5d5a55"), pole: tm("#3a3f47"), wire: new THREE.MeshBasicMaterial({ color: "#1c1c20" }) };
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
function TramCar({ z, front }: { z: number; front?: boolean }) {
  const L = 8.2;
  return (
    <group position={[0, 0, z]}><Fuse id={`tranvía ${!!front}`}>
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
    </Fuse></group>
  );
}
const MISTS = 12;

// Barquilla del Puente Colgante: carro arriba, cables y plataforma con su caseta y pasajeros
function Barquilla() {
  const cab = TM.white;
  const H = COLGANTE.H;
  const plat = 1.5;
  return (
    <group>
      <mesh geometry={tramBox} material={TM.dark} position={[0, H - 0.25, 0]} scale={[1.2, 0.5, 2.2]} />
      {[-1, 1].map((a) => [-1, 1].map((c) => (
        <mesh key={`${a}${c}`} geometry={tramBox} material={TM.dark} position={[a * 0.9, (H + plat) / 2, c * 1.2]} scale={[0.05, H - plat - 0.4, 0.05]} />
      )))}
      <mesh geometry={tramBox} material={TM.grey} position={[0, plat, 0]} scale={[4.2, 0.25, 5.2]} />
      <mesh geometry={tramBox} material={ink} position={[0, plat, 0]} scale={[4.3, 0.33, 5.3]} />
      <mesh geometry={tramBox} material={cab} position={[0, plat + 1.0, -1.2]} scale={[3.2, 1.8, 2.0]} />
      <mesh geometry={tramBox} material={ink} position={[0, plat + 1.0, -1.2]} scale={[3.28, 1.88, 2.08]} />
      <mesh geometry={tramBox} material={TM.green} position={[0, plat + 2.0, -1.2]} scale={[3.4, 0.2, 2.2]} />
      {[-1, 1].map((a) => <mesh key={a} geometry={tramBox} material={TM.glass} position={[a * 1.62, plat + 1.2, -1.2]} scale={[0.04, 0.7, 1.5]} />)}
      {/* Pasajeros */}
      {[[-1.2, 1.2, "#c4362f"], [0.3, 1.6, "#2d5c9e"], [1.3, 0.8, "#e8c23a"]].map(([x, z, c], i) => (
        <group key={i} position={[x as number, plat + 0.15, z as number]}>
          <mesh geometry={tramBox} material={tm(c as string)} position={[0, 0.55, 0]} scale={[0.4, 0.9, 0.3]} />
          <mesh geometry={tramBox} material={tm("#e8b48a")} position={[0, 1.15, 0]} scale={[0.28, 0.3, 0.28]} />
        </group>
      ))}
    </group>
  );
}

export function BilbaoAmbience({ level }: { level: number }) {
  const theme = cityTheme(level), goal = useGoal();
  // Monumentos: la barquilla que cruza el canal y focos cálidos que los iluminan
  const mons = useMemo(() => {
    const out: { x: number; z: number; y: number }[] = [];
    const mz = monumentZone(level);
    const side = theme?.monument?.side ?? 1;
    const colg = mz ? { x: side * COLGANTE.x, z: Math.floor(mz.z / SEG) * SEG + SEG / 2 } : null;
    if (colg) out.push({ x: colg.x - side * 3, z: colg.z, y: 6 });
    (theme?.landmarks ?? []).forEach((l) => {
      const mid = Math.floor((levelStart(level) + l.at) / SEG) * SEG + SEG / 2;
      const x = l.kind === "guggenheim" ? 19 : l.kind === "zubizuri" ? 16 : 15;
      out.push({ x: l.side * x, z: mid, y: l.kind === "carola" ? 9 : 5 });
    });
    return { lights: out, colg };
  }, [level, theme]);
  const gond = useRef<THREE.Group>(null);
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
  const glowMat = useMemo(() => fadeLate(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85, toneMapped: false }), true), [glowTex]);
  const poolMat = useMemo(() => fadeLate(new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.42, toneMapped: false }), true), [poolTex]);
  const streakMat = useMemo(() => fadeLate(new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3, toneMapped: false }), true), [poolTex]);
  const mistMat = useMemo(() => new THREE.SpriteMaterial({ map: mistTex, transparent: true, depthWrite: false, opacity: 0.25, fog: true }), [mistTex]);
  const lamps = useRef<(THREE.Group | null)[]>([]);
  const lights = useMemo(() => Array.from({ length: LAMPS }, () => addLamp(LAMP_X, LAMP_Y, 0, false)), []);
  useEffect(() => {
    lights.forEach((l) => keepLamp(l));
    return () => lights.forEach(removeLamp);
  }, [lights]);
  const tram = useRef<THREE.Group>(null);
  const quay = useRef<THREE.Group>(null);
  const tramZ = useRef(NaN);
  const mists = useRef<(THREE.Sprite | null)[]>([]);
  const mistState = useMemo(() => Array.from({ length: MISTS }, (_, i) => ({ x: -24 - Math.random() * 20, z: NaN, dz: i * 7 - 18, v: 0.25 + Math.random() * 0.4, s: 12 + Math.random() * 8 })), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const pz = playerWorldPosition.z;
    // Farolas alrededor del jugador (de un tramo por detrás a tres por delante)
    const first = Math.floor(pz / SEG) - 1;
    let n = 0;
    for (let k = first; k < first + (goal ? 8 : 5) && n < LAMPS; k++) {
      if (skip.has(k)) continue;
      for (const lz of [5, 15, 25]) {
        Object.assign(lights[n], { z: k * SEG + lz, on: true });
        const g = lamps.current[n++];
        if (!g) continue;
        g.visible = true;
        g.position.set(LAMP_X, 0, k * SEG + lz);
        // Parpadeo muy suave de la llama del gas
        g.children[0].scale.setScalar(2.4 + Math.sin(t * 7 + lz) * 0.05);
        if (n >= LAMPS) break;
      }
    }
    for (let i = n; i < LAMPS; i++) lights[i].on = false;
    for (; n < LAMPS; n++) if (lamps.current[n]) lamps.current[n]!.visible = false;
    if (gond.current && mons.colg) gond.current.position.set(mons.colg.x, 0, mons.colg.z + Math.sin(t * 0.22) * 6.2);
    // Vía del tranvía (se mueve con el jugador a saltos de 15 m) y el tranvía, que viene de
    // frente cada poco por el jardín
    if (quay.current) quay.current.position.z = Math.floor(pz / 15) * 15;
    if (Number.isNaN(tramZ.current)) tramZ.current = pz + 86;
    tramZ.current -= 8 * dt;
    if (tramZ.current < pz - 40) tramZ.current = pz + 86 + Math.random() * 20;
    if (tram.current) tram.current.position.set(TRAM_X, 0, tramZ.current);
    tramInfo.z = tramZ.current;
    // Bruma sobre la ría: avanza despacio de lado y se recicla delante del jugador
    mistState.forEach((m, i) => {
      m.x += m.v * dt;
      if (m.x > -20) m.x = -46;
      const sp = mists.current[i];
      if (!sp) return;
      if (Number.isNaN(m.z)) m.z = pz + m.dz;
      if (m.z < pz - 22) m.z += 84; // se recicla por delante
      const z = m.z;
      sp.position.set(m.x, 0.5 + Math.sin(t * 0.3 + i) * 0.1, z);
      sp.scale.set(m.s, m.s * 0.14, 1);
      sp.material.opacity = 0.2 + Math.sin(t * 0.2 + i * 1.7) * 0.06;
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
      {mons.colg && (
        <group ref={gond}>
          <Fuse id="barquilla"><Barquilla /></Fuse>
        </group>
      )}
      {mons.lights.map((m, i) => (
        <pointLight key={i} position={[m.x, m.y, m.z]} color="#ffd9a0" intensity={12} distance={22} decay={1.8} />
      ))}
      <group ref={quay}><Fuse id="vía">
        {/* Carriles sobre el césped, traviesas y postes de la catenaria con su cable */}
        {[-0.72, 0.72].map((d) => (
          <mesh key={d} geometry={tramBox} material={TM.rail} position={[TRAM_X + d, 0.09, 75]} scale={[0.1, 0.08, 210]} />
        ))}
        {Array.from({ length: 280 }, (_, i) => (
          <mesh key={i} geometry={tramBox} material={TM.sleeper} position={[TRAM_X, 0.04, -30 + i * 0.75]} scale={[2.0, 0.05, 0.22]} />
        ))}
        {Array.from({ length: 15 }, (_, i) => (
          <group key={i} position={[TRAM_X + 1.9, 0, -30 + i * 15]}>
            <mesh geometry={tramBox} material={TM.pole} position={[0, 2.6, 0]} scale={[0.14, 5.2, 0.14]} />
            <mesh geometry={tramBox} material={TM.pole} position={[-1.0, 5.0, 0]} scale={[2.1, 0.08, 0.08]} />
          </group>
        ))}
        <mesh geometry={tramBox} material={TM.wire} position={[TRAM_X, 4.95, 75]} scale={[0.03, 0.03, 210]} />
      </Fuse></group>
      {/* Puente del tranvía sobre el canal, junto al Puente Colgante */}
      {mons.colg && (
        <group position={[TRAM_X, 0, mons.colg.z]}><Fuse id="puente vía">
          <mesh geometry={tramBox} material={TM.quay} position={[0, 0.02, 0]} scale={[3.4, 0.3, 9.6]} />
          <mesh geometry={tramBox} material={ink} position={[0, 0.02, 0]} scale={[3.48, 0.38, 9.68]} />
          {[-1.7, 1.7].map((d) => (
            <mesh key={d} geometry={tramBox} material={TM.pole} position={[d, 0.55, 0]} scale={[0.08, 0.8, 9.6]} />
          ))}
        </Fuse></group>
      )}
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
