import * as THREE from "three";

// Superficies: a todos los materiales de cómic del juego se les añade aquí, en su propio shader,
// lo que antes no tenían: vetas, piedra, hojas, tejas, desgaste, relieve en los suelos, brillos y
// variación de tono para que no se vea cómo se repite el dibujo. Nada de fotos: son manchas
// pintadas a partir de una única lámina de ruido, así que cuesta muy poco.
export const KIND = { paint: 0, wood: 1, stone: 2, leaf: 3, glass: 4, tile: 5, plaster: 6, metal: 7, none: 8, straw: 9, water: 10, car: 11, skin: 12, rubber: 13, ashlar: 14, earth: 15, wall: 16 } as const;
export type Kind = keyof typeof KIND;
// El tipo viaja en el alfa del color de cada vértice (1 = pintura lisa)
export const kindAlpha = (k: Kind) => 1 - KIND[k] / 32;

const SKIN = new Set(["#f1c7a5", "#e0a77a", "#c68b5e", "#8d5a3b", "#f0c8a8", "#f0a8a0"]);
const hsl = { h: 0, s: 0, l: 0 };
const tmp = new THREE.Color();
// Deduce el material por el color y la forma. size: medidas de la pieza en metros, si se saben
export function kindOf(color: THREE.ColorRepresentation, o: { round?: boolean; size?: number[]; roof?: boolean; leaves?: boolean; city?: boolean; props?: boolean; blob?: boolean } = {}): Kind {
  tmp.set(color);
  if (SKIN.has("#" + tmp.getHexString())) return "none";
  tmp.getHSL(hsl, THREE.SRGBColorSpace);
  const h = hsl.h * 360, { s, l } = hsl;
  const dims = o.size ? [...o.size].map(Math.abs).sort((a, b) => a - b) : null;
  const thin = dims ? dims[0] : 0.2;
  const big = dims && !o.props ? dims[1] > 1.4 && dims[2] > 1.6 : false;
  if (o.roof) return h > 35 && h < 50 ? "straw" : s > 0.25 ? "tile" : "stone";
  if (l < 0.14) return "none";
  const tall = !o.size || Math.abs(o.size[1]) > 0.35; // un cristal está de pie; lo tumbado es pintura
  if (h > 62 && h < 172 && s > 0.16) return o.leaves !== false && (o.round || (thin > 0.3 && dims !== null)) ? "leaf" : "paint";
  if (h >= 172 && h < 240 && s > 0.1 && l > 0.2 && l < 0.86 && thin < 0.28 && tall) return "glass";
  const floor = o.size ? Math.abs(o.size[1]) < 0.4 && Math.abs(o.size[0]) > 2.5 && Math.abs(o.size[2]) > 2.5 : false;
  if (floor && h > 12 && h < 60 && s > 0.17) return "earth";
  // Escaparates y ventanas de luz cálida
  if (o.city && h > 30 && h < 58 && s > 0.45 && l > 0.5 && thin < 0.28 && tall) return "glass";
  if (big && !o.blob && thin > 0.3 && l > 0.25 && l < (o.city ? 0.9 : 0.8) && (s < 0.36 || (h > 12 && h < 56 && l < 0.74))) return "ashlar";
  if (s < 0.17 && l > 0.25 && l < 0.86) return big || o.round || thin > 0.25 ? "stone" : "metal";
  if (big && l > 0.5) return o.city ? "wall" : "plaster";
  if (o.blob && h > 12 && h < 62) return "stone";
  if (h > 12 && h < 46.5 && s > 0.17 && l < 0.62 && (s < 0.85 || (dims && !o.city))) return "wood";
  if (l > 0.8 && s < 0.6) return big ? (o.city ? "wall" : "plaster") : "paint";
  if (h > 24 && h < 52 && s < 0.5 && l > 0.55) return "stone";
  return "paint";
}

// Fija a mano de qué está hecho un material
export const kinded = <T extends THREE.Material>(m: T, kind: Kind): T => {
  m.userData.kind = kind;
  return m;
};

// ---------- Lámina de ruido (se repite sin costura) ----------
// R: manchas suaves · G: grano fino · B: manchas medias · A: hojas / células
function noiseTexture() {
  const N = 256;
  let s = 777;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const layer = (p: number) => {
    const g = new Float32Array(p * p).map(r);
    return (x: number, y: number) => {
      const fx = (x / N) * p, fy = (y / N) * p;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const sm = (t: number) => t * t * (3 - 2 * t);
      const tx = sm(fx - x0), ty = sm(fy - y0);
      const v = (a: number, b: number) => g[(a % p) + (b % p) * p];
      return (v(x0, y0) * (1 - tx) + v(x0 + 1, y0) * tx) * (1 - ty) + (v(x0, y0 + 1) * (1 - tx) + v(x0 + 1, y0 + 1) * tx) * ty;
    };
  };
  const a = [layer(6), layer(12), layer(24), layer(48)], b = [layer(64), layer(128)], c = [layer(16), layer(32), layer(64)];
  const pts = Array.from({ length: 330 }, () => [r() * N, r() * N, r()]);
  const data = new Uint8Array(N * N * 4);
  const cell = 16, grid: number[][][] = Array.from({ length: (N / cell) ** 2 }, () => []);
  pts.forEach((p) => grid[Math.floor(p[0] / cell) + Math.floor(p[1] / cell) * (N / cell)].push(p));
  const M = N / cell;
  const spread = (v: number, k: number) => Math.max(0, Math.min(1, 0.5 + (v - 0.5) * k));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (x + y * N) * 4;
      data[i] = 255 * spread(a[0](x, y) * 0.45 + a[1](x, y) * 0.28 + a[2](x, y) * 0.17 + a[3](x, y) * 0.1, 1.7);
      data[i + 1] = 255 * spread(b[0](x, y) * 0.55 + b[1](x, y) * 0.45, 1.5);
      data[i + 2] = 255 * spread(c[0](x, y) * 0.5 + c[1](x, y) * 0.3 + c[2](x, y) * 0.2, 1.7);
      // Hojas: cada célula tiene su tono, con el borde oscuro
      let d1 = 1e9, d2 = 1e9, tone = 0;
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
      for (let ix = -2; ix <= 2; ix++) for (let iy = -2; iy <= 2; iy++)
        for (const p of grid[((gx + ix + M) % M) + ((gy + iy + M) % M) * M]) {
          let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y);
          if (dx > N / 2) dx = N - dx;
          if (dy > N / 2) dy = N - dy;
          const d = Math.hypot(dx, dy);
          if (d < d1) { d2 = d1; d1 = d; tone = p[2]; } else if (d < d2) d2 = d;
        }
      const edge = Math.min(1, (d2 - d1) / 3.2);
      data[i + 3] = 255 * (0.12 + edge * (0.35 + tone * 0.53));
    }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const uNz = { value: noiseTexture() };
export const surfaceTime = { value: 0 };
export const uLow = { value: 0 };
// Fogonazo del fusil: dónde está en el mundo y con cuánta fuerza alumbra (w). No es un foco más: cada superficie
// mira si le llega, y con w = 0 no cuesta nada
export const uFire = { value: new THREE.Vector4() };
export const FIRE_LIGHT = (n: string, at: string) => `
if (uFire.w > 0.0 && uLow < 1.5) {
  vec3 fd = uFire.xyz - ${at}; float fl = length(fd), fr = max(0.0, 1.0 - fl / 5.5);
  if (fr > 0.0) {
    float fn = dot(${n}, normalize(mat3(viewMatrix) * fd));
    float fs = 0.35 * smoothstep(-0.05, 0.05, fn) + 0.65 * smoothstep(0.1, 0.55, fn);
    outgoingLight += diffuseColor.rgb * vec3(1.0, 0.66, 0.3) * uFire.w * fs * fr * fr / (0.35 + fl * 0.45);
  }
}
`;
// 0 completa · 1 sin relieve ni brillos · 2 básica
export const setSurfaceLevel = (level: number) => (uLow.value = level);

// Lo que cada dibujo de suelo pide al shader. Se guarda en texture.userData (viaja con clone())
export type Ground = { untile?: number; relief?: number; patches?: number; kind?: Kind };
export const ground = <T extends THREE.Texture>(t: T, g: Ground): T => {
  t.userData = { ...t.userData, ground: g };
  return t;
};

const VERT_HEAD = `
uniform float uKind;
varying vec3 vEW; varying vec3 vEN; varying vec3 vEO; varying vec3 vEM; varying vec3 vEG; varying float vEK;
#ifdef HAS_GRAIN
attribute vec3 grain;
#endif
`;
const VERT_BODY = `
{
  mat3 eM = mat3(modelMatrix); vec4 eP = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    eP = instanceMatrix * eP; eM = eM * mat3(instanceMatrix);
  #endif
  vEW = (modelMatrix * eP).xyz;
  vec3 eS = max(vec3(length(eM[0]), length(eM[1]), length(eM[2])), vec3(1e-4));
  vEN = eM * (objectNormal / (eS * eS));
  vEO = transformed * eS; vEM = objectNormal / eS;
  vEK = uKind;
  #ifdef USE_COLOR_ALPHA
    if (uKind < 0.0) vEK = floor((1.0 - color.a) * 32.0 + 0.5);
  #endif
  // Coordenadas de la veta: z a lo largo de la pieza
  #ifdef HAS_GRAIN
    vEG = grain;
  #else
    vEG = eS.y >= eS.x && eS.y >= eS.z ? vEO.xzy : (eS.x > eS.z ? vEO.zyx : vEO);
  #endif
}
`;
const FRAG_HEAD = `
uniform sampler2D uNz; uniform float uT; uniform float uLow; uniform vec4 uFire; uniform vec4 uGround;
varying vec3 vEW; varying vec3 vEN; varying vec3 vEO; varying vec3 vEM; varying vec3 vEG; varying float vEK;
float eGloss = 0.0; vec3 eSky = vec3(0.0);
#ifdef USE_MAP
// Segunda copia girada y a otro tamaño, repartida a manchas: el patrón deja de repetirse.
// Fuera de la franja de mezcla solo se lee una de las dos.
vec4 eMap(vec2 uv, vec2 dx, vec2 dy, float m) {
  vec4 a = vec4(0.0), b = vec4(0.0);
  if (m < 1.0) a = textureGrad(map, uv, dx, dy);
  if (m > 0.0) b = textureGrad(map, vec2(-uv.y, uv.x) * 0.83 + vec2(0.37, 0.61), vec2(-dx.y, dx.x) * 0.83, vec2(-dy.y, dy.x) * 0.83);
  return mix(a, b, m);
}
#endif
`;
const FRAG_MAP = `
#ifdef USE_MAP
{
  vec2 t1 = dFdx(vMapUv), t2 = dFdy(vMapUv);
  float eM = uGround.x > 0.5 && uLow < 1.5 ? smoothstep(0.46, 0.54, texture2D(uNz, vEW.xz * 0.017).b) : 0.0;
  vec4 eC = eMap(vMapUv, t1, t2, eM);
  if (uGround.y > 0.0 && uLow < 0.5 && vViewPosition.z < 48.0) {
    // Relieve: se compara el dibujo con él mismo un poco más hacia el sol
    vec3 p1 = dFdx(vEW), p2 = dFdy(vEW);
    vec3 nn = normalize(cross(p1, p2)); vec3 r1 = cross(p2, nn), r2 = cross(nn, p1);
    float det = dot(p1, r1);
    vec3 dir = vec3(-0.03, 0.0, -0.02);
    vec2 duv = (t1 * dot(dir, r1) + t2 * dot(dir, r2)) / (abs(det) < 1e-9 ? 1e-9 : det);
    const vec3 LU = vec3(0.3, 0.59, 0.11);
    float e = dot(eC.rgb, LU) - dot(eMap(vMapUv + duv, t1, t2, eM).rgb, LU);
    eC.rgb *= 1.0 + clamp(e * uGround.y, -0.38, 0.42) * smoothstep(48.0, 36.0, vViewPosition.z);
  }
  diffuseColor *= eC;
}
#endif
`;
const FRAG_BODY = `
{
  #ifdef USE_COLOR_ALPHA
    diffuseColor.a /= max(vColor.a, 0.01);
  #endif
  if (uLow < 1.5) {
  vec3 wn = normalize(vEN); vec3 on = normalize(vEM);
  float up = smoothstep(0.86, 0.98, wn.y);
  float k = floor(vEK + 0.5);
  // Zonas claras y oscuras, cálidas y frías, repartidas por todo el suelo
  float groundK = up * (uGround.x > 0.5 ? 1.0 : 0.45) * (k == 8.0 || k == 12.0 ? 0.0 : 1.0);
  if (groundK > 0.0) {
    vec4 m1 = textureLod(uNz, vEW.xz * 0.011, 0.0), m2 = textureLod(uNz, vEW.xz * 0.0037 + 0.37, 0.0);
    float mac = (m1.r - 0.5) * 0.6 + (m2.r - 0.5) * 0.7;
    diffuseColor.rgb *= 1.0 + mac * 0.62 * groundK;
    diffuseColor.rgb *= mix(vec3(1.0), vec3(1.09, 1.0, 0.84), clamp((m2.b - 0.5) * 1.6, -0.5, 0.6) * groundK);
  }
  if (uGround.z > 0.5) {
    // Asfalto: parches de reasfaltado sueltos, sin orden
    vec2 g = vEW.xz / vec2(7.3, 11.7); vec2 id = floor(g);
    vec4 h = texture2D(uNz, (id * 5.0 + 0.5) / 256.0), h2 = texture2D(uNz, (id * 5.0 + 97.5) / 256.0);
    if (h.g > 0.68) {
      vec2 q = abs((fract(g) - vec2(0.3 + 0.4 * h.r, 0.3 + 0.4 * h2.g)) * vec2(7.3, 11.7)) - vec2(0.7 + h2.r * 1.1, 0.6 + h.b * 1.5);
      float d = max(q.x, q.y);
      float fw = fwidth(d) + 0.01;
      diffuseColor.rgb *= mix(1.0, 0.8, 1.0 - smoothstep(-fw, fw, d));
      diffuseColor.rgb *= mix(1.0, 0.5, 1.0 - smoothstep(0.0, fw + 0.02, abs(d) - 0.025));
    }
  }
  // Base de los objetos más oscura, como si el suelo les quitara luz
  diffuseColor.rgb *= mix(1.0, mix(0.72, 1.0, smoothstep(-0.05, 0.75, vEW.y)), (1.0 - smoothstep(0.3, 0.75, wn.y)) * step(-0.6, vEW.y));

  vec3 an = abs(on);
  vec2 q = an.y > an.x && an.y > an.z ? vEO.xz : (an.x > an.z ? vEO.zy : vEO.xy);
  if (k == 1.0) {
    // Madera: vetas largas y nudos
    float ac = vEG.x + vEG.y;
    float a = texture2D(uNz, vec2(ac * 1.9, vEG.z * 0.13)).r, b = texture2D(uNz, vec2(ac * 3.1 + 0.4, vEG.z * 0.11)).b;
    diffuseColor.rgb *= 0.76 + 0.5 * a;
    diffuseColor.rgb *= 1.0 - 0.34 * smoothstep(0.6, 0.7, b);
    eGloss = 0.06;
  } else if (k == 2.0) {
    // Piedra y hormigón: manchas, poros y cercos
    vec4 a = texture2D(uNz, q * 0.23), b = texture2D(uNz, q * 0.71 + 0.2);
    diffuseColor.rgb *= 0.8 + 0.4 * a.r;
    diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.66, 0.76, b.g);
    diffuseColor.rgb *= 1.0 - 0.26 * (1.0 - smoothstep(0.0, 0.035, abs(a.b - 0.5))) * smoothstep(0.45, 0.6, a.r);
  } else if (k == 3.0) {
    // Follaje: racimos de hojas en tres tonos, con la luz por arriba
    vec3 w = on * on;
    float a = texture2D(uNz, vEO.zy * 0.26).a * w.x + texture2D(uNz, vEO.xz * 0.26).a * w.y + texture2D(uNz, vEO.xy * 0.26).a * w.z;
    float t = a + wn.y * 0.16;
    diffuseColor.rgb *= t < 0.3 ? 0.62 : (t < 0.56 ? 0.9 : 1.16);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.32, 1.18, 0.7), smoothstep(0.68, 0.74, t) * 0.75);
  } else if (k == 4.0) {
    // Cristal: reflejo del cielo y dos destellos en diagonal
    float d = q.x * 0.9 + q.y * 0.55 + dot(cameraPosition.xz, vec2(0.05, 0.03));
    float f = fract(d * 0.42);
    float st = smoothstep(0.1, 0.13, f) * (1.0 - smoothstep(0.3, 0.33, f)) + smoothstep(0.38, 0.4, f) * (1.0 - smoothstep(0.45, 0.47, f));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.07, st * 0.75);
    eGloss = 0.9;
  } else if (k == 5.0 || k == 9.0) {
    // Tejado: hileras de teja curva o haces de paja, siguiendo la caída
    vec3 t = normalize(abs(on.y) > 0.995 ? vec3(1.0, 0.0, 0.0) : cross(on, vec3(0.0, 1.0, 0.0)));
    vec3 dn = cross(t, on); float x = dot(vEO, t), y = dot(vEO, dn);
    if (k == 5.0) {
      float row = floor(y / 0.6), v = fract(y / 0.6), u = fract(x / 0.46);
      float tone = texture2D(uNz, vec2(floor(x / 0.46) * 0.137, row * 0.071) + 0.03).g;
      float far = clamp(fwidth(x) * 3.2 - 0.12, 0.0, 1.0);
      float c = 0.5 + 0.7 * sin(3.14159 * u);
      c *= mix(0.5, 1.0, smoothstep(0.0, 0.26, v));
      diffuseColor.rgb *= mix(c, 0.94, far) * (0.68 + 0.64 * tone);
    } else {
      diffuseColor.rgb *= 0.68 + 0.6 * texture2D(uNz, vec2(x * 1.7, y * 0.12)).b;
      diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.0, 0.2, fract(y / 0.75)));
    }
  } else if (k == 6.0 || k == 16.0) {
    // Enfoscado: churretes de lluvia y desconchones suaves
    float a = texture2D(uNz, vec2(q.x * 0.33, q.y * 0.035)).b, b = texture2D(uNz, q * 0.09).r;
    diffuseColor.rgb *= 0.8 + 0.22 * a + 0.18 * b;
    // Desconchones que dejan ver el ladrillo, con su canto en sombra
    float p = texture2D(uNz, q * 0.13 + 0.21).b;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.6, 0.5), smoothstep(0.765, 0.775, p) * step(an.y, 0.5) * step(k, 6.5));
    if (k < 6.5) diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.75, 0.765, p) * (1.0 - smoothstep(0.765, 0.775, p)) * step(an.y, 0.5);
  } else if (k == 14.0) {
    // Sillares: hiladas a matajunta, cada bloque con su tono y el canto alto iluminado
    vec2 qq = an.y > 0.7 ? vEO.xz : vec2(abs(an.x - an.z) < 0.98 && an.y < 0.4 && an.x > 0.05 && an.z > 0.05 ? atan(on.x, on.z) * length(vEO.xz) : q.x, vEO.y);
    float row = floor(qq.y / 0.52); vec2 g = vec2(qq.x / 1.05 + mod(row, 2.0) * 0.5, qq.y / 0.52);
    vec2 f = fract(g), id = floor(g);
    vec2 fw = fwidth(qq) / vec2(1.05, 0.52); float far = clamp(max(fw.x, fw.y) * 4.0 - 0.3, 0.0, 1.0);
    float tone = texture2D(uNz, id * vec2(0.173, 0.117) + 0.05).g;
    float jx = min(f.x, 1.0 - f.x) * 1.05, jy = min(f.y, 1.0 - f.y) * 0.52;
    float j = smoothstep(0.0, 0.035, min(jx, jy) - 0.008);
    vec3 b = diffuseColor.rgb * (0.8 + 0.4 * tone) * mix(0.55, 1.0, j) * (1.0 + 0.16 * smoothstep(0.78, 0.9, f.y) * j);
    diffuseColor.rgb = mix(b, diffuseColor.rgb * 0.97, far) * (0.86 + 0.28 * texture2D(uNz, qq * 0.15).r);
    diffuseColor.rgb *= 1.0 - 0.22 * smoothstep(0.68, 0.76, texture2D(uNz, qq * 0.6).g);
  } else if (k == 15.0) {
    // Tierra y albero: arenilla y rodadas
    vec4 a = texture2D(uNz, vEW.xz * 0.16), b = texture2D(uNz, vEW.xz * 0.62);
    diffuseColor.rgb *= 0.82 + 0.36 * a.r;
    diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.66, 0.72, b.g) + 0.16 * smoothstep(0.32, 0.26, b.g);
  } else if (k == 7.0) {
    diffuseColor.rgb *= 0.88 + 0.24 * texture2D(uNz, vec2(q.x * 0.9, q.y * 0.12)).b;
    eGloss = 0.55 * (1.0 - up);
  } else if (k == 0.0) {
    // Pintura: algo gastada
    vec4 a = texture2D(uNz, q * 0.31);
    diffuseColor.rgb *= 0.93 + 0.14 * a.r;
    diffuseColor.rgb *= 1.0 - 0.12 * smoothstep(0.7, 0.76, a.g);
    eGloss = 0.14 * (1.0 - up);
  } else if (k == 11.0) {
    eGloss = 0.75;
  } else if (k == 12.0) {
    diffuseColor.rgb *= 0.92 + 0.16 * texture2D(uNz, q * 0.6).r;
    eGloss = 0.4;
  } else if (k == 10.0) {
    // Agua: destellos del sol que van y vienen, y zonas más hondas
    float a = texture2D(uNz, vEW.xz * vec2(0.05, 0.085) + vec2(uT * 0.012, 0.0)).r, b = texture2D(uNz, vEW.xz * vec2(0.062, 0.1) - vec2(uT * 0.009, uT * 0.006)).b;
    diffuseColor.rgb *= 0.78 + 0.5 * texture2D(uNz, vEW.xz * 0.012).r;
    float g = a * b;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.86, 0.98), smoothstep(0.43, 0.45, g) * 0.4);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), smoothstep(0.53, 0.545, g) * 0.8);
  }
  }
}
`;
const FRAG_LIGHT = `
#if NUM_DIR_LIGHTS > 0
if (eGloss > 0.0 && uLow < 0.5) {
  vec3 V = normalize(vViewPosition);
  vec3 L = directionalLights[0].direction; vec3 lc = directionalLights[0].color;
  vec3 H = normalize(L + V);
  float s = pow(max(dot(normal, H), 0.0), eGloss > 0.5 ? 42.0 : 14.0);
  float f = pow(1.0 - max(dot(normal, V), 0.0), 3.0);
  outgoingLight += min(lc, vec3(1.6)) * eGloss * (smoothstep(0.42, 0.5, s) * 0.42 + f * 0.1) * vec3(1.0, 0.98, 0.93);
}
#endif
`;

// Sombras con el borde nítido junto al objeto y difuminado al alejarse. Primero se mira a qué
// distancia está lo que tapa el sol y según eso se abre más o menos el borde. Usa menos lecturas
// (5 + 11) que el filtro normal, así que no cuesta más. Solo con la luz que lo pide (radio > 3).
const SOFT = `
  // Lo que da la espalda al sol lleva siempre la misma luz: ahí no se recortan sombras de otros
  #if NUM_DIR_LIGHTS > 0
  if (shadowRadius > 3.0 && dot(normalize(vNormal), directionalLights[0].direction) < 0.03) return 0.7;
  #endif
  if (frustumTest && shadowRadius > 3.0 && uLow < 1.5) {
    vec2 px = 1.0 / shadowMapSize;
    float sum = 0.0, n = 0.0;
    for (int i = 0; i < 5; i++) {
      vec2 o = i == 0 ? vec2(0.0) : vec2(i < 3 ? 1.0 : -1.0, (i == 1 || i == 3) ? 1.0 : -1.0) * 5.0;
      float d = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + o * px));
      if (d < shadowCoord.z) { sum += d; n += 1.0; }
    }
    if (n < 0.5) return 1.0;
    float away = (shadowCoord.z - sum / n) * 95.0;
    float r = clamp(away * 0.85, 0.9, 7.0);
    float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    float lit = 0.0;
    for (int i = 0; i < 11; i++) {
      float f = float(i) + 0.5, a = f * 2.3999632 + a0;
      lit += texture2DCompare(shadowMap, shadowCoord.xy + vec2(cos(a), sin(a)) * sqrt(f / 11.0) * r * px, shadowCoord.z);
    }
    return mix(1.0, lit / 11.0, shadowIntensity);
  }
`;
const SHADOW_CHUNK = THREE.ShaderChunk.shadowmap_pars_fragment.replace("if ( frustumTest ) {", SOFT + "\n\t\tif ( frustumTest ) {");

const proto = THREE.MeshToonMaterial.prototype;
export function installSurface() {
  const P = proto as THREE.MeshToonMaterial & { __surface?: boolean };
  if (P.__surface) return;
  P.__surface = true;
  P.onBeforeCompile = function (this: THREE.MeshToonMaterial, s) {
    const g: Ground = this.map?.userData?.ground ?? {};
    let kind: number;
    if (this.userData.kind) kind = KIND[this.userData.kind as Kind];
    else if (g.kind) kind = KIND[g.kind];
    else if (this.map) kind = KIND.none;
    else if (this.vertexColors) kind = -1; // manda el alfa de cada vértice
    else if (this.emissiveIntensity > 0 && this.emissive.getHex() !== 0) kind = KIND.none;
    else kind = KIND[kindOf(this.color, { leaves: false })];
    s.uniforms.uNz = uNz;
    s.uniforms.uT = surfaceTime;
    s.uniforms.uLow = uLow;
    s.uniforms.uFire = uFire;
    s.uniforms.uKind = { value: kind };
    s.uniforms.uGround = { value: new THREE.Vector4(g.untile ?? 0, g.relief ?? 0, g.patches ?? 0, 0) };
    s.vertexShader = (this.userData.grain ? "#define HAS_GRAIN\n" : "") + VERT_HEAD + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n" + VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace("#include <map_pars_fragment>", "#include <map_pars_fragment>\n" + FRAG_HEAD)
      .replace("#include <shadowmap_pars_fragment>", SHADOW_CHUNK)
      .replace("#include <map_fragment>", FRAG_MAP)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + FRAG_BODY)
      .replace("#include <opaque_fragment>", FRAG_LIGHT + FIRE_LIGHT("normal", "vEW") + "\n#include <opaque_fragment>");
  };
  P.customProgramCacheKey = function (this: THREE.MeshToonMaterial) {
    return "sup" + (this.userData.grain ? "g" : "") + (this.userData.sway ? "s" : "");
  };
}
installSurface();
