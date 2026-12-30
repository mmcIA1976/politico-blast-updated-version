import { BACK, recycle, reveal } from "./reveal";
import { placeLane, solidSlots, stepLane } from "./push";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { Part, PersonFigure, newRig, poseRig, SKINS, type Person, type Rig } from "./CityLife";
import { cityTheme, monumentZone } from "./cityThemes";
import { levelStart } from "./rideConfig";
import { tramInfo } from "./BilbaoFx";

// Bilbao con txirimiri: gente esperando el tranvía, pescadores en la barandilla de la ría,
// corredores con chubasquero, turistas haciendo fotos a los monumentos, un músico con la
// trikitixa, un castañero y una cuadrilla tomando vinos alrededor de un barril.

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  ball: new THREE.SphereGeometry(1, 12, 9),
  cone: new THREE.ConeGeometry(1, 1, 12, 1, true),
  rod: new THREE.CylinderGeometry(0.012, 0.02, 3.2, 5),
  line: new THREE.CylinderGeometry(0.004, 0.004, 1, 3),
  fish: new THREE.SphereGeometry(1, 8, 6),
  glass: new THREE.CylinderGeometry(0.035, 0.028, 0.11, 8),
};
const glow = (c: string) => reveal(new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
const fireMat = glow("#ff8a2a");
const lampMat = glow("#ffd98a");
const smokeMat = reveal(new THREE.MeshBasicMaterial({ color: "#d8d8d8", transparent: true, opacity: 0.35, depthWrite: false }));
const wineMat = reveal(new THREE.MeshToonMaterial({ color: "#7a1f2b", transparent: true, opacity: 0.85 }));
const shelterGlass = reveal(new THREE.MeshToonMaterial({ color: "#a9c9dc", transparent: true, opacity: 0.45 }));
const lineMat = reveal(new THREE.MeshBasicMaterial({ color: "#e8e8e8" }));
const fishMat = reveal(new THREE.MeshToonMaterial({ color: "#b9c6cf" }));

const RAIN = ["#2d5c9e", "#e8c23a", "#c4362f", "#2f7a4a", "#3a3a48", "#e07a2f", "#6a4a8a"];
const HAIR = ["#1a1414", "#3a2416", "#5a3a22", "#8a6a4a", "#b8b0a6"];
let seq = 0;
const mk = (o: Partial<Person> = {}): Person => {
  const i = seq++;
  return {
    kind: "local", x: 0, z: 0, baseX: 0, dir: 1, speed: 0.9, jacket: RAIN[i % RAIN.length], skin: SKINS[i % SKINS.length],
    trousers: ["#2d3340", "#4a4a52", "#3a2f28", "#1e2430"][i % 4], hat: false, hair: HAIR[i % HAIR.length], umbrella: RAIN[(i + 3) % RAIN.length],
    phase: i * 1.7, state: "pause", t: 0, cheered: false, blend: 0, ...o,
  };
};

// Un personaje con una pose propia encima de la de reposo
function Figure({ p, pose, extra }: { p: Person; pose?: (r: Rig, t: number) => void; extra?: Parameters<typeof PersonFigure>[0]["extra"] }) {
  const rig = useMemo(() => newRig(), []);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    poseRig(rig, p, t);
    pose?.(rig, t);
  });
  return <PersonFigure p={p} rig={rig} extra={extra} />;
}

// ---------- Marquesina del tranvía ----------
function Shelter() {
  return (
    <group>
      {[-1.3, 1.3].map((z) => <Part key={z} geo={G.box} color="#3a3f47" at={[0.45, 1.25, z]} scale={[0.08, 2.5, 0.08]} line={1.06} />)}
      <Part geo={G.box} color="#2f8a4a" at={[0.1, 2.55, 0]} scale={[1.3, 0.12, 3.0]} line={1.04} />
      <mesh geometry={G.box} material={shelterGlass} position={[0.5, 1.4, 0]} scale={[0.04, 2.0, 2.6]} />
      <Part geo={G.box} color="#6b5a48" at={[0.25, 0.5, 0]} scale={[0.35, 0.06, 2.2]} line={1.05} />
      {/* Poste con el letrero de la parada */}
      <Part geo={G.box} color="#3a3f47" at={[0, 1.5, 1.9]} scale={[0.07, 3.0, 0.07]} line={1.08} />
      <Part geo={G.box} color="#2f8a4a" at={[0, 2.8, 1.9]} scale={[0.06, 0.5, 0.7]} line={1.06} />
      <mesh geometry={G.box} material={lampMat} position={[-0.04, 2.8, 1.9]} scale={[0.02, 0.3, 0.5]} />
    </group>
  );
}

// ---------- Carrito de castañas asadas con su humo ----------
function ChestnutCart({ smoke }: { smoke: React.MutableRefObject<(THREE.Mesh | null)[]> }) {
  return (
    <group>
      <Part geo={G.box} color="#6b4430" at={[0, 0.7, 0]} scale={[0.9, 0.6, 1.4]} line={1.04} />
      {[-0.55, 0.55].map((z) => <Part key={z} geo={G.cyl} color="#2a2a33" at={[0.46, 0.3, z]} rot={[0, 0, Math.PI / 2]} scale={[0.28, 0.06, 0.28]} line={1.05} />)}
      {/* Bidón-horno con brasas y bandeja de castañas */}
      <Part geo={G.cyl} color="#3a3a40" at={[0, 1.25, 0.2]} scale={[0.35, 0.5, 0.35]} line={1.05} />
      <mesh geometry={G.cyl} material={fireMat} position={[-0.33, 1.15, 0.2]} rotation={[0, 0, Math.PI / 2]} scale={[0.14, 0.04, 0.2]} />
      {Array.from({ length: 9 }, (_, k) => (
        <Part key={k} geo={G.ball} color="#7a4a2a" at={[(k % 3 - 1) * 0.12, 1.53, 0.2 + (Math.floor(k / 3) - 1) * 0.12]} scale={[0.05, 0.04, 0.05]} line={0} />
      ))}
      <Part geo={G.cyl} color="#3a3a40" at={[0.1, 2.0, -0.35]} scale={[0.07, 1.1, 0.07]} line={1.08} />
      {/* Cucuruchos de papel */}
      {[-0.45, -0.25].map((z) => <Part key={z} geo={G.cone} color="#f2e6c8" at={[-0.2, 1.12, z]} rot={[Math.PI, 0, 0]} scale={[0.07, 0.18, 0.07]} line={1.08} />)}
      {Array.from({ length: 4 }, (_, k) => (
        <mesh key={k} ref={(el) => (smoke.current[k] = el)} geometry={G.ball} material={smokeMat} position={[0.1, 2.6, -0.35]} />
      ))}
    </group>
  );
}

// ---------- Barra del bar con toldo y barril para la cuadrilla ----------
function BarKiosk() {
  return (
    <group>
      <Part geo={G.box} color="#5a3a26" at={[0.4, 0.55, 0]} scale={[0.6, 1.1, 2.4]} line={1.04} />
      <Part geo={G.box} color="#e9e1cf" at={[0.4, 1.12, 0]} scale={[0.7, 0.06, 2.5]} line={1.04} />
      {[-1.15, 1.15].map((z) => <Part key={z} geo={G.box} color="#3a3a40" at={[0.9, 1.4, z]} scale={[0.06, 2.8, 0.06]} line={1.08} />)}
      {Array.from({ length: 6 }, (_, k) => (
        <Part key={k} geo={G.box} color={k % 2 ? "#c4362f" : "#ffffff"} at={[0.4, 2.7, -1.25 + k * 0.5]} rot={[0, 0, 0.25]} scale={[1.4, 0.05, 0.5]} line={0} />
      ))}
      <mesh geometry={G.box} material={lampMat} position={[0.1, 2.45, 0]} scale={[0.03, 0.05, 2.2]} />
      {/* Botellas en la barra */}
      {[-0.8, -0.6, 0.7].map((z) => <Part key={z} geo={G.cyl} color="#2f4a2a" at={[0.4, 1.3, z]} scale={[0.04, 0.3, 0.04]} line={1.08} />)}
    </group>
  );
}
function Barrel() {
  return (
    <group>
      <Part geo={G.cyl} color="#7a4f2e" at={[0, 0.5, 0]} scale={[0.38, 1.0, 0.38]} line={1.04} />
      {[0.15, 0.85].map((y) => <Part key={y} geo={G.cyl} color="#3a3a40" at={[0, y, 0]} scale={[0.395, 0.05, 0.395]} line={0} />)}
      {[[0.15, 0.1], [-0.1, 0.18], [0.05, -0.17]].map(([x, z], k) => (
        <mesh key={k} geometry={G.glass} material={wineMat} position={[x, 1.06, z]} />
      ))}
    </group>
  );
}

const PERIOD = 96;

export function BilbaoLife() {
  const level = 6;
  const theme = cityTheme(level);
  // Monumentos para los turistas (z del centro de su tramo)
  const sights = useMemo(() => {
    const out: { x: number; z: number; face: number }[] = [];
    const mz = monumentZone(level);
    if (mz) out.push({ x: 10.5, z: Math.floor(mz.z / 30) * 30 + 15 - 11, face: 1 });
    const g = theme?.landmarks?.find((l) => l.kind === "guggenheim");
    if (g) out.push({ x: 11.5, z: Math.floor((levelStart(level) + g.at) / 30) * 30 + 15 - 6, face: 1 });
    return out;
  }, [theme]);

  // Tramos de la ría con monumento (Zubizuri, grúa): ahí no se ponen pescadores
  const riaMids = useMemo(
    () => (theme?.landmarks ?? []).filter((l) => l.side === -1).map((l) => Math.floor((levelStart(level) + l.at) / 30) * 30 + 15),
    [theme],
  );
  // ---- Gente ----
  const waiting = useMemo(() => [mk({ kind: "umbrella" }), mk(), mk({ kind: "umbrella" })], []);
  const fishers = useMemo(() => [mk({ jacket: "#2f5a3a", hat: true, umbrella: "#2f3a2a" }), mk({ jacket: "#e8c23a", hat: true, umbrella: "#3a3a48" }), mk({ jacket: "#3a4a6a" })], []);
  const joggers = useMemo(
    () => [0, 1, 2].map((k) => mk({ kind: "jogger", state: "walk", blend: 1, jacket: ["#e8392f", "#2fb0c8", "#ffd34d"][k], trousers: "#1e1e24", x: [-6, 4, -2][k], baseX: [-6, 4, -2][k], z: k * 23, dir: k === 1 ? -1 : 1, speed: 3.1 + k * 0.3 })),
    [],
  );
  const tourists = useMemo(() => sights.flatMap(() => [mk({ kind: "umbrella" }), mk({ jacket: "#ff7a3a" })]), [sights]);
  const musician = useMemo(() => mk({ jacket: "#2a2d3a", hat: true, umbrella: "#c4362f" }), []);
  const chestnut = useMemo(() => [mk({ jacket: "#5a3a26", hat: true, umbrella: "#1e1e24" }), mk({ kind: "umbrella" }), mk()], []);
  const cuadrilla = useMemo(() => [mk(), mk({ jacket: "#8e3b3b" }), mk({ jacket: "#3a5a8a" }), mk({ jacket: "#5f7a4a" })], []);

  const solids = useMemo(() => solidSlots("bilbao", [[1.1, 4.2], [1, 1.3], [1, 1.3], [1, 1.3], [1, 1.2], [2.8, 1.5], [0.9, 2.5], [2.1, 2.1], ...sights.map((): [number, number] => [1.5, 1.1])]), [sights]);
  useEffect(() => solids.mount(), [solids]);
  const jogRigs = useMemo(() => joggers.map(() => newRig()), [joggers]);
  const jogRefs = useRef<(THREE.Group | null)[]>([]);
  const stopRef = useRef<THREE.Group>(null);
  const waitRef = useRef<THREE.Group>(null);
  const fishRefs = useRef<(THREE.Group | null)[]>([]);
  const jumpRefs = useRef<(THREE.Mesh | null)[]>([]);
  const musRef = useRef<THREE.Group>(null);
  const casRef = useRef<THREE.Group>(null);
  const barRef = useRef<THREE.Group>(null);
  const smoke = useRef<(THREE.Mesh | null)[]>([]);
  const boarded = useRef(-99);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const pz = playerWorldPosition.z;
    const place = (z0: number) => {
      let z = Math.floor((pz - z0 + BACK) / PERIOD) * PERIOD + z0;
      if (z < pz - BACK) z += PERIOD;
      return z;
    };
    // Parada del tranvía: cuando pasa, la gente sube; al rato llega gente nueva
    const sz = place(30);
    stopRef.current?.position.set(17.4, 0, sz);
    solids.set(0, 17.2, sz - 0.3);
    if (Math.abs(tramInfo.z - sz) < 4) boarded.current = t;
    if (waitRef.current) waitRef.current.visible = t - boarded.current > 14;
    // Pescadores repartidos por la barandilla, con algún pez que salta
    [8, 52, 80].forEach((z0, k) => {
      let z = place(z0);
      for (const m of riaMids) if (Math.abs(z - m) < 10) z = m + (z < m ? -10 : 10);
      fishRefs.current[k]?.position.set(-12.7, 0, z);
      solids.set(1 + k, -12.6, z + 0.25);
      const f = jumpRefs.current[k];
      if (f) {
        const u = ((t + k * 3.1) % 6) / 1.1; // salta ~1 s de cada 6
        f.visible = u < 1;
        f.position.set(-17.5 - k * 0.6, -0.2 + Math.sin(Math.min(1, u) * Math.PI) * 1.3, z + 0.6 + u * 1.2);
        f.rotation.x = -1.2 + u * 2.4;
      }
    });
    // Corredores por el paseo, en los dos sentidos
    joggers.forEach((j, i) => {
      stepLane(j, j.baseX, j.dir * j.speed, dt);
      const nz = recycle(j.z, pz);
      if (nz !== j.z) placeLane(j, nz);
      const g = jogRefs.current[i];
      if (g) {
        g.position.set(j.x, 0, j.z);
        g.rotation.y = j.yaw ?? 0;
      }
      poseRig(jogRigs[i], j, t);
    });
    // Sin plantarse encima de un banco del paseo
    const obstacles = useArcadeGame.getState().obstacles;
    const spot = (z0: number, side: number, half: number) => {
      let z = place(z0);
      for (const o of obstacles) if (o.position.x * side > 8 && o.size.x < 10 && Math.abs(o.position.z - z) < half + o.size.z / 2) z = o.position.z + half + o.size.z / 2;
      return z;
    };
    const mz = spot(64, 1, 1.6), cz = spot(40, -1, 1.8), bz = spot(18, 1, 2.2);
    musRef.current?.position.set(11.6, 0, mz);
    casRef.current?.position.set(-11.2, 0, cz);
    barRef.current?.position.set(11.0, 0, bz);
    // Todos ellos frenan al que pasa
    solids.set(4, 11.6, mz);
    solids.set(5, -11.1, cz);
    solids.set(6, 12.65, bz);
    solids.set(7, 9.8, bz);
    sights.forEach((s, k) => solids.set(8 + k, s.x + 0.45, s.z + 0.25));
    // Humo de las castañas
    smoke.current.forEach((m, k) => {
      if (!m) return;
      const u = ((t * 0.5 + k / 4) % 1);
      m.position.set(0.1 + Math.sin(t + k) * 0.1 + u * 0.3, 2.6 + u * 1.6, -0.35);
      m.scale.setScalar(0.12 + u * 0.35);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - u);
    });
  });

  const camera = (
    <group position={[0, 0.02, 0.06]}>
      <Part geo={G.box} color="#1e1e24" at={[0, 0, 0]} scale={[0.16, 0.1, 0.08]} line={1.1} />
      <Part geo={G.cyl} color="#3a3a40" at={[0, 0, 0.06]} rot={[Math.PI / 2, 0, 0]} scale={[0.035, 0.05, 0.035]} line={0} />
    </group>
  );

  return (
    <>
      {/* Parada del tranvía con gente esperando */}
      <group ref={stopRef}>
        <group rotation={[0, Math.PI, 0]}>
          <Shelter />
        </group>
        <group ref={waitRef}>
          {waiting.map((p, i) => (
            <group key={i} position={[-0.1, 0, -0.9 + i * 0.9]} rotation={[0, Math.PI / 2, 0]}>
              <Figure p={p} />
            </group>
          ))}
        </group>
      </group>
      {/* Pescadores con caña, cubo y sedal */}
      {fishers.map((p, k) => (
        <group key={k}>
          <group ref={(el) => (fishRefs.current[k] = el)}>
            <group rotation={[0, -Math.PI / 2, 0]}>
              <Figure p={p} pose={(r) => {
                r.armR!.rotation.x = -0.9;
                r.foreR!.rotation.x = -0.5;
                r.armL!.rotation.x = -0.7;
                r.foreL!.rotation.x = -0.8;
              }} />
              <Part geo={G.rod} color="#2a2a2e" at={[0.18, 2.1, 1.4]} rot={[1.0, 0, 0]} line={0} />
              <mesh geometry={G.line} material={lineMat} position={[0.18, 1.3, 2.75]} scale={[1, 2.9, 1]} />
            </group>
            <Part geo={G.cyl} color="#2d5c9e" at={[0.5, 0.2, 0.6]} scale={[0.16, 0.36, 0.16]} line={1.06} />
          </group>
          <mesh ref={(el) => (jumpRefs.current[k] = el)} geometry={G.fish} material={fishMat} scale={[0.08, 0.06, 0.2]} />
        </group>
      ))}
      {/* Corredores */}
      {joggers.map((j, i) => (
        <group key={i} ref={(el) => (jogRefs.current[i] = el)}>
          <PersonFigure p={j} rig={jogRigs[i]} extra={{ head: <Part geo={G.ball} color={j.jacket} at={[0, 0.17, -0.02]} scale={[0.17, 0.12, 0.18]} line={1.06} /> }} />
        </group>
      ))}
      {/* Turistas haciendo fotos a los monumentos */}
      {sights.map((s, k) => (
        <group key={k} position={[s.x, 0, s.z]}>
          {[0, 1].map((j) => (
            <group key={j} position={[j * 0.9, 0, j * 0.5]} rotation={[0, -0.5 - j * 0.3, 0]}>
              <Figure p={tourists[k * 2 + j]} pose={j === 1 ? (r) => {
                r.armR!.rotation.x = -1.5;
                r.foreR!.rotation.x = -0.9;
                r.armL!.rotation.x = -1.5;
                r.foreL!.rotation.x = -0.9;
                r.head!.rotation.x = 0.1;
              } : undefined} extra={j === 1 ? { handR: camera } : undefined} />
            </group>
          ))}
        </group>
      ))}
      {/* Músico con la trikitixa bajo un paraguas, y la funda abierta con monedas */}
      <group ref={musRef}>
        <group rotation={[0, -Math.PI / 2, 0]}>
          <Figure p={musician} pose={(r, t) => {
            const k = Math.sin(t * 3);
            r.armL!.rotation.x = -0.6;
            r.armL!.rotation.z = 0.5 + k * 0.25;
            r.foreL!.rotation.x = -1.2;
            r.armR!.rotation.x = -0.6;
            r.armR!.rotation.z = -0.5 + k * 0.25;
            r.foreR!.rotation.x = -1.2;
            r.head!.rotation.z = k * 0.08;
          }} />
          {/* Fuelle del acordeón */}
          <group position={[0, 1.15, 0.28]}>
            <Part geo={G.box} color="#c4362f" at={[0, 0, 0]} scale={[0.42, 0.3, 0.16]} line={1.05} />
            <Part geo={G.box} color="#f2efe6" at={[-0.24, 0, 0]} scale={[0.06, 0.32, 0.18]} line={1.05} />
            <Part geo={G.box} color="#f2efe6" at={[0.24, 0, 0]} scale={[0.06, 0.32, 0.18]} line={1.05} />
          </group>
          <Part geo={G.cyl} color="#2a2a33" at={[0.5, 1.2, -0.2]} scale={[0.02, 2.4, 0.02]} line={0} />
          <Part geo={G.cone} color="#c4362f" at={[0.5, 2.45, -0.2]} scale={[1.0, 0.35, 1.0]} line={1.04} />
          <Part geo={G.box} color="#1e1e24" at={[0, 0.06, 0.9]} scale={[0.5, 0.1, 0.9]} line={1.05} />
          <Part geo={G.box} color="#8e3b3b" at={[0, 0.1, 0.9]} scale={[0.42, 0.04, 0.8]} line={0} />
          {[[-0.1, 0.8], [0.08, 1.0], [0.05, 0.75]].map(([x, z], i) => <Part key={i} geo={G.cyl} color="#e0b83a" at={[x, 0.13, z]} scale={[0.04, 0.01, 0.04]} line={0} />)}
        </group>
      </group>
      {/* Castañero con su carrito y clientes */}
      <group ref={casRef}>
        <group rotation={[0, Math.PI / 2, 0]}>
          <ChestnutCart smoke={smoke} />
          <group position={[0, 0, -1.0]}>
            <Figure p={chestnut[0]} pose={(r, t) => {
              r.armR!.rotation.x = -1.0 + Math.sin(t * 2.5) * 0.15;
              r.foreR!.rotation.x = -0.7;
            }} />
          </group>
          {[1, 2].map((i) => (
            <group key={i} position={[(i - 1.5) * 1.1, 0, 1.2]} rotation={[0, Math.PI, 0]}>
              <Figure p={chestnut[i]} />
            </group>
          ))}
        </group>
      </group>
      {/* Cuadrilla tomando vinos alrededor de un barril junto a la barra del bar */}
      <group ref={barRef}>
        <group position={[1.2, 0, 0]}>
          <BarKiosk />
        </group>
        <group position={[-1.2, 0, 0]}>
          <Barrel />
          {cuadrilla.map((p, i) => {
            const a = (i / 4) * Math.PI * 2 + 0.4;
            return (
              <group key={i} position={[Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85]} rotation={[0, -a - Math.PI / 2, 0]}>
                <Figure p={p} pose={(r, t) => {
                  const up = Math.max(0, Math.sin(t * 0.7 + i * 1.9));
                  r.armR!.rotation.x = -0.6 - up * 0.9;
                  r.foreR!.rotation.x = -1.2 - up * 0.3;
                  r.head!.rotation.x = -up * 0.25;
                  if (i % 2) r.armL!.rotation.z = 0.25 + Math.sin(t * 2 + i) * 0.2; // gesticula al hablar
                }} extra={{ handR: <mesh geometry={G.glass} material={wineMat} position={[0, 0.05, 0.03]} /> }} />
              </group>
            );
          })}
        </group>
      </group>
    </>
  );
}
