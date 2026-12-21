import { useLayoutEffect } from "react";
import type * as THREE from "three";

// Capa para lo pequeño y animado (gente, terrazas): la cámara principal y las sombras la ven,
// pero el reflejo de los charcos no (su cámara solo dibuja la capa 0). Así el reflejo, que
// redibuja la escena entera, cuesta mucho menos y no se nota: en el agua apenas se ven.
export const NO_REFLECT = 1;
export function markNoReflect(root: THREE.Object3D | null) {
  root?.traverse((o) => o.layers.set(NO_REFLECT));
}
export function useNoReflect(ref: React.RefObject<THREE.Object3D | null>) {
  useLayoutEffect(() => {
    markNoReflect(ref.current);
  });
}
