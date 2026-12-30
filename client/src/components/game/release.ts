import * as THREE from "three";

// Memoria: al pasar de un sitio a otro (ciudad, huida, plaza) las formas y texturas del anterior se quedaban en la gráfica.
// Se apunta todo lo que va saliendo en la escena y, con la pantalla tapada (Warmup.tsx), se suelta lo que ya no está.
// Soltar algo que luego vuelve a hacer falta no rompe nada: three.js lo sube otra vez.
type Freed = THREE.BufferGeometry | THREE.Texture;
const bones = new Set<THREE.Skeleton>();
const SLOTS = ["map", "normalMap", "roughnessMap", "metalnessMap", "alphaMap", "aoMap", "emissiveMap", "bumpMap", "gradientMap"];
const seen = new Set<Freed>();
const forget = (e: { target: unknown }) => {
  const o = e.target as Freed;
  seen.delete(o);
  (o as THREE.BufferGeometry).removeEventListener("dispose", forget);
};
const each = (scene: THREE.Object3D, f: (o: Freed) => void) =>
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) f(m.geometry);
    if (!m.material) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      for (const k of SLOTS) {
        const v = (mat as unknown as Record<string, unknown>)[k];
        if (v instanceof THREE.Texture && !(v as unknown as { isRenderTargetTexture?: boolean }).isRenderTargetTexture) f(v);
      }
    }
  });

export function noteScene(scene: THREE.Object3D) {
  scene.traverse((o) => void ((o as THREE.SkinnedMesh).isSkinnedMesh && bones.add((o as THREE.SkinnedMesh).skeleton)));
  each(scene, (o) => {
    if (seen.has(o)) return;
    seen.add(o);
    (o as THREE.BufferGeometry).addEventListener("dispose", forget);
  });
}
// Devuelve lo que ha soltado
export function releaseUnused(scene: THREE.Object3D): Freed[] {
  noteScene(scene);
  const alive = new Set<THREE.Skeleton>();
  scene.traverse((o) => void ((o as THREE.SkinnedMesh).isSkinnedMesh && alive.add((o as THREE.SkinnedMesh).skeleton)));
  bones.forEach((b) => alive.has(b) || (b.dispose(), bones.delete(b)));
  const live = new Set<Freed>();
  each(scene, (o) => live.add(o));
  const out = Array.from(seen).filter((o) => !live.has(o));
  out.forEach((o) => o.dispose());
  return out;
}
// Los tramos de una ciudad: algunos se ponen un solo instante y nadie los apunta, así que se sueltan ellos al irse
export const freeParts = (list: (object | null)[]) => list.forEach((s) => s && Object.values(s).forEach((g) => g instanceof THREE.BufferGeometry && g.dispose()));
