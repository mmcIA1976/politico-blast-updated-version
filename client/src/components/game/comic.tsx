import * as THREE from "three";
import { Outlines } from "@react-three/drei";

// Degradado de 3 tonos: da el sombreado plano de cómic
export const toonRamp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

export function Ink({ width = 0.05 }: { width?: number }) {
  return <Outlines thickness={width} color="#140d12" />;
}
