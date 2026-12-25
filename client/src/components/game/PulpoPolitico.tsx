import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { grab } from "./grab";
import { useAttack } from "./AttackFx";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

// El político pulpo de la intro, en 3D, como enemigo. La cabeza y el cuerpo salen de los dibujos
// (models/pulpo.glb) y los tentáculos se generan aquí. Todo va en tres mallas con su contorno, y el
// movimiento de tentáculos y brazos lo hace la tarjeta gráfica. Mira hacia -z, como los demás enemigos.
const MODEL = "/models/pulpo.glb", FACES = "/textures/pulpo_caras.webp", SUIT = "/textures/pulpo_cuerpo.webp", BROWS = "/textures/pulpo_cejas.webp";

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
// el disparo · uRush: el pataleo de antes de disparar · uOpen: disparando · uCurl: encogido (tocado o
// cayendo) · uHug: abrazado a lo que tiene debajo · uBrow: cejas (subida e inclinación de cada una; + = ceño) · uJaw: mandíbula · uRow: qué fila de la lámina llevan el ojo izquierdo, el derecho y la boca
export const U = () => ({ uT: { value: 0 }, uStep: { value: 0 }, uGo: { value: new THREE.Vector2() }, uWind: { value: 0 }, uOpen: { value: 0 }, uCurl: { value: 0 }, uRush: { value: 0 }, uHug: { value: 0 }, uJaw: { value: 0 }, uRow: { value: new THREE.Vector3() }, uBrow: { value: new THREE.Vector4() }, uBrows: { value: null as THREE.Texture | null } });
export type Uniforms = ReturnType<typeof U>;
export const HEAD = `uniform float uT, uStep, uWind, uOpen, uCurl, uRush, uHug; uniform vec2 uGo;`;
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
  float roll = (3.1 + 1.5 * sin(uT * .75 + ph)) * (1. - .85 * uOpen) + .5 * uWind + 2.2 * uCurl;
  p += roll * pow(tip, 1.25);
  p += .26 * sin(uT * 1.25 - u * 7.5 + ph) * mid;
  // El paso: medio ciclo en el aire hacia delante y medio apoyado, por turnos
  float g = uStep + ph * 1.31, up = max(0., sin(g)) * go;
  p += up * 1.15 * (smoothstep(.02, .14, u) - 1.25 * smoothstep(.32, .6, u));
  // Pataleo: todos a la vez y a toda velocidad, cada uno a su aire
  float kick = uRush + ph * 2.7;
  p += uWind * (.22 + .85 * sin(kick)) * smoothstep(.04, .2, u) * (1. - .8 * smoothstep(.35, .75, u));
  float y = way.y + sg * .5 * sin(u * 4.4) + .42 * sin(uT * .9 - u * 4.6 + ph * 1.7) * u;
  y += uWind * .6 * cos(kick - u * 2.5) * smoothstep(.05, .5, u);
  y += sg * tip * tip * (1.5 + .7 * sin(uT * .6 + ph * 3.)) * (1. - uOpen);
  // Al andar, las puntas se quedan atrás y el paso las lleva adelante
  float back = atan(-uGo.x, -uGo.y);
  y += sin(back - way.y) * go * (.55 - .75 * cos(g)) * smoothstep(.05, .7, u);
  // Agarre: salen hacia fuera, bajan rodeándote y las puntas se cierran por dentro
  float hug = .25 - 1.95 * smoothstep(.02, .3, u) - 1.0 * smoothstep(.3, .95, u) + .1 * sin(uT * 5. + ph * 3. - u * 6.);
  p = mix(p, hug, uHug); y = mix(y, way.y + 1.9 * u + .12 * sin(uT * 4. + ph), uHug);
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
    p.y = max(p.y, .06 + .21 * pow(1. - u, .9) - 1.1 * uHug);
  }
  vec2 h = heading(s); tC = p;
  tR = mat3(vec3(cos(h.y), 0., -sin(h.y)), vec3(-sin(h.x) * sin(h.y), cos(h.x), -sin(h.x) * cos(h.y)), along(h));
}`;
type Move = { head: string; start: string; normal: string; place: string; ink: string };
export const MOVES: Record<string, Move> = {
  tent: { head: TENT, start: "tentacle();", normal: "objectNormal = tR * objectNormal;", place: "transformed = tC + tR * transformed;", ink: "tR * normal" },
  // Los brazos giran por el hombro
  arms: { head: `${HEAD} vec3 aN;`, start: "", normal: "", ink: "aN", place: `float k = smoothstep(.5, .8, abs(position.x)), sg = sign(position.x); float an = sg * k * (sin(uT * .9 + sg) * .16 + uOpen * .55 + uWind * .3 * sin(uT * 3.));
    vec2 q = position.xy - vec2(sg * .57, 1.06); transformed.xy = vec2(sg * .57, 1.06) + vec2(q.x * cos(an) - q.y * sin(an), q.x * sin(an) + q.y * cos(an));
    // Agarre: los brazos van hacia delante y abajo, y se cierran a tus lados
    aN = normal; float hug = uHug * smoothstep(.45, .75, abs(position.x)), far = max(0., abs(transformed.x) - .5), ha = sg * hug * (1.0 + .75 * smoothstep(.25, .9, far));
    vec2 w = vec2(transformed.x - sg * .5, transformed.z); transformed.x = sg * .5 + w.x * cos(ha) - w.y * sin(ha); transformed.z = w.y * cos(ha) + w.x * sin(ha);
    transformed.y -= hug * .8 * smoothstep(.0, .9, far); aN.xz = vec2(normal.x * cos(ha) - normal.z * sin(ha), normal.z * cos(ha) + normal.x * sin(ha));` },
  // La mandíbula baja al abrir la boca, y la frente acompaña a las cejas
  face: { head: "uniform float uJaw; uniform vec4 uBrow;", start: "", normal: "", ink: "normal", place: `transformed.y -= uJaw * .17 * smoothstep(-.44, -.6, position.y) * smoothstep(-.1, .35, position.z);
    { float sd = position.x < 0. ? 1. : -1.; vec2 b = position.x < 0. ? uBrow.xy : uBrow.zw; float inn = clamp((position.x * sd + .25) / .22, -1., 1.);
      float k = (b.x - b.y * inn) * exp(-pow((abs(position.x) - .25) / .2, 2.) - pow((position.y - .13) / .13, 2.)) * smoothstep(.2, .45, position.z);
      transformed.y += k * .03; transformed.z += max(k, 0.) * .04; }` },
  none: { head: "", start: "", normal: "", place: "", ink: "normal" },
};
export function move<T extends THREE.Material>(m: T, kind: string, u: Uniforms, ink = 0): T {
  const v = MOVES[kind];
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("void main() {", `${v.head}\nvoid main() {\n${v.start}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${v.normal}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${v.place}\n${ink ? `transformed += normalize(${v.ink}) * ${ink.toFixed(3)};` : ""}`);
    // Cada ojo y la boca cogen su dibujo de una fila distinta de la lámina. Se cambia por la nariz,
    // que es igual en todas
    if (kind === "face" && !ink)
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uRow; uniform vec4 uBrow; uniform sampler2D uBrows;")
        .replace("#include <map_fragment>", `float row = vMapUv.y > ${SPLIT} ? uRow.z : vMapUv.x < .5 ? uRow.x : uRow.y;
          vec2 one = vec2(1., 1. / ${ROWS}.); diffuseColor *= textureGrad(map, (vMapUv + vec2(0., row)) * one, dFdx(vMapUv) * one, dFdy(vMapUv) * one);
          // Las cejas van aparte, por encima: cada una sube, baja y gira sobre su centro (en píxeles de la lámina)
          float sd = vMapUv.x < .5 ? 1. : -1., low = uRow.x > 2.5 ? 1. : 0.; vec2 b = vMapUv.x < .5 ? uBrow.xy : uBrow.zw;
          vec2 mid = vec2(384. - sd * 57., mix(220., 194., low)), q = vMapUv * vec2(768., 512.) - mid + vec2(0., b.x * 32.);
          float an = -b.y * .5 * sd; q = vec2(q.x * cos(an) - q.y * sin(an), q.x * sin(an) + q.y * cos(an)) / vec2(1.06, 1.24);
          q.y += b.x * .0045 * (q.x * q.x - 500.); // al subir se arquea
          vec2 bw = (mid + q - vec2(228., 100.)) / vec2(312., 190.); float mine = step(0., (384. - (mid + q).x) * sd) * step(0., bw.y) * step(bw.y, 1.) * step(0., bw.x) * step(bw.x, 1.);
          vec4 hair = texture2D(uBrows, vec2(bw.x, (clamp(bw.y, .01, .99) + low) * .5)); diffuseColor.rgb = mix(diffuseColor.rgb, hair.rgb * diffuse, hair.a * mine);`);
  };
  m.customProgramCacheKey = () => `pulpo-${kind}-${ink}`;
  return m;
}
const ROWS = 5, SPLIT = "0.65";
// Filas de la lámina: de malo (normal, entornado y con la boca a medias, ojos cerrados y boca abierta) y de susto
const BAD = 0, SCARED = 3;
export const INK = "#140d12", LINE = 0.032;
const flat = new THREE.Color("#ffffff"), here = new THREE.Vector3(), go = new THREE.Vector2(), brow = new THREE.Vector4();

// Las láminas se preparan una vez y las comparten todos los pulpos
let ready = false;
function prepare(...all: THREE.Texture[]) {
  if (ready) return;
  ready = true;
  for (const t of all) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;
    t.anisotropy = 4;
    t.needsUpdate = true;
  }
}

// Lengua: sale de la boca, cae y se menea. Solo se dibuja cuando la saca
export const tongueGeo = (() => {
  const g = new THREE.SphereGeometry(1, 14, 12), P = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = (P.getZ(i) + 1) / 2;
    P.setXYZ(i, x * 0.15 * (0.85 + 0.25 * z), y * 0.045 - z * z * 0.3 - (1 - Math.min(1, Math.abs(x) * 3)) * 0.02 * Math.sign(y), z * 0.62);
  }
  g.computeVertexNormals();
  return g;
})();
export const tongueInk = move(new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), "none", U(), 0.022);
export const tongueMat = new THREE.MeshToonMaterial({ color: "#ef5f73", emissive: "#5a1420", gradientMap: toonRamp });

// Lo que va haciendo con la cara cuando no está ocupado disparando o recibiendo
type Act = "nada" | "cejas" | "risa" | "lengua" | "grito" | "guiño";
const ACTS: Act[] = ["risa", "lengua", "cejas", "risa", "grito", "guiño", "cejas", "lengua"];
const LAST: Record<Act, number> = { nada: 0.5, cejas: 1.1, risa: 1.25, lengua: 1.4, grito: 0.8, guiño: 0.6 };
export const newFace = () => ({ act: "nada" as Act, t: 0, blink: 0.5 + Math.random() * 2, fell: false, jaw: 0, tongue: 0, arch: Math.random() * 9 });

// Gestos: elige ojos, boca, cejas y lengua según lo que le esté pasando (lo usa también el cangrejo)
export function face(f: ReturnType<typeof newFace>, u: Uniforms, at: { rec: number } | null | undefined, wind: number, k: number, dying: boolean, t: number, dt: number, tongue: THREE.Group | null, mouthY = -0.55) {
  const scared = k > 0.12 || dying, shot = !!at && at.rec < 0.75;
  if (dying && !f.fell) {
    f.fell = true;
    f.t = 0;
  }
  let eyes = 0, mouth = 0, jaw = 0, out = 0, wink = false;
  brow.set(0, 0, 0, 0); // izquierda: subida e inclinación · derecha: lo mismo
  f.t += dt;
  f.blink -= dt;
  if (f.blink < -0.16) f.blink = 1.2 + Math.random() * 2.6;
  if (f.blink < 0) eyes = f.blink < -0.04 && f.blink > -0.12 ? 2 : 1;
  if (scared) {
    // Chilla abriendo y cerrando la boca, y aprieta los ojos
    const cry = Math.sin(t * 21);
    eyes = Math.sin(t * 9) > 0.45 || (dying && f.t > 0.25) ? 1 : 0;
    mouth = cry > 0.2 ? 1 : 0;
    jaw = mouth ? 0.15 : 1;
    out = dying ? 0.9 : 0;
    // De pena: la parte de dentro para arriba, temblando
    brow.set(0.45 + cry * 0.2, -0.65, 0.45 - cry * 0.2, -0.65);
    f.act = "nada";
  } else if (shot) {
    mouth = 2;
    jaw = 1;
    out = 1;
    eyes = 0;
    brow.set(1, 0.1, 1, 0.1);
  } else if (wind > 0) {
    // Va cargando: aprieta los ojos, tiembla la boca y la va abriendo
    eyes = wind < 0.75 ? 1 : 0;
    mouth = wind > 0.7 ? 2 : Math.sin(t * 34) > 0 ? 1 : 0;
    jaw = wind * 0.7;
    const mad = Math.sin(t * 45) * 0.18 * wind; // ceño cada vez más fruncido
    brow.set(-0.35 * wind + mad, 0.55 * wind, -0.35 * wind - mad, 0.55 * wind);
  } else {
    if (f.t > LAST[f.act]) {
      f.act = f.act === "nada" ? ACTS[Math.floor(Math.random() * ACTS.length)] : "nada";
      f.t = f.act === "nada" ? -Math.random() * 1.1 : 0;
    }
    const v = Math.max(0, f.t) / LAST[f.act], ha = Math.sin(f.t * 19);
    if (f.act === "nada") {
      // Tranquilo: de vez en cuando arquea una sola ceja
      const c = Math.sin(t * 0.9 + f.arch), a = THREE.MathUtils.smoothstep(Math.abs(c), 0.55, 0.8);
      brow.set(c > 0 ? 0.85 * a : -0.25 * a, 0.15, c > 0 ? -0.25 * a : 0.85 * a, 0.15);
    } else if (f.act === "cejas") {
      // Subidón de cejas, dos veces, con sonrisilla
      const q = Math.max(0, Math.sin(v * Math.PI * 4 - 0.6));
      brow.set(q, 0, q, 0);
      mouth = 1;
      jaw = 0.12;
    }
    if (f.act === "risa") {
      brow.set(0.45 + ha * 0.45, 0.2, 0.45 + ha * 0.45, 0.2);
      mouth = ha > 0.35 ? 2 : ha > -0.45 ? 1 : 0;
      jaw = 0.45 + ha * 0.45;
      eyes = Math.max(eyes, 1);
    } else if (f.act === "lengua") {
      mouth = 2;
      jaw = 0.6;
      out = Math.min(1, Math.min(v, 1 - v) * 6);
      const w = Math.sin(f.t * 12);
      brow.set(0.35 + w * 0.6, 0, 0.35 - w * 0.6, 0); // una arriba y otra abajo, por turnos
    } else if (f.act === "grito") {
      mouth = 2;
      jaw = 0.85 + Math.sin(f.t * 40) * 0.15;
      brow.set(0.95, 0.35, 0.95, 0.35);
    } else if (f.act === "guiño") {
      wink = v > 0.15 && v < 0.85;
      brow.set(1, 0, -0.5, 0.2);
      mouth = 1;
    }
  }
  const base = scared ? SCARED : BAD;
  u.uRow.value.set(base + eyes, base + (wink ? 2 : eyes), base + mouth);
  u.uBrow.value.lerp(brow, Math.min(1, dt * 20));
  f.jaw += (jaw - f.jaw) * Math.min(1, dt * 24);
  f.tongue += (out - f.tongue) * Math.min(1, dt * 20);
  u.uJaw.value = f.jaw;
  if (tongue) {
    tongue.visible = f.tongue > 0.06;
    tongue.position.y = mouthY - f.jaw * 0.06;
    tongue.scale.set(0.75 + f.tongue * 0.25, 1, Math.max(0.05, f.tongue) * (1 + Math.sin(t * 23) * 0.08));
    tongue.rotation.set(0.05 + Math.sin(t * 17) * 0.22, Math.sin(t * 13) * 0.45, Math.sin(t * 13 + 1) * 0.25);
  }
}

export function PulpoPolitico({ health, maxHealth, special = false, dying = false, hitColor }: { health: number; maxHealth: number; special?: boolean; dying?: boolean; hitColor: string }) {
  const { nodes } = useGLTF(MODEL) as unknown as { nodes: Record<string, THREE.Mesh> };
  const [faces, suit, brows] = useTexture([FACES, SUIT, BROWS]);
  const attack = useAttack();
  const look = useMemo(() => ({ phase: Math.random() * 20, speed: 4.2 + Math.random() * 1.4, size: 0.9 + Math.random() * 0.11 }), []);
  const kit = useMemo(() => {
    const u = U();
    u.uT.value = look.phase;
    u.uBrows.value = brows;
    prepare(faces, suit, brows);
    const ink = (k: string) => move(new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), k, u, LINE);
    return {
      u,
      head: move(new THREE.MeshBasicMaterial({ map: faces }), "face", u),
      suit: move(new THREE.MeshBasicMaterial({ map: suit }), "arms", u),
      tent: move(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), "tent", u),
      inkHead: ink("face"), inkSuit: ink("arms"), inkTent: ink("tent"),
      depth: move(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), "tent", u),
    };
  }, [faces, suit, brows, look]);

  const head = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  const walk = useRef({ on: false, x: 0, z: 0 });
  const tongue = useRef<THREE.Group>(null);
  const mood = useRef(newFace());
  const hit = useRef(0);
  const last = useRef(health);
  const glow = useMemo(() => new THREE.Color(hitColor), [hitColor]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05), t = state.clock.elapsedTime + look.phase;
    if (health < last.current) hit.current = 1;
    last.current = health;
    hit.current = Math.max(0, hit.current - dt * 1.9);
    const k = hit.current, at = attack?.current, gr = at?.grab ?? null, squeeze = gr === "crouch" ? 0.9 : gr === "hold" ? 0.45 : 0, wind = Math.max(squeeze, at ? at.wind * at.wind * (3 - 2 * at.wind) : 0);
    const dizzy = gr === "free" || gr === "miss";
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
    u.uWind.value = gr === "hold" ? 0 : wind;
    u.uHug.value += ((gr === "hold" ? 1 : 0) - u.uHug.value) * Math.min(1, dt * 16);
    u.uOpen.value += (Math.max(hop, gr === "leap" ? 1 : gr === "fling" ? 0.8 : 0) - u.uOpen.value) * Math.min(1, dt * 18);
    u.uCurl.value += ((dying ? 1 : k > 0.3 ? 0.8 : dizzy ? 0.35 : 0) - u.uCurl.value) * Math.min(1, dt * 9);
    if (wind > 0) u.uRush.value += dt * (16 + 34 * wind);

    // Te lanza riéndose; aturdido o a punto de perderte, pone cara de susto
    if (gr === "fling" && mood.current.act !== "risa") Object.assign(mood.current, { act: "risa", t: 0 });
    const upset = dizzy ? 0.3 : gr === "hold" && grab.meter > 0.65 ? 0.2 : 0;
    face(mood.current, u, at, gr === "hold" && upset ? 0 : wind, Math.max(k, upset), dying, t, dt, tongue.current);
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
      head.current.rotation.set(-0.3 + Math.sin(t * 2.1) * 0.04 + Math.sin(t * 18) * 0.18 * k - mood.current.jaw * 0.09 + Math.sin(t * 43) * 0.05 * wind, Math.sin(t * 1.3) * 0.12, Math.sin(t * 2.6 + 0.6) * 0.07 + Math.sin(t * 22) * 0.3 * k);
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
            <group ref={tongue} position={[0, -0.55, 0.52]} visible={false}>
              <mesh geometry={tongueGeo} material={tongueMat} />
              <mesh geometry={tongueGeo} material={tongueInk} />
            </group>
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
  useTexture([FACES, SUIT, BROWS]);
  const warm = useArcadeGame((s) => s.phase === "menu" && s.level === 1);
  return warm ? <group position={[0, -9, 2]}><PulpoPolitico health={1} maxHealth={1} hitColor="#ffff00" /></group> : null;
}
