import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type * as THREE from "three";
import { NO_REFLECT } from "./noReflect";

// Ganchos para las pruebas de rendimiento (no hacen nada en el juego)
export function DebugHooks() {
  const { gl, scene } = useThree();
  const w = window as unknown as { __gl?: unknown; __scene?: unknown };
  w.__gl = gl;
  w.__scene = scene;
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
