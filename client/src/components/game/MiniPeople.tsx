import { forwardRef, useEffect, useImperativeHandle, useMemo, type ReactNode } from "react";
import { createPortal, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { toonRamp } from "./comic";

// Gente animada: personajes "Mini Characters" de Kenney (CC0, www.kenney.nl) con esqueleto y
// animaciones de verdad (andar, correr, estar quieto, sentarse, saludar...). Se pintan con el
// mismo sombreado de cómic y contorno de tinta que el resto del juego.
export const MINI_CHARS = [
  "male-a", "male-b", "male-c", "male-d", "male-e", "male-f", "male-g",
  "female-a", "female-b", "female-c", "female-d", "female-e", "female-f",
] as const;
export type MiniChar = (typeof MINI_CHARS)[number];
export type MiniAnim = "idle" | "walk" | "sprint" | "sit" | "emote-yes" | "interact-right";

// Rutas escritas una a una (el empaquetado en un solo HTML busca las rutas literales)
const URLS: Record<string, string> = {
  "male-a": "/models/mini/male-a.glb",
  "male-b": "/models/mini/male-b.glb",
  "male-c": "/models/mini/male-c.glb",
  "male-d": "/models/mini/male-d.glb",
  "male-e": "/models/mini/male-e.glb",
  "male-f": "/models/mini/male-f.glb",
  "male-g": "/models/mini/male-g.glb",
  "female-a": "/models/mini/female-a.glb",
  "female-b": "/models/mini/female-b.glb",
  "female-c": "/models/mini/female-c.glb",
  "female-d": "/models/mini/female-d.glb",
  "female-e": "/models/mini/female-e.glb",
  "female-f": "/models/mini/female-f.glb",
};
const url = (c: string) => URLS[c];
// Las animaciones vienen solo en uno (todos comparten el mismo esqueleto)
const CLIPS_FROM = "male-a";
export const MINI_SCALE = 2.5; // ≈1,95 m de cabezón (se leen bien desde la cámara alta)

const inkMat = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
inkMat.onBeforeCompile = (s) => {
  // Contorno de tinta que sigue al esqueleto: se infla después del skinning
  s.vertexShader = s.vertexShader.replace("#include <skinning_vertex>", "#include <skinning_vertex>\n  transformed += normalize(objectNormal) * 0.035;");
};
const toonCache = new Map<THREE.Texture | null, THREE.MeshToonMaterial>();
const toonFor = (map: THREE.Texture | null) => {
  let m = toonCache.get(map);
  if (!m) toonCache.set(map, (m = new THREE.MeshToonMaterial({ map, gradientMap: toonRamp })));
  return m;
};

export type MiniHandle = {
  root: THREE.Group;
  play: (name: MiniAnim, fade?: number, timeScale?: number) => void;
  setSpeed: (timeScale: number) => void;
};

type Props = {
  char: MiniChar;
  anim?: MiniAnim;
  // Accesorios pegados a los huesos (en unidades del modelo, antes de escalar)
  torso?: ReactNode;
  rightArm?: ReactNode;
  head?: ReactNode;
};

export const MiniPerson = forwardRef<MiniHandle, Props>(function MiniPerson({ char, anim = "walk", torso, rightArm, head }, ref) {
  const gltf = useGLTF(url(char));
  const clips = useGLTF(url(CLIPS_FROM)).animations;
  const root = useMemo(() => new THREE.Group(), []);
  const { model, bones } = useMemo(() => {
    const model = clone(gltf.scene);
    const skinned: THREE.SkinnedMesh[] = [];
    model.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(o as THREE.SkinnedMesh);
    });
    for (const sm of skinned) {
      sm.frustumCulled = false;
      sm.castShadow = true;
      sm.material = toonFor((sm.material as THREE.MeshStandardMaterial).map ?? null);
      const ink = new THREE.SkinnedMesh(sm.geometry, inkMat);
      ink.bind(sm.skeleton, sm.bindMatrix);
      ink.frustumCulled = false;
      sm.parent!.add(ink);
    }
    const bones = {
      torso: model.getObjectByName("torso")!,
      rightArm: model.getObjectByName("arm-right")!,
      head: model.getObjectByName("head")!,
    };
    return { model, bones };
  }, [gltf]);
  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model]);
  const actions = useMemo(() => {
    const out: Partial<Record<MiniAnim, THREE.AnimationAction>> = {};
    for (const c of clips) out[c.name as MiniAnim] = mixer.clipAction(c);
    return out;
  }, [clips, mixer]);

  const state = useMemo(() => ({ current: null as THREE.AnimationAction | null }), []);
  const handle = useMemo<MiniHandle>(
    () => ({
      root,
      play(name, fade = 0.25, timeScale = 1) {
        const next = actions[name];
        if (!next) return;
        next.timeScale = timeScale;
        if (state.current === next) return;
        next.reset().play();
        if (state.current) next.crossFadeFrom(state.current, fade, false);
        state.current = next;
      },
      setSpeed(ts) {
        if (state.current) state.current.timeScale = ts;
      },
    }),
    [root, actions, state],
  );
  useImperativeHandle(ref, () => handle, [handle]);

  useEffect(() => {
    const a = actions[anim];
    if (a) {
      // Cada uno empieza en un momento distinto del paso, para que no vayan sincronizados
      a.reset().play();
      a.time = Math.random() * a.getClip().duration;
      state.current = a;
    }
    return () => {
      mixer.stopAllAction();
    };
  }, [actions, anim, mixer, state]);

  useFrame((_, dt) => mixer.update(Math.min(dt, 0.05)));

  return (
    <primitive object={root}>
      <primitive object={model} scale={MINI_SCALE} />
      {torso && createPortal(torso, bones.torso)}
      {rightArm && createPortal(rightArm, bones.rightArm)}
      {head && createPortal(head, bones.head)}
    </primitive>
  );
});

for (const c of MINI_CHARS) useGLTF.preload(url(c));
