import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { JEFA, jefa, jefaBody } from "./jefa";
import { fallPose } from "./finaleMoves";
import { PBR, pbrTexture, shellPatch } from "./pbr";
import { reach, spin } from "./CangrejoVivo";

// La jefa final: medio político, medio ciempiés (models/jefa.glb). El cuerpo de ciempiés lleva sus
// animaciones; los brazos, la cabeza y la cara de la mujer se calculan aquí según el momento.
const MODEL = "/models/jefa.glb", TEX = ["/textures/jefa_cuerpo.webp", "/textures/jefa_torso.webp", "/textures/jefa_furia.webp", PBR.shell];
const HEAD = 1.55, HAND = 1.3; // cabezona y de manos grandes, para que se le lean los gestos
export type JefaClip = "Reposo" | "Reptar" | "Coletazo" | "Desenroscar" | "Embestida" | "Golpe_recibido" | "Muerte";
export type JefaGesture = "discurso" | "senalar" | "punos" | "jarras" | "aplaudir" | "rugir" | "lanzar" | "susto";
export type JefaPose = { clip: JefaClip; time: number | null; gesture: JefaGesture; k: number; rage: number; laugh: number; hit: number; look: number };
const { lerp, clamp, smoothstep: smooth } = THREE.MathUtils;
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), white = new THREE.Color("#fff"), hot = new THREE.Color("#ff5a48");
const LOOP = new Set<JefaClip>(["Reposo", "Reptar"]);
const FINGERS = ["Index", "Middle", "Ring", "Pinky"];
type Arm = { x: number; y: number; z: number; curl: number; index: number; aim: [number, number, number] | null };

function makeRig(gltf: any, tex: THREE.Texture[]) {
  const scene = gltf.scene as THREE.Group, u = { uFury: { value: 0 }, uFuryMap: { value: tex[2] } }, b: Record<string, THREE.Object3D> = {};
  pbrTexture(tex[3], false, 4);
  for (const t of tex.slice(0, 3)) (t.colorSpace = THREE.SRGBColorSpace), (t.flipY = false), (t.anisotropy = 4), (t.needsUpdate = true);
  // three.js quita los puntos de los nombres: se recuperan los del archivo
  const real = new Map<string, string>(gltf.parser.json.nodes.map((n: any) => [THREE.PropertyBinding.sanitizeNodeName(n.name ?? ""), n.name]));
  const skins: THREE.SkinnedMesh[] = [];
  scene.traverse((o: any) => {
    if (o.isBone) b[real.get(o.name) ?? o.name] = o;
    if (o.isSkinnedMesh) skins.push(o);
  });
  const torso = skins.find((m) => m.morphTargetInfluences?.length)!, body = skins.find((m) => m !== torso)!;
  const mats = [body, torso].map((m, i) => {
    // El cuerpo de ciempiés es PBR; la mujer sigue en estilo cómic
    const mat = !i ? new THREE.MeshStandardMaterial({ map: tex[0], normalMap: tex[3], normalScale: new THREE.Vector2(1.7, 1.7), roughness: 0.78, emissive: "#ffffff", emissiveMap: tex[0], emissiveIntensity: 0.42, side: THREE.DoubleSide }) : new THREE.MeshToonMaterial({ map: tex[i], gradientMap: toonRamp, emissive: "#ffffff", emissiveMap: tex[i], emissiveIntensity: i ? 0.45 : 0.6, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s: Parameters<THREE.Material["onBeforeCompile"]>[0]) => {
      Object.assign(s.uniforms, u);
      if (!i) shellPatch(s);
      // La mujer cambia a su textura de furia; el cuerpo, que no tiene, se tiñe de rojo vivo
      const rage = i ? "vec3 rage = texture2D(uFuryMap, vMapUv).rgb;" : "vec3 base = texture2D(map, vMapUv).rgb; vec3 rage = base * vec3(1.9, .62, .5) + vec3(.10, 0., 0.);";
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uFury; uniform sampler2D uFuryMap;")
        .replace("#include <map_fragment>", `#include <map_fragment>\n${rage} diffuseColor.rgb = mix(diffuseColor.rgb, rage * diffuse, uFury);`)
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= mix(texture2D(emissiveMap, vEmissiveMapUv).rgb, rage, uFury);");
    };
    mat.customProgramCacheKey = () => `jefa${i}`;
    m.material = mat;
    m.castShadow = true;
    m.frustumCulled = false;
    const im = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
    im.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normal * ${i ? ".006" : ".009"};`); };
    im.customProgramCacheKey = () => `jefaTinta${i}`;
    const k = new THREE.SkinnedMesh(m.geometry, im);
    k.bind(m.skeleton, m.bindMatrix);
    if (i) k.morphTargetInfluences = m.morphTargetInfluences;
    k.frustumCulled = false;
    m.parent!.add(k);
    return mat;
  });
  scene.updateMatrixWorld(true);
  // Eje con el que se cierra cada dedo, y hacia dónde apunta la mano en reposo
  const curl: Record<string, THREE.Vector3> = {}, fwd: Record<string, THREE.Vector3> = {};
  for (const s of ["L", "R"]) {
    const w = (n: string) => new THREE.Vector3().setFromMatrixPosition(b[`${n}.${s}`].matrixWorld);
    const dir = w("Middle1").sub(w("Hand")).normalize(), across = w("Index1").sub(w("Pinky1")).normalize().multiplyScalar(s === "L" ? 1 : -1);
    fwd[s] = dir.clone().applyQuaternion(b[`Hand.${s}`].getWorldQuaternion(q1).invert());
    for (const f of FINGERS) for (const i of [1, 2]) curl[`${f}${i}.${s}`] = across.clone().applyQuaternion(b[`${f}${i}.${s}`].getWorldQuaternion(q1).invert());
  }
  const flat = (n: string) => b[n].getWorldQuaternion(new THREE.Quaternion()).invert(), rest = flat("Chest"), restHead = flat("Head");
  b.Head.scale.setScalar(HEAD);
  for (const s of ["L", "R"]) b[`Hand.${s}`].scale.setScalar(HAND);
  const mixer = new THREE.AnimationMixer(scene), act: Record<string, THREE.AnimationAction> = {};
  for (const c of gltf.animations as THREE.AnimationClip[]) {
    const clip = c.clone();
    clip.tracks = clip.tracks.filter((t) => !/morphTargetInfluences|\.scale$/.test(t.name));
    act[c.name] = mixer.clipAction(clip);
    act[c.name].play().setEffectiveWeight(0);
    act[c.name].timeScale = 0;
  }
  const clean = Object.values(b).map((o) => [o, o.position.clone(), o.quaternion.clone()] as const);
  return { scene, b, u, mats, mixer, act, clean, curl, fwd, rest, restHead, morph: torso.morphTargetInfluences! };
}
let made: ReturnType<typeof makeRig> | null = null;

// Dónde va cada mano, medido desde el pecho en largos de brazo: x hacia fuera, y arriba, z delante
function arms(g: JefaGesture, t: number, k: number, side: number, out: Arm) {
  const R = side < 0, put = (x: number, y: number, z: number, curl = 0.35, index = curl, aim: Arm["aim"] = null) => Object.assign(out, { x, y, z, curl, index, aim });
  const talk = Math.sin(t * 3.1 + side), beat = Math.max(0, Math.sin(t * 5.2));
  if (g === "senalar") return R ? put(-0.02 + Math.sin(t * 7) * 0.05, 0.1 + beat * 0.06, 0.95, 1.5, 0, [0, 0.05, 1]) : put(0.42, -0.42, 0.12, 1.3);
  if (g === "punos") return put(0.42, 0.3 + (R ? Math.sin(t * 11) : -Math.sin(t * 11)) * 0.18, 0.5, 1.6, 1.6, [0, 1, 0.25]);
  if (g === "jarras") return put(0.3, -0.66, 0.02, 1.2, 1.2, [-0.6, -0.7, 0.1]);
  if (g === "aplaudir") return put(-0.24 + Math.abs(Math.sin(t * 9)) * 0.22, -0.3, 0.7, 0.1, 0.1, [-0.1, 0.55, 0.8]);
  if (g === "rugir") return put(0.72 + Math.sin(t * 23) * 0.02, 0.42 + Math.sin(t * 19 + side) * 0.03, 0.36, 0.75, 0.75, [0.35, 1, 0.3]);
  if (g === "susto") return put(0.18, 0.42, 0.34, 0.2, 0.2, [-0.15, 1, 0.1]);
  if (g === "lanzar") {
    const back = smooth(k, 0, 0.45) * (1 - smooth(k, 0.5, 0.68)), go = smooth(k, 0.5, 0.68);
    return R ? put(lerp(lerp(0.4, 0.45, back), -0.05, go), lerp(lerp(-0.1, 0.72, back), 0.05, go), lerp(lerp(0.4, -0.25, back), 0.95, go), 1 - go, 1 - go) : put(0.35, lerp(0, 0.3, back), 0.6, 0.3);
  }
  // Discurso: mueve las manos al hablar, cada una a su ritmo
  return R ? put(0.24 + talk * 0.12, -0.12 + Math.sin(t * 2.3) * 0.16, 0.66, 0.5 + beat * 0.6, 0.1, [0.1, 0.5, 0.9]) : put(0.38 - talk * 0.1, -0.24 + Math.sin(t * 1.9 + 2) * 0.12, 0.52, 0.35, 0.3, [0.3, 0.3, 0.9]);
}

export const JefaViva = forwardRef<JefaPose, { scale?: number }>(function JefaViva({ scale = 2.4 }, ref) {
  const gltf = useGLTF(MODEL) as any, tex = useTexture(TEX);
  const pose = useRef<JefaPose>({ clip: "Reposo", time: null, gesture: "discurso", k: 0, rage: 0, laugh: 0, hit: 0, look: 0 });
  useImperativeHandle(ref, () => pose.current, []);
  const rig = useMemo(() => (made ??= makeRig(gltf, tex)), [gltf, tex]);
  const s = useRef({ t: 0, clip: "" as string, since: 0, w: {} as Record<string, number>, fury: 0, scare: 0, panic: 0, laugh: 0, jaw: 0, blink: 0, arm: [-1, 1].map(() => ({ x: 0.4, y: -0.4, z: 0.3, curl: 0.3, index: 0.3, aim: null }) as Arm), aim: [new THREE.Vector3(0, -1, 0.3), new THREE.Vector3(0, -1, 0.3)] });
  const tmp = useMemo<Arm>(() => ({ x: 0, y: 0, z: 0, curl: 0, index: 0, aim: null }), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05), p = pose.current, w = s.current, { b, act, mixer, rest } = rig;
    w.t += dt;
    if (p.clip !== w.clip) (w.clip = p.clip), (w.since = 0);
    w.since += dt;
    let sum = 0;
    for (const n in act) {
      w.w[n] = Math.max(0, lerp(w.w[n] ?? 0, n === p.clip ? 1 : 0, Math.min(1, dt * 9)));
      sum += w.w[n];
    }
    for (const n in act) {
      const a = act[n], d = a.getClip().duration;
      a.setEffectiveWeight(w.w[n] / (sum || 1));
      if (n === p.clip) a.time = p.time !== null ? clamp(p.time, 0, d - 0.001) : LOOP.has(p.clip) ? w.since % d : Math.min(w.since, d - 0.001);
    }
    for (const [o, pos, q] of rig.clean) o.position.copy(pos), o.quaternion.copy(q);
    mixer.update(0);
    for (const [o, pos, q] of rig.clean) pos.copy(o.position), q.copy(o.quaternion);

    const root = rig.scene, home = root.parent;
    root.parent = null;
    root.updateMatrixWorld(true);
    const turn = (n: string, x: number, y: number, z: number) => spin(b[n], q1.setFromEuler(e1.set(x, y, z)));
    const dead = p.clip === "Muerte";
    w.scare = p.hit > 0 ? 0.55 : w.scare - dt;
    const g: JefaGesture = dead || w.scare > 0 ? "susto" : p.gesture;
    if (!dead) {
      const sway = Math.sin(w.t * 1.7);
      turn("Spine", 0, sway * 0.05 + p.look * 0.2, Math.sin(w.t * 2.1) * 0.03);
      turn("Chest", g === "rugir" ? -0.16 : g === "senalar" ? 0.1 : 0, sway * 0.07 + p.look * 0.25 + (g === "lanzar" ? smooth(p.k, 0.5, 0.68) * 0.5 - smooth(p.k, 0, 0.45) * (1 - smooth(p.k, 0.5, 0.68)) * 0.4 : 0), 0);
      turn("Neck", g === "senalar" || g === "punos" ? 0.12 : 0, p.look * 0.2, 0);
      turn("Head", (g === "rugir" ? -0.14 : 0.04) + Math.sin(w.t * 5.2) * 0.04, p.look * 0.3 + Math.sin(w.t * 1.3) * 0.12, Math.sin(w.t * 2.7) * 0.08 + (w.scare > 0 ? Math.sin(w.t * 44) * 0.07 : 0));
    }
    // ---- Brazos ----
    b.Chest.getWorldQuaternion(q2);
    [-1, 1].forEach((side, i) => {
      const L = side < 0 ? "R" : "L", a = w.arm[i], f = Math.min(1, dt * 11);
      arms(g, w.t, p.k, side, tmp);
      for (const n of ["x", "y", "z", "curl", "index"] as const) a[n] += (tmp[n] - a[n]) * f;
      const up = b[`UpperArm.${L}`], low = b[`LowerArm.${L}`], hand = b[`Hand.${L}`];
      const len = v1.setFromMatrixPosition(up.matrixWorld).distanceTo(v2.setFromMatrixPosition(low.matrixWorld)) + v2.distanceTo(v3.setFromMatrixPosition(hand.matrixWorld));
      v2.set(side * a.x, a.y, a.z).multiplyScalar(len).applyQuaternion(rest).applyQuaternion(q2);
      reach(up, low, hand, v2.add(v1));
      // Mano: apunta donde pide el gesto, o sigue al antebrazo
      v1.copy(rig.fwd[L]).applyQuaternion(hand.getWorldQuaternion(q1)).normalize();
      if (tmp.aim) v2.set(side * tmp.aim[0], tmp.aim[1], tmp.aim[2]).normalize().applyQuaternion(rest).applyQuaternion(q2);
      else v2.setFromMatrixPosition(hand.matrixWorld).sub(v3.setFromMatrixPosition(low.matrixWorld)).normalize();
      w.aim[i].lerp(v2, f).normalize();
      spin(hand, q1.setFromUnitVectors(v1, w.aim[i]));
      for (const n of FINGERS) for (const j of [1, 2]) b[`${n}${j}.${L}`].quaternion.multiply(q1.setFromAxisAngle(rig.curl[`${n}${j}.${L}`], CURL * side * (n === "Index" ? a.index : a.curl) * (j === 1 ? 0.85 : 1.1)));
    });

    // ---- Cara ----
    const scared = dead || w.scare > 0;
    w.panic += ((scared ? 1 : 0) - w.panic) * Math.min(1, dt * (scared ? 25 : 5));
    w.fury += (p.rage - w.fury) * Math.min(1, dt * 6);
    w.laugh += (p.laugh - w.laugh) * Math.min(1, dt * 8);
    rig.u.uFury.value = w.fury;
    const calm = 1 - w.panic;
    rig.morph[0] = w.fury * calm * (1 - w.laugh * 0.6);
    rig.morph[1] = w.panic;
    rig.morph[2] = w.laugh * calm;
    const c = w.t % 3.1;
    // Gira algo de la cara alrededor del eje que va de oreja a oreja
    b.Head.getWorldQuaternion(q2);
    const ears = v1.set(1, 0, 0).applyQuaternion(rig.restHead).applyQuaternion(q2).clone(), nod = (o: THREE.Object3D, a: number) => spin(o, q1.setFromAxisAngle(ears, a));
    w.blink += ((c < 0.13 && !scared ? 1 : 0) - w.blink) * Math.min(1, dt * 30);
    for (const L of ["L", "R"]) nod(b[`Eyelid.${L}`], w.blink * 1.1 + w.fury * 0.12 * calm);
    const speak = 0.05 + 0.2 * Math.max(0, Math.sin(w.t * 11) * Math.sin(w.t * 3.3 + 1)), shout = 0.42 + Math.sin(w.t * 27) * 0.04;
    const jaw = w.panic * 0.12 + calm * (g === "rugir" ? shout : w.laugh * (0.14 + 0.12 * Math.sin(w.t * 24)) + speak * (1 - w.laugh));
    w.jaw += (jaw - w.jaw) * Math.min(1, dt * 22);
    nod(b.Jaw, w.jaw);
    // Cejas y melena
    const brow = Math.sin(w.t * 2.9) * 0.006 * calm + (p.laugh > 0.5 ? 0.006 : 0);
    for (const L of ["L", "R"]) b[`Brow.${L}`].position.y += L === "L" ? brow : -brow * 0.6;
    turn("Hair", Math.sin(w.t * 3.4) * 0.05 + (g === "rugir" ? Math.sin(w.t * 31) * 0.05 : 0), Math.sin(w.t * 2.2) * 0.06, Math.sin(w.t * 2.7 - 0.6) * 0.08);

    root.parent = home;
    root.updateMatrixWorld(true);
    for (const m of rig.mats) m.color.copy(white).lerp(hot, p.hit > 0 ? 0.55 : 0), m.emissive.copy(m.color);
  });
  return <group scale={scale}><primitive object={rig.scene} dispose={null} /></group>;
});
const CURL = 1; // sentido en que se cierran los dedos
useGLTF.preload(MODEL);

const starGeo = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.17 : 0.4; i ? s.lineTo(Math.sin(a) * r, Math.cos(a) * r) : s.moveTo(0, 0.4); }
  return new THREE.ShapeGeometry(s);
})();
const SIZE = 2.4, m1 = new THREE.Matrix4();
const CHAIN = Array.from({ length: 12 }, (_, i) => `Cuerpo_${String(i * 2).padStart(2, "0")}`);
// La jefa en la plaza: jefa.ts decide y aquí se ve
export function Jefa({ id }: { id: string }) {
  const pose = useRef<JefaPose>(null), root = useRef<THREE.Group>(null), stars = useRef<THREE.Group>(null);
  const hp = useRef<number | null>(null), hit = useRef(0);
  useFrame((state, dt) => {
    const e = useArcadeGame.getState().enemies.find((q) => q.id === id), p = pose.current;
    if (!e || !p || !root.current || !stars.current) return;
    if (hp.current !== null && e.health < hp.current) hit.current = 0.14;
    hp.current = e.health;
    hit.current -= dt;
    // Sus dos ataques especiales de siempre: salta o tiembla
    const k = e.enraged && !e.dying ? e.enragedProgress ?? 0 : 0, jump = e.enrageMode === "jump";
    root.current.position.set(k && !jump ? Math.sin(k * 60) * 0.35 : 0, -0.7 + (jump ? Math.sin(k * Math.PI) * 3 : 0), 0);
    root.current.rotation.set(0, jefa.yaw, k && !jump ? Math.sin(k * 75) * 0.06 : 0);
    // Por dónde pasa su cuerpo, para que no se pueda atravesar
    if (made) {
      m1.copy(made.scene.matrixWorld).invert();
      let n = 0;
      for (const name of CHAIN) {
        v1.setFromMatrixPosition(made.b[name].matrixWorld).applyMatrix4(m1).multiplyScalar(SIZE);
        const q = (jefaBody[n++] ??= { f: 0, s: 0, r: 0 });
        q.f = v1.z;
        q.s = v1.x;
        q.r = JEFA.girth * (n > CHAIN.length - 3 ? 0.8 : 1);
      }
      Object.assign((jefaBody[n] ??= { f: 0, s: 0, r: 0 }), { f: 0.4, s: 0, r: JEFA.body });
    }
    const spins = jefa.mode === "giro", look = spins ? 0 : Math.atan2(playerWorldPosition.x - e.position.x, playerWorldPosition.z - e.position.z) - jefa.yaw;
    Object.assign(p, { ...(e.dying ? fallPose() : { clip: jefa.clip, time: jefa.time }), gesture: jefa.gesture, k: jefa.k, rage: e.dying ? 0 : jefa.rage, laugh: jefa.laugh > 0 && !e.dying ? 1 : 0, hit: hit.current, look: clamp(Math.atan2(Math.sin(look), Math.cos(look)), -0.9, 0.9) });
    stars.current.visible = jefa.mode === "aturdida" && !e.dying;
    stars.current.children.forEach((m, i) => {
      const a = state.clock.elapsedTime * 4 + (i / 4) * Math.PI * 2;
      m.position.set(Math.cos(a) * 1.3, Math.sin(a * 2) * 0.12, Math.sin(a) * 1.3);
      m.quaternion.copy(state.camera.quaternion);
    });
  });
  return (
    <>
      <group ref={root}><JefaViva ref={pose} scale={SIZE} /></group>
      <group ref={stars} position={[0, 6, 0]} visible={false}>
        {[0, 1, 2, 3].map((i) => <mesh key={i} geometry={starGeo}><meshBasicMaterial color="#ffd834" side={THREE.DoubleSide} /></mesh>)}
      </group>
    </>
  );
}
// La prepara en la tarjeta gráfica durante el menú
export function JefaReady() {
  const warm = useArcadeGame((s) => s.phase === "menu" && s.level === 1);
  return warm ? <group position={[0, -12, 4]}><JefaViva scale={0.5} /></group> : null;
}
