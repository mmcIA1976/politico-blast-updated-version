import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { cityTheme } from "./cityThemes";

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

export function reveal<T extends THREE.Material>(mat: T): T {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey.call(mat);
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
