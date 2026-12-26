import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { toonRamp } from "./comic";
import { reach, spin } from "./CangrejoVivo";

// El político gorila de Barcelona: modelo con esqueleto y animaciones propias (models/gorila.glb).
// GorilaLayer decide qué hace; aquí se pasa a animaciones, y la cara va según el momento: burlón
// mientras se acerca, rojo de furia cuando ataca y de pánico cuando le das.
const MODEL = "/models/gorila.glb", FURY = "/textures/gorila_furia.webp";
const HEAD = 1.4; // un poco cabezón, como los demás
export type GorMode = "walk" | "chest" | "throw" | "stomp" | "jump" | "dead";
export type GorilaPose = { mode: GorMode; k: number; hit: number; look: number; armed: boolean; on: boolean };
const { lerp, clamp } = THREE.MathUtils;
const q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), v1 = new THREE.Vector3(), white = new THREE.Color("#ffffff"), red = new THREE.Color("#ff5040");
const smooth = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b);

const tube = (r: number) => {
  const pts = Array.from({ length: 7 }, (_, i) => { const a = -0.9 + (i / 6) * 1.8; return new THREE.Vector3(Math.sin(a) * 0.2, Math.cos(a) * 0.2 - 0.15, 0); });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, r, 7);
};
const banana = tube(0.045), peelInk = tube(0.056);

function makeRig(gltf: any, fury: THREE.Texture) {
  const scene = gltf.scene as THREE.Group, u = { uFury: { value: 0 }, uFuryMap: { value: fury } }, b: Record<string, THREE.Object3D> = {};
  fury.colorSpace = THREE.SRGBColorSpace;
  fury.flipY = false;
  fury.needsUpdate = true;
  let mesh: THREE.SkinnedMesh | null = null;
  scene.traverse((o: any) => {
    if (o.isBone) b[gltf.parser.json.nodes[gltf.parser.associations.get(o).nodes].name] = o;
    if (o.isSkinnedMesh && !o.userData.ink) mesh = o;
  });
  const m = mesh! as THREE.SkinnedMesh, map = (m.material as THREE.MeshStandardMaterial).map;
  const mat = new THREE.MeshToonMaterial({ map, gradientMap: toonRamp, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.7, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uFury; uniform sampler2D uFuryMap;")
      .replace("#include <map_fragment>", "#include <map_fragment>\nvec4 rage = texture2D(uFuryMap, vMapUv); diffuseColor.rgb = mix(diffuseColor.rgb, rage.rgb * diffuse, uFury);")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= mix(texture2D(emissiveMap, vEmissiveMapUv).rgb, rage.rgb, uFury);");
  };
  m.material = mat;
  m.castShadow = true;
  m.frustumCulled = false;
  if (!m.parent!.children.some((c) => c.userData.ink)) {
    const im = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
    im.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position + normal * .009;"); };
    const k = new THREE.SkinnedMesh(m.geometry, im);
    k.bind(m.skeleton, m.bindMatrix);
    k.morphTargetInfluences = m.morphTargetInfluences;
    k.userData.ink = true;
    k.frustumCulled = false;
    m.parent!.add(k);
  }
  b.Head.scale.setScalar(HEAD);
  const mixer = new THREE.AnimationMixer(scene), act: Record<string, THREE.AnimationAction> = {};
  for (const c of gltf.animations as THREE.AnimationClip[]) {
    // La cara y el tamaño de la cabeza los lleva este archivo, no las animaciones
    const clip = c.clone();
    clip.tracks = clip.tracks.filter((t) => !/morphTargetInfluences|\.scale$/.test(t.name));
    act[c.name] = mixer.clipAction(clip);
    act[c.name].play().setEffectiveWeight(0);
    act[c.name].timeScale = 0;
  }
  const clean = Object.values(b).map((o) => [o, o.position.clone(), o.quaternion.clone()] as const);
  const fruit = new THREE.Group();
  fruit.add(new THREE.Mesh(banana, new THREE.MeshToonMaterial({ color: "#ffd83a", gradientMap: toonRamp })), new THREE.Mesh(peelInk, new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide })));
  fruit.scale.setScalar(1.7);
  for (const a of [-0.9, 0.9]) {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), new THREE.MeshBasicMaterial({ color: "#5a3d1c" }));
    tip.position.set(Math.sin(a) * 0.2, Math.cos(a) * 0.2 - 0.15, 0);
    fruit.add(tip);
  }
  b["Hand.R"].add(fruit);
  fruit.position.set(0, 0.16, 0.05);
  return { scene, b, u, mat, mixer, act, clean, fruit, morph: m.morphTargetInfluences! };
}

// Solo hay un gorila en el juego, así que el muñeco se monta una vez y se guarda
let made: ReturnType<typeof makeRig> | null = null;

export const GorilaVivo = forwardRef<GorilaPose>(function GorilaVivo(_, ref) {
  const gltf = useGLTF(MODEL) as any, fury = useTexture(FURY);
  const pose = useRef<GorilaPose>({ mode: "walk", k: 0, hit: 0, look: 0, armed: false, on: true });
  useImperativeHandle(ref, () => pose.current, []);
  const rig = useMemo(() => (made ??= makeRig(gltf, fury)), [gltf, fury]);
  
  const s = useRef({ w: { Reposo: 1 } as Record<string, number>, t: 0, last: "" as string, since: 0, fury: 0, panic: 0, wink: 0, jaw: 0, scare: 0 });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05), p = pose.current, w = s.current, { b, act, mixer } = rig;
    if (!p.on) return;
    w.t += dt;
    if (p.mode !== w.last) { w.last = p.mode; w.since = 0; }
    w.since += dt;
    // Qué animación toca y por dónde va
    const [name, time] = p.mode === "walk" ? ["Andar", (w.t * 1.25) % 1.33]
      : p.mode === "chest" ? ["Golpes_pecho", (0.35 + w.since * 1.7) % 2.5]
      : p.mode === "stomp" || p.mode === "jump" ? ["Atacar", p.mode === "stomp" ? p.k * 1.02 + smooth(w.since, 1, 1.5) * 0.4 : p.k < 0.7 ? 0.1 + p.k * 0.85 : 0.7 + (p.k - 0.7) * 1.1]
      : p.mode === "dead" ? ["Golpe_recibido", Math.min(0.45, w.since)]
      : ["Golpes_pecho", 0.3];
    let sum = 0;
    for (const n in act) {
      const to = n === name ? 1 : 0;
      w.w[n] = Math.max(0, (w.w[n] ?? 0) + (to - (w.w[n] ?? 0)) * Math.min(1, dt * 16));
      sum += w.w[n];
    }
    for (const n in act) {
      act[n].setEffectiveWeight(w.w[n] / sum);
      if (n === name) act[n].time = time as number;
    }
    for (const [o, pos, q] of rig.clean) { o.position.copy(pos); o.quaternion.copy(q); }
    mixer.update(0);
    for (const [o, pos, q] of rig.clean) { pos.copy(o.position); q.copy(o.quaternion); }
    // Las cuentas de los huesos, con él en el origen
    const root = rig.scene, home = root.parent;
    root.parent = null;
    root.updateMatrixWorld(true);
    const turn = (n: string, x: number, y: number, z: number) => spin(b[n], q1.setFromEuler(e1.set(x, y, z)));
    if (p.mode === "throw") {
      // Coge impulso por detrás de la cabeza, gira el cuerpo y suelta el brazo
      const back = smooth(p.k, 0, 0.45) * (1 - smooth(p.k, 0.52, 0.68)), go = smooth(p.k, 0.52, 0.68) * (1 - smooth(w.since, 1, 1.3));
      turn("Spine", -0.2 * back + 0.3 * go, -0.35 * back + 0.45 * go, 0);
      turn("Chest", -0.1 * back + 0.15 * go, -0.3 * back + 0.35 * go, 0);
      turn("Head", -0.1 * go, 0.5 * back - 0.65 * go, 0); // la cara sigue mirándote
      const c = v1.setFromMatrixPosition(b.Chest.matrixWorld);
      const x = lerp(lerp(-0.55, -0.62, back), -0.15, go), y = c.y + lerp(lerp(0, 0.62, back), 0.12, go), z = c.z + lerp(lerp(0.4, -0.35, back), 1.25, go);
      reach(b["UpperArm.R"], b["LowerArm.R"], b["Hand.R"], new THREE.Vector3(x, y, z));
    } else if (p.mode === "jump") {
      const air = Math.sin(clamp((p.k - 0.15) / 0.7, 0, 1) * Math.PI);
      for (const g of ["L", "R"]) { turn(`UpperLeg.${g}`, -0.75 * air, 0, 0); turn(`LowerLeg.${g}`, 0.9 * air, 0, 0); }
    } else if (p.mode === "dead") {
      for (const [g, o] of [["L", 1], ["R", -1]] as const) turn(`UpperArm.${g}`, 0, 0, o * (0.9 + Math.sin(w.t * 26 + o) * 0.35));
    }
    rig.fruit.visible = p.armed;
    turn("Head", Math.sin(w.t * 2.3) * 0.05, clamp(p.look, -0.6, 0.6) + Math.sin(w.t * 1.7) * 0.08, Math.sin(w.t * 3.1) * 0.07 + (p.hit > 0 ? Math.sin(w.t * 50) * 0.15 : 0));

    // ---- Cara ----
    w.scare = p.hit > 0 ? 0.6 : w.scare - dt; // el susto le dura un poco más que el golpe
    const scared = p.mode === "dead" || w.scare > 0, mad = !scared && (p.mode === "chest" || p.mode === "stomp" || p.mode === "throw");
    w.panic += ((scared ? 1 : 0) - w.panic) * Math.min(1, dt * (scared ? 30 : 5));
    w.fury += ((mad ? 1 : 0) - w.fury) * Math.min(1, dt * 9);
    rig.u.uFury.value = w.fury * (1 - w.panic);
    rig.morph[0] = w.fury * (1 - w.panic);
    rig.morph[1] = w.panic;
    // Burlón: guiña, abre los ojos y se ríe a ratos; furioso, ruge al golpearse
    const c = w.t % 3.4, blink = c < 0.16 || (c > 1.9 && c < 2.35) ? 1 : 0;
    w.wink += (blink - w.wink) * Math.min(1, dt * 26);
    b["Eyelid.L"].rotateX(w.wink * 1.15 * (1 - w.fury));
    if (c < 0.16) b["Eyelid.R"].rotateX(w.wink * 0.6 * (1 - w.fury));
    const laugh = c > 0.7 && c < 1.8 ? 0.12 + 0.12 * Math.sin(w.t * 26) : 0;
    const jaw = w.panic * 0.42 + w.fury * (0.16 + 0.2 * Math.max(0, Math.sin(w.t * 9))) + laugh * (1 - w.fury) * (1 - w.panic);
    w.jaw += (jaw - w.jaw) * Math.min(1, dt * 22);
    b.Jaw.rotateX(w.jaw);

    root.parent = home;
    root.updateMatrixWorld(true);
    rig.mat.color.copy(white).lerp(red, p.hit > 0 ? 0.5 : 0);
    rig.mat.emissive.copy(rig.mat.color);
  });

  return (
    <group rotation={[0, Math.PI, 0]} scale={1.8}>
      <primitive object={rig.scene} dispose={null} />
    </group>
  );
});
useGLTF.preload(MODEL);

// Lo prepara en la tarjeta gráfica durante el menú, para que no dé un tirón al salir en Barcelona
export function GorilaReady() {
  const warm = useArcadeGame((s) => s.phase === "menu" && s.level === 1);
  return warm ? <group position={[0, -9, 2]}><GorilaVivo /></group> : null;
}
