import { useEffect, useRef } from "react";
import { curtain, speedFx } from "./SpeedTransition";
import { useFrame, useThree } from "@react-three/fiber";
import type * as THREE from "three";
import { jefa, jefaBody } from "./jefa";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { NO_REFLECT } from "./noReflect";

// Ganchos para las pruebas de rendimiento (no hacen nada en el juego)
export function DebugHooks() {
  const { gl, scene } = useThree();
  const w = window as unknown as { __gl?: unknown; __scene?: unknown; __jefa?: unknown; __jefaBody?: unknown; __pp?: unknown };
  w.__gl = gl;
  w.__scene = scene;
  w.__jefa = jefa;
  w.__jefaBody = jefaBody;
  w.__pp = playerWorldPosition;
  return null;
}

// La cámara principal y las sombras ven también la capa de lo "sin reflejo" (noReflect.ts)
export function LayerSetup() {
  const { camera, scene } = useThree();
  const done = useRef(0);
  useFrame(() => {
    camera.layers.enable(NO_REFLECT);
    if (done.current++ % 60 !== 0) return; // las luces se revisan de vez en cuando
    scene.traverse((o) => {
      const l = o as THREE.DirectionalLight;
      if (l.isDirectionalLight && l.shadow) l.shadow.camera.layers.enable(NO_REFLECT);
    });
  });
  return null;
}

// Al volver al nivel tras una transición: se compilan los materiales nuevos con el telón
// echado y, cuando ya hay un par de fotogramas dibujados, se retira el telón
export function LevelReveal() {
  const { gl, scene, camera } = useThree();
  const frames = useRef(-1);
  useEffect(() => {
    if (curtain.target === 0 && curtain.value === 0) return;
    let alive = true;
    const g = gl as unknown as { compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown> };
    const go = () => {
      if (alive && frames.current < 0 && curtain.target > 0) frames.current = 0;
    };
    if (g.compileAsync) g.compileAsync(scene, camera).then(go, go);
    else go();
    const safety = window.setTimeout(go, 2500); // por si la compilación no avisa
    return () => {
      alive = false;
      clearTimeout(safety);
    };
  }, [gl, scene, camera]);
  useFrame(() => {
    if (frames.current < 0) return;
    if (++frames.current === 3) {
      curtain.target = 0;
      speedFx.blur = 0;
      speedFx.lines = 0;
      const cam = camera as THREE.PerspectiveCamera;
      if (cam.fov !== 60) {
        cam.fov = 60;
        cam.updateProjectionMatrix();
      }
      frames.current = -1;
    }
  });
  return null;
}
