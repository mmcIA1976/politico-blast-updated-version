import { useContext, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { useAttack } from "./AttackFx";
import { WINDUPS, newArms, stepArms, type Hand } from "./brazos";
import { grab } from "./grab";
import { toonRamp } from "./comic";
import { U, face, newFace, tongueGeo, tongueInk, tongueMat } from "./PulpoPolitico";
import { DigContext } from "./SpawnFx";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

// El cangrejo de la escena de Valencia como enemigo: los mismos modelos, aligerados, con su
// esqueleto. Los gestos los decide face(), la misma del pulpo y del cangrejo dibujado; aquí se
// pasan a los huesos y a las expresiones del modelo.
const FILES = ["/models/cangrejo_vivo_torso.glb", "/models/cangrejo_vivo_patas.glb"];
const V = THREE.Vector3, Q = THREE.Quaternion, { clamp, lerp } = THREE.MathUtils;
const HEAD = 1.74; // tamaño de la cabeza respecto al modelo
const DROP = 0.4075; // el torso va hundido en el caparazón
const GOLD = new THREE.Color("#ffd700"), white = new THREE.Color("#ffffff"), Y = new V(0, 1, 0), Z = new V(0, 0, 1), DOWN = new V(0, -1, 0);
const q1 = new Q(), q2 = new Q(), q3 = new Q(), a1 = new V(), a2 = new V(), a3 = new V(), d1 = new V(), e1 = new V(), here = new V(), go = new THREE.Vector2(), m1 = new THREE.Matrix4(), one = new V();

// Gira un hueso un tanto visto desde el mundo
export function spin(o: THREE.Object3D, d: THREE.Quaternion) {
  o.parent!.getWorldQuaternion(q3);
  o.quaternion.premultiply(q3).premultiply(d).premultiply(q3.invert());
  o.updateMatrixWorld(true);
}
// Lleva la muñeca a un punto doblando el codo hacia abajo
export function reach(up: THREE.Object3D, low: THREE.Object3D, hand: THREE.Object3D, to: THREE.Vector3) {
  a1.setFromMatrixPosition(up.matrixWorld); a2.setFromMatrixPosition(low.matrixWorld); a3.setFromMatrixPosition(hand.matrixWorld);
  const l1 = a1.distanceTo(a2), l2 = a2.distanceTo(a3);
  d1.subVectors(to, a1);
  const D = clamp(d1.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.999);
  d1.normalize();
  const x = (l1 * l1 + D * D - l2 * l2) / (2 * D), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
  e1.copy(DOWN).addScaledVector(d1, d1.y).normalize();
  e1.multiplyScalar(h).addScaledVector(d1, x); // codo, desde el hombro
  spin(up, q1.setFromUnitVectors(a2.sub(a1).normalize(), a3.copy(e1).normalize()));
  a2.setFromMatrixPosition(low.matrixWorld); a3.setFromMatrixPosition(hand.matrixWorld);
  d1.multiplyScalar(D).add(a1).sub(a2).normalize();
  spin(low, q1.setFromUnitVectors(a3.sub(a2).normalize(), d1));
}

type Bones = Record<string, THREE.Object3D>;
let legs: THREE.BufferGeometry | null = null; // caparazón, patas y pinzas en una sola malla
function makeRig(torsoG: any, legsG: any) {
  const u = { ...U(), uBrowB: { value: new THREE.Vector4() } };
  const root = new THREE.Group(), find = (g: any, o: any) => {
    // Los nombres del archivo, sin los cambios que hace three.js
    const b: Bones = {}, src: any[] = [], dst: any[] = [];
    g.scene.traverse((n: any) => src.push(n));
    o.traverse((n: any) => dst.push(n));
    src.forEach((n, i) => n.isBone && (b[g.parser.json.nodes[g.parser.associations.get(n).nodes].name] = dst[i]));
    return b;
  };
  const T = clone(torsoG.scene), C = clone(legsG.scene), tb = find(torsoG, T), cb = find(legsG, C);
  const skins = (o: THREE.Object3D) => { const l: THREE.SkinnedMesh[] = []; o.traverse((m: any) => m.isSkinnedMesh && l.push(m)); return l; };
  const body = skins(T)[0], parts = skins(C);
  legs ??= mergeGeometries(parts.map((p) => p.geometry))!;
  const shell = new THREE.SkinnedMesh(legs, parts[0].material);
  shell.bind(parts[0].skeleton, parts[0].bindMatrix);
  parts[0].parent!.add(shell);
  parts.forEach((p) => p.removeFromParent());
  const eyes = body.skeleton.bones.map((b, i) => (b === tb["Eye.L"] || b === tb["Eye.R"] ? i : -1)).filter((i) => i >= 0);
  const patch = (m: THREE.Material, person: boolean, ink: number) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uBrowB: u.uBrowB });
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\n${person ? "attribute float _ceja; uniform vec4 uBrowB; varying float vEye;" : ""}`)
        .replace("#include <begin_vertex>", `vec3 transformed = position + normal * ${ink.toFixed(4)};
          ${person ? `vEye = (abs(skinIndex.x - ${eyes[0]}.) < .5 || abs(skinIndex.x - ${eyes[1]}.) < .5) && skinWeight.x > .6 ? 1. : 0.;
          if (abs(_ceja) > .5) { // cada ceja sube, baja y se inclina por su cuenta
            vec2 b = _ceja > 0. ? uBrowB.xy : uBrowB.zw, c = vec2(_ceja * .046, 1.597), p = transformed.xy - c;
            float a = b.y * _ceja; transformed.xy = c + vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)) + vec2(0., b.x); transformed.z += .004;
          }` : ""}`);
      if (person && !ink)
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vEye;").replace("#include <map_fragment>", `#include <map_fragment>
          { vec3 c = diffuseColor.rgb; float skin = smoothstep(.18, .38, c.r - c.b) * smoothstep(.02, .1, c.r - c.g) * (1. - step(.5, vEye));
          diffuseColor.rgb = mix(c, vec3(c.r * 1.02, c.g * .5, c.b * .45), skin * .4);
          float l = dot(c, vec3(.33)); if (vEye > .5) diffuseColor.rgb = l > .12 ? vec3(1., .82, .08) * (.55 + l * .6) : vec3(.04, .02, 0.); }`);
    };
    m.customProgramCacheKey = () => `vivo${person}${ink}`;
    return m;
  };
  const mats: THREE.MeshToonMaterial[] = [];
  for (const [m, person] of [[body, true], [shell, false]] as const) {
    const map = (m.material as THREE.MeshStandardMaterial).map;
    m.material = patch(new THREE.MeshToonMaterial({ map, gradientMap: toonRamp, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.38, side: THREE.DoubleSide }), person, 0);
    mats.push(m.material as THREE.MeshToonMaterial);
    m.castShadow = true;
    const k = new THREE.SkinnedMesh(m.geometry, patch(new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }), person, person ? 0.0075 : 0.01));
    k.bind(m.skeleton, m.bindMatrix);
    k.morphTargetInfluences = m.morphTargetInfluences;
    m.parent!.add(k);
    m.frustumCulled = k.frustumCulled = false;
  }
  T.position.y = -DROP;
  root.add(T, C);
  root.updateMatrixWorld(true);
  const rest = [...Object.values(tb), ...Object.values(cb)].map((o) => [o, o.position.clone(), o.quaternion.clone()] as const);
  // Ejes de las patas, en coordenadas de cada hueso
  const local = (o: THREE.Object3D, axis: THREE.Vector3) => axis.clone().applyQuaternion(o.getWorldQuaternion(new Q()).invert());
  const limbs = ([["L", 1], ["R", -1]] as const).flatMap(([s, g]) => [0.75, 0, -0.75].map((y, i) => {
    const b = [1, 2, 3].map((j) => cb[`Pata_${s}${i + 1}_${j}`]), up = new V(-Math.sin(y), 0, Math.cos(y) * g).normalize();
    return { b, up: b.map((o) => local(o, up)), yaw: local(b[0], Y), out: new THREE.Vector2(Math.cos(y) * g, Math.sin(y)), g, k: i };
  }));
  const arms = ([["L", 1], ["R", -1]] as const).map(([s, g]) => {
    const up = tb[`UpperArm.${s}`], low = tb[`LowerArm.${s}`], hand = tb[`Hand.${s}`], claw = cb[`Pinza_${s}`], thumb = cb[`PinzaDedo_${s}`];
    const hinge = local(thumb, Z), q = [up.quaternion.clone(), low.quaternion.clone()], rest = claw.matrixWorld.clone();
    reach(up, low, hand, new V(0.665 * g, 0.93, 0.1));
    const fit = low.matrixWorld.clone().invert().multiply(rest);
    up.quaternion.copy(q[0]); low.quaternion.copy(q[1]);
    return { g, up, low, hand, claw, thumb, hinge, bend: local(claw, Z), fit, at: new V(0.6 * g, 0.93, 0.15), pinch: 0, tilt: 0 };
  });
  // La lengua cuelga de la cabeza
  const tongue = new THREE.Group();
  tongue.add(new THREE.Mesh(tongueGeo, tongueMat), new THREE.Mesh(tongueGeo, tongueInk));
  tongue.visible = false;
  root.updateMatrixWorld(true);
  tongue.applyMatrix4(m1.copy(tb.Head.matrixWorld).invert().multiply(new THREE.Matrix4().makeTranslation(0, 1.452 - DROP, 0.1)));
  tb.Head.add(tongue);
  tb.Head.scale.setScalar(HEAD); // un poco cabezón: tiene más gracia y se le ven mejor los gestos
  return { root, u, mats, tb, cb, rest, limbs, arms, tongue, morph: body.morphTargetInfluences! };
}
type Rig = ReturnType<typeof makeRig>;
const spare: Rig[] = []; // se reutilizan, para no construir nada en plena partida

export function CangrejoVivo({ health, maxHealth, special = false, dying = false, hitColor, crowd = false }: { health: number; maxHealth: number; special?: boolean; dying?: boolean; hitColor: string; crowd?: boolean }) {
  const g = useGLTF(FILES) as any[];
  const rig = useMemo(() => spare.pop() ?? makeRig(g[0], g[1]), [g]);
  useEffect(() => () => void spare.push(rig), [rig]);
  const attack = useAttack(), dig = useContext(DigContext);
  const look = useMemo(() => ({ phase: Math.random() * 20, size: 2.15 + Math.random() * 0.2 }), []);
  const box = useRef<THREE.Group>(null);
  const s = useRef({ wait: 0, tick: Math.floor(Math.random() * 3), on: false, x: 0, z: 0, step: 0, gx: 0, gz: 0, hit: 0, last: health, curl: 0, rush: 0, turn: 0, lean: 0, mood: newFace(), arms: newArms(), mouth: 0, eye: [0, 0] });
  const glow = useMemo(() => new THREE.Color(hitColor), [hitColor]);

  useFrame((state, delta) => {
    if (!box.current) return;
    // En el grupo del final están lejos y son muchos: cada uno se mueve un fotograma de cada tres
    const w0 = s.current;
    w0.wait += delta;
    if (crowd && ++w0.tick % 3) return;
    const dt = Math.min(w0.wait, 0.05), t = state.clock.elapsedTime + look.phase, w = w0;
    w.wait = 0;
    if (health < w.last) w.hit = 1;
    w.last = health;
    w.hit = Math.max(0, w.hit - dt * 1.9);
    const k = w.hit, at = attack?.current, wind = at ? at.wind * at.wind * (3 - 2 * at.wind) : 0, kick = at ? (1 - at.rec) ** 2 : 0, d = dig?.current, gr = at?.grab ?? null, dizzy = gr === "free" || gr === "miss";
    // Pasos: según lo que se ha movido, visto desde él
    box.current.getWorldPosition(here);
    const e = box.current.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1, vx = w.on ? (here.x - w.x) / Math.max(dt, 0.004) : 0, vz = w.on ? (here.z - w.z) / Math.max(dt, 0.004) : 0;
    Object.assign(w, { on: true, x: here.x, z: here.z });
    go.set((vx * e[0] + vz * e[2]) / l, (vx * e[8] + vz * e[10]) / l).multiplyScalar(Math.hypot(vx, vz) > 40 ? 0 : 1 / 4.5);
    if (go.length() > 1) go.normalize();
    const f = 1 - Math.exp(-dt * 7);
    w.gx += (go.x - w.gx) * f; w.gz += (go.y - w.gz) * f;
    const pace = Math.hypot(w.gx, w.gz);
    w.step += dt * (2 + 13 * pace);
    w.rush += wind > 0 ? dt * (16 + 34 * wind) : 0;
    w.curl += ((dying ? 1 : k > 0.3 ? 0.3 : 0) - w.curl) * Math.min(1, dt * 9);

    // Las cuentas se hacen con él en el origen; al final vuelve a su sitio
    const r = rig, home = r.root.parent;
    r.root.parent = null;
    r.root.scale.setScalar(1);
    r.root.position.set(0, Math.abs(Math.sin(w.step * 1.25)) * 0.03 * pace - wind * 0.04, 0);
    for (const [o, p, q] of r.rest) { o.position.copy(p); o.quaternion.copy(q); }
    r.root.updateMatrixWorld(true);
    // Lo que hace con los brazos (brazos.ts); el cuerpo acompaña
    const calm = !dying && !gr && !d?.mode && k <= 0.12 && wind <= 0 && !(at && at.rec < 0.6);
    const act = stepArms(w.arms, calm ? dt : 0), side = w.arms.side;
    if (wind > 0) { act.turn = act.lean = 0; WINDUPS[w.arms.wind](Math.sin(w.rush * 0.9), act); }
    w.turn += ((calm || wind > 0 ? act.turn * side : 0) - w.turn) * Math.min(1, dt * 12);
    w.lean += ((calm ? act.lean * side : 0) - w.lean) * Math.min(1, dt * 12);
    // Tronco y cabeza
    const breath = Math.sin(t * 2.1), shiver = Math.sin(t * 43) * 0.03 * wind;
    spin(r.tb.Spine, q1.setFromEuler(new THREE.Euler(breath * 0.02 + wind * -0.12 + kick * 0.2 + w.gz * 0.05, 0, Math.sin(t * 2.6) * 0.04 - w.gx * 0.05 + shiver - w.lean)));
    spin(r.tb.Chest, q1.setFromEuler(new THREE.Euler(wind * -0.08 + kick * 0.15 + k * 0.12, Math.sin(t * 1.1) * 0.06 + w.turn, 0)));
    spin(r.tb.Head, q1.setFromEuler(new THREE.Euler(-0.1 + breath * 0.04 + Math.sin(t * 18) * 0.16 * k - r.u.uJaw.value * 0.12 - wind * 0.1, Math.sin(t * 1.3) * 0.2 * (1 - wind) - w.turn * 0.7, Math.sin(t * 2.6 + 0.6) * 0.09 + Math.sin(t * 22) * 0.22 * k + w.lean * 0.6)));

    // ---- Cara ----
    if (gr === "fling" && w.mood.act !== "risa") Object.assign(w.mood, { act: "risa", t: 0 });
    const upset = dizzy ? 0.3 : gr === "hold" && grab.meter > 0.65 ? 0.2 : 0;
    face(w.mood, r.u, at, gr === "hold" && !upset ? 0.5 : gr === "crouch" ? 0.9 : wind, Math.max(k, upset), dying, t, dt, null);
    const row = r.u.uRow.value, base = row.x >= 3 ? 3 : 0, brow = r.u.uBrow.value, M = r.morph;
    [row.x, row.y].forEach((v, i) => { w.eye[i] += ((base ? (v > 3 ? 1 : 0) : [0, 0.45, 1][v] ?? 0) - w.eye[i]) * Math.min(1, dt * 26); });
    r.tb["Eyelid.L"].rotateX(w.eye[0] * 1.08); r.tb["Eyelid.R"].rotateX(w.eye[1] * 1.08);
    w.mouth += ((row.z - base >= 2 ? 1 : row.z - base >= 1 ? 0.4 : 0) - w.mouth) * Math.min(1, dt * 22);
    const jaw = Math.max(w.mouth * 0.3, w.mood.jaw * 0.42);
    r.tb.Jaw.rotateX(jaw);
    const scared = base > 0 ? 1 : 0, ease = Math.min(1, dt * 14);
    M[0] += ((scared ? 0 : 0.35 + wind * 0.65) - M[0]) * ease;
    M[1] += ((scared || wind > 0 ? 0 : 0.75) - M[1]) * ease;
    M[2] += (scared * 0.9 - M[2]) * ease;
    r.u.uBrowB.value.set(brow.x * 0.016, brow.y * 0.5, brow.z * 0.016, brow.w * 0.5);
    const out = w.mood.tongue;
    r.tongue.visible = out > 0.05;
    r.tongue.scale.set(0.24, 0.24, 0.24 * Math.max(0.1, out) * 1.15);
    r.tongue.rotation.set(jaw * 0.6 + Math.sin(t * 16) * 0.12 * out, Math.sin(t * 9) * 0.3 * out, 0);

    // ---- Brazos y pinzas ---- (+ = cerrada)
    r.arms.forEach((a, i) => {
      const o = i * 1.9, h: Hand = a.g === side ? act.main : act.off;
      let { x, y, z, p, b } = h;
      if (dying) { x = 0.55; y = 1.15 + Math.sin(t * 24 + o) * 0.15; z = 0.1; p = -0.35; }
      else if (d?.mode === "dig") { const v = Math.sin(d.t * 14 + i * Math.PI); x = 0.4; y = 1.3 + v * 0.1; z = 0.1 + v * 0.2; p = 0.1 + 0.3 * Math.sin(d.t * 18 + i * Math.PI); }
      else if (d?.mode === "cheer") { x = 0.48; y = 1.28 + Math.sin(d.t * 16 + o) * 0.06; z = 0.05; p = 0.42 - Math.max(0, Math.sin(d.t * 26)) * 0.7; }
      else if (gr === "hold") { x = 0.2 + Math.sin(t * 23 + o) * 0.015; y = 0.98 + Math.sin(t * 17) * 0.03; z = 0.6; p = 0.12; }
      else if (gr === "fling") { x = grab.t < 0.6 ? 0.2 : 0.5; y = grab.t < 0.6 ? 1.05 : 1.3; z = grab.t < 0.6 ? 0.6 : 0.1; p = grab.t < 0.6 ? 0.12 : snapQ(t + i * 0.1); }
      else if (gr === "leap" || gr === "crouch") { x = 0.55; y = gr === "leap" ? 1.25 : 0.8; z = gr === "leap" ? 0.3 : -0.1; p = -0.38; }
      else if (dizzy) { x = 0.58; y = 0.72 + Math.sin(t * 5 + o) * 0.05; z = 0.2; p = -0.2; }
      else if (k > 0.12) { x = lerp(x, 0.3, k); y = lerp(y, 1.1, k) + Math.sin(t * 30 + o) * 0.03; z = lerp(z, 0.42, k); p = -0.3; }
      else if (at && at.rec < 0.6) {
        // Unos disparan lanzando las dos y otros solo una
        const go = w.arms.shot === 0 || a.g === side ? kick : -0.35 * kick;
        x = lerp(0.55, 0.28, go); y = 0.98; z = lerp(0.18, 0.6, go); p = go > 0 ? 0.48 : -0.38; b = 0;
      }
      if (!calm && wind <= 0) b = 0;
      a.at.lerp(e1.set(x * a.g, y, z), Math.min(1, dt * 16));
      a.tilt += (b - a.tilt) * Math.min(1, dt * 16);
      a.pinch += (p - a.pinch) * Math.min(1, dt * 34);
      reach(a.up, a.low, a.hand, one.copy(a.at));
      m1.multiplyMatrices(a.low.matrixWorld, a.fit).premultiply(q2m(a.claw.parent!));
      m1.decompose(a.claw.position, a.claw.quaternion, one);
      a.claw.quaternion.multiply(q1.setFromAxisAngle(a.bend, -a.tilt * a.g));
      a.thumb.quaternion.multiply(q1.setFromAxisAngle(a.hinge, -a.pinch * a.g));
    });

    // ---- Patas ---- a trípodes: tres en el aire y tres apoyadas, por turnos
    const run = Math.min(1, pace);
    for (const c of r.limbs) {
      const ph = w.step * 1.25 + (c.k + (c.g > 0 ? 1 : 0)) * Math.PI + c.k * 0.35, up = Math.max(0, Math.sin(ph)), idle = Math.pow(Math.max(0, Math.sin(t * 2.6 + c.k * 2.1 + c.g)), 12);
      const beat = w.rush + c.k * 2.1 + c.g * 1.3, lift = up * run * 0.5 + idle * 0.25 * (1 - run) + wind * Math.max(0, Math.sin(beat)) * 0.45;
      const swing = -Math.cos(ph), out = (w.gx * c.out.x + w.gz * c.out.y) * swing * 0.25, side = (w.gx * c.out.y - w.gz * c.out.x) * swing * 0.4;
      c.b[0].quaternion.multiply(q1.setFromAxisAngle(c.yaw, side)).multiply(q2.setFromAxisAngle(c.up[0], lift + w.curl * 0.55 + kick * 0.2));
      c.b[1].quaternion.multiply(q1.setFromAxisAngle(c.up[1], lift * 0.2 + out - w.curl * 0.8 + kick * 0.2));
      c.b[2].quaternion.multiply(q1.setFromAxisAngle(c.up[2], -lift * 0.3 + out * 0.6 - w.curl * 0.9));
    }

    // Tocado: se tiñe del color de la vida que le queda
    const hurt = (health < maxHealth ? 0.2 : 0) + k * 0.45;
    for (const m of r.mats) {
      m.color.copy(white).lerp(glow, hurt);
      if (special) m.color.lerp(GOLD, 0.35);
      m.emissiveIntensity = 0.38 + hurt * 0.5;
      m.emissive.copy(m.color);
    }
    r.root.position.y = r.root.position.y * look.size;
    r.root.scale.setScalar(look.size);
    r.root.parent = home;
    r.root.updateMatrixWorld(true);
  });

  return (
    <group ref={box} position={[0, -0.47, 0]} rotation={[0, Math.PI, 0]}>
      <primitive object={rig.root} dispose={null} />
    </group>
  );
}
const snapQ = (t: number) => (Math.sin(t * 26) > 0 ? 0.48 : -0.38);
const inv = new THREE.Matrix4();
const q2m = (o: THREE.Object3D) => inv.copy(o.matrixWorld).invert();
useGLTF.preload(FILES);

// Dos compilados mientras se ve la portada, y el resto (los del grupo del final) uno por fotograma
// al entrar en Valencia o Bilbao, todavía bajo el cartel del nivel
let built = 0;
export function VivoReady() {
  const g = useGLTF(FILES) as any[];
  const warm = useArcadeGame((s) => s.phase === "menu" && s.level === 1);
  const level = useArcadeGame((s) => s.level);
  useFrame(() => {
    if ((level === 4 || level === 6) && built < 12) {
      built++;
      spare.push(makeRig(g[0], g[1]));
    }
  });
  return warm ? <group position={[0, -9, 2]}>{[0, 1].map((i) => <CangrejoVivo key={i} health={1} maxHealth={1} hitColor="#ffff00" />)}</group> : null;
}
