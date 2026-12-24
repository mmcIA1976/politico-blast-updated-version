import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { useAttack } from "./AttackFx";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

// El político pulpo de la intro, en 3D, como enemigo. La cabeza y el cuerpo salen de los dibujos
// (models/pulpo.glb) y los tentáculos se generan aquí. Todo va en tres mallas con su contorno, y el
// movimiento de tentáculos y brazos lo hace la tarjeta gráfica. Mira hacia -z, como los demás enemigos.
const MODEL = "/models/pulpo.glb", FACES = "/textures/pulpo_caras.webp", SUIT = "/textures/pulpo_cuerpo.webp";

// ---------- Tentáculos: una sola malla ----------
// La malla solo guarda, para cada punto, a qué altura del tentáculo está y su sitio alrededor del eje.
// La forma del eje la calcula la tarjeta gráfica en cada fotograma, así que se curvan, se enroscan y
// pisan de verdad, sin que haya que tocar la malla.
const ARMS = 8, RINGS = 34, SIDES = 9;
const thick = (s: number) => 0.27 * (1 - s) ** 0.9 + 0.03;
const tentacles = (() => {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], way: number[] = [], idx: number[] = [], cups: number[] = [];
  const red = new THREE.Color("#cf3835"), lit = new THREE.Color("#f28a7c"), pink = new THREE.Color("#eb9a90"), cup = new THREE.Color("#ffd9cf"), hole = new THREE.Color("#b04a4a"), dark = new THREE.Color("#97232a"), c = new THREE.Color();
  // x: hacia el lado · y: hacia arriba · z: a lo largo
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, k: THREE.Color, w: number[]) => {
    pos.push(x, y, z);
    nor.push(nx, ny, nz);
    col.push(k.r, k.g, k.b);
    way.push(...w);
  };
  for (let k = 0; k < ARMS; k++) {
    const a = ((k + 0.5) / ARMS) * Math.PI * 2, ph = k * 2.4, long = 2.75 + ((k * 3) % 4) * 0.17, first = pos.length / 3;
    for (let i = 0; i <= RINGS; i++) {
      const s = i / RINGS, r = thick(s) * (i === RINGS ? 0.3 : 1);
      for (let j = 0; j < SIDES; j++) {
        const b = (j / SIDES) * Math.PI * 2, up = Math.cos(b), si = Math.sin(b);
        if (up < -0.4) c.copy(pink);
        else {
          // Lomo con manchas claras, como en el dibujo, y los costados más oscuros
          const spot = j === 0 && (i * 5 + k * 3) % 7 < 3 ? 0.8 : up > 0.1 && (i * 11 + j * 5 + k) % 8 === 0 ? 0.7 : 0;
          c.copy(red).lerp(dark, up < 0.25 ? 0.6 : 0).lerp(lit, spot);
        }
        put(si * r, up * r, 0, si, up, 0.12, c, [s, a, ph, long]);
        if (i < RINGS) {
          const q = first + i * SIDES + j, w = first + i * SIDES + ((j + 1) % SIDES);
          idx.push(q, q + SIDES, w, w, q + SIDES, w + SIDES);
        }
      }
    }
    // Dos filas de ventosas por debajo: un anillo claro y el hueco
    for (let i = 5; i < 21; i++) {
      const s = 0.14 + ((i - 5) / 16) * 0.8, r = thick(s), cr = r * 0.4, e = (i % 2 ? 1 : -1) * 0.42, nx = Math.sin(e), ny = -Math.cos(e), m0 = pos.length / 3, w = [s, a, ph, long];
      put(nx * r * 1.0, ny * r * 1.0, 0, nx, ny, 0, hole, w);
      for (const [h, q, kk] of [[1.13, 0.55, hole], [1.17, 0.8, cup], [0.96, 1.08, cup]] as [number, number, THREE.Color][])
        for (let j = 0; j < 8; j++) {
          const b = (j / 8) * Math.PI * 2, u = Math.cos(b) * cr * q, v = Math.sin(b) * cr * q;
          put(nx * r * h - ny * u, ny * r * h + nx * u, v, nx, ny, 0, kk, w);
        }
      for (let j = 0; j < 8; j++) {
        const n = (j + 1) % 8;
        cups.push(m0, m0 + 1 + j, m0 + 1 + n);
        for (let q = 0; q < 2; q++) {
          const A = m0 + 1 + q * 8;
          cups.push(A + j, A + 8 + j, A + n, A + n, A + 8 + j, A + 8 + n);
        }
      }
    }
  }
  // La cintura de la que salen
  const dome = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), d0 = pos.length / 3, D = dome.attributes;
  for (let i = 0; i < D.position.count; i++) put(D.position.getX(i) * 0.42, 0.46 + D.position.getY(i) * 0.48, D.position.getZ(i) * 0.35, D.normal.getX(i), D.normal.getY(i), D.normal.getZ(i), red, [0, 0, 0, 0]);
  dome.index!.array.forEach((i) => idx.push(i + d0));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("way", new THREE.Float32BufferAttribute(way, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 3.2);
  // El contorno, sin ventosas
  const ink = g.clone();
  ink.setIndex(idx);
  g.setIndex([...idx, ...cups]);
  return { g, ink };
})();

// ---------- Movimiento en la tarjeta gráfica ----------
// uT: reloj · uStep: paso (avanza según lo que camina) · uGo: velocidad, vista desde él · uWind: cargando
// el disparo · uOpen: disparando · uCurl: encogido (tocado o cayendo)
const U = () => ({ uT: { value: 0 }, uStep: { value: 0 }, uGo: { value: new THREE.Vector2() }, uWind: { value: 0 }, uOpen: { value: 0 }, uCurl: { value: 0 } });
type Uniforms = ReturnType<typeof U>;
const HEAD = `uniform float uT, uStep, uWind, uOpen, uCurl; uniform vec2 uGo;`;
const TENT = `${HEAD}
attribute vec4 way;
vec3 tC; mat3 tR;
// Hacia dónde va el eje en el punto u (0 = cintura, 1 = punta): x, inclinación · y, rumbo
vec2 heading(float u) {
  float ph = way.z, sg = sin(ph * 5.) > 0. ? 1. : -1., go = min(1., length(uGo));
  float tip = max(0., u - .55) / .45, mid = smoothstep(.12, .5, u);
  // Baja de la cintura, se apoya, hace una joroba y levanta la punta enroscada
  float p = mix(-.05, -1.1, smoothstep(0., .1, u));
  p = mix(p, .1, smoothstep(.14, .3, u));
  p += .62 * sin(6.283 * clamp((u - .26) / .4, 0., 1.)) * (1. - .5 * uOpen);
  float roll = (3.1 + 1.5 * sin(uT * .75 + ph)) * (1. - .85 * uOpen) + 1.6 * uWind + 2.2 * uCurl;
  p += roll * pow(tip, 1.25);
  p += .26 * sin(uT * 1.25 - u * 7.5 + ph) * mid;
  // El paso: medio ciclo en el aire hacia delante y medio apoyado, por turnos
  float g = uStep + ph * 1.31, up = max(0., sin(g)) * go;
  p += up * 1.15 * (smoothstep(.02, .14, u) - 1.25 * smoothstep(.32, .6, u));
  p += uWind * .75 * smoothstep(.05, .3, u) * (1. - smoothstep(.5, .9, u));
  float y = way.y + sg * .5 * sin(u * 4.4) + .42 * sin(uT * .9 - u * 4.6 + ph * 1.7) * u;
  y += sg * tip * tip * (1.5 + .7 * sin(uT * .6 + ph * 3.)) * (1. - uOpen);
  // Al andar, las puntas se quedan atrás y el paso las lleva adelante
  float back = atan(-uGo.x, -uGo.y);
  y += sin(back - way.y) * go * (.55 - .75 * cos(g)) * smoothstep(.05, .7, u);
  return vec2(p, y);
}
vec3 along(vec2 h) { return vec3(cos(h.x) * sin(h.y), sin(h.x), cos(h.x) * cos(h.y)); }
void tentacle() {
  tC = vec3(0.); tR = mat3(1.);
  if (way.w < .01) return;
  float s = way.x, ds = way.w * s / 16.; vec3 p = vec3(sin(way.y) * .15, .6, cos(way.y) * .13);
  for (int i = 0; i < 16; i++) {
    float u = s * (float(i) + .5) / 16.;
    p += along(heading(u)) * ds;
    p.y = max(p.y, .06 + .21 * pow(1. - u, .9));
  }
  vec2 h = heading(s); tC = p;
  tR = mat3(vec3(cos(h.y), 0., -sin(h.y)), vec3(-sin(h.x) * sin(h.y), cos(h.x), -sin(h.x) * cos(h.y)), along(h));
}`;
const MOVES = {
  tent: { head: TENT, start: "tentacle();", normal: "objectNormal = tR * objectNormal;", place: "transformed = tC + tR * transformed;", ink: "tR * normal" },
  // Los brazos giran por el hombro
  arms: { head: HEAD, start: "", normal: "", ink: "normal", place: `float k = smoothstep(.5, .8, abs(position.x)), sg = sign(position.x); float an = sg * k * (sin(uT * .9 + sg) * .16 + uOpen * .55 + uWind * .3 * sin(uT * 3.));
    vec2 q = position.xy - vec2(sg * .57, 1.06); transformed.xy = vec2(sg * .57, 1.06) + vec2(q.x * cos(an) - q.y * sin(an), q.x * sin(an) + q.y * cos(an));` },
  none: { head: "", start: "", normal: "", place: "", ink: "normal" },
};
function move<T extends THREE.Material>(m: T, kind: keyof typeof MOVES, u: Uniforms, ink = 0): T {
  const v = MOVES[kind];
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("void main() {", `${v.head}\nvoid main() {\n${v.start}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${v.normal}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${v.place}\n${ink ? `transformed += normalize(${v.ink}) * ${ink.toFixed(3)};` : ""}`);
  };
  m.customProgramCacheKey = () => `pulpo-${kind}-${ink}`;
  return m;
}
const INK = "#140d12", LINE = 0.032;
const flat = new THREE.Color("#ffffff"), here = new THREE.Vector3(), go = new THREE.Vector2();

// Las dos caras y el traje se preparan una vez y las comparten todos los pulpos. La lámina lleva las
// caras una encima de otra: malo, susto y tranquilo
let ready: { bad: THREE.Texture; scared: THREE.Texture } | null = null;
function looks(faces: THREE.Texture, suit: THREE.Texture) {
  if (ready) return ready;
  const bad = faces.clone(), scared = faces.clone();
  for (const t of [bad, scared, suit]) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;
    t.anisotropy = 4;
    t.needsUpdate = true;
  }
  bad.repeat.set(1, 1 / 3);
  scared.repeat.set(1, 1 / 3);
  scared.offset.set(0, 1 / 3);
  return (ready = { bad, scared });
}

export function PulpoPolitico({ health, maxHealth, special = false, dying = false, hitColor }: { health: number; maxHealth: number; special?: boolean; dying?: boolean; hitColor: string }) {
  const { nodes } = useGLTF(MODEL) as unknown as { nodes: Record<string, THREE.Mesh> };
  const [faces, suit] = useTexture([FACES, SUIT]);
  const attack = useAttack();
  const look = useMemo(() => ({ phase: Math.random() * 20, speed: 4.2 + Math.random() * 1.4, size: 1.12 + Math.random() * 0.14 }), []);
  const kit = useMemo(() => {
    const u = U();
    u.uT.value = look.phase;
    const { bad, scared } = looks(faces, suit);
    const ink = (k: keyof typeof MOVES) => move(new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), k, u, LINE);
    return {
      u, bad, scared,
      head: new THREE.MeshBasicMaterial({ map: bad }),
      suit: move(new THREE.MeshBasicMaterial({ map: suit }), "arms", u),
      tent: move(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), "tent", u),
      inkHead: ink("none"), inkSuit: ink("arms"), inkTent: ink("tent"),
      depth: move(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), "tent", u),
    };
  }, [faces, suit, look]);

  const head = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  const walk = useRef({ on: false, x: 0, z: 0 });
  const hit = useRef(0);
  const last = useRef(health);
  const glow = useMemo(() => new THREE.Color(hitColor), [hitColor]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05), t = state.clock.elapsedTime + look.phase;
    if (health < last.current) hit.current = 1;
    last.current = health;
    hit.current = Math.max(0, hit.current - dt * 1.9);
    const k = hit.current, at = attack?.current, wind = at ? at.wind * at.wind * (3 - 2 * at.wind) : 0;
    const hop = at && at.rec < 1 ? Math.sin(Math.min(1, at.rec * 1.4) * Math.PI) : 0;
    const u = kit.u;
    // Lo que se ha movido desde el fotograma anterior, visto desde él: de ahí salen los pasos
    if (root.current) {
      root.current.getWorldPosition(here);
      const w = walk.current, vx = w.on ? (here.x - w.x) / Math.max(dt, 0.004) : 0, vz = w.on ? (here.z - w.z) / Math.max(dt, 0.004) : 0;
      Object.assign(w, { on: true, x: here.x, z: here.z });
      const e = root.current.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1, far = Math.hypot(vx, vz) > 40; // un salto no es un paso
      go.set((vx * e[0] + vz * e[2]) / l, (vx * e[8] + vz * e[10]) / l).multiplyScalar(far ? 0 : 1 / 4.5);
      if (go.length() > 1) go.normalize();
      u.uGo.value.lerp(go, 1 - Math.exp(-dt * 7));
      u.uStep.value += dt * (2.5 + 7.5 * u.uGo.value.length());
    }
    u.uT.value += dt * look.speed * (0.55 + wind * 1.1 + (dying ? 1 : 0));
    u.uWind.value = wind;
    u.uOpen.value += (Math.max(hop, 0) - u.uOpen.value) * Math.min(1, dt * 18);
    u.uCurl.value += ((dying ? 1 : k > 0.3 ? 0.8 : 0) - u.uCurl.value) * Math.min(1, dt * 9);
    // Cara de susto cuando le das y al caer; si no, de malo
    kit.head.map = k > 0.12 || dying ? kit.scared : kit.bad;
    // Tocado: se tiñe del color de la vida que le queda
    const hurt = (health < maxHealth ? 0.22 : 0) + k * 0.45;
    kit.head.color.copy(flat).lerp(glow, hurt);
    kit.suit.color.copy(kit.head.color);
    kit.tent.emissive.copy(special ? GOLD : glow).multiplyScalar(special ? 0.4 : hurt * 0.8);
    if (torso.current) {
      const g = u.uGo.value, st = u.uStep.value;
      torso.current.position.y = 0.6 + Math.abs(Math.sin(st)) * 0.09 * g.length() + Math.sin(t * 2.1) * 0.02;
      torso.current.rotation.set(-0.28 + g.y * 0.14 + Math.sin(t * 2.1) * 0.03, 0, -g.x * 0.16 + Math.sin(st) * 0.07 * g.length() + Math.sin(t * 2.6) * 0.04);
    };
    if (head.current) {
      head.current.rotation.set(-0.3 + Math.sin(t * 2.1) * 0.04 + Math.sin(t * 18) * 0.18 * k, Math.sin(t * 1.3) * 0.12, Math.sin(t * 2.6 + 0.6) * 0.07 + Math.sin(t * 22) * 0.3 * k);
      const sq = 1 + Math.sin(t * 25) * 0.1 * k + wind * 0.05;
      head.current.scale.set(sq, 2 - sq, sq);
    }
  });

  const H = nodes.cabeza.geometry, B = nodes.cuerpo.geometry;
  return (
    <group ref={root} position={[0, -0.47, 0]} rotation={[0, Math.PI, 0]} scale={look.size}>
      <mesh geometry={tentacles.g} material={kit.tent} customDepthMaterial={kit.depth} castShadow />
      <mesh geometry={tentacles.ink} material={kit.inkTent} />
      <group ref={torso} position={[0, 0.58, 0.02]}>
        <mesh geometry={B} material={kit.suit} castShadow />
        <mesh geometry={B} material={kit.inkSuit} />
        <group ref={head} position={[0, 1.12, 0.06]}>
          <group position={[0, 0.82, 0.02]} scale={1.12}>
            <mesh geometry={H} material={kit.head} castShadow />
            <mesh geometry={H} material={kit.inkHead} />
          </group>
        </group>
      </group>
    </group>
  );
}
const GOLD = new THREE.Color("#ffd700");
useGLTF.preload(MODEL);

// Lo deja todo cargado y con los shaders compilados mientras se ve la portada (bajo el asfalto),
// para que no haya un tirón cuando salga el primero
export function PulpoReady() {
  useGLTF(MODEL);
  useTexture([FACES, SUIT]);
  const warm = useArcadeGame((s) => s.phase === "menu" && s.level === 1);
  return warm ? <group position={[0, -9, 2]}><PulpoPolitico health={1} maxHealth={1} hitColor="#ffff00" /></group> : null;
}
