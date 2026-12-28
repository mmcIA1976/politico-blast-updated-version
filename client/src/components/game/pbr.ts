import * as THREE from "three";
import { FIRE_LIGHT, uFire, uLow } from "./surface";
import { CZ, RING, glare } from "./plaza";

// Materiales PBR: relieve y brillo que responden a los focos y a los cohetes. Cada textura lleva el relieve en
// rojo y verde, y en azul el tono (arena) o lo mate que es (caparazón). Fabricadas para el juego
export const PBR = { sand: "/textures/pbr_arena.webp", ring: "/textures/pbr_ruedo.webp", shell: "/textures/pbr_caparazon.webp", wood: "/textures/pbr_madera.webp", stone: "/textures/pbr_piedra.webp" };
const flood = { get value() { return glare.flood; }, set value(_) {} } as THREE.IUniform; // focos encendidos, de 0 a 1
export function pbrTexture(t: THREE.Texture, tile: boolean, sharp: number) {
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false;
  t.wrapS = t.wrapT = tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = sharp;
  t.needsUpdate = true;
  return t;
}

// La arena: granos y ondas en mosaico (a dos tamaños, para que no se repita) y, encima, las huellas y los
// arrastres de todo el ruedo
export function sandMaterial(sand: THREE.Texture, ring: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ color: "#e2b56a", roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSand: { value: sand }, uRing: { value: ring }, uLow, uFire });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uSand, uRing; uniform float uLow; uniform vec4 uFire; varying vec2 vAt; vec3 sa, sb, sr;")
      .replace("#include <map_fragment>", `
        sr = texture2D(uRing, (vAt - vec2(0., ${CZ.toFixed(1)})) / 72. + .5).rgb;
        sa = texture2D(uSand, vAt / 5.).rgb;
        sb = uLow < .5 ? texture2D(uSand, mat2(.8, .6, -.6, .8) * vAt / 13.7).rgb : vec3(.5);
        diffuseColor.rgb *= vec3(1.24, 1.2, 1.1) * (1. + (sa.b - .5) * 1.25 + (sb.b - .5) * .5 + (sr.b - .5) * 1.7);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughness - (sa.b - .5) * .5, .5, 1.);")
      .replace("#include <normal_fragment_maps>", `if (uLow < 1.5) {
        vec2 g = (sa.xy - .5) * 3.2 + (sb.xy - .5) * 2.2 + (sr.xy - .5) * 2.6;
        normal = normalize((viewMatrix * vec4(g.x, 1., g.y, 0.)).xyz);
      }`)
      .replace("#include <opaque_fragment>", FIRE_LIGHT("normal", "vec3(vAt.x, 0., vAt.y)").replace("uFire.w * fs", "uFire.w * .5 * fs") + "\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "arenaPBR";
  return m;
}

// Madera pintada de la barrera: tablas con veta, nudos, clavos y pintura saltada. Se coloca sola: a lo largo de
// la barrera y hacia abajo. flat: una pieza suelta (las hojas del portón), con sus propias medidas
export function woodMaterial(wood: THREE.Texture, flat?: string) {
  const m = new THREE.MeshStandardMaterial({ color: flat ?? "#ffffff", vertexColors: !flat, roughness: 1, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWood: { value: wood }, uLow, uFlood: flood });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt, vFace, vAlong;").replace("#include <begin_vertex>", `#include <begin_vertex>
      ${flat ? "vAt = position; vAlong = mat3(modelMatrix) * vec3(1., 0., 0.);" : `vec2 c = position.xz - vec2(0., ${CZ.toFixed(1)}); float an = atan(-c.x, -c.y); vAt = vec3(an * ${RING.toFixed(1)}, position.y, length(c)); vAlong = vec3(c.y, 0., -c.x) / length(c);`}
      vFace = mat3(modelMatrix) * normal;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uWood; uniform float uLow, uFlood; varying vec3 vAt, vFace, vAlong; vec3 wd; float bare;")
      .replace("#include <map_fragment>", `
        bool top = abs(normalize(vFace).y) > .6; // el remate lleva la veta a lo largo
        wd = texture2D(uWood, (top ? vec2(vAt.z * 1.3, vAt.x) : vec2(vAt.x, -vAt.y)) / 2.24).rgb;
        bare = smoothstep(.62, .7, wd.b);`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb * (.62 + wd.b * 1.25), vec3(.36, .19, .085) * (wd.b * 1.4 - .3), bare * .85);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.46 + (.36 - wd.b) * .5, .85, bare);")
      .replace("#include <normal_fragment_maps>", `if (uLow < 1.5) {
        vec2 g = (wd.xy * 2. - 1.) * 1.5; vec3 N = normalize(vFace), T = normalize(vAlong);
        N = top ? N + cross(T, vec3(0., 1., 0.)) * g.x + T * g.y : N + T * g.x - vec3(0., 1., 0.) * g.y;
        normal = normalize((viewMatrix * vec4(N, 0.)).xyz);
      }`)
      // Luz que rebota en la arena: el lado de espaldas a los focos no se queda negro
      .replace("#include <opaque_fragment>", "outgoingLight += diffuseColor.rgb * vec3(1., .9, .8) * (.1 + .3 * uFlood);\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => `maderaPBR${flat ? 1 : 0}`;
  return m;
}

// Piedra de las gradas: losas con juntas, poros, grietas y manchas. Relieve suave, que detrás está el público.
// En los rincones (al pie de cada escalón) se junta la suciedad, y los cantos están gastados
export function stoneMaterial(stone: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uStone: { value: stone }, uLow, uFlood: flood });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", `#include <begin_vertex>\nvAt = position - vec3(0., 0., ${CZ.toFixed(1)});`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uStone; uniform float uLow, uFlood; varying vec3 vAt; vec3 sn, face, along; bool top;")
      .replace("#include <map_fragment>", `
        float r = length(vAt.xz); along = vec3(vAt.z, 0., -vAt.x) / r;
        face = normalize(cross(dFdx(vAt), dFdy(vAt)));
        if (dot(face, (vec4(vViewPosition, 0.) * viewMatrix).xyz) < 0.) face = -face;
        top = abs(face.y) > .6;
        vec2 q = vec2(atan(-vAt.x, -vAt.z) * ${(RING + 6).toFixed(1)}, top ? r : -vAt.y) / 4.;
        // Las coordenadas dan un salto detrás del palco: se mide el tamaño del dibujo sin ese salto
        vec2 dx = dFdx(q), dy = dFdy(q); if (abs(dx.x) > 8.) dx.x = 0.; if (abs(dy.x) > 8.) dy.x = 0.;
        sn = textureGrad(uStone, q, dx, dy).rgb;
        float step = fract((r - ${(RING + 2).toFixed(1)}) / 1.5), up = fract((vAt.y - 1.6) / .85), dirt = top ? smoothstep(.86, 1., step) * .32 : smoothstep(.45, 0., up) * .22;
        diffuseColor.rgb *= vec3(1.16, 1., .96) * (1. + (sn.b - .5) * 1.9) * (vAt.y > 1.7 ? 1. - dirt : 1.);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughness - (sn.b - .5) * .6, .6, 1.);")
      .replace("#include <normal_fragment_maps>", `{
        vec2 g = uLow < 1.5 ? (sn.xy * 2. - 1.) * 1.25 : vec2(0.); vec3 N = face;
        N += top ? -along * g.x + vec3(vAt.x, 0., vAt.z) / r * g.y : -along * g.x - vec3(0., 1., 0.) * g.y;
        normal = normalize((viewMatrix * vec4(N, 0.)).xyz);
      }`)
      .replace("#include <opaque_fragment>", "outgoingLight += diffuseColor.rgb * vec3(1., .94, .86) * (.06 + .2 * uFlood);\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "piedraPBR";
  return m;
}

// El caparazón: surcos, poros y brillo de bicho. tint: lo que cada material cambia en su propio color
export function shellPatch(s: { uniforms: Record<string, THREE.IUniform>; fragmentShader: string }) {
  s.uniforms.uFlood = flood;
  s.fragmentShader = s.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform float uFlood;")
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughness * texture2D(normalMap, vNormalMapUv).b, .12, 1.);")
    .replace("#include <normal_fragment_maps>", `{
      vec2 g = (texture2D(normalMap, vNormalMapUv).xy * 2. - 1.) * normalScale;
      normal = normalize(tbn * vec3(g, sqrt(max(.05, 1. - dot(g, g)))));
    }`)
    // Reflejo del cielo de noche en los bordes
    .replace("#include <opaque_fragment>", `{ float f = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 3.5);
      outgoingLight += vec3(.3, .26, .4) * f * (1. - roughnessFactor) * (.3 + .5 * uFlood); }
      #include <opaque_fragment>`);
}
