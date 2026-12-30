import { reveal } from "./reveal";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { Builder, GEO, inkMat, prep, type V3 } from "./toonBuild";
import { toonRamp } from "./comic";
import { monumentZone } from "./cityThemes";
import { NO_REFLECT } from "./noReflect";
import { umbrellaSpots } from "./Terraces";

// Palomas de ciudad. En el suelo andan con su cabeceo, picotean y miran alrededor; si te acercas
// o hay tiros, levantan la cabeza, se agachan, saltan y salen en bandada batiendo las alas
// (rápido y amplio al despegar, más corto y con planeos cuando ya van lanzadas).
// Cada parte del cuerpo es una sola malla con copias: toda la bandada son pocas llamadas de dibujo.
const FLOCKS = 3;
const PER = 7;
const N = FLOCKS * PER;
const SIZE = 1.4;

const smooth = prep(new THREE.SphereGeometry(1, 14, 10));
// Pluma o ala: contorno en planta (x hacia fuera, z hacia delante) con un poco de grosor
const plate = (pts: [number, number][], side: 1 | -1, h = 0.014) => {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x * side, z)));
  return prep(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, h / 2, 0));
};
const L = 0.013;
const GREY = "#9fa8ba", PALE = "#c3cad6", SLATE = "#59627a", DARK = "#33384a", PINK = "#e5767c";

type Geo = { solid: THREE.BufferGeometry; ink: THREE.BufferGeometry };
const make = (fn: (b: Builder) => void): Geo => {
  const b = new Builder();
  b.kind = "none";
  fn(b);
  return b.merge();
};
const NECK: V3 = [0, 0.255, 0.115]; // giro de la cabeza
const SHOULDER: V3 = [0.055, 0.265, 0.055];
const WRIST = 0.25;
const TAIL: V3 = [0, 0.195, -0.2];

function wing(side: 1 | -1) {
  const inner = make((b) => {
    b.add(plate([[-0.03, 0.07], [0.12, 0.1], [WRIST, 0.115], [WRIST + 0.01, -0.12], [0.1, -0.145], [-0.02, -0.12]], side), PALE, [0, 0, 0], [1, 1, 1], [0, 0, 0], L);
    // Las dos franjas negras de la paloma bravía
    for (const [z, w] of [[-0.045, 0.024], [-0.095, 0.028]]) b.add(GEO.box, DARK, [side * 0.12, 0, z], [0.23, 0.022, w], [0, side * 0.07, 0], 0);
  });
  const outer = make((b) => {
    // Mano del ala: borde de ataque curvo y las plumas primarias abiertas en dedos
    b.add(plate([[-0.01, 0.115], [0.1, 0.1], [0.2, 0.045], [0.24, -0.03], [0.12, -0.12], [0, -0.12]], side), PALE, [0, 0, 0], [1, 1, 1], [0, 0, 0], L);
    [[0.335, 0.0], [0.33, -0.06], [0.295, -0.115], [0.24, -0.155], [0.17, -0.175]].forEach(([x, z], i) => {
      const a = Math.atan2(z + 0.03, x - 0.08);
      b.add(GEO.ball, i < 2 ? DARK : SLATE, [side * (x * 0.72), -0.002 * i, z * 0.72], [0.105, 0.007, 0.022], [0, side > 0 ? -a : Math.PI + a, 0], 0.008);
    });
  });
  return { inner, outer };
}
const parts = (() => {
  let c: Record<string, Geo> | null = null;
  return () => {
    if (c) return c;
    const R = wing(1), Lf = wing(-1);
    return (c = {
      body: make((b) => {
        b.add(smooth, GREY, [0, 0.2, -0.03], [0.108, 0.1, 0.2], [-0.2, 0, 0], L);
        b.add(smooth, "#94869b", [0, 0.215, 0.07], [0.1, 0.1, 0.115], [-0.3, 0, 0], 0); // pecho malva
        b.add(smooth, "#e6e9ef", [0, 0.2, -0.15], [0.07, 0.06, 0.08], [0, 0, 0], 0); // obispillo claro
      }),
      // Alas plegadas (solo en el suelo)
      folded: make((b) => {
        for (const s of [-1, 1]) {
          b.add(smooth, PALE, [s * 0.082, 0.222, -0.05], [0.042, 0.075, 0.18], [-0.12, s * 0.08, 0], L);
          for (const z of [-0.085, -0.135]) b.add(smooth, DARK, [s * 0.1, 0.225, z], [0.03, 0.07, 0.016], [-0.35, 0, 0], 0);
          b.add(smooth, DARK, [s * 0.045, 0.215, -0.235], [0.022, 0.024, 0.1], [0.1, s * 0.12, 0], 0.008);
        }
      }),
      head: make((b) => {
        // Cuello tornasolado, del verde al morado
        b.add(smooth, "#7d5a9e", [0, 0.0, -0.01], [0.075, 0.075, 0.075], [0, 0, 0], L);
        b.add(smooth, "#3f9a7c", [0, 0.05, 0.008], [0.058, 0.07, 0.058], [0, 0, 0], L);
        b.add(smooth, "#66718a", [0, 0.128, 0.03], [0.055, 0.053, 0.062], [0, 0, 0], L);
        b.add(GEO.cone, "#2f2a35", [0, 0.115, 0.108], [0.016, 0.055, 0.016], [Math.PI / 2 + 0.2, 0, 0], 0.007);
        b.add(GEO.ball, "#f4f1ea", [0, 0.128, 0.086], [0.018, 0.012, 0.014], [0, 0, 0], 0); // cera del pico
        for (const s of [-1, 1]) {
          b.add(GEO.ball, "#ff8a2a", [s * 0.046, 0.138, 0.046], [0.013, 0.016, 0.016], [0, 0, 0], 0);
          b.add(GEO.ball, "#140d12", [s * 0.055, 0.138, 0.048], [0.007, 0.009, 0.009], [0, 0, 0], 0);
        }
      }),
      legL: leg(-1),
      legR: leg(1),
      // Cola cerrada y cola en abanico (se cambia con la escala a lo ancho)
      tail: make((b) => {
        for (let i = -3; i <= 3; i++) {
          const a = i * 0.13;
          b.add(GEO.box, GREY, [Math.sin(a) * -0.09, -0.004 * Math.abs(i), -Math.cos(a) * 0.09], [0.04, 0.01, 0.19], [0, a, 0], 0.009);
          b.add(GEO.box, DARK, [Math.sin(a) * -0.165, -0.004 * Math.abs(i), -Math.cos(a) * 0.165], [0.041, 0.013, 0.042], [0, a, 0], 0);
        }
      }),
      innerL: Lf.inner, outerL: Lf.outer, innerR: R.inner, outerR: R.outer,
    });
  };
})();
function leg(s: number) {
  return make((b) => {
    b.add(GEO.cyl, PINK, [s * 0.042, -0.05, 0], [0.011, 0.1, 0.011], [0, 0, 0], 0.006);
    for (const a of [-0.5, 0, 0.5]) b.add(GEO.box, PINK, [s * 0.042 + Math.sin(a) * 0.026, -0.098, Math.cos(a) * 0.026], [0.012, 0.01, 0.055], [0, a, 0], 0.005);
  });
}
const HIP: V3 = [0, 0.112, 0.0];

const mat = reveal(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }));
mat.userData.grain = true;
const TINTS: V3[] = [[1, 1, 1], [0.74, 0.76, 0.8], [1, 1, 1], [1.18, 1.16, 1.12], [0.92, 0.94, 1], [1.12, 0.84, 0.72], [0.62, 0.64, 0.7]];

type Mode = "walk" | "peck" | "look" | "alert" | "crouch" | "fly" | "gone";
type Bird = {
  mode: Mode; t: number; dur: number; x: number; z: number; y: number; yaw: number; turn: number; stride: number; pecks: number;
  wait: number; vx: number; vy: number; vz: number; bank: number; pitch: number; ph: number; air: number; aimX: number; aimY: number; glide: number; seed: number;
};
type Flock = { x: number; z: number; scared: boolean; dir: number };
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function Pigeons({ people }: { people?: { x: number; z: number }[] }) {
  const zone = useMemo(() => monumentZone(1), []);
  // En z = 7,5 de cada decena: entre los árboles (5, 15…) y las farolas (0, 10…)
  const flocks = useMemo<Flock[]>(() => [0, 1, 2].map((i) => ({ x: (i % 2 ? 1 : -1) * 15.8, z: 17.5 + i * 20, scared: false, dir: 1 })), []);
  const birds = useMemo<Bird[]>(() => Array.from({ length: N }, () => ({ mode: "walk", t: 0, dur: 1, x: 0, z: 0, y: 0, yaw: 0, turn: 0, stride: 0, pecks: 0, wait: 0, vx: 0, vy: 0, vz: 0, bank: 0, pitch: 0, ph: 0, air: 0, aimX: 0, aimY: 0, glide: 0, seed: Math.random() })), []);
  const settle = (f: Flock, i: number) => {
    // Fuera de la escalinata de la catedral
    if (zone && Math.sign(f.x) === Math.sign(zone.x) && Math.abs(f.z - zone.z) < 14) f.x = -f.x;
    // Ni entre las mesas de una terraza
    if (umbrellaSpots.some((u) => Math.sign(u.x) === Math.sign(f.x) && Math.abs(u.z - f.z) < 4.5)) f.x = -f.x;
    f.scared = false;
    for (let k = 0; k < PER; k++) {
      const b = birds[i * PER + k];
      const a = (k / PER) * Math.PI * 2 + rand(-0.3, 0.3), d = k ? rand(0.9, 2) : 0.1;
      Object.assign(b, { mode: "look", t: 0, dur: rand(0.2, 1.5), x: f.x + Math.cos(a) * d, z: f.z + Math.sin(a) * d, y: 0, yaw: rand(-3, 3), air: 0, pitch: 0, bank: 0 });
    }
  };
  const started = useRef(false);

  const meshes = useMemo(() => {
    const out: Record<string, { solid: THREE.InstancedMesh; ink: THREE.InstancedMesh }> = {};
    for (const [k, g] of Object.entries(parts())) {
      const mk = (geo: THREE.BufferGeometry, material: THREE.Material, shadow: boolean) => {
        const im = new THREE.InstancedMesh(geo, material, N);
        im.frustumCulled = false;
        im.castShadow = shadow;
        im.layers.set(NO_REFLECT);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        return im;
      };
      const solid = mk(g.solid, mat, k !== "legL" && k !== "legR");
      const ink = mk(g.ink, inkMat, false);
      ink.instanceMatrix = solid.instanceMatrix;
      for (let i = 0; i < N; i++) solid.setColorAt(i, new THREE.Color(...(k === "head" || k.startsWith("leg") ? [1, 1, 1] as V3 : TINTS[i % TINTS.length])));
      out[k] = { solid, ink };
    }
    return out;
  }, []);
  useEffect(() => () => Object.values(meshes).forEach((m) => (m.solid.dispose(), m.ink.dispose())), [meshes]);

  const tmp = useMemo(() => ({ root: new THREE.Matrix4(), part: new THREE.Matrix4(), out: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, "YXZ"), p: new THREE.Vector3(), s: new THREE.Vector3(), zero: new THREE.Matrix4().makeScale(0, 0, 0), wrist: new THREE.Matrix4() }), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const px = playerWorldPosition.x, pz = playerWorldPosition.z;
    const game = useArcadeGame.getState();
    if (!started.current) {
      started.current = true;
      flocks.forEach(settle);
    }
    flocks.forEach((f, i) => {
      // Reaparecen más adelante, ya posadas y fuera de la vista
      if (f.z < pz - 16) {
        f.z += 90 + Math.floor(Math.random() * 3) * 5;
        f.x = (Math.random() < 0.5 ? -1 : 1) * rand(15.4, 16.2);
        settle(f, i);
      }
      if (f.scared) return;
      let from: { x: number; z: number } | null = Math.hypot(px - f.x, pz - f.z) < 8.5 ? { x: px, z: pz } : null;
      if (!from) for (const b of game.bullets) if (Math.abs(b.position.x - f.x) < 4 && Math.abs(b.position.z - f.z) < 4) { from = b.position; break; }
      if (!from) for (const g of game.grenades) if (g.exploding && Math.hypot(g.position.x - f.x, g.position.z - f.z) < 12) { from = g.position; break; }
      if (!from) return;
      f.scared = true;
      f.dir = f.z >= from.z - 1 ? 1 : -1;
      for (let k = 0; k < PER; k++) {
        const b = birds[i * PER + k];
        // La más cercana al susto arranca primero y las demás la siguen
        const d = Math.hypot(b.x - from.x, b.z - from.z) - Math.hypot(f.x - from.x, f.z - from.z);
        Object.assign(b, { mode: "alert", t: 0, dur: Math.max(0.05, 0.16 + d * 0.09 + Math.random() * 0.16), aimX: -Math.sign(f.x) * rand(0.1, 0.55), aimY: rand(8, 11.5) });
      }
    });

    birds.forEach((b, n) => {
      const f = flocks[Math.floor(n / PER)];
      b.t += dt;
      let headX = 0, headY = 0, headZ = 0, headYaw = 0, headTilt = 0; // cabeza
      let lift = 0, pitch = 0, stepL = 0, stepR = 0, legs = 1;
      let flying = false, inner = 0, outer = 0, sweep = 0, fan = 0.55;

      // Si pasa un peatón, se apartan a pasitos rápidos
      let hurry = 1;
      if (people && (b.mode === "walk" || b.mode === "peck" || b.mode === "look")) {
        for (const p of people) {
          const dx = b.x - p.x, dz = b.z - p.z;
          if (Math.abs(dx) < 1.1 && Math.abs(dz) < 1.4) {
            hurry = 3;
            Object.assign(b, { mode: "walk", t: 0, dur: 0.25, turn: Math.atan2(dx || 0.1, dz * 0.4) });
            break;
          }
        }
      }

      if (b.mode === "walk") {
        // Pasitos con cabeceo: la cabeza se queda clavada en el sitio y luego se adelanta de golpe
        b.yaw += Math.max(-2.2 * hurry * dt, Math.min(2.2 * hurry * dt, angle(b.turn - b.yaw)));
        const v = 0.41 * hurry;
        b.x += Math.sin(b.yaw) * v * dt;
        b.z += Math.cos(b.yaw) * v * dt;
        b.stride += dt * 3.1 * Math.sqrt(hurry);
        const u = b.stride % 1;
        headZ = u < 0.22 ? -0.03 + (u / 0.22) * 0.075 : 0.045 - ((u - 0.22) / 0.78) * 0.075;
        stepL = Math.sin(b.stride * Math.PI) * 0.55;
        stepR = -stepL;
        lift = Math.abs(Math.sin(b.stride * Math.PI)) * 0.006;
        if (b.t > b.dur) next(b, f);
      } else if (b.mode === "peck") {
        const u = (b.t / 0.42) % 1;
        const k = u < 0.35 ? u / 0.35 : u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5;
        const e = k * k * (3 - 2 * k);
        pitch = 0.62 * e;
        headX = 1.05 * e;
        headY = -0.03 * e;
        headZ = 0.03 * e;
        if (b.t > b.pecks * 0.42) next(b, f);
      } else if (b.mode === "look") {
        // Mira a un lado y a otro a golpes, como hacen ellas
        const s = Math.floor(b.t * 2.2 + b.seed * 9);
        headYaw = [0, 0.8, 0.8, -0.3, -0.95, 0, 0.45][s % 7];
        headTilt = [0, 0.2, 0, 0, -0.2, 0.15, 0][s % 7];
        if (b.t > b.dur) next(b, f);
      } else if (b.mode === "alert") {
        headY = 0.03;
        if (b.t > b.dur) Object.assign(b, { mode: "crouch", t: 0 });
      } else if (b.mode === "crouch") {
        const k = Math.min(1, b.t / 0.1);
        lift = -0.045 * k;
        pitch = -0.15 * k;
        const want = Math.atan2(b.aimX, f.dir);
        b.yaw += angle(want - b.yaw) * Math.min(1, dt * 14);
        if (b.t > 0.11) {
          Object.assign(b, { mode: "fly", t: 0, vx: Math.sin(b.yaw) * 1.6, vz: Math.cos(b.yaw) * 1.6, vy: 3.4, ph: 0, air: 0, glide: rand(1.6, 2.6) });
        }
      } else if (b.mode === "fly") {
        flying = true;
        b.air += dt;
        const go = Math.min(1, b.air / 1.3); // 0 despegue → 1 crucero
        // Rumbo: se abren sobre la calle y luego la bandada gira junta, calle arriba o abajo
        const wander = Math.sin(b.air * 1.7 + b.seed * 6) * 0.22;
        const want = Math.atan2(b.aimX * Math.max(0, 1.4 - b.air * 0.5) + wander, f.dir);
        const head = Math.atan2(b.vx, b.vz);
        const dh = angle(want - head);
        const rate = Math.max(-1.7, Math.min(1.7, dh * 2.4));
        const speed = 1.6 + go * (7.6 + b.seed * 1.4);
        const h2 = head + rate * dt;
        b.vx = Math.sin(h2) * speed;
        b.vz = Math.cos(h2) * speed;
        // Sube casi en vertical al principio y luego va nivelando
        const climb = b.y < b.aimY ? 3.5 - go * 0.9 : 0.25;
        b.vy += (climb - b.vy) * Math.min(1, dt * 3);
        // Aleteo: ~9 batidas por segundo al salir, ~5,5 en crucero, con pequeños planeos
        const gl = b.air > b.glide && b.air < b.glide + 0.55;
        if (b.air > b.glide + 0.55) b.glide = b.air + rand(0.9, 1.8);
        b.ph += dt * Math.PI * 2 * (9 - go * 3.5);
        const amp = gl ? 0.06 : 1.08 - go * 0.36;
        const s = Math.sin(b.ph);
        inner = (gl ? 0.24 : 0.16) + s * amp;
        // La mano del ala va retrasada y se pliega al subir
        const up = Math.max(0, Math.cos(b.ph));
        outer = gl ? 0.08 : Math.sin(b.ph - 0.95) * amp * 0.55 - up * 0.35 * (1 - go * 0.4);
        sweep = gl ? 0.12 : up * 0.38;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.y += (b.vy - (gl ? 0.7 : 0)) * dt;
        lift = gl ? 0 : -s * 0.035 * (1.3 - go * 0.6); // el cuerpo sube cuando el ala baja
        b.yaw = h2;
        b.bank += (-rate * 0.42 - b.bank) * Math.min(1, dt * 5);
        b.pitch += (-(0.85 - go * 0.62) - b.pitch) * Math.min(1, dt * 9);
        pitch = b.pitch;
        headX = -pitch * 0.75 + 0.1; // la cabeza se mantiene nivelada
        fan = 1.75 - go * 0.95;
        legs = Math.max(0, 1 - b.air * 3);
        if (b.air > 7) b.mode = "gone";
      }

      // Colocación de cada parte
      const T = tmp;
      const hide = b.mode === "gone";
      T.e.set(pitch, b.yaw, flying ? b.bank : 0);
      T.root.compose(T.p.set(b.x, b.y + lift * SIZE, b.z), T.q.setFromEuler(T.e), T.s.setScalar(SIZE));
      const put = (k: string, at: V3 | null, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, parent = T.root) => {
        if (hide || !at) meshes[k].solid.setMatrixAt(n, T.zero);
        else {
          T.e.set(rx, ry, rz);
          T.part.compose(T.p.set(at[0], at[1], at[2]), T.q.setFromEuler(T.e), T.s.set(sx, sy, sz));
          meshes[k].solid.setMatrixAt(n, T.out.multiplyMatrices(parent, T.part));
        }
      };
      const ORG: V3 = [0, 0, 0];
      put("body", ORG);
      put("folded", flying ? null : ORG);
      put("head", [NECK[0], NECK[1] + headY, NECK[2] + headZ + (flying ? 0.02 : 0)], headX + (flying ? 0.55 : 0), headYaw, headTilt);
      // Las patas compensan la inclinación del cuerpo y se recogen al volar
      put("legL", legs > 0.05 ? HIP : null, stepL - pitch + (flying ? 1.1 * (1 - legs) : 0), 0, 0, 1, legs, 1);
      put("legR", legs > 0.05 ? HIP : null, stepR - pitch + (flying ? 1.1 * (1 - legs) : 0), 0, 0, 1, legs, 1);
      put("tail", TAIL, flying ? 0.05 : -0.12, 0, 0, fan, 1, 1);
      for (const [side, i, o] of [[1, "innerR", "outerR"], [-1, "innerL", "outerL"]] as const) {
        if (!flying) {
          put(i, null);
          put(o, null);
          continue;
        }
        put(i, [SHOULDER[0] * side, SHOULDER[1], SHOULDER[2]], 0, sweep * side * 0.5, inner * side);
        T.wrist.copy(T.out);
        put(o, [WRIST * side, 0, 0], 0, sweep * side, outer * side, 1, 1, 1, T.wrist);
      }
    });
    for (const m of Object.values(meshes)) m.solid.instanceMatrix.needsUpdate = true;
    void state;
  });

  return (
    <>
      {Object.entries(meshes).map(([k, m]) => (
        <group key={k}>
          <primitive object={m.solid} />
          <primitive object={m.ink} />
        </group>
      ))}
    </>
  );
}

// Siguiente cosa que hace una paloma tranquila
function next(b: Bird, f: Flock) {
  const r = Math.random();
  b.t = 0;
  if (r < 0.42) {
    b.mode = "peck";
    b.pecks = 2 + Math.floor(Math.random() * 4);
  } else if (r < 0.62) {
    b.mode = "look";
    b.dur = 0.8 + Math.random() * 1.6;
  } else {
    b.mode = "walk";
    b.dur = 0.8 + Math.random() * 1.8;
    // Si se aleja del grupo, vuelve
    const far = Math.hypot(b.x - f.x, b.z - f.z) > 2;
    b.turn = far ? Math.atan2(f.x - b.x, f.z - b.z) + rand(-0.4, 0.4) : b.yaw + rand(-1.3, 1.3);
  }
}
