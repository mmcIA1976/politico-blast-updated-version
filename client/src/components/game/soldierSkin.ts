import * as THREE from "three";
import { kinded, uLow } from "./surface";
import { uLampAt, uLampColor } from "./lampLights";
import { toonRamp } from "./comic";

// De qué está hecho el soldado: tela, cuero, metal, goma, cristal y madera, cada cosa con su relieve y su brillo.
// La luz sigue yendo a escalones, como en el cómic; encima van el relieve, los brillos y el desgaste.
// El modelo trae en cada vértice el material (alfa del color) y, en _canto, lo que sobresale (cantos gastados) y
// la posición a lo largo de las correas (pespuntes)
export const SOLDIER_TEX = "/textures/pbr_soldado.webp";

// La tira de cinco láminas (tela, cuero, metal, madera, pliegues) pasa a una textura por capas
let sheets: THREE.DataArrayTexture | null = null;
function layers(img: HTMLImageElement) {
  if (sheets) return sheets;
  const n = img.width, c = document.createElement("canvas");
  (c.width = n), (c.height = img.height);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, n, img.height).data.buffer), n, n, img.height / n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return (sheets = t);
}

const HEAD = `
precision highp sampler2DArray;
uniform sampler2DArray uSheets;
varying vec3 vRest, vRestN, vCanto;
uniform vec4 uLampAt[4]; uniform vec3 uLampColor[4];
float kSun = 1.; int kLight = 0; // cuánto sol le llega, según las sombras del escenario
float kPaint = 0., kRough = 1., kMetal = 0., kSpec = 0.; vec3 kShine = vec3(0.), kBump = vec3(0.);
// Una lámina proyectada por los tres lados. Devuelve la inclinación (xyz, en la postura de partida) y el tono
vec4 sheet(vec3 p, vec3 w, float k) {
  vec3 a = texture(uSheets, vec3(p.zy, k)).rgb - .5, b = texture(uSheets, vec3(p.xz, k)).rgb - .5, c = texture(uSheets, vec3(p.xy, k)).rgb - .5;
  return vec4(vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.x, c.y, 0.) * w.z, a.z * w.x + b.z * w.y + c.z * w.z);
}
`;

const surface = (gun: boolean) => `
{
  float id = floor(vColor.a * 8.), low = uLow;
  bool skin = id == 3., paint = vColor.g > vColor.r * 1.12 && vColor.g > vColor.b * 1.2; // el metal verde es chapa pintada
  kRough = id == 0. ? .95 : id == 1. ? .5 : id == 2. ? (paint ? .5 : .32) : id == 3. ? .6 : id == 4. ? .6 : id == 5. ? .12 : .42;
  kPaint = id == 2. && paint ? 1. : 0.;
  kMetal = id == 2. && !paint ? .75 : 0.;
  kSpec = id == 0. ? .012 : id == 1. ? .05 : id == 3. ? .025 : .04;
  if (low < 1.5) {
    vec3 w = pow(abs(normalize(vRestN)), vec3(6.)); w /= w.x + w.y + w.z;
    float edge = max(0., vCanto.x);
    vec3 paintC = diffuseColor.rgb;
    if (id == 0.) {
      vec4 t = sheet(vRest / .42, w, 0.);
      // Pliegues grandes: cruzados al brazo en las mangas y al cuerpo en lo demás
      bool sleeve = abs(vRest.x) > .27 && vRest.y > 1.2;
      vec4 f = sheet(vRest * (sleeve ? vec3(1.9, .9, .9) : vec3(.9, 1.7, .9)), w, 4.);
      diffuseColor.rgb *= 1. + t.w * 1.1 + f.w * 1.0;
      diffuseColor.rgb *= 1. + smoothstep(.12, .4, edge) * .28; // descolorida en los cantos
      kBump = t.xyz * .55 + f.xyz * .75;
      ${gun ? "" : `// Costura de fuera del pantalón, con sus dos hileras de puntadas
      if (vRest.y > .32 && vRest.y < .84 && abs(vRest.x) > .1) {
        float d = abs(vRest.z + .02), fw = fwidth(vRest.z) + 1e-4, on = step(.8, abs(normalize(vRestN).x)) * step(0., vRest.x * vRestN.x);
        diffuseColor.rgb *= 1. - on * .5 * (1. - smoothstep(.004, .004 + fw, d));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .55, .25), on * .6 * (1. - smoothstep(.003, .003 + fw, abs(d - .016))) * step(.4, fract(vRest.y * 34.)));
      }`}
    } else if (id == 1.) {
      vec4 t = sheet(vRest / .4, w, 1.);
      diffuseColor.rgb *= 1. + t.w * 1.9;
      float worn = smoothstep(.1, .42, edge + t.w * .5);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(2.1, 1.75, 1.45) + .012, worn * .55);
      kBump = t.xyz * .9; kRough += .22 * worn - t.w * .5;
      if (vCanto.z > 0. && vRest.y < 1.55) { // pespunte a los dos lados de la correa
        float s = max(abs(vCanto.y) , 0.), fw = fwidth(vCanto.y) + 1e-4;
        float st = 1. - smoothstep(.0028, .0028 + fw, abs(s - uSeam));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .35, .18), st * step(.35, fract(vCanto.z * 34.)) * .7);
      }
    } else if (id == 2.) {
      vec4 t = sheet(vRest / ${gun ? ".3" : ".55"}, w, 2.);
      if (paint) {
        // Casco: pintura mate con arañazos y desconchones en los cantos, por donde asoma el acero
        float chip = smoothstep(.17, .2, t.w) + smoothstep(.22, .3, edge + t.w * 1.4);
        diffuseColor.rgb *= 1. + t.w * .9;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .32, .34), clamp(chip, 0., 1.) * .75);
        kMetal = .6 * clamp(chip, 0., 1.); kBump = t.xyz * .8; kRough = mix(.5 + t.w * .4, .35, clamp(chip, 0., 1.));
      } else {
        float bare = smoothstep(.36, .6, edge + t.w * .9);
        diffuseColor.rgb = mix(diffuseColor.rgb * (1. + t.w * 1.2), min(paintC * 1.6 + .06, vec3(.8)), bare * .55);
        kBump = t.xyz * .7; kRough += -t.w * .4;
      }
    } else if (id == 6.) {
      vec4 t = sheet(vRest.zyx / vec3(.5, .22, .22), w.zyx, 3.);
      diffuseColor.rgb *= 1. + t.w * 2.4;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.6, smoothstep(.12, .4, edge) * .5);
      kBump = t.zyx * .5; kRough -= t.w * .6;
    } else if (id == 4.) {
      vec4 t = sheet(vRest / .4, w, 1.);
      diffuseColor.rgb *= 1. + t.w * .5 + smoothstep(.12, .4, edge) * .6;
      kBump = t.xyz * .2;
    }
    ${gun ? "" : `// Polvo del camino en las botas y en los bajos
    float dust = smoothstep(.62, .0, vRest.y) * (.55 + 1.6 * sheet(vRest * 1.6, w, 4.).w);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.46, .34, .2), clamp(dust, 0., .75) * .32); kRough += dust * .3;`}
    if (low > .5) kBump = vec3(0.);
  }
  kRough = clamp(kRough, .1, 1.);
  kShine = mix(vec3(kSpec), diffuseColor.rgb, kMetal);
  diffuseColor.rgb *= 1. - .45 * kMetal;
}
`;

// La inclinación se pasa de la postura de partida a la de ahora midiendo cómo cambian las dos en la pantalla
const NORMAL = `
if (dot(kBump, kBump) > 0.) {
  vec3 r1 = dFdx(vRest), r2 = dFdy(vRest), s1 = -dFdx(vViewPosition), s2 = -dFdy(vViewPosition);
  float a = dot(r1, r1), b = dot(r1, r2), c = dot(r2, r2), det = a * c - b * b, p = dot(kBump, r1), q = dot(kBump, r2);
  if (det > 1e-14) {
    vec3 d = ((c * p - b * q) * s1 + (a * q - b * p) * s2) / det;
    normal = normalize(normal + d * min(1., 1.2 / max(length(d), 1e-4)));
  }
}
`;

const LIGHT = THREE.ShaderChunk.lights_toon_pars_fragment.replace("reflectedLight.directDiffuse += irradiance", `
  #if NUM_DIR_LIGHTS > 0
  if (kLight++ == 0) { vec3 full = directionalLights[0].color; kSun = clamp(dot(directLight.color, vec3(1.)) / max(dot(full, vec3(1.)), 1e-4), 0., 1.); }
  #endif
  // Brillo según lo pulido que esté (GGX), con la luz de cada escenario
  if (uLow < .5) {
    float nl = max(dot(geometryNormal, directLight.direction), 0.), nv = max(dot(geometryNormal, geometryViewDir), .05);
    vec3 h = normalize(directLight.direction + geometryViewDir); float nh = max(dot(geometryNormal, h), 0.), ro = mix(kRough, .3, kPaint), al = ro * ro, a2 = al * al;
    float dn = nh * nh * (a2 - 1.) + 1., k = al * .5, vis = .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k));
    vec3 sh = max(kShine, vec3(.26) * kPaint), fr = sh + (1. - sh) * pow(1. - max(dot(h, geometryViewDir), 0.), 5.) * (1. - kRough);
    reflectedLight.directSpecular += min(a2 / (3.14159 * dn * dn) * vis * nl, 6.) * fr * directLight.color;
  }
  {
    // Borde de luz: el sol o el foco que le da desde atrás o de lado le dibuja el canto, con su color
    vec3 rn = normalize(vNormal); float edge = 1. - max(dot(rn, geometryViewDir), 0.);
    float rim = smoothstep(.5, .64, edge) * smoothstep(-.05, .3, dot(rn, directLight.direction));
    reflectedLight.directSpecular += rim * directLight.color * mix(material.diffuseColor, vec3(.6), .25) * .75;
  }
  reflectedLight.directDiffuse += irradiance`);

const REFLECT = `
#if NUM_HEMI_LIGHTS > 0
if (uLow < .5) {
  // Lo pulido refleja el cielo por arriba y el suelo por abajo, con los colores del escenario
  vec3 v = normalize(vViewPosition), r = reflect(-v, normal); float up = dot(r, hemisphereLights[0].direction);
  vec3 env = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, smoothstep(-.25, .35, up)) * .55;
  float f = pow(1. - max(dot(normal, v), 0.), 4.);
  outgoingLight += env * (kShine + (1. - kShine) * f * .5) * (1. - kRough) * (.35 + kMetal);
}
#endif
outgoingLight += reflectedLight.directSpecular;
// A la sombra de una casa o de un árbol también llega menos cielo; en el casco es donde más se nota
outgoingLight *= mix(mix(.74, .58, kPaint), 1., kSun);
if (uLow < 1.5) {
  // Farolas y guirnaldas: luz cálida a escalones por su lado, canto encendido y su reflejo en lo pulido (sobre todo
  // en el casco), que se mueve según pasa
  vec3 v = normalize(vViewPosition), rn = normalize(vNormal); float edge = smoothstep(.45, .6, 1. - max(dot(rn, v), 0.));
  float ro = mix(kRough, .3, kPaint), a2 = pow(ro, 4.); vec3 sh = max(kShine, vec3(.07) * kPaint);
  for (int i = 0; i < 4; i++) {
    float w = uLampAt[i].w; if (w <= 0.) continue;
    vec3 l = normalize(mat3(viewMatrix) * (uLampAt[i].xyz - vEW)), h = normalize(l + v), c = uLampColor[i] * w;
    float nl = dot(normal, l), nh = max(dot(normal, h), 0.), dn = nh * nh * (a2 - 1.) + 1.;
    outgoingLight += c * diffuseColor.rgb * (.12 * smoothstep(0., .08, nl) + .62 * smoothstep(.38, .46, nl));
    outgoingLight += c * edge * smoothstep(-.05, .3, dot(rn, l)) * mix(diffuseColor.rgb, vec3(.6), .3) * 1.5;
    outgoingLight += c * sh * min(a2 / (3.14159 * dn * dn) * .5, 12.) * smoothstep(0., .1, nl);
  }
}
`;

export function soldierMaterial(img: HTMLImageElement, gun: boolean) {
  const m = kinded(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), "none"), base = m.onBeforeCompile;
  m.onBeforeCompile = function (s, r) {
    base.call(m, s, r); // sombras y calidades, como todo lo demás
    s.uniforms.uSheets = { value: layers(img) };
    s.uniforms.uLow = uLow;
    s.uniforms.uLampAt = uLampAt;
    s.uniforms.uLampColor = uLampColor;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 _canto; varying vec3 vRest, vRestN, vCanto;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position; vRestN = normal; vCanto = _canto;")
      // Las sombras del escenario (casas, árboles, farolas) le pasan por encima. Manda la que se ve en el suelo que
      // pisa (las casas la dan más baja de lo que son), y se mira un par de metros hacia la luz, para que no se
      // haga sombra a sí mismo
      .replace("#include <shadowmap_vertex>", `#include <shadowmap_vertex>
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        vec3 low = worldPosition.xyz; low.y -= .65 * clamp(low.y, 0., 2.8);
        vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * vec4(low, 1.); vDirectionalShadowCoord[0].z -= .028;
      #endif`);
    s.fragmentShader = s.fragmentShader
      .replace("return 0.7;", "return 1.0;")
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + surface(gun).replace("uSeam", ".02"))
      .replace("#include <normal_fragment_maps>", NORMAL)
      .replace("#include <lights_toon_pars_fragment>", HEAD + LIGHT)
      .replace("#include <opaque_fragment>", REFLECT + "\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "soldadoPBR" + (gun ? 1 : 0);
  return m;
}
