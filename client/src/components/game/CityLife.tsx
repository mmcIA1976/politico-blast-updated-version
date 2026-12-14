import { MiniPerson, MINI_CHARS, type MiniChar, type MiniHandle } from "./MiniPeople";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { toonRamp } from "./comic";
import { cityTheme, monumentZone } from "./cityThemes";

// Vida en las calles de Santiago: peregrinos que caminan por las aceras, palomas que
// picotean (y salen volando si te acercas) y el orballo, la lluvia fina gallega.
export const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const mats = new Map<string, THREE.MeshToonMaterial>();
export const m = (c: string) => {
  if (!mats.has(c)) mats.set(c, new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp }));
  return mats.get(c)!;
};
export const G = {
  body: new THREE.CapsuleGeometry(0.24, 0.45, 4, 10),
  leg: new THREE.CapsuleGeometry(0.09, 0.4, 3, 6).translate(0, -0.25, 0),
  head: new THREE.SphereGeometry(0.2, 12, 10),
  pack: new THREE.BoxGeometry(0.42, 0.5, 0.26),
  brim: new THREE.CylinderGeometry(0.32, 0.32, 0.04, 14),
  crown: new THREE.CylinderGeometry(0.16, 0.19, 0.16, 12),
  staff: new THREE.CylinderGeometry(0.03, 0.03, 1.7, 6),
  gourd: new THREE.SphereGeometry(0.08, 8, 6),
  shell: new THREE.CircleGeometry(0.12, 10, 0, Math.PI),
  pigeon: new THREE.SphereGeometry(1, 10, 8),
};

export const JACKETS = ["#e8392f", "#2d5c9e", "#3cb371", "#ffb020", "#7a2fb8", "#ff7ad9", "#2a9d8f"];
export const SKINS = ["#f1c7a5", "#e0a77a", "#c68b5e", "#8d5a3b"];

export function Part({ geo, color, at, rot, scale = 1, line = 1.15 }: { geo: THREE.BufferGeometry; color: string; at: [number, number, number]; rot?: [number, number, number]; scale?: number | [number, number, number]; line?: number }) {
  const s: [number, number, number] = typeof scale === "number" ? [scale, scale, scale] : scale;
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={m(color)} scale={s} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={s.map((v) => v * line) as [number, number, number]} />}
    </group>
  );
}

type Walker = { x: number; z: number; dir: 1 | -1; speed: number; jacket: string; skin: string; hat: boolean; phase: number };
type MiniWalker = {
  x: number; z: number; dir: 1 | -1; speed: number; char: MiniChar; kind: "pilgrim" | "umbrella" | "plain"; umbrella: string;
  state: "walk" | "pause" | "cheer" | "flee"; t: number; cheered: boolean;
};
const UMBRELLAS = ["#2d5c9e", "#c4362f", "#2f7a55", "#3a3a48", "#ffd34d"];
const UMB = {
  pole: new THREE.CylinderGeometry(0.008, 0.008, 0.66, 6),
  canopy: new THREE.ConeGeometry(0.3, 0.12, 10, 1, true),
};


const RAIN = 520;
const SPLASHES = 70;

export function CityLife() {
  const level = useArcadeGame((s) => s.level);
  const theme = cityTheme(level);
  if (theme?.life === "barcelona") return <BarcelonaLife />;
  if (theme?.life === "sevilla") return <SevillaLife />;
  if (!theme?.camino) return null;
  return <SantiagoLife />;
}

// ---------- Barcelona: turistas, ciclistas, estatua humana y gaviotas ----------
const TSHIRTS = ["#ff6a8a", "#ffd34d", "#4fc3f7", "#ffffff", "#7ed957", "#ff8a1a", "#c06ad8"];
const BG = {
  cam: new THREE.BoxGeometry(0.22, 0.15, 0.12),
  lens: new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10).rotateX(Math.PI / 2),
  map: new THREE.BoxGeometry(0.5, 0.36, 0.02),
  cap: new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  visor: new THREE.BoxGeometry(0.28, 0.03, 0.2),
  wheel: new THREE.TorusGeometry(0.33, 0.05, 6, 18).rotateY(Math.PI / 2),
  bar: new THREE.BoxGeometry(0.06, 0.06, 1),
  box: new THREE.BoxGeometry(1, 1, 1),
  wing: new THREE.BoxGeometry(0.9, 0.04, 0.26).translate(0.45, 0, 0),
};

type Tourist = Walker & { gear: "camera" | "map"; cap: string };

function TouristFig({ w, refs, i }: { w: Tourist; refs: React.MutableRefObject<(THREE.Group | null)[][]>; i: number }) {
  return (
    <group ref={(el) => ((refs.current[i] ??= [])[0] = el)} rotation={[0, w.dir > 0 ? 0 : Math.PI, 0]}>
      <group ref={(el) => ((refs.current[i] ??= [])[1] = el)} position={[-0.11, 0.62, 0]}>
        <Part geo={G.leg} color={w.skin} at={[0, 0, 0]} />
      </group>
      <group ref={(el) => ((refs.current[i] ??= [])[2] = el)} position={[0.11, 0.62, 0]}>
        <Part geo={G.leg} color={w.skin} at={[0, 0, 0]} />
      </group>
      {/* Bermudas y camiseta */}
      <Part geo={BG.box} color="#3d6fa8" at={[0, 0.68, 0]} scale={[0.46, 0.22, 0.3]} line={1.08} />
      <Part geo={G.body} color={w.jacket} at={[0, 1.02, 0]} />
      <Part geo={G.head} color={w.skin} at={[0, 1.55, 0.02]} />
      <mesh geometry={BG.cap} material={m(w.cap)} position={[0, 1.6, 0.02]} />
      <mesh geometry={BG.visor} material={m(w.cap)} position={[0, 1.61, 0.2]} />
      {w.gear === "camera" ? (
        <group position={[0, 1.12, 0.26]}>
          <mesh geometry={BG.cam} material={m("#1e1b22")} />
          <mesh geometry={BG.lens} material={m("#4a4e63")} position={[0, 0, 0.1]} />
        </group>
      ) : (
        <group position={[0, 1.15, 0.34]} rotation={[-0.5, 0, 0]}>
          <mesh geometry={BG.map} material={m("#f4f1e6")} />
          <mesh geometry={BG.map} material={m("#7ed0f0")} scale={[0.45, 0.6, 1.2]} position={[0.08, 0.02, 0.005]} />
        </group>
      )}
    </group>
  );
}

function Cyclist({ color }: { color: string }) {
  return (
    <group>
      <group position={[0, 0.38, -0.5]}>
        <mesh geometry={BG.wheel} material={m("#1e1b22")} />
      </group>
      <group position={[0, 0.38, 0.55]}>
        <mesh geometry={BG.wheel} material={m("#1e1b22")} />
      </group>
      <Part geo={BG.bar} color="#e8392f" at={[0, 0.62, 0.02]} rot={[0.3, 0, 0]} scale={[1, 1, 1.05]} line={1.3} />
      <Part geo={BG.bar} color="#f4f1e6" at={[0, 0.92, 0.45]} rot={[0, 0, Math.PI / 2]} scale={[1, 1, 0.55]} line={1.3} />
      <Part geo={G.body} color={color} at={[0, 1.25, 0.05]} rot={[0.5, 0, 0]} scale={0.9} />
      <Part geo={G.leg} color="#2c2c38" at={[-0.12, 0.9, -0.05]} rot={[0.9, 0, 0]} scale={0.9} />
      <Part geo={G.leg} color="#2c2c38" at={[0.12, 0.9, -0.05]} rot={[-0.2, 0, 0]} scale={0.9} />
      <Part geo={G.head} color={SKINS[1]} at={[0, 1.72, 0.32]} />
      <mesh geometry={BG.cap} material={m("#ffd34d")} position={[0, 1.78, 0.32]} scale={1.15} />
    </group>
  );
}

function BarcelonaLife() {
  const tourists = useMemo<Tourist[]>(() => {
    const out: Tourist[] = [];
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      out.push({
        x: side * (15.4 + (i % 3) * 0.9),
        z: i * 7,
        dir: i % 3 === 0 ? -1 : 1,
        speed: 0.9 + (i % 4) * 0.2,
        jacket: TSHIRTS[i % TSHIRTS.length],
        skin: SKINS[(i + 1) % SKINS.length],
        hat: false,
        phase: i * 1.3,
        gear: i % 2 ? "camera" : "map",
        cap: ["#e8392f", "#2d5c9e", "#ffffff", "#ffd34d"][i % 4],
      });
    }
    return out;
  }, []);
  const parts = useRef<(THREE.Group | null)[][]>([]);
  const holders = useRef<(THREE.Group | null)[]>([]);

  // Ciclistas por el carril bici pintado de verde, cada uno en su sentido
  const bikes = useMemo(() => [0, 1, 2, 3].map((i) => ({ x: i % 2 ? 9.6 : -9.6, z: i * 18, dir: i % 2 ? -1 : 1, speed: 4.5 + i * 0.4, color: TSHIRTS[(i * 2) % TSHIRTS.length] })), []);
  const bikeRefs = useRef<(THREE.Group | null)[]>([]);

  // Estatua humana dorada: saluda con una reverencia cuando pasas cerca
  const statue = useRef({ x: 17.2, z: 40 });
  const statueRef = useRef<THREE.Group>(null);
  const statueBody = useRef<THREE.Group>(null);

  // Gaviotas planeando sobre la calle
  const gulls = useMemo(() => [0, 1, 2, 3, 4].map((i) => ({ cx: (i % 2 ? 1 : -1) * (4 + i * 2), cz: 10 + i * 9, r: 5 + i, y: 10 + (i % 3), sp: 0.35 + i * 0.07, ph: i * 1.9 })), []);
  const gullRefs = useRef<(THREE.Group | null)[]>([]);
  const wingRefs = useRef<(THREE.Group | null)[][]>([]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const pz = playerWorldPosition.z;
    const t = state.clock.elapsedTime;

    tourists.forEach((w, i) => {
      w.z += w.dir * w.speed * dt;
      if (w.z < pz - 16) w.z += 70;
      if (w.z > pz + 54) w.z -= 70;
      const g = holders.current[i];
      if (g) g.position.set(w.x, 0, w.z);
      const p = parts.current[i];
      if (p) {
        const sw = Math.sin(t * w.speed * 5 + w.phase) * 0.5;
        if (p[1]) p[1].rotation.x = sw;
        if (p[2]) p[2].rotation.x = -sw;
        if (p[0]) p[0].position.y = Math.abs(Math.sin(t * w.speed * 5 + w.phase)) * 0.05;
      }
    });

    bikes.forEach((c, i) => {
      c.z += c.dir * c.speed * dt;
      if (c.z < pz - 18) c.z += 76;
      if (c.z > pz + 58) c.z -= 76;
      const g = bikeRefs.current[i];
      if (g) {
        g.position.set(c.x, 0, c.z);
        g.rotation.set(0, c.dir > 0 ? 0 : Math.PI, Math.sin(t * 3 + i) * 0.04);
      }
    });

    const st = statue.current;
    if (st.z < pz - 16) st.z += 75;
    if (statueRef.current) statueRef.current.position.set(st.x, 0, st.z);
    if (statueBody.current) {
      const near = Math.hypot(playerWorldPosition.x - st.x, pz - st.z) < 6;
      const target = near ? 0.6 : 0;
      statueBody.current.rotation.x += (target - statueBody.current.rotation.x) * Math.min(1, dt * 4);
    }

    gulls.forEach((g, i) => {
      const a = t * g.sp + g.ph;
      const gr = gullRefs.current[i];
      if (gr) {
        gr.position.set(g.cx + Math.cos(a) * g.r, g.y + Math.sin(a * 2) * 0.6, pz + g.cz + Math.sin(a) * g.r);
        gr.rotation.set(0, -a, Math.cos(a) * 0.3);
      }
      const flap = Math.sin(t * 9 + g.ph) > 0.2 ? Math.sin(t * 18 + g.ph) * 0.6 : 0.12;
      (wingRefs.current[i] || []).forEach((w, k) => w && (w.rotation.z = k ? -flap : flap));
    });
  });

  return (
    <>
      {tourists.map((w, i) => (
        <group key={i} ref={(el) => (holders.current[i] = el)}>
          <TouristFig w={w} refs={parts} i={i} />
        </group>
      ))}
      {bikes.map((c, i) => (
        <group key={i} ref={(el) => (bikeRefs.current[i] = el)}>
          <Cyclist color={c.color} />
        </group>
      ))}
      <group ref={statueRef}>
        <Part geo={BG.box} color="#8a7f6a" at={[0, 0.4, 0]} scale={[1.1, 0.8, 1.1]} line={1.06} />
        <group position={[0, 0.8, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <group ref={statueBody}>
            <Part geo={G.leg} color="#d9b04a" at={[-0.11, 0.62, 0]} />
            <Part geo={G.leg} color="#d9b04a" at={[0.11, 0.62, 0]} />
            <Part geo={G.body} color="#e6bf55" at={[0, 1.02, 0]} />
            <Part geo={G.head} color="#e6bf55" at={[0, 1.55, 0.02]} />
            <Part geo={G.brim} color="#d9b04a" at={[0, 1.7, 0.02]} line={1.08} />
            <Part geo={G.crown} color="#d9b04a" at={[0, 1.82, 0.02]} />
          </group>
        </group>
        {/* Sombrero en el suelo con monedas */}
        <Part geo={G.brim} color="#3a3a48" at={[-0.9, 0.03, 0.6]} line={1.08} />
        <mesh geometry={G.gourd} material={m("#ffd34d")} position={[-0.9, 0.08, 0.6]} scale={[0.6, 0.25, 0.6]} />
      </group>
      {gulls.map((g, i) => (
        <group key={i} ref={(el) => (gullRefs.current[i] = el)}>
          <group rotation={[0, Math.PI / 2, 0]}>
            <Part geo={G.pigeon} color="#ffffff" at={[0, 0, 0]} scale={[0.18, 0.16, 0.45]} line={1.2} />
            <mesh geometry={G.pigeon} material={m("#ffc23a")} position={[0, -0.02, 0.47]} scale={[0.05, 0.04, 0.12]} />
            {[0, 1].map((k) => (
              <group key={k} ref={(el) => ((wingRefs.current[i] ??= [])[k] = el)} position={[k ? -0.12 : 0.12, 0.05, 0]} rotation={[0, k ? Math.PI : 0, 0]}>
                <mesh geometry={BG.wing} material={m("#c9ccd6")} />
                <mesh geometry={BG.wing} material={ink} scale={[1.05, 1.8, 1.2]} />
              </group>
            ))}
          </group>
        </group>
      ))}
    </>
  );
}

function SantiagoLife() {
  // Gente animada por las dos aceras: peregrinos con mochila y bordón, vecinos con paraguas
  // y paseantes. Se paran a veces, los peregrinos celebran al llegar a la catedral y todos
  // echan a correr si hay tiros o explosiones cerca.
  const walkers = useMemo<MiniWalker[]>(() => {
    const out: MiniWalker[] = [];
    for (let i = 0; i < 11; i++) {
      const side = i % 2 ? 1 : -1;
      out.push({
        x: side * (15.4 + (i % 3) * 1.0),
        z: i * 6.4,
        dir: i % 3 === 0 ? -1 : 1,
        speed: 1.15 + (i % 4) * 0.2,
        char: MINI_CHARS[(i * 5) % MINI_CHARS.length],
        kind: i % 3 === 1 ? "umbrella" : i % 3 === 2 ? "plain" : "pilgrim",
        umbrella: UMBRELLAS[i % UMBRELLAS.length],
        state: "walk",
        t: 2 + (i % 5) * 1.7,
        cheered: false,
      });
    }
    return out;
  }, []);
  const people = useRef<(MiniHandle | null)[]>([]);
  const cathedral = useMemo(() => monumentZone(1), []);

  // Bandadas de palomas
  const flocks = useMemo(() => [0, 1, 2].map((i) => ({ x: (i % 2 ? 1 : -1) * (15 + i), z: 12 + i * 18, flying: 0 })), []);
  const flockRefs = useRef<(THREE.Group | null)[]>([]);
  const birdRefs = useRef<(THREE.Group | null)[][]>([]);

  // Orballo: gotas finas alrededor de la cámara
  const rain = useRef<THREE.InstancedMesh>(null);
  const drops = useMemo(() => Array.from({ length: RAIN }, () => [Math.random() * 60 - 30, Math.random() * 16, Math.random() * 60 - 15]), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  // Salpicaduras donde caen las gotas
  const splash = useRef<THREE.InstancedMesh>(null);
  const splashes = useMemo(() => Array.from({ length: SPLASHES }, () => ({ x: 0, z: 0, age: 9 })), []);
  const nextSplash = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const pz = playerWorldPosition.z;
    const t = state.clock.elapsedTime;

    // ¿Tiros o explosiones cerca? (balas del jugador y de los enemigos, granadas estallando)
    const game = useArcadeGame.getState();
    const danger = (x: number, z: number) =>
      game.bullets.some((b) => Math.abs(b.position.x - x) < 6 && Math.abs(b.position.z - z) < 6) ||
      game.grenades.some((g) => g.exploding && Math.hypot(g.position.x - x, g.position.z - z) < 10);
    walkers.forEach((w, i) => {
      const h = people.current[i];
      w.t -= dt;
      if (w.state !== "flee" && danger(w.x, w.z)) {
        w.state = "flee";
        w.t = 2.6;
        h?.play("sprint", 0.12, 1.2);
      }
      if (w.state === "walk") {
        w.z += w.dir * w.speed * dt;
        // Los peregrinos que pasan junto a la catedral se paran a celebrar la llegada
        if (w.kind === "pilgrim" && !w.cheered && cathedral && Math.sign(w.x) === Math.sign(cathedral.x) && Math.abs(w.z - (cathedral.z - 9)) < 1.5) {
          w.cheered = true;
          w.state = "cheer";
          w.t = 2.4;
          h?.play("emote-yes", 0.2);
        } else if (w.t <= 0) {
          // De vez en cuando se paran un rato (a mirar un escaparate, el móvil...)
          w.state = "pause";
          w.t = 1.5 + Math.random() * 2.5;
          h?.play("idle", 0.3);
        }
      } else if (w.t <= 0) {
        w.state = "walk";
        w.t = 5 + Math.random() * 8;
        h?.play("walk", 0.3, w.speed / 1.2);
      } else if (w.state === "flee") {
        w.z += w.dir * 4.6 * dt;
      }
      if (w.z < pz - 16) {
        w.z += 70;
        w.cheered = false;
      }
      if (w.z > pz + 54) w.z -= 70;
      if (h) {
        h.root.position.set(w.x, 0, w.z);
        h.root.rotation.y = w.dir > 0 ? 0 : Math.PI;
      }
    });

    flocks.forEach((f, i) => {
      if (f.z < pz - 16) {
        f.z += 70;
        f.flying = 0;
      }
      const near = Math.hypot(playerWorldPosition.x - f.x, pz - f.z) < 5;
      if (near && f.flying === 0) f.flying = 0.001;
      if (f.flying > 0) f.flying += dt;
      const g = flockRefs.current[i];
      if (g) {
        g.position.set(f.x, f.flying > 0 ? f.flying * f.flying * 6 : 0, f.z + f.flying * 4);
        g.visible = f.flying < 2.5;
      }
      (birdRefs.current[i] || []).forEach((b, k) => {
        if (!b) return;
        if (f.flying > 0) b.rotation.x = Math.sin(t * 30 + k) * 0.4;
        else b.rotation.x = Math.max(0, Math.sin(t * 6 + k * 2)) * 0.7; // picotean
      });
    });

    const r = rain.current;
    if (r) {
      const cx = playerWorldPosition.x;
      dummy.rotation.set(0.12, 0, 0.18); // el viento inclina el orballo
      drops.forEach((d, i) => {
        d[1] -= dt * 16;
        d[0] -= dt * 2.6;
        d[2] -= dt * 1.8;
        if (d[1] < 0) {
          // Al tocar el suelo deja una salpicadura (solo las que caen cerca de la cámara)
          if (Math.abs(d[2] - 6) < 22 && i % 4 === 0) {
            const sp = splashes[nextSplash.current++ % SPLASHES];
            sp.x = cx + d[0];
            sp.z = pz + d[2];
            sp.age = 0;
          }
          d[1] += 16;
          d[0] = Math.random() * 60 - 26;
          d[2] = Math.random() * 60 - 13;
        }
        dummy.position.set(cx + d[0], d[1], pz + d[2]);
        dummy.updateMatrix();
        r.setMatrixAt(i, dummy.matrix);
      });
      r.instanceMatrix.needsUpdate = true;
      dummy.rotation.set(0, 0, 0);
    }
    const sp = splash.current;
    if (sp) {
      splashes.forEach((s, i) => {
        s.age += dt;
        const u = s.age / 0.28;
        dummy.position.set(s.x, 0.04, s.z);
        dummy.scale.set(u < 1 ? 0.05 + u * 0.32 : 0.0001, u < 1 ? 0.6 * (1 - u) + 0.1 : 0.0001, u < 1 ? 0.05 + u * 0.32 : 0.0001);
        dummy.updateMatrix();
        sp.setMatrixAt(i, dummy.matrix);
      });
      sp.instanceMatrix.needsUpdate = true;
      dummy.scale.set(1, 1, 1);
    }
  });

  return (
    <>
      {walkers.map((w, i) => (
        <MiniPerson
          key={i}
          ref={(el) => (people.current[i] = el)}
          char={w.char}
          anim="walk"
          torso={
            w.kind === "pilgrim" ? (
              // Mochila con la concha del Camino (medidas en unidades del modelo: 1 ≈ 2,1 m)
              <group position={[0, 0.07, -0.1]} scale={0.45}>
                <Part geo={G.pack} color="#6b4430" at={[0, 0, 0]} line={1.12} />
                <mesh geometry={G.shell} material={m("#ffd34d")} position={[0, 0.05, -0.14]} rotation={[0, Math.PI, 0]} />
              </group>
            ) : w.kind === "umbrella" ? (
              // Paraguas abierto sobre la cabeza por el orballo
              <group position={[0.06, 0.02, 0.06]}>
                <mesh geometry={UMB.pole} material={m("#2a2a33")} position={[0, 0.33, 0]} />
                <Part geo={UMB.canopy} color={w.umbrella} at={[-0.04, 0.66, -0.04]} line={1.06} />
              </group>
            ) : undefined
          }
          rightArm={
            w.kind === "pilgrim" ? (
              // Bordón con calabaza en la mano
              <group position={[0.02, 0.04, 0.04]} rotation={[0, 0, -0.7]} scale={0.4}>
                <Part geo={G.staff} color="#8f6538" at={[0, 0, 0]} line={1.3} />
                <Part geo={G.gourd} color="#e2b56a" at={[0.07, 0.55, 0]} />
              </group>
            ) : undefined
          }
        />
      ))}
      {flocks.map((f, i) => (
        <group key={i} ref={(el) => (flockRefs.current[i] = el)}>
          {[0, 1, 2, 3, 4].map((k) => (
            <group key={k} position={[Math.cos(k * 1.7) * 0.9, 0, Math.sin(k * 2.3) * 0.9]} rotation={[0, k * 1.3, 0]}>
              <group ref={(el) => ((birdRefs.current[i] ??= [])[k] = el)} position={[0, 0.18, 0]}>
                <Part geo={G.pigeon} color="#8c8f9e" at={[0, 0, 0]} scale={[0.14, 0.12, 0.2]} line={1.2} />
                <Part geo={G.pigeon} color="#6b7a8c" at={[0, 0.1, 0.16]} scale={0.08} line={1.2} />
              </group>
            </group>
          ))}
        </group>
      ))}
      <instancedMesh ref={rain} args={[undefined as any, undefined as any, RAIN]} frustumCulled={false}>
        <boxGeometry args={[0.02, 0.7, 0.02]} />
        <meshBasicMaterial color="#dce8f4" transparent opacity={0.26} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={splash} args={[undefined as any, undefined as any, SPLASHES]} frustumCulled={false}>
        <cylinderGeometry args={[1, 0.6, 1, 8, 1, true]} />
        <meshBasicMaterial color="#e6f0fa" transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
      </instancedMesh>
    </>
  );
}


// ---------- Sevilla: paseantes, una vendedora de claveles y un guitarrista flamenco ----------
const SG = {
  dress: new THREE.ConeGeometry(0.42, 1.1, 14),
  basket: new THREE.CylinderGeometry(0.3, 0.22, 0.25, 12),
  guitarBody: new THREE.SphereGeometry(1, 14, 10),
  neck: new THREE.BoxGeometry(0.07, 0.06, 0.75),
  chair: new THREE.BoxGeometry(0.5, 0.08, 0.5),
  fan: new THREE.CircleGeometry(0.22, 12, 0, Math.PI),
};

function SevillaLife() {
  const walkers = useMemo<Tourist[]>(() => {
    const out: Tourist[] = [];
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1;
      out.push({
        x: side * (15.4 + (i % 3) * 0.9),
        z: i * 7.5,
        dir: i % 3 === 0 ? -1 : 1,
        speed: 0.8 + (i % 4) * 0.2,
        jacket: ["#ffffff", "#f2c14e", "#e8392f", "#3a8a5a", "#ff7ad9", "#2d5c9e"][i % 6],
        skin: SKINS[i % SKINS.length],
        hat: false,
        phase: i * 1.3,
        gear: i % 2 ? "camera" : "map",
        cap: ["#f4f1e6", "#e9b949", "#ffffff"][i % 3],
      });
    }
    return out;
  }, []);
  const parts = useRef<(THREE.Group | null)[][]>([]);
  const holders = useRef<(THREE.Group | null)[]>([]);
  const seller = useRef({ x: 17.0, z: 30 });
  const sellerRef = useRef<THREE.Group>(null);
  const sellerArm = useRef<THREE.Group>(null);
  const guitar = useRef({ x: -17.0, z: 60 });
  const guitarRef = useRef<THREE.Group>(null);
  const strum = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const pz = playerWorldPosition.z;
    const t = state.clock.elapsedTime;
    walkers.forEach((w, i) => {
      w.z += w.dir * w.speed * dt;
      if (w.z < pz - 16) w.z += 70;
      if (w.z > pz + 54) w.z -= 70;
      const g = holders.current[i];
      if (g) g.position.set(w.x, 0, w.z);
      const p = parts.current[i];
      if (p) {
        const sw = Math.sin(t * w.speed * 5 + w.phase) * 0.5;
        if (p[1]) p[1].rotation.x = sw;
        if (p[2]) p[2].rotation.x = -sw;
      }
    });
    for (const [st, ref] of [[seller.current, sellerRef], [guitar.current, guitarRef]] as const) {
      if (st.z < pz - 16) st.z += 80;
      ref.current?.position.set(st.x, 0, st.z);
    }
    // La vendedora ofrece un clavel cuando pasas cerca; el guitarrista rasguea sin parar
    if (sellerArm.current) {
      const near = Math.hypot(playerWorldPosition.x - seller.current.x, pz - seller.current.z) < 7;
      sellerArm.current.rotation.x += ((near ? -1.4 : -0.3) - sellerArm.current.rotation.x) * Math.min(1, dt * 5);
    }
    if (strum.current) strum.current.rotation.x = -0.6 + Math.sin(t * 14) * 0.25;
  });

  return (
    <>
      {walkers.map((w, i) => (
        <group key={i} ref={(el) => (holders.current[i] = el)}>
          <TouristFig w={w} refs={parts} i={i} />
        </group>
      ))}
      {/* Vendedora de claveles, mirando a la calle */}
      <group ref={sellerRef}>
        <group rotation={[0, -Math.PI / 2, 0]}>
          <Part geo={SG.dress} color="#2d5c9e" at={[0, 0.55, 0]} />
          <Part geo={G.body} color="#2d5c9e" at={[0, 1.15, 0]} scale={[0.85, 0.7, 0.85]} />
          <Part geo={G.head} color={SKINS[1]} at={[0, 1.6, 0.02]} />
          <Part geo={G.head} color="#1e1b22" at={[0, 1.68, -0.05]} scale={[1.05, 0.8, 1.05]} />
          <Part geo={G.pigeon} color="#e8392f" at={[0.12, 1.82, 0.05]} scale={0.07} line={0} />
          <group position={[-0.3, 1.0, 0.15]}>
            <Part geo={SG.basket} color="#c8955a" at={[0, 0, 0]} />
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <Part key={k} geo={G.pigeon} color={k % 2 ? "#e8392f" : "#ffffff"} at={[Math.cos(k) * 0.18, 0.16, Math.sin(k) * 0.18]} scale={0.08} line={0} />
            ))}
          </group>
          <group ref={sellerArm} position={[0.28, 1.3, 0]}>
            <Part geo={G.leg} color="#2d5c9e" at={[0, 0, 0]} scale={0.8} />
            <Part geo={G.pigeon} color="#e8392f" at={[0, -0.55, 0.05]} scale={0.09} line={0} />
          </group>
        </group>
      </group>
      {/* Guitarrista flamenco sentado en su silla, junto a la fachada */}
      <group ref={guitarRef}>
        <group rotation={[0, Math.PI / 2, 0]}>
          <Part geo={SG.chair} color="#c8955a" at={[0, 0.5, 0]} />
          {[-0.2, 0.2].map((x) => [-0.2, 0.2].map((z) => <Part key={`${x}${z}`} geo={G.staff} color="#8f6538" at={[x, 0.25, z]} scale={[1, 0.3, 1]} line={0} />))}
          <Part geo={G.leg} color="#1e1b22" at={[-0.11, 0.62, 0.22]} rot={[Math.PI / 2, 0, 0]} />
          <Part geo={G.leg} color="#1e1b22" at={[0.11, 0.62, 0.22]} rot={[Math.PI / 2, 0, 0]} />
          <Part geo={G.body} color="#ffffff" at={[0, 1.02, -0.05]} />
          <Part geo={G.head} color={SKINS[2]} at={[0, 1.52, -0.03]} />
          <Part geo={G.head} color="#1e1b22" at={[0, 1.6, -0.08]} scale={[1.02, 0.7, 1.02]} />
          {/* Guitarra */}
          <group position={[0.05, 1.0, 0.3]} rotation={[0, 0, -0.5]}>
            <Part geo={SG.guitarBody} color="#c8752a" at={[0, 0, 0]} scale={[0.26, 0.34, 0.1]} />
            <mesh geometry={SG.guitarBody} material={m("#1e1b22")} position={[0, 0.05, 0.08]} scale={0.07} />
            <Part geo={SG.neck} color="#5a3a22" at={[0.42, 0, 0]} rot={[0, Math.PI / 2, 0]} />
          </group>
          <group ref={strum} position={[0.25, 1.25, 0.15]}>
            <Part geo={G.leg} color="#ffffff" at={[0, 0, 0]} scale={0.75} />
          </group>
        </group>
      </group>
    </>
  );
}
