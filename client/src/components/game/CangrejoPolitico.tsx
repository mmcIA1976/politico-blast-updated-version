import { useContext, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { grab } from "./grab";
import { toonRamp } from "./comic";
import { useAttack } from "./AttackFx";
import { DigContext } from "./SpawnFx";
import { HEAD, INK, MOVES, U, face, move, newFace, tongueGeo, tongueInk, tongueMat } from "./PulpoPolitico";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

// El político cangrejo, enemigo de Valencia, Sevilla y Bilbao. Va hecho como el pulpo: cabeza, cuerpo,
// pinzas y caparazón salen de los dibujos (models/cangrejo.glb), las patas se generan aquí y todo lo
// mueve la tarjeta gráfica. Los gestos de la cara son los mismos del pulpo.
const MODEL = "/models/cangrejo.glb", FACES = "/textures/cangrejo_caras.webp", SUIT = "/textures/cangrejo_cuerpo.webp", BROWS = "/textures/cangrejo_cejas.webp";

// ---------- Seis patas de tres tramos en una sola malla ----------
// leg: tramo (0 muslo, 1 caña, 2 uña) · lado · número de pata (0 delante) · tamaño. El z de cada punto va de 0 a 1 a lo largo del tramo
const LEN = [0.66, 0.62, 0.52];
const legs = (() => {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], leg: number[] = [], idx: number[] = [];
  const red = new THREE.Color("#d64a28"), lit = new THREE.Color("#f59a6c"), dark = new THREE.Color("#8a2620"), tip = new THREE.Color("#5a1f1c"), thorn = new THREE.Color("#f7b48a"), c = new THREE.Color();
  // Grosor a lo largo de cada tramo: se estrecha en las articulaciones; el último acaba en punta
  const THICK = [[0.09, 0.135, 0.15, 0.14, 0.13, 0.1], [0.09, 0.13, 0.125, 0.115, 0.115, 0.085], [0.075, 0.1, 0.085, 0.06, 0.035, 0.004]], SIDES = 8;
  for (const sg of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const big = [1, 1.1, 1.14][k];
      for (let s = 0; s < 3; s++) {
        const w = [s, sg, k, big], T = THICK[s];
        const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, q: THREE.Color) => (pos.push(x, y, z), nor.push(nx, ny, nz), col.push(q.r, q.g, q.b), leg.push(...w));
        const first = pos.length / 3;
        T.forEach((r, i) => {
          for (let j = 0; j < SIDES; j++) {
            const b = (j / SIDES) * Math.PI * 2, up = Math.cos(b), si = Math.sin(b), v = i / (T.length - 1);
            c.copy(red).lerp(dark, up < -0.1 ? 0.8 : up < 0.3 ? 0.35 : 0).lerp(dark, i === 0 || (i === T.length - 1 && s < 2) ? 0.6 : 0);
            if (j === 0 && i > 0 && i < 4) c.lerp(lit, 0.75); // brillo del lomo
            if (s === 2) c.lerp(tip, v * v);
            put(si * r * 0.85, up * r, v, si, up, i === 0 ? -0.5 : i === T.length - 1 ? 0.5 : 0, c);
            if (i < T.length - 1) {
              const q = first + i * SIDES + j, n = first + i * SIDES + ((j + 1) % SIDES);
              idx.push(q, q + SIDES, n, n, q + SIDES, n + SIDES);
            }
          }
        });
        // Púas en el lomo, inclinadas hacia la punta
        for (const [at, h, e] of s === 0 ? [[0.55, 0.1, 0.35], [0.82, 0.12, -0.3]] : s === 1 ? [[0.3, 0.11, -0.3], [0.58, 0.1, 0.35], [0.86, 0.1, -0.1]] : [[0.25, 0.07, 0.2]]) {
          const r = T[Math.round(at * (T.length - 1))] * 0.9, m = pos.length / 3, nx = Math.sin(e), ny = Math.cos(e);
          for (let j = 0; j < 4; j++) {
            const b = (j / 4) * Math.PI * 2, u = Math.cos(b) * 0.04, z = (Math.sin(b) * 0.05) / LEN[s];
            put(nx * r + ny * u, ny * r - nx * u, at + z, ny * Math.cos(b), -nx * Math.cos(b), Math.sin(b), red);
          }
          put(nx * (r + h), ny * (r + h), at + 0.05 / LEN[s], nx, ny, 0, thorn);
          for (let j = 0; j < 4; j++) idx.push(m + j, m + 4, m + ((j + 1) % 4));
        }
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("leg", new THREE.Float32BufferAttribute(leg, 4));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 2.6);
  return g;
})();

// ---------- Movimiento ----------
MOVES.patas = {
  head: `${HEAD}
attribute vec4 leg; vec3 lP; mat3 lR;
vec3 along(float p, float y) { return vec3(cos(p) * sin(y), sin(p), cos(p) * cos(y)); }
void crab() {
  float sg = leg.y, k = leg.z, big = leg.w, go = min(1., length(uGo));
  float y = sg * (1.02 + k * .62), out1 = .42 + (big - 1.) * 1.3;
  // Anda a trípodes: tres patas en el aire y tres apoyadas, por turnos
  float g = uStep * 1.25 + (k + (sg > 0. ? 1. : 0.)) * 3.1416 + k * .35, up = max(0., sin(g));
  float idle = pow(max(0., sin(uT * .8 + k * 2.1 + sg)), 12.); // parado, da golpecitos con alguna
  float kick = uRush + k * 2.1 + sg * 1.3, taps = uWind * max(0., sin(kick)); // antes de disparar, pataleo
  float lift = up * go * .55 + idle * .3 * (1. - go) + taps * .5;
  y += dot(uGo, vec2(cos(y), -sin(y))) * -cos(g) * .42 + uWind * .14 * sin(kick * .5);
  float reach = dot(uGo, vec2(sin(y), cos(y))) * -cos(g) * .28;
  float p1 = out1 + lift + uCurl * .5 + uOpen * .25, p2 = -1.08 + lift * .25 + reach - uCurl * .55 + uOpen * .3, p3 = -1.62 - lift * .35 + reach * .6 - uCurl * .8;
  vec3 a = vec3(sg * (.42 - .1 * abs(k - 1.)), .74, .2 - .3 * k);
  vec3 d1 = along(p1, y), d2 = along(p2, y), d3 = along(p3, y), d = d1; float l = ${LEN[0]} * big, p = p1; lP = a;
  if (leg.x > .5) { lP += d1 * ${LEN[0]} * big * .97; d = d2; l = ${LEN[1]} * big; p = p2; }
  if (leg.x > 1.5) { lP += d2 * ${LEN[1]} * big * .97; d = d3; l = ${LEN[2]} * big; p = p3; }
  lR = mat3(vec3(cos(y), 0., -sin(y)), vec3(-sin(p) * sin(y), cos(p), -sin(p) * cos(y)), d * l);
}`,
  start: "crab();", normal: "objectNormal = normalize(lR * vec3(objectNormal.xy, 0.) + normalize(lR[2]) * objectNormal.z);",
  place: "transformed = lP + lR * transformed;", ink: "lR * vec3(normal.xy, 0.) + normalize(lR[2]) * normal.z",
};
// Mangas y pinzas giran por el hombro (uArm: subida y echar adelante, izquierda y derecha) y el dedo pequeño por su bisagra (uPinch)
MOVES.pinzas = {
  head: `${HEAD} attribute float _piece; uniform vec4 uArm; uniform vec2 uPinch; vec3 aN;
  mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  vec3 arm(vec3 p) {
    aN = normal; if (_piece < .5) return p;
    float sg = sign(p.x); vec2 m = sg < 0. ? uArm.xy : uArm.zw;
    if (_piece > 2.5) { mat2 r = turn(-sg * (sg < 0. ? uPinch.x : uPinch.y)); vec2 h = vec2(sg * 1.385, 1.02); p.xy = h + r * (p.xy - h); aN.xy = r * aN.xy; }
    float k = smoothstep(.5, .85, abs(position.x)); vec2 s = vec2(sg * .62, .74);
    mat2 r = turn(sg * m.x * k), f = turn(m.y * k);
    p.xy = s + r * (p.xy - s); aN.xy = r * aN.xy;
    p.yz = vec2(s.y, 0.) + f * (p.yz - vec2(s.y, 0.)); aN.yz = f * aN.yz;
    // Agarre: los brazos giran hacia delante y se cierran a tus lados
    mat2 g = turn(sg * uHug * k * 1.32); p.xz = vec2(s.x, 0.) + g * (p.xz - vec2(s.x, 0.)); aN.xz = g * aN.xz;
    return p;
  }`,
  start: "", normal: "", place: "transformed = arm(transformed);", ink: "aN",
};

// Cuello: sale de la camisa y se mete bajo la mandíbula, más oscuro arriba, donde le da sombra la cabeza
const neckGeo = (() => {
  const g = new THREE.LatheGeometry([[0.33, -0.2], [0.3, 0], [0.275, 0.16], [0.28, 0.34], [0.31, 0.56]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
  const P = g.attributes.position, col: number[] = [], skin = new THREE.Color("#d98058"), dark = new THREE.Color("#8f452f"), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const side = Math.abs(P.getX(i)) / 0.3;
    c.copy(skin).lerp(dark, Math.min(1, THREE.MathUtils.smoothstep(P.getY(i), 0.08, 0.36) * 0.75 + side * side * 0.35));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
})();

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
const LINE = 0.03, GOLD = new THREE.Color("#ffd700"), flat = new THREE.Color("#ffffff"), here = new THREE.Vector3(), go = new THREE.Vector2(), arm = new THREE.Vector4(), pinch = new THREE.Vector2();

export function CangrejoPolitico({ health, maxHealth, special = false, dying = false, hitColor }: { health: number; maxHealth: number; special?: boolean; dying?: boolean; hitColor: string }) {
  const { nodes } = useGLTF(MODEL) as unknown as { nodes: Record<string, THREE.Mesh> };
  const [faces, suit, brows] = useTexture([FACES, SUIT, BROWS]);
  const attack = useAttack(), dig = useContext(DigContext);
  const look = useMemo(() => ({ phase: Math.random() * 20, speed: 4.2 + Math.random() * 1.4, size: 0.86 + Math.random() * 0.1 }), []);
  const kit = useMemo(() => {
    const u = { ...U(), uArm: { value: new THREE.Vector4() }, uPinch: { value: new THREE.Vector2() } };
    u.uT.value = look.phase;
    u.uBrows.value = brows;
    prepare(faces, suit, brows);
    const ink = (k: string) => move(new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), k, u, LINE);
    return {
      u,
      head: move(new THREE.MeshBasicMaterial({ map: faces }), "face", u),
      suit: move(new THREE.MeshBasicMaterial({ map: suit }), "pinzas", u),
      neck: new THREE.MeshBasicMaterial({ vertexColors: true }),
      shell: new THREE.MeshBasicMaterial({ map: suit }),
      legs: move(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), "patas", u),
      inkHead: ink("face"), inkSuit: move(new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), "pinzas", u, 0.022), inkShell: ink("none"), inkLegs: ink("patas"),
      depth: move(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), "patas", u),
    };
  }, [faces, suit, brows, look]);

  const root = useRef<THREE.Group>(null), torso = useRef<THREE.Group>(null), head = useRef<THREE.Group>(null), tongue = useRef<THREE.Group>(null);
  const walk = useRef({ on: false, x: 0, z: 0 });
  const mood = useRef(newFace());
  const hit = useRef(0);
  const last = useRef(health);
  const glow = useMemo(() => new THREE.Color(hitColor), [hitColor]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05), t = state.clock.elapsedTime + look.phase;
    if (health < last.current) hit.current = 1;
    last.current = health;
    hit.current = Math.max(0, hit.current - dt * 1.9);
    const k = hit.current, at = attack?.current, wind = at ? at.wind * at.wind * (3 - 2 * at.wind) : 0;
    const kick = at ? (1 - at.rec) * (1 - at.rec) : 0;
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
      u.uStep.value += dt * (2 + 13 * u.uGo.value.length());
    }
    u.uT.value += dt * look.speed * (0.55 + wind * 1.1 + (dying ? 1 : 0));
    u.uWind.value = wind;
    u.uOpen.value += (kick - u.uOpen.value) * Math.min(1, dt * 18);
    u.uCurl.value += ((dying ? 1 : k > 0.3 ? 0.35 : 0) - u.uCurl.value) * Math.min(1, dt * 9);
    if (wind > 0) u.uRush.value += dt * (16 + 34 * wind);

    const gr = at?.grab ?? null, dizzy = gr === "free" || gr === "miss";
    u.uHug.value += ((gr === "hold" || (gr === "fling" && grab.t < 0.6) ? 1 : 0) - u.uHug.value) * Math.min(1, dt * 16);
    // ---- Pinzas ---- (+ = cerrada; brazos: + = arriba, + = adelante)
    const d = dig?.current, beat = t * 2.3;
    if (dying) {
      arm.set(0.35 + Math.sin(t * 24) * 0.25, 0.2, 0.35 - Math.sin(t * 24) * 0.25, 0.2);
      pinch.set(-0.35, -0.35);
    } else if (d?.mode === "dig") {
      // Escarba a golpes alternos para salir del suelo
      const a = Math.sin(d.t * 14);
      arm.set(0.8, a * 0.7, 0.8, -a * 0.7);
      pinch.set(0.1 + 0.3 * Math.sin(d.t * 18), 0.1 - 0.3 * Math.sin(d.t * 18));
    } else if (d?.mode === "cheer") {
      const a = Math.sin(d.t * 16) * 0.15, s = Math.max(0, Math.sin(d.t * 26));
      arm.set(0.4 + a, 0, 0.4 - a, 0);
      pinch.set(0.42 - s * 0.7, 0.42 - s * 0.7);
    } else if (gr === "hold" || (gr === "fling" && grab.t < 0.6)) {
      // Te tiene cogido entre las dos pinzas
      arm.set(-0.5 + Math.sin(t * 23) * 0.04, 0.1, -0.5 - Math.sin(t * 23) * 0.04, 0.1);
      pinch.set(0.2, 0.2);
    } else if (gr === "fling") {
      arm.set(0.45, 0, 0.45, 0);
      pinch.set(Math.sin(t * 26) > 0 ? 0.45 : -0.3, Math.sin(t * 26 + 2) > 0 ? 0.45 : -0.3);
    } else if (gr === "leap" || gr === "crouch") {
      arm.set(0.3, gr === "leap" ? 0.5 : -0.4, 0.3, gr === "leap" ? 0.5 : -0.4);
      pinch.set(-0.35, -0.35);
    } else if (dizzy) {
      arm.set(-0.35 + Math.sin(t * 5) * 0.08, 0.2, -0.35 - Math.sin(t * 5) * 0.08, 0.2);
      pinch.set(-0.2, -0.2);
    } else if (k > 0.12) {
      // Tocado: se protege encogiendo los brazos hacia delante
      arm.set(0.15 + Math.sin(t * 30) * 0.12, 0.55 * k, 0.15 - Math.sin(t * 30) * 0.12, 0.55 * k);
      pinch.set(-0.3, -0.3);
    } else if (at && at.rec < 0.6) {
      // Dispara: lanza las dos hacia delante y las cierra de golpe
      arm.set(-0.1, 1.05 * kick, -0.1, 1.05 * kick);
      pinch.set(0.45, 0.45);
    } else if (wind > 0) {
      // Cargando: las echa atrás y las chasquea cada vez más deprisa
      const s = Math.sin(u.uRush.value * 0.9);
      arm.set(0.3 * wind + s * 0.12 * wind, -0.45 * wind, 0.3 * wind - s * 0.12 * wind, -0.45 * wind);
      pinch.set(s > 0 ? 0.45 : -0.35, s > 0 ? -0.35 : 0.45);
    } else {
      // Tranquilo: las mece y de vez en cuando da dos chasquidos, primero una y luego la otra
      const snap = (q: number) => { const v = ((q % 1) + 1) % 1; return v < 0.24 ? Math.max(0, Math.sin((v / 0.12) * Math.PI * 2 - 0.6)) : 0; };
      arm.set(Math.sin(beat) * 0.12, Math.sin(beat * 0.7) * 0.16, Math.sin(beat + 1.4) * 0.12, Math.sin(beat * 0.7 + 1.9) * 0.16);
      pinch.set(-0.12 + 0.57 * snap(t * 0.55), -0.12 + 0.57 * snap(t * 0.55 + 0.5));
    }
    u.uArm.value.lerp(arm, Math.min(1, dt * 22));
    u.uPinch.value.lerp(pinch, Math.min(1, dt * 34));

    if (gr === "fling" && mood.current.act !== "risa") Object.assign(mood.current, { act: "risa", t: 0 });
    const upset = dizzy ? 0.3 : gr === "hold" && grab.meter > 0.65 ? 0.2 : 0;
    face(mood.current, u, at, gr === "hold" && !upset ? 0.5 : gr === "crouch" ? 0.9 : wind, Math.max(k, upset), dying, t, dt, tongue.current, -0.52);
    // Tocado: se tiñe del color de la vida que le queda
    const hurt = (health < maxHealth ? 0.22 : 0) + k * 0.45;
    kit.head.color.copy(flat).lerp(glow, hurt);
    kit.suit.color.copy(kit.head.color);
    kit.neck.color.copy(kit.head.color);
    kit.shell.color.copy(special ? GOLD : kit.head.color);
    kit.legs.emissive.copy(special ? GOLD : glow).multiplyScalar(special ? 0.4 : hurt * 0.8);
    if (torso.current) {
      const g = u.uGo.value, st = u.uStep.value, l = g.length();
      torso.current.position.y = Math.abs(Math.sin(st * 1.25)) * 0.06 * l + Math.sin(t * 2.1) * 0.02 - wind * 0.08;
      torso.current.rotation.set(g.y * 0.08 + Math.sin(t * 2.1) * 0.02, 0, -g.x * 0.08 + Math.sin(st * 1.25) * 0.05 * l + Math.sin(t * 2.6) * 0.03);
    }
    if (head.current) {
      head.current.rotation.set(-0.12 + Math.sin(t * 2.1) * 0.04 + Math.sin(t * 18) * 0.18 * k - mood.current.jaw * 0.09 + Math.sin(t * 43) * 0.05 * wind, Math.sin(t * 1.3) * 0.14, Math.sin(t * 2.6 + 0.6) * 0.07 + Math.sin(t * 22) * 0.3 * k);
      const sq = 1 + Math.sin(t * 25) * 0.1 * k + wind * 0.05;
      head.current.scale.set(sq, 2 - sq, sq);
    }
  });

  const H = nodes.cabeza.geometry, B = nodes.cuerpo.geometry, S = nodes.caparazon.geometry;
  return (
    <group ref={root} position={[0, -0.47, 0]} rotation={[0, Math.PI, 0]} scale={look.size}>
      <mesh geometry={legs} material={kit.legs} customDepthMaterial={kit.depth} castShadow />
      <mesh geometry={legs} material={kit.inkLegs} />
      <group ref={torso}>
        <group position={[0, 1.1, 0.16]} rotation={[-0.5, 0, 0]} scale={[1.25, 0.95, 0.85]}>
          <mesh geometry={S} material={kit.shell} castShadow />
          <mesh geometry={S} material={kit.inkShell} />
        </group>
        <group position={[0, 1.16, -0.12]} rotation={[-0.08, 0, 0]}>
          <mesh geometry={B} material={kit.suit} castShadow />
          <mesh geometry={B} material={kit.inkSuit} />
          <mesh geometry={neckGeo} material={kit.neck} position={[0, 0.88, 0.02]} />
          <mesh geometry={neckGeo} material={kit.inkShell} position={[0, 0.88, 0.02]} />
          <group ref={head} position={[0, 1.02, 0.03]}>
            <group position={[0, 0.66, 0.03]} scale={0.8}>
              <mesh geometry={H} material={kit.head} castShadow />
              <mesh geometry={H} material={kit.inkHead} />
              <group ref={tongue} position={[0, -0.52, 0.5]} visible={false}>
                <mesh geometry={tongueGeo} material={tongueMat} />
                <mesh geometry={tongueGeo} material={tongueInk} />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
useGLTF.preload(MODEL);

// Lo deja cargado y con los shaders compilados mientras se ve la portada, para que no haya tirón al salir el primero
export function CangrejoReady() {
  useGLTF(MODEL);
  useTexture([FACES, SUIT, BROWS]);
  const warm = useArcadeGame((s) => s.phase === "menu" && s.level === 1);
  return warm ? <group position={[0, -9, 2]}><CangrejoPolitico health={1} maxHealth={1} hitColor="#ffff00" /></group> : null;
}
