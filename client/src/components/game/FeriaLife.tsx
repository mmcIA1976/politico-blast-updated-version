import { hitOf, placeLane, solidSlots, stepLane } from "./push";
import { walkX } from "./Terraces";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { Part, PersonFigure, newRig, poseRig, SKINS, type Person, type Rig } from "./CityLife";
import { BalloonSeller } from "./RetiroStalls";

// Sevilla en noche de Feria: parejas paseando (flamencas y caballeros de traje corto con
// sombrero cordobés), casetas con gente bailando sevillanas y brindando, y vendedores de
// algodón de azúcar, globos y buñuelos. Todos articulados; si hay tiros cerca, corren.

const G = {
  dress: new THREE.CylinderGeometry(0.2, 0.34, 0.62, 16, 1, true),
  volante: new THREE.CylinderGeometry(0.34, 0.5, 0.2, 18, 1, true),
  dot: new THREE.SphereGeometry(0.035, 6, 5),
  shawl: new THREE.ConeGeometry(0.3, 0.42, 3, 1, true),
  flower: new THREE.SphereGeometry(0.07, 8, 6),
  bun: new THREE.SphereGeometry(0.1, 10, 8),
  comb: new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2),
  hoop: new THREE.TorusGeometry(0.04, 0.008, 4, 10),
  brim: new THREE.CylinderGeometry(0.26, 0.26, 0.02, 20),
  crown: new THREE.CylinderGeometry(0.13, 0.135, 0.11, 16),
  shirt: new THREE.BoxGeometry(0.16, 0.3, 0.05),
  sash: new THREE.CylinderGeometry(0.205, 0.205, 0.09, 14),
  glass: new THREE.CylinderGeometry(0.035, 0.025, 0.12, 8),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  ball: new THREE.SphereGeometry(1, 12, 9),
  cone: new THREE.ConeGeometry(1, 1, 10),
  tri: new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2),
  wheel: new THREE.TorusGeometry(0.22, 0.04, 6, 16).rotateY(Math.PI / 2),
};
const glow = (c: string) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const lampMat = glow("#ffd98a");
const lampMats = ["#e8392f", "#3cb371", "#ffffff", "#ffd34d"].map(glow);
const inside = glow("#ffcf7a");
const cottonMat = new THREE.MeshToonMaterial({ color: "#ffb3d9" });
const glassMat = new THREE.MeshToonMaterial({ color: "#f6e7a0", transparent: true, opacity: 0.8 });
const oilMat = glow("#ffb347");

const DRESS = ["#e8392f", "#2d9e5a", "#ffd34d", "#2d5c9e", "#ff7ad9", "#ffffff", "#111111"];
const DOTS = ["#ffffff", "#ffffff", "#e8392f", "#ffffff", "#ffffff", "#e8392f", "#ffffff"];
const SUIT = ["#1e1b22", "#3a3a48", "#5a3a22", "#2a2a33"];

type Feriante = Person & { flamenca: boolean; color: number };
const mk = (i: number, flamenca: boolean, o: Partial<Person>): Feriante => ({
  kind: "local", x: 0, z: 0, baseX: 0, dir: 1, speed: 0.9, jacket: flamenca ? DRESS[i % DRESS.length] : SUIT[i % SUIT.length],
  skin: SKINS[i % SKINS.length], trousers: flamenca ? DRESS[i % DRESS.length] : "#6a6a72", hat: false,
  hair: ["#1a1414", "#3a2416", "#5a3a22", "#1a1414"][i % 4], umbrella: "#fff", phase: i * 1.37, state: "walk", t: 4 + (i % 5) * 1.3,
  cheered: false, blend: 1, flamenca, color: i % DRESS.length, ...o,
});

// Traje de flamenca: cuerpo ceñido, falda con tres volantes, lunares, mantón y flor en el pelo
function flamencaExtras(f: Feriante) {
  const c = DRESS[f.color];
  const d = DOTS[f.color];
  return {
    torso: (
      <>
        <Part geo={G.dress} color={c} at={[0, -0.25, 0]} line={1.03} />
        {[0, 1, 2].map((k) => (
          <Part key={k} geo={G.volante} color={k === 1 ? d : c} at={[0, -0.5 - k * 0.16, 0]} scale={[1 + k * 0.16, 1, 1 + k * 0.16]} line={1.03} />
        ))}
        {Array.from({ length: 10 }, (_, k) => {
          const a = k * 2.3;
          const y = -0.1 - (k % 4) * 0.13;
          const r = 0.22 + (k % 4) * 0.035;
          return <mesh key={k} geometry={G.dot} material={dotMats[d]} position={[Math.sin(a) * r, y, Math.cos(a) * r]} />;
        })}
        {/* Mantón sobre los hombros con flecos */}
        <Part geo={G.shawl} color={f.color % 2 ? "#fff4d6" : "#1e1b22"} at={[0, 0.42, -0.06]} rot={[Math.PI, 0, 0]} scale={[1.05, 1, 0.75]} line={1.05} />
      </>
    ),
    head: (
      <>
        <Part geo={G.bun} color={f.hair} at={[0, 0.12, -0.15]} line={1.08} />
        <Part geo={G.comb} color="#d9b04a" at={[0, 0.22, -0.12]} rot={[-0.4, 0, 0]} line={0} />
        <Part geo={G.flower} color={f.color === 0 ? "#ffffff" : "#e8392f"} at={[0.1, 0.24, 0.02]} line={1.1} />
        {[-1, 1].map((s) => (
          <Part key={s} geo={G.hoop} color="#d9b04a" at={[s * 0.15, 0.02, 0]} rot={[0, Math.PI / 2, 0]} line={0} />
        ))}
      </>
    ),
  };
}
const dotMats: Record<string, THREE.Material> = { "#ffffff": new THREE.MeshToonMaterial({ color: "#ffffff" }), "#e8392f": new THREE.MeshToonMaterial({ color: "#e8392f" }) };

// Traje corto: chaquetilla, camisa blanca, faja roja y sombrero cordobés
function caballeroExtras(f: Feriante) {
  return {
    torso: (
      <>
        <Part geo={G.shirt} color="#ffffff" at={[0, 0.36, 0.17]} line={1.04} />
        <Part geo={G.sash} color="#c4362f" at={[0, 0.02, 0]} scale={[1, 1, 0.95]} line={1.03} />
      </>
    ),
    head: (
      <>
        <Part geo={G.brim} color={f.color % 3 === 0 ? "#8a6a4a" : "#1a1414"} at={[0, 0.25, 0]} line={1.06} />
        <Part geo={G.crown} color={f.color % 3 === 0 ? "#8a6a4a" : "#1a1414"} at={[0, 0.31, 0]} line={1.05} />
      </>
    ),
  };
}

// Brazos en alto girando las muñecas, como en las sevillanas
function poseDance(r: Rig, t: number, ph: number, flamenca: boolean) {
  const s = Math.sin(t * 3.2 + ph);
  r.armR!.rotation.x = -2.5 + s * 0.25;
  r.armL!.rotation.x = -2.3 - s * 0.25;
  r.armR!.rotation.z = -0.35;
  r.armL!.rotation.z = 0.35;
  r.foreR!.rotation.x = -0.5 + s * 0.3;
  r.foreL!.rotation.x = -0.5 - s * 0.3;
  r.torso!.rotation.y = s * 0.25;
  r.torso!.rotation.z = s * 0.06;
  r.hips!.rotation.y = flamenca ? -s * 0.15 : 0;
  r.thighL!.rotation.x = Math.max(0, s) * -0.5;
  r.thighR!.rotation.x = Math.max(0, -s) * -0.5;
  r.shinL!.rotation.x = Math.max(0, s) * 0.7;
  r.shinR!.rotation.x = Math.max(0, -s) * 0.7;
  r.root!.position.y = Math.abs(s) * 0.05;
}
// Brindis: copa en alto de vez en cuando
function poseToast(r: Rig, t: number, ph: number) {
  const up = Math.max(0, Math.sin(t * 0.9 + ph)) ** 2;
  r.armR!.rotation.x = -0.9 - up * 1.6;
  r.foreR!.rotation.x = -1.2 + up * 0.7;
  r.armL!.rotation.x = -0.2 + Math.sin(t * 1.7 + ph) * 0.2;
  r.head!.rotation.x = -up * 0.3;
  r.torso!.rotation.y = Math.sin(t * 0.6 + ph) * 0.3;
}

function Caseta({ stripe }: { stripe: string }) {
  // Fachada de caseta mirando a la calle (-x en el sistema local): lona a rayas, frontón con
  // flecos, farolillos encendidos y la puerta abierta con la luz de dentro
  const W = 5;
  const H = 3.0;
  return (
    <group>
      {Array.from({ length: 10 }, (_, k) => (
        <Part key={k} geo={G.box} color={k % 2 ? stripe : "#ffffff"} at={[0, H / 2, -W / 2 + (k + 0.5) * (W / 10)]} scale={[0.1, H, W / 10]} line={0} />
      ))}
      <mesh geometry={G.box} material={inside} position={[-0.06, 1.15, 0]} scale={[0.04, 2.3, 2.0]} />
      {/* Frontón triangular */}
      <Part geo={G.tri} color={stripe} at={[0, H + 0.55, 0]} scale={[0.1, W / 2, 1.1]} line={1.02} />
      {Array.from({ length: 14 }, (_, k) => (
        <Part key={k} geo={G.box} color={k % 2 ? "#ffffff" : stripe} at={[-0.06, H - 0.12, -W / 2 + (k + 0.5) * (W / 14)]} scale={[0.04, 0.24, W / 14 - 0.03]} line={0} />
      ))}
      <Part geo={G.box} color="#d9b04a" at={[-0.05, H + 1.15, 0]} scale={[0.08, 0.08, 0.6]} line={0} />
      {/* Farolillos colgando del alero */}
      {Array.from({ length: 6 }, (_, k) => (
        <mesh key={k} geometry={G.ball} material={lampMats[k % lampMats.length]} position={[-0.35, H - 0.45, -W / 2 + 0.4 + k * ((W - 0.8) / 5)]} scale={[0.14, 0.17, 0.14]} />
      ))}
      <mesh geometry={G.box} material={lampMat} position={[-0.06, H + 0.2, 0]} scale={[0.03, 0.05, W]} />
    </group>
  );
}

function CottonCandyCart() {
  return (
    <group>
      <Part geo={G.box} color="#ff7ad9" at={[0, 0.75, 0]} scale={[0.8, 0.7, 1.2]} line={1.04} />
      <Part geo={G.box} color="#ffffff" at={[0, 1.13, 0]} scale={[0.85, 0.06, 1.25]} line={1.04} />
      <Part geo={G.cyl} color="#c9ccd4" at={[0, 1.3, 0.2]} scale={[0.3, 0.28, 0.3]} line={1.05} />
      <mesh geometry={G.ball} material={cottonMat} position={[0, 1.48, 0.2]} scale={[0.26, 0.16, 0.26]} />
      {/* Algodones pinchados en un palo */}
      {[-0.3, -0.1, 0.1].map((z, k) => (
        <group key={k} position={[0.18, 1.2, z - 0.25]}>
          <Part geo={G.cyl} color="#f4f1ea" at={[0, 0.25, 0]} scale={[0.015, 0.5, 0.015]} line={0} />
          <mesh geometry={G.ball} material={k === 1 ? glassMat : cottonMat} position={[0, 0.6, 0]} scale={[0.17, 0.2, 0.17]} />
        </group>
      ))}
      {[-0.45, 0.45].map((z) => (
        <Part key={z} geo={G.wheel} color="#2a2a33" at={[0, 0.22, z]} line={1.05} />
      ))}
      <Part geo={G.box} color="#ffffff" at={[0, 1.75, 0]} scale={[0.05, 0.3, 1.2]} line={0} />
      <mesh geometry={G.box} material={lampMat} position={[0, 1.92, 0]} scale={[0.06, 0.04, 1.2]} />
    </group>
  );
}

function BunueloStall() {
  return (
    <group>
      <Part geo={G.box} color="#f4f1ea" at={[0, 0.55, 0]} scale={[0.9, 1.1, 2.0]} line={1.04} />
      <Part geo={G.box} color="#2d9e5a" at={[0, 1.12, 0]} scale={[1.0, 0.06, 2.1]} line={1.04} />
      {/* Freidora con aceite caliente */}
      <Part geo={G.cyl} color="#3a3a48" at={[0, 1.25, 0.45]} scale={[0.32, 0.18, 0.32]} line={1.05} />
      <mesh geometry={G.cyl} material={oilMat} position={[0, 1.345, 0.45]} scale={[0.28, 0.01, 0.28]} />
      {/* Cucuruchos de buñuelos */}
      {[-0.35, -0.6].map((z, k) => (
        <group key={k} position={[-0.15, 1.15, z]}>
          <Part geo={G.cone} color="#f6e6c2" at={[0, 0.12, 0]} rot={[Math.PI, 0, 0]} scale={[0.1, 0.25, 0.1]} line={1.08} />
          <Part geo={G.ball} color="#d99a4a" at={[0, 0.27, 0]} scale={[0.09, 0.07, 0.09]} line={1.08} />
        </group>
      ))}
      {/* Toldo a rayas y rótulo */}
      {[-0.4, 0.4].map((z) => (
        <Part key={z} geo={G.cyl} color="#3a3a48" at={[0.4, 1.6, z * 2.3]} scale={[0.03, 1.0, 0.03]} line={0} />
      ))}
      {Array.from({ length: 6 }, (_, k) => (
        <Part key={k} geo={G.box} color={k % 2 ? "#2d9e5a" : "#ffffff"} at={[0.1, 2.15, -0.9 + k * 0.36]} rot={[0, 0, -0.25]} scale={[1.2, 0.05, 0.36]} line={0} />
      ))}
      <Part geo={G.box} color="#e8392f" at={[-0.47, 1.85, 0]} scale={[0.04, 0.32, 1.4]} line={1.04} />
      <mesh geometry={G.box} material={lampMat} position={[-0.5, 1.85, 0]} scale={[0.02, 0.2, 1.2]} />
    </group>
  );
}

function Seller({ p, pose }: { p: Person; pose: (r: Rig, t: number) => void }) {
  const rig = useMemo(() => newRig(), []);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    poseRig(rig, p, t);
    pose(rig, t);
  });
  return <PersonFigure p={p} rig={rig} />;
}

export const PERIOD = 96; // los grupos se repiten cada tanto, siempre por delante del jugador
// ¿Hay una caseta en este punto de la acera? (para no plantar una terraza encima)
export const casetaAt = (x: number, z: number) => [[-1, 20], [1, 68]].some(([side, z0]) => side === Math.sign(x) && Math.abs(((((z - z0 - 1.3) % PERIOD) + PERIOD * 1.5) % PERIOD) - PERIOD / 2) < 7.5);

export function FeriaLife() {
  // ---- Parejas paseando por las dos aceras ----
  const walkers = useMemo<Feriante[]>(() => {
    const out: Feriante[] = [];
    for (let i = 0; i < 14; i++) {
      const pair = Math.floor(i / 2);
      const side = pair % 2 ? 1 : -1;
      const baseX = side * (15.2 + (pair % 3) * 0.9) + (i % 2 ? 0.75 : 0);
      out.push(mk(i, i % 2 === 0, { x: baseX, baseX, z: pair * 11 + (i % 2) * 0.3, dir: pair % 3 === 0 ? -1 : 1, speed: 0.85 + (pair % 4) * 0.12 }));
    }
    return out;
  }, []);
  const rigs = useMemo(() => walkers.map(() => newRig()), [walkers]);
  const holders = useRef<(THREE.Group | null)[]>([]);

  // ---- Casetas con gente bailando y brindando ----
  const casetas = useMemo(() => [0, 1].map((k) => ({ side: (k ? 1 : -1) as -1 | 1, z0: 20 + k * 48, stripe: k ? "#2d9e5a" : "#e8392f" })), []);
  const dancers = useMemo(() => casetas.flatMap((c, k) => [mk(20 + k * 4, true, { state: "pause", blend: 0 }), mk(21 + k * 4, false, { state: "pause", blend: 0 })]), [casetas]);
  const toasters = useMemo(() => casetas.flatMap((c, k) => [mk(22 + k * 4, false, { state: "pause", blend: 0 }), mk(23 + k * 4, true, { state: "pause", blend: 0 }), mk(24 + k * 4, false, { state: "pause", blend: 0 })]), [casetas]);
  const danceRigs = useMemo(() => dancers.map(() => newRig()), [dancers]);
  const toastRigs = useMemo(() => toasters.map(() => newRig()), [toasters]);
  const casetaRefs = useRef<(THREE.Group | null)[]>([]);
  const pairRefs = useRef<(THREE.Group | null)[]>([]);

  // ---- Vendedores ----
  const vendors = useMemo(
    () => [
      { kind: "algodon" as const, side: 1 as const, z0: 8 },
      { kind: "globos" as const, side: -1 as const, z0: 44 },
      { kind: "bunuelos" as const, side: 1 as const, z0: 76 },
    ],
    [],
  );
  const vendorRefs = useRef<(THREE.Group | null)[]>([]);
  // Casetas, parejas bailando, corrillos y vendedores también frenan
  const solids = useMemo(() => solidSlots("feria", [[0.5, 5], [1.5, 1.5], [1.6, 1.6], [0.5, 5], [1.5, 1.5], [1.6, 1.6], [2.0, 1.2], [0.8, 0.8], [1.8, 1.8]]), []);
  useEffect(() => solids.mount(), [solids]);
  const sellerP = useMemo(
    () => [
      mk(40, false, { state: "pause", blend: 0, jacket: "#ffffff", trousers: "#2d3e5c" }),
      mk(41, false, { state: "pause", blend: 0, jacket: "#f4f1ea", trousers: "#3a3a48" }),
    ],
    [],
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const pz = playerWorldPosition.z;
    const t = state.clock.elapsedTime;
    const game = useArcadeGame.getState();
    const threat = (x: number, z: number) => {
      for (const b of game.bullets) if (Math.abs(b.position.x - x) < 6 && Math.abs(b.position.z - z) < 6) return b.position.z;
      for (const g of game.grenades) if (g.exploding && Math.hypot(g.position.x - x, g.position.z - z) < 10) return g.position.z;
      return null;
    };
    walkers.forEach((w, i) => {
      w.t -= dt;
      let v = 0;
      const tz = w.state === "flee" ? null : threat(w.x, w.z);
      if (tz !== null) {
        w.state = "flee";
        w.t = 2.6;
        w.dir = w.z >= tz ? 1 : -1;
      }
      if (w.state === "walk") {
        v = w.dir * w.speed;
        if (w.t <= 0) {
          w.state = "pause";
          w.t = 1.5 + Math.random() * 2;
        }
      } else if (w.state === "flee") {
        v = w.dir * 4.5;
        if (w.t <= 0) {
          w.state = "walk";
          w.t = 6 + Math.random() * 5;
        }
      } else if (w.t <= 0) {
        w.state = "walk";
        w.t = 5 + Math.random() * 6;
      }
      // La pareja va junta: el segundo sigue al primero
      if (i % 2 === 1) {
        const lead = walkers[i - 1];
        w.dir = lead.dir;
        w.state = lead.state;
        // Si uno se retrasa (un empujón, un rodeo), aprieta el paso hasta volver a su lado
        const gap = lead.z + 0.25 - w.z, top = lead.state === "flee" ? 5.6 : 1.9;
        v = Math.abs(gap) < 0.06 && lead.state === "pause" ? 0 : Math.max(-top, Math.min(top, (lead.state === "pause" ? 0 : lead.dir * (lead.state === "flee" ? 4.5 : lead.speed)) + gap * 2.5));
        if (hitOf(lead)) v = 0; // empujan a uno y se paran los dos
      }
      const target = w.state === "walk" || w.state === "flee" ? 1 : 0;
      w.blend += (target - w.blend) * Math.min(1, dt * 6);
      // Las parejas van de lado: cada uno conserva su sitio
      const nx = walkX(w.baseX, w.z);
      const lane = nx === w.baseX ? nx : Math.sign(w.baseX) * (i % 2 === (w.baseX > 0 ? 1 : 0) ? 16.2 : 15.45);
      if (i % 2 === 0 && hitOf(walkers[i + 1])) v = 0;
      const dir = w.dir;
      if (stepLane(w, lane, v, dt) && w.state !== "flee") {
        w.state = "pause";
        w.t = Math.max(w.t, 0.2);
      }
      if (i % 2 === 1) w.dir = dir; // media vuelta solo la decide el que guía
      if (i % 2 === 0 && (w.z < pz - 16 || w.z > pz + 64)) {
        const jump = w.z < pz ? 80 : -80, mate = walkers[i + 1];
        placeLane(w, w.z + jump);
        placeLane(mate, w.z + 0.25);
      }
      const g = holders.current[i];
      if (g) {
        g.position.set(w.x, 0, w.z);
        g.rotation.y = w.yaw ?? 0;
      }
      poseRig(rigs[i], w, t);
      // Ella se recoge la falda con una mano al andar
      if (w.flamenca && w.state !== "flee" && !hitOf(w)) {
        rigs[i].armL!.rotation.x = -0.3;
        rigs[i].armL!.rotation.z = 0.35;
      }
    });

    // Casetas y grupos: se recolocan por delante cada PERIOD metros
    const place = (z0: number) => {
      let z = Math.floor((pz - z0 + 20) / PERIOD) * PERIOD + z0;
      if (z < pz - 20) z += PERIOD;
      return z;
    };
    casetas.forEach((c, k) => {
      const z = place(c.z0);
      solids.set(k * 3, c.side * 19.4, z);
      solids.set(k * 3 + 1, c.side * 16.9, z);
      solids.set(k * 3 + 2, c.side * 17.6, z + 2.6);
      casetaRefs.current[k]?.position.set(c.side * 19.4, 0, z);
      const pr = pairRefs.current[k];
      if (pr) {
        pr.position.set(c.side * 16.9, 0, z);
        pr.rotation.y = t * 0.6 + k;
      }
      for (let j = 0; j < 2; j++) poseDance(danceRigs[k * 2 + j], t, k * 2 + j * 1.3, dancers[k * 2 + j].flamenca);
      for (let j = 0; j < 3; j++) {
        const r = toastRigs[k * 3 + j];
        poseRig(r, toasters[k * 3 + j], t);
        poseToast(r, t, k * 3 + j * 1.9);
      }
    });
    vendors.forEach((v, k) => {
      vendorRefs.current[k]?.position.set(v.side * 14.6, 0, place(v.z0));
      solids.set(6 + k, v.side * 14.6, place(v.z0));
    });
  });

  return (
    <>
      {walkers.map((w, i) => (
        <group key={i} ref={(el) => (holders.current[i] = el)}>
          <PersonFigure p={w} rig={rigs[i]} extra={w.flamenca ? flamencaExtras(w) : caballeroExtras(w)} />
        </group>
      ))}
      {casetas.map((c, k) => (
        <group key={k}>
          <group ref={(el) => (casetaRefs.current[k] = el)} rotation={[0, c.side > 0 ? 0 : Math.PI, 0]}>
            <Caseta stripe={c.stripe} />
          </group>
          {/* Pareja bailando sevillanas, frente a frente y girando */}
          <group ref={(el) => (pairRefs.current[k] = el)}>
            {[0, 1].map((j) => {
              const d = dancers[k * 2 + j];
              return (
                <group key={j} position={[0, 0, j ? 0.6 : -0.6]} rotation={[0, j ? Math.PI : 0, 0]}>
                  <PersonFigure p={d} rig={danceRigs[k * 2 + j]} extra={d.flamenca ? flamencaExtras(d) : caballeroExtras(d)} />
                </group>
              );
            })}
          </group>
          {/* Corrillo brindando junto a la puerta */}
          <CasetaGroup side={c.side} z0={c.z0} k={k} toasters={toasters} rigs={toastRigs} />
        </group>
      ))}
      {vendors.map((v, k) => (
        <group key={k} ref={(el) => (vendorRefs.current[k] = el)}>
          <group rotation={[0, v.side > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
            {v.kind === "algodon" && (
              <>
                <CottonCandyCart />
                <group position={[0, 0, -0.95]}>
                  <Seller p={sellerP[0]} pose={(r, t) => {
                    r.armR!.rotation.x = -1.0 + Math.sin(t * 6) * 0.15;
                    r.foreR!.rotation.x = -0.8;
                  }} />
                </group>
              </>
            )}
            {v.kind === "globos" && <BalloonSeller />}
            {v.kind === "bunuelos" && (
              <>
                <BunueloStall />
                <group position={[0.75, 0, 0.3]} rotation={[0, -Math.PI / 2, 0]}>
                  <Seller p={sellerP[1]} pose={(r, t) => {
                    r.armR!.rotation.x = -1.1 + Math.sin(t * 4) * 0.25;
                    r.foreR!.rotation.x = -0.6;
                    r.armL!.rotation.x = -0.9;
                  }} />
                </group>
              </>
            )}
          </group>
        </group>
      ))}
    </>
  );
}

function CasetaGroup({ side, z0, k, toasters, rigs }: { side: -1 | 1; z0: number; k: number; toasters: Feriante[]; rigs: Rig[] }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const pz = playerWorldPosition.z;
    let z = Math.floor((pz - z0 + 20) / PERIOD) * PERIOD + z0;
    if (z < pz - 20) z += PERIOD;
    ref.current?.position.set(side * 17.6, 0, z + 2.6);
  });
  return (
    <group ref={ref}>
      {[0, 1, 2].map((j) => {
        const a = (j / 3) * Math.PI * 2;
        const p = toasters[k * 3 + j];
        return (
          <group key={j} position={[Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55]} rotation={[0, -a - Math.PI / 2, 0]}>
            <PersonFigure
              p={p}
              rig={rigs[k * 3 + j]}
              extra={{
                ...(p.flamenca ? flamencaExtras(p) : caballeroExtras(p)),
                handR: <mesh geometry={G.glass} material={glassMat} position={[0, 0.02, 0.05]} />,
              }}
            />
          </group>
        );
      })}
    </group>
  );
}
