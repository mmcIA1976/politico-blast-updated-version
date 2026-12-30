import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { cityTheme, type CityTheme } from "./cityThemes";
import { blockadeZ, hasRide, parkedBike } from "./rideConfig";

// Nada aparece de golpe al fondo de la calle:
//  · la calle (edificios, árboles, suelo) se coloca por bloques más allá de donde la niebla lo tapa todo, y sale de ella;
//  · lo que va y viene (gente, bicis, coches, puestos) entra a AHEAD metros y se va rellenando con un punteado fino:
//    de nada a entero entre las dos distancias de uReveal. Sus materiales se marcan con reveal().
export const BACK = 14; // detrás del jugador ya no se ve
export const AHEAD = 76;
export const SPAN = BACK + AHEAD;
// Lo que se queda atrás vuelve a entrar por el fondo, y al revés
export const recycle = (z: number, pz: number, span = SPAN) => (z < pz - BACK ? z + span : z > pz + AHEAD ? z - span : z);

const OFF = 1e6;
const uReveal = { value: new THREE.Vector2(OFF, OFF * 2) };
const tune = (s: { level: number; ride: unknown }) => {
  const fog = s.level <= 6 && !s.ride ? cityTheme(s.level)?.fog[1] : undefined;
  // Santiago y Bilbao: la niebla ya hace casi todo el trabajo
  if (!fog) uReveal.value.set(OFF, OFF * 2);
  else uReveal.value.set(fog < 90 ? 64 : 56, fog < 90 ? 77 : 76);
};
tune(useArcadeGame.getState());
useArcadeGame.subscribe(tune);

type Compile = { base: THREE.Material["onBeforeCompile"]; key: string };
const bare = new WeakMap<THREE.Material, Compile>(); // cómo era cada material antes de marcarlo
export const isRevealed = (m: THREE.Material) => bare.has(m);
export function reveal<T extends THREE.Material>(mat: T): T {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey.call(mat);
  bare.set(mat, { base, key });
  mat.onBeforeCompile = function (s, r) {
    base.call(mat, s, r);
    s.uniforms.uReveal = uReveal;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec2 uReveal;").replace(
      "#include <fog_fragment>",
      `#include <fog_fragment>
#ifdef USE_FOG
if (vFogDepth > uReveal.x) {
  float gone = smoothstep(uReveal.x, uReveal.y, vFogDepth);
  if (gone > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.998 + 0.001) discard;
}
#endif`,
    );
  };
  mat.customProgramCacheKey = () => key + "entra";
  return mat;
}

// Luces y brillos que la niebla no debe teñir: se apagan solo en el último tramo, antes de perderse de vista
export function fadeLate<T extends THREE.Material>(mat: T, additive = false): T {
  (mat as unknown as { fog: boolean }).fog = true;
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <fog_fragment>",
      `float late = smoothstep(mix(fogNear, fogFar, 0.62), fogFar, vFogDepth);\n${additive ? "gl_FragColor.a *= 1.0 - late;" : "gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, late);"}`,
    );
  };
  mat.customProgramCacheKey = () => "tarde" + additive;
  return mat;
}

// Lo mismo sin aparición progresiva: para lo que está quieto en la calle desde el principio (coches aparcados)
const stills = new WeakMap<THREE.Material, THREE.Material>();
export function still<T extends THREE.Material>(mat: T): T {
  const was = bare.get(mat);
  if (!was) return mat;
  let c = stills.get(mat) as T | undefined;
  if (!c) {
    c = mat.clone();
    c.onBeforeCompile = was.base;
    c.customProgramCacheKey = () => was.key;
    stills.set(mat, c);
  }
  return c;
}

// ---------- Recta final ----------
// La meta se ve desde lejos, y con ella toda la calle que falta: se ponen más bloques y la niebla se abre poco a poco.
// Empieza cuando la barricada aún cae fuera de la pantalla (la cámara ve la calle hasta unos 135 m); al saltarla se cierra.
export const SHOW_DISTANCE = 150;
export const GOAL_SLOTS = 8;
const CLEAR = [60, 230];
const nearGoal = (level: number, z: number) => hasRide(level) && z > parkedBike(level).z - SHOW_DISTANCE;
export const useGoal = () => useArcadeGame((s) => !s.ride && nearGoal(s.level, s.playerPosition.z));
export function openFog(fog: THREE.Fog | null, theme: CityTheme, level: number, z: number) {
  if (!fog || !hasRide(level)) return;
  const from = parkedBike(level).z - SHOW_DISTANCE + 4;
  const k = THREE.MathUtils.smoothstep(z, from, from + 40) * (1 - THREE.MathUtils.smoothstep(z, blockadeZ(level) + 4, blockadeZ(level) + 34));
  fog.near = theme.fog[0] + (CLEAR[0] - theme.fog[0]) * k;
  fog.far = theme.fog[1] + (CLEAR[1] - theme.fog[1]) * k;
}

// La meta de cada ciudad (vehículo y barricada) es la excepción: no aparece poco a poco, se ve desde lejos. Usa copias de
// los materiales en las que la niebla nunca pasa de HAZE. Devuelve si ha cambiado alguno
const HAZE = 0.5;
const copies = new WeakMap<THREE.Material, THREE.Material>();
const isCopy = new WeakSet<THREE.Material>();
export function asGoal(root: THREE.Object3D) {
  let changed = false;
  const swap = (m: THREE.Material) => {
    if (isCopy.has(m) || !(m as unknown as { fog?: boolean }).fog || m.type === "ShaderMaterial") return m;
    let c = copies.get(m);
    if (!c) {
      const { base, key } = bare.get(m) ?? { base: m.onBeforeCompile, key: m.customProgramCacheKey.call(m) };
      const copy = (c = m.clone());
      copy.onBeforeCompile = (s, r) => {
        base.call(copy, s, r);
        s.fragmentShader = s.fragmentShader.replace("#include <fog_fragment>", `gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(${HAZE.toFixed(2)}, smoothstep(fogNear, fogFar, vFogDepth)));`);
      };
      copy.customProgramCacheKey = () => key + "meta";
      copies.set(m, c);
      isCopy.add(c);
    }
    changed = true;
    return c;
  };
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.material || (o as unknown as { isText?: boolean }).isText || "text" in o) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
  return changed;
}
