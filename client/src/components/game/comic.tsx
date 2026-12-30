import * as THREE from "three";

// Degradado de 3 tonos: da el sombreado plano de cómic
export const toonRamp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

// El contorno de drei medía 0,05 píxeles: no se veía y costaba un dibujo por pieza. La línea negra va con mallas de tinta
export function Ink(_: { width?: number }) {
  return null;
}
