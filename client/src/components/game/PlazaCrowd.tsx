import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useQuality } from "./quality";
import { AISLES, CZ, GALLERY, GATE, RING, ROWS, glare, plaza, rowR, rowY, taken, type Mood } from "./plaza";
import { ACT, KINDS, S, faceAtlas, makePerson } from "./plazaPeople";

// Público de la plaza. Las personas se fabrican en plazaPeople.ts; aquí se sientan en su sitio y se
// mueven (sentarse, levantarse, aplaudir, la ola, los sustos) en la tarjeta gráfica. Los que quedan
// junto a la cámara en la entrada son los finos, con contorno de tinta; el resto, sencillos.

// ---- Pancartas ---- con lemas inventados: 8 de los tuyos y 8 de los del jefe
const YOURS = ["¡DALE!", "¡OLÉ!", "¡TÚ PUEDES!", "¡A POR ÉL!", "¡AL TORO!", "¡VAMOS YA!", "SIN MIEDO", "¡FUERA BICHOS!"];
const THEIRS = ["¡BUUU!", "¡VETE YA!", "BICHO SÍ", "JEFE = BUENO", "MÁS PATAS", "¡CÓMETELO!", "VIVA EL BICHO", "¡ESQUIROL!"];
function signAtlas() {
  const c = document.createElement("canvas"), W = 256, H = 128;
  c.width = W * 4;
  c.height = H * 4;
  const g = c.getContext("2d")!;
  g.textAlign = "center";
  g.textBaseline = "middle";
  [...YOURS, ...THEIRS].forEach((s, i) => {
    const x = (i % 4) * W, y = Math.floor(i / 4) * H, yours = i < 8;
    g.fillStyle = "#140d12";
    g.fillRect(x, y, W, H);
    g.fillStyle = yours ? ["#fff7df", "#ffd34d", "#ffffff", "#8be07a"][i % 4] : ["#d9b8ff", "#ff9ad5", "#ffffff", "#b6a0ff"][i % 4];
    g.fillRect(x + 7, y + 7, W - 14, H - 14);
    let size = 70;
    do g.font = `900 ${size}px "Arial Black", Impact, Inter, sans-serif`;
    while (g.measureText(s).width > W - 34 && (size -= 3) > 16);
    g.fillStyle = yours ? "#b3151f" : "#4a1385";
    g.save();
    g.translate(x + W / 2, y + H / 2 + 3);
    g.rotate((((i * 7) % 5) - 2) * 0.018);
    g.fillText(s, 0, 0);
    g.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---- Movimiento y luz, compartidos por personas y pancartas ----
const v4 = () => ({ value: new THREE.Vector4() }), v3 = () => ({ value: new THREE.Vector3() });
const U = {
  uT: { value: 0 }, uFriend: v4(), uFoe: v4(), uFaceFriend: v3(), uFaceFoe: v3(), uWave: { value: -9 }, uRage: { value: 0 }, uParty: { value: 0 },
  uAmb: { value: new THREE.Color() }, uFog: { value: new THREE.Color("#000") }, uFogR: { value: new THREE.Vector2(70, 170) }, uBeam: { value: new THREE.Vector2() },
  uKey: { value: glare.key }, uFill: { value: glare.fill }, uFire: { value: glare.fire }, uFireDir: { value: glare.dir }, uFlood: { value: 1 },
};
const MOVE = /* glsl */ `
uniform float uT, uWave, uRage; uniform vec4 uFriend, uFoe;
// Cuánto se levanta cada uno: su ánimo (cada cual con su aguante), la ola que da la vuelta a la plaza y el salto
void pose(vec3 at, float seed, float side, out vec4 m, out float up, out float hop) {
  m = side < .5 ? uFriend : uFoe;
  m.xy *= smoothstep(seed * .35, seed * .35 + .4, max(m.x, m.y)) * .5 + .5;
  float ang = atan(at.x, at.z - ${CZ.toFixed(1)}), head = (uT - uWave) * 1.7 - 3.6; 
  float d = ang - head;
  float ola = exp(-d * d * 7.) * step(uT - uWave, 5.);
  hop = abs(sin(uT * (5.5 + seed * 2.) + seed * 40.)) * m.x;
  up = max(m.y, ola);
  hop = hop * .38 + ola * .42;
}`;
const LIGHT = /* glsl */ `
uniform vec3 uAmb, uFog, uKey, uFill, uFire, uFireDir; uniform vec2 uFogR, uBeam; uniform float uRage, uFlood;
// Tres tonos, según lo de cara que esté a los focos de las torres
float floods(vec3 n) { float d = max(dot(n, uKey), dot(n, uFill) * .85); return d > .42 ? 1.06 : d > .05 ? .84 : .6; }
// Lo que le llega del resplandor de un cohete
float glow(vec3 n) { float d = dot(n, uFireDir); return d > .45 ? 1. : d > 0. ? .6 : .2; }
vec3 lit(vec3 c, float ramp, vec3 wp, float fire) {
  float a = atan(wp.x, wp.z - ${CZ.toFixed(1)});
  float b = max(cos(a - uBeam.x), cos(a - uBeam.y));
  c *= uAmb * ramp * (.34 + .66 * uFlood) * (1. + smoothstep(.965, .985, b) * .75) + uFire * fire * .85; // focos que barren las gradas
  c = mix(c, vec3(dot(c, vec3(.4, .5, .3))) * vec3(2.1, .28, .2), uRage * .62);
  return mix(c, uFog, smoothstep(uFogR.x, uFogR.y, distance(cameraPosition, wp)));
}`;

const n3 = (v: number) => v.toFixed(3);
function crowdMaterial(faces: THREE.Texture, ink = false) {
  return new THREE.ShaderMaterial({
    side: ink ? THREE.BackSide : THREE.DoubleSide,
    defines: ink ? { INK: 1 } : {},
    uniforms: { ...U, uMap: { value: faces } },
    vertexShader: /* glsl */ `
      attribute vec2 aPart, iMore; attribute vec3 iTop, iTop2, iSkin, iHair, iPants; attribute vec4 iData; // iData: azar, bando, papel, cara · iMore: dibujo de la ropa, sentado
      uniform vec3 uFaceFriend, uFaceFoe;
      varying vec3 vCol, vTwo, vN, vP, vO; varying vec2 vUv; varying vec3 vKind; // pieza, ropa, sombra
      ${MOVE}
      vec3 rx(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
      vec3 ry(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }
      vec3 rz(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z); }
      void main() {
        float seed = iData.x, act = iData.z, bone = aPart.y, id = aPart.x;
        vec3 p = position, n = normal, at = instanceMatrix[3].xyz;
        vec4 m; float up, hop; pose(at, seed, iData.y, m, up, hop);
        bool asleep = act > .5 && act < 1.5, vendor = act > 4.5 && act < 5.5;
        if (asleep) { m = vec4(0.); up = 0.; hop = 0.; }
        if (act > 1.5) { hop *= .45; up *= act > 5.5 ? .5 : 0.; m.w = 0.; m.z *= .3; }
        float beat = uT * (6. + seed * 3.) + seed * 30.;
        // Sentados: se levantan de golpe cuando se animan, abuchean o les llega la ola
        float stand = smoothstep(.12 + seed * .25, .5 + seed * .25, max(max(up, m.z), m.x));
        float sit = iMore.y * (1. - stand);
        if (bone > .5 && bone < 4.5) {
          bool fore = bone > 2.5;
          float o = (bone < 1.5 || (bone > 2.5 && bone < 3.5)) ? -1. : 1.;
          // Hombro (abrir, adelantar) y codo (doblar, meter hacia dentro)
          vec4 q = mix(vec4(.13, .12 + sin(uT * 1.2 + seed * 9.) * .06, .3, .1), vec4(.12, .62, .85, .32), sit);
          float claps = step(.55, fract(seed * 13.)) * (1. - up);
          float c = .5 + .5 * sin(uT * (9. + seed * 4.) + seed * 40.);
          q = mix(q, vec4(.1, .95, 1.05, .35 + c * .5), claps * smoothstep(.1, .4, m.x + step(.8, fract(seed * 5. + floor(uT * .2 + seed * 5.) * .37)))); // aplausos
          q = mix(q, vec4(2.45 + sin(beat + o) * .22, .25, .45 + sin(beat * 1.3 + o) * .3, .1), smoothstep(.25, .8, up)); // brazos arriba
          float fist = m.z * step(.35, fract(seed * 7.) + (o > 0. ? .4 : 0.));
          q = mix(q, vec4(.35, 2.05 + sin(uT * 12. + seed * 20.) * .4, 1. - sin(uT * 12. + seed * 20.) * .4, .1), fist); // puño en alto
          q = mix(q, vec4(.45, .62, 2.25, .1), m.w); // manos a la cara
          if (asleep) q = vec4(.12, .45, 1.15, .75);
          else if (act > 1.5 && act < 2.5) q = vec4(.62, 1.15, 1.75, .62);
          else if (act > 2.5 && act < 3.5) q = vec4(.62, .55, .95, .35 + .65 * step(0., sin(uT * 7.5) * o) * abs(sin(uT * 7.5)));
          else if (act > 3.5 && act < 4.5) q = o > 0. ? vec4(.3, 1.02, 1.55 + sin(uT * 15.) * .05, .75) : vec4(.3, 1.15, 1.15, .72);
          else if (vendor) q = o > 0. ? mix(vec4(.35, .3, 1.35, .2), vec4(.5, 2.3, .8 + sin(uT * 8.) * .4, 0.), smoothstep(.1, .5, sin(uT * .9))) : vec4(.35, .3, 1.35, .2);
          else if (act > 5.5 && act < 6.5) q = vec4(.6, 1.1, 1.75, .5);
          else if (act > 6.5) q = o > 0. ? vec4(.2, 1.35 + sin(uT * 7. + seed * 9.) * .22, .75 + sin(uT * 14. + seed * 9.) * .35, .15) : vec4(.75, -.35, 1.2, .9);
          // El que lleva algo en la mano lo menea
          vec3 sh = vec3(o * ${n3(S.shX)}, ${n3(S.shY)}, 0.);
          vec3 v = p - sh;
          if (fore) { v.y += ${n3(S.elbow)}; v = rx(v, -q.z); n = rx(n, -q.z); v = ry(v, -o * q.w); n = ry(n, -o * q.w); v.y -= ${n3(S.elbow)}; }
          v = rz(rx(v, -q.y), o * q.x); n = rz(rx(n, -q.y), o * q.x);
          p = sh + v;
        } else if (bone > 5.5 && bone < 7.5) {
          float a = sit * 1.42 + (vendor ? sin(uT * 7. + (p.x > 0. ? 3.14 : 0.)) * .5 : 0.);
          vec3 hipP = vec3(p.x, ${n3(S.hip)}, 0.);
          if (bone < 6.5) { p = vec3(p.x, 0., 0.) + vec3(0., hipP.y, 0.) + rx(vec3(0., p.y - hipP.y, p.z), -a); n = rx(n, -a); }
          else { vec3 k = rx(vec3(0., -${n3(S.hip - S.knee)}, 0.), -a); p.yz += vec2(hipP.y + k.y - ${n3(S.knee)}, k.z); }
        } else if (bone > 4.5 && bone < 5.5) {
          // Cabeza: mira de un lado a otro, asiente al gritar y tiembla con el susto
          vec3 h = vec3(0., ${n3(S.neck)}, 0.); vec3 v = p - h;
          float look = sin(uT * (.5 + seed * .5) + seed * 60.) * .35 * (1. - max(m.x, m.w)), nod = sin(uT * 9. + seed * 9.) * .1 * m.x - m.z * .1, roll = sin(uT * (1.3 + seed) + seed * 50.) * .07 + sin(uT * 34.) * .05 * m.w;
          if (asleep) { nod = .42 + sin(uT * 1.5) * .07; roll = .2; look = .1; }
          if (act > 1.5) look *= .4;
          if (act > 2.5 && act < 4.5) nod = sin(uT * 7.5) * .09;
          v = rz(rx(ry(v, look), nod), roll); n = rz(rx(ry(n, look), nod), roll);
          p = h + v;
        } else if (bone > 7.5) { // zetas del dormido
          float f = fract(uT * .35 + (p.x - .28) * -.6); p.y += f * .35 - .1; p.xy = mix(vec2(.25, 1.9), p.xy, .35 + .65 * smoothstep(0., .25, f) * (1. - smoothstep(.8, 1., f)));
        }
        if (bone < .5 && p.y < .62) p.z += sit * (.62 - p.y) * .8; // la falda, sobre las rodillas
        if (id > 4.5 && id < 5.5 && bone > 3.5 && bone < 4.5) p.z += sin(position.x * 14. - uT * 11. + seed * 9.) * .05;
        #ifdef INK
          p += normalize(n) * .011;
        #endif
        vO = position;
        // Cuerpo entero: respirar, inclinarse a gritar, encogerse
        float lean = m.z * .2 - m.w * .14 + sit * -.03 + sin(uT * 1.3 + seed * 20.) * .025 + (asleep ? .16 : 0.);
        if (bone < 5.5 || bone > 7.5) { vec3 v = p - vec3(0., .6, 0.); v = rx(v, lean); p = v + vec3(sin(uT * (1.1 + seed) + seed * 33.) * .05 * v.y, .6, 0.); n = rx(n, lean); }
        p.y += hop * (1. - sit); p.y -= sit * .2; p.z -= sit * .33;
        if (vendor) { // sube y baja por la escalera
          float t = uT * .06 + seed, d = abs(fract(t) * 2. - 1.), dir = fract(t) < .5 ? 0. : 3.14159;
          p = ry(p, dir); n = ry(n, dir);
          float run = d * 12.; vec2 outw = normalize(at.xz - vec2(0., ${CZ.toFixed(1)}));
          vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.);
          w.xz += outw * run; w.y += run * .85 / 1.5 + abs(sin(uT * 7.)) * .05;
          vP = w.xyz;
        } else vP = (modelMatrix * instanceMatrix * vec4(p, 1.)).xyz;
        vN = normalize(mat3(instanceMatrix) * n);
        vec3 f = iData.y < .5 ? uFaceFriend : uFaceFoe;
        float col = asleep ? 5. : act > 6.5 ? 3. : uT - f.z > seed * .45 ? f.x : f.y;
        vUv = vec2((col + uv.x) / 8., 1. - (iData.w + 1. - uv.y) / 8.);
        vCol = id < .5 ? iTop : id < 1.5 || (id > 5.5 && id < 6.5) ? iSkin : id < 2.5 ? iHair : id < 3.5 ? iPants : id < 4.5 ? vec3(.05, .03, .035) : id < 5.5 ? iTop2 : id < 7.5 ? vec3(.93) : id < 8.5 ? vec3(.022, .016, .026) : id < 9.5 ? vec3(.88, .5, .08) : id < 10.5 ? vec3(.92, .9, .86) : vec3(.3, .13, .05);
        vTwo = iTop2;
        vKind = vec3(id, iMore.x, mix(.62, 1., smoothstep(-.05, 1.05, position.y)));
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; varying vec3 vCol, vTwo, vN, vP, vO, vKind; varying vec2 vUv;
      ${LIGHT}
      void main() {
        #ifdef INK
          gl_FragColor = vec4(lit(vec3(.008, .005, .007), 1., vP, .5), 1.);
        #else
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP), c = vCol;
        if (!gl_FrontFacing) n = -n;
        if (vKind.x < .5) { // telas: lisa, rayas, lunares, cuadros, raya diplomática, flores
          float k = vKind.y; vec3 q = vO;
          if (k > .5 && k < 1.5) c = mix(c, vTwo, step(.5, fract(q.y * 7.5)));
          else if (k > 1.5 && k < 2.5) { vec2 g = q.xy * 9. + vec2(0., floor(q.x * 9.) * .5); c = mix(vTwo, c, smoothstep(.24, .29, length(fract(g) - .5))); }
          else if (k > 2.5 && k < 3.5) { vec2 g = step(.62, fract(q.xy * 6.)); c = mix(c, vTwo, (g.x + g.y) * .5); }
          else if (k > 3.5 && k < 4.5) c = mix(c, min(c * 1.9 + .06, vec3(1.)), step(.88, fract(q.x * 13.)));
          else if (k > 4.5) { vec2 g = q.xy * 6.5 + vec2(floor(q.y * 6.5) * .5, 0.), w = fract(g) - .5; float a = atan(w.y, w.x), r = length(w); c = mix(c, r < .1 ? vec3(1., .75, .1) : vTwo, step(r, .23 + .09 * cos(a * 5.))); }
        }
        float d = max(dot(n, uKey), dot(n, uFill)), ramp = floods(n);
        if (vKind.x > 5.5 && vKind.x < 6.5) { vec4 t = texture2D(uMap, vUv); if (t.a < .02) discard; c = mix(c, t.rgb, smoothstep(.1, .55, t.a) * t.a / max(t.a, .001) * min(1., t.a * 1.15)); }
        else if (vKind.x > 1.5 && vKind.x < 2.5) c *= .86 + .3 * step(.55, fract((atan(vO.x, vO.z + .06) * 4.) + vO.y * 1.5)) * step(0., d); // mechones
        #ifdef RIM
          if (dot(n, v) < .27 && (vKind.x < 5.5 || vKind.x > 6.5)) c *= .14;
        #endif
        gl_FragColor = vec4(lit(c, ramp * vKind.z, vP, glow(n) * vKind.z), 1.);
        #endif
        #include <colorspace_fragment>
      }`,
  });
}
function signMaterial(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uMap: { value: map } },
    vertexShader: /* glsl */ `
      attribute vec4 iData; varying vec2 vUv; varying vec3 vP; varying float vStick;
      ${MOVE}
      void main() {
        vec4 m; float up, hop; pose(instanceMatrix[3].xyz, iData.x, iData.y, m, up, hop);
        vec3 p = position;
        float r = sin(uT * (2. + iData.x * 2.) + iData.x * 30.) * (.07 + up * .14);
        p.xy = mat2(cos(r), sin(r), -sin(r), cos(r)) * p.xy;
        p.y += hop + up * .35 - m.w * .5;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.); vP = w.xyz;
        vStick = step(1.5, uv.x);
        vUv = vec2((mod(iData.z, 4.) + uv.x) / 4., 1. - (floor(iData.z / 4.) + 1. - uv.y) / 4.);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; varying vec2 vUv; varying vec3 vP; varying float vStick;
      ${LIGHT}
      void main() {
        vec3 c = vStick > .5 ? vec3(.12, .06, .03) : gl_FrontFacing ? texture2D(uMap, vUv).rgb : vec3(.3, .22, .14);
        gl_FragColor = vec4(lit(c, 1.05, vP, .7), 1.);
        #include <colorspace_fragment>
      }`,
  });
}


const TOP_FRIEND = ["#ffd34d", "#ff8a1a", "#3cb371", "#f4efe2", "#e8392f", "#8fd14f", "#f2b04a", "#2f8f5b"], TOP_FOE = ["#8e44c9", "#ff5fb8", "#5b4bd6", "#efe9f7", "#b13fd0", "#2d2a4a", "#ff8ad0", "#6a3fa0"];
const SKIN = ["#f6cfae", "#eebb92", "#d99a6c", "#b97a4e", "#8d5a3b", "#f3c3a0"], HAIR = ["#2a1a14", "#4a2c1a", "#7a4a22", "#c98a3a", "#1a1216", "#a8361f"], GREY = ["#b9b7bd", "#9a9aa2", "#d8d5d2"];
const PANTS = ["#34406b", "#5a4632", "#2b2b33", "#7a6a52", "#46546e", "#6b2f36"];
// Cuánto sale cada tipo entre el público corriente (los marcados solo en la calidad fina)
const MIX: [string, number, boolean][] = [["senor", 15, true], ["joven", 15, true], ["mujer", 16, true], ["rizosa", 13, true], ["abuelo", 9, true], ["nino", 8, true], ["grande", 9, true], ["guiri", 8, true], ["nina", 7, false], ["afro", 7, false], ["abuela", 4, false]];
type P = { x: number; y: number; z: number; a: number; yaw: number; size: number; side: number; seed: number; kind: string; sit: number; row: number };
const turn = Math.PI * 2;

function makeCrowd() {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)];
  const people: P[] = [], signs: P[] = [];
  const who = (fine: boolean) => {
    const l = MIX.filter((q) => fine || q[2]);
    let r = rnd() * l.reduce((n, q) => n + q[1], 0);
    for (const q of l) if ((r -= q[1]) <= 0) return q[0];
    return "senor";
  };
  const at = (a: number, r: number, y: number, row: number, kind: string, o: Partial<P> = {}): P => {
    const q = { x: Math.sin(a) * r, y, z: CZ + Math.cos(a) * r, a, yaw: a + Math.PI, size: 1.28 * KINDS[kind].height, side: Math.sin(a) > 0 ? 0 : 1, seed: rnd(), kind, sit: 0, row, ...o };
    people.push(q);
    return q;
  };
  // Los que tienen papel propio van primero, por delante de la cámara de la entrada; el resto les deja sitio
  const seat = (a: number, row: number, kind: string, o: Partial<P> = {}) => at(a, rowR(row), rowY(row), row, kind, o);
  seat(1.2, 1, "dormido", { sit: 1 });
  seat(1.42, 0, "abuela");
  seat(1.73, 1, "bombo");
  seat(1.68, 1, "trompeta");
  seat(1.785, 1, "trompeta", { seed: 0.31 });
  for (const [a, d, side] of [[0.985, 0.62, 0], [1.017, -0.62, 1]]) seat(a, 0, "discute", { yaw: a + Math.PI + d, side });
  seat(-1.0, 1, "bombo");
  seat(-0.95, 1, "trompeta");
  seat(-1.35, 0, "dormido", { sit: 1 });
  seat(-0.55, 0, "abuela");
  for (const k of [Math.PI / 2, -1.122]) { // vendedores: por las escaleras
    const e = AISLES.map((q) => Math.PI / 2 - q).reduce((b, q) => (Math.abs(Math.sin((q - k) / 2)) < Math.abs(Math.sin((b - k) / 2)) ? q : b));
    at(e, RING + 2.75, 2.5, -1, "vendedor", { seed: k > 0 ? 0.62 : 0.2 });
  }
  const busy = people.slice();
  // Finos: los que se ven de cerca en la entrada y a los lados de la puerta
  const near = (a: number, row: number) => (a > 0.66 && a < 2.5 && row < 6) || (Math.abs(a) < 0.52 && row < 3);
  for (let i = 0; i < ROWS; i++) {
    const r = rowR(i), n = Math.floor((turn * r) / 2.05);
    for (let k = 0; k < n; k++) {
      let a = ((k + (i % 2) * 0.5 + (rnd() - 0.5) * 0.3) / n) * turn;
      if (a > Math.PI) a -= turn;
      const x = Math.sin(a) * r, z = CZ + Math.cos(a) * r, fine = near(a, i);
      if (rnd() < (fine ? 0.1 : 0.28)) continue;
      if (z > CZ && Math.abs(x) < GATE.half + 2.4 && r < RING + 11.4) continue; // hueco de la puerta y del palco
      if (taken(Math.PI / 2 - a, r, i)) continue; // escaleras y vomitorios
      if (busy.some((q) => q.row === i && Math.hypot(q.x - x, q.z - z) < 1.75)) continue;
      const kind = who(fine), q = seat(a, i, kind, { yaw: a + Math.PI + (rnd() - 0.5) * 0.3, sit: rnd() < 0.72 ? 1 : 0 });
      q.size *= 0.96 + rnd() * 0.1;
      if (i > 1 && i < 9 && rnd() < 0.06) signs.push({ ...q, y: q.y + 2.75, size: 1.2, seed: rnd() });
    }
  }
  // Galería: asomados a los arcos
  for (let i = 0; i < GALLERY.n; i++) for (const u of [-1, 1]) {
    let a = Math.PI / 2 - (i / GALLERY.n) * turn + (u * 0.95) / GALLERY.r;
    if (a < -Math.PI) a += turn;
    const r = GALLERY.r + 0.95;
    if ((Math.cos(a) > 0 && Math.abs(Math.sin(a) * r) < 6.6) || rnd() < 0.25) continue;
    at(a, r, GALLERY.y + 0.12, 20, who(false));
  }
  // Callejón: fotógrafos y gente de la plaza
  for (let i = 0; i < 22; i++) {
    const a = ((i + rnd() * 0.5) / 22) * turn - Math.PI, r = RING + 1.15;
    if (Math.cos(a) > 0 && Math.abs(Math.sin(a) * r) < GATE.half + 2.4) continue;
    at(a, r, 0, 30, i % 2 ? "fotografo" : "senor");
  }
  // Tribunal del palco
  (["mujer", "senor", "grande", "abuela"] as const).forEach((kind, k) => at(0, RING + 8.35, 9.95, 30, kind, { x: (k - 1.5) * 1.75, side: k % 2, size: 1.36 * KINDS[kind].height }));

  const faces = faceAtlas(), fineMat = crowdMaterial(faces), inkMat = crowdMaterial(faces, true), plainMat = crowdMaterial(faces), dummy = new THREE.Object3D(), col = new THREE.Color();
  plainMat.defines = { RIM: 1 };
  const make = (geo: THREE.BufferGeometry, material: THREE.Material, list: P[], fill: (q: P, i: number, put: (name: string, v: number[]) => void) => void) => {
    const g = geo.clone(), data: Record<string, Float32Array> = {}, m = new THREE.InstancedMesh(g, material, list.length);
    list.forEach((q, i) => {
      dummy.position.set(q.x, q.y, q.z);
      dummy.rotation.set(0, q.yaw, 0);
      dummy.scale.setScalar(q.size);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      fill(q, i, (name, v) => (data[name] ??= new Float32Array(list.length * v.length)).set(v, i * v.length));
    });
    for (const n in data) g.setAttribute(n, new THREE.InstancedBufferAttribute(data[n], data[n].length / list.length));
    m.computeBoundingSphere();
    m.boundingSphere!.radius += list[0].kind === "vendedor" ? 16 : 2;
    m.userData.full = list.length;
    return m;
  };
  const rgb = (h: string) => col.set(h).toArray();
  const dress = (q: P, _: number, put: (name: string, v: number[]) => void) => {
    s = 1 + Math.floor(q.seed * 1e9); // el azar sale de la persona: su copia sencilla viste igual
    for (let i = 0; i < 3; i++) rnd();
    const k = KINDS[q.kind], tops = q.side ? TOP_FOE : TOP_FRIEND, top = pick(tops);
    let two = pick(tops);
    if (two === top) two = q.side ? "#ffffff" : "#c4121f";
    const old = q.kind === "abuela" || q.kind === "abuelo" || (q.kind === "dormido");
    put("iTop", rgb(k.jacket && rnd() < 0.55 ? pick(["#3a3f63", "#5a3a2e", "#2f4a3e", "#4a4a55", "#6b2f36"]) : top));
    put("iTop2", rgb(q.kind === "vendedor" || q.kind === "bombo" ? (q.side ? "#ff5fb8" : "#e8392f") : two));
    put("iSkin", rgb(q.kind === "afro" ? pick(SKIN.slice(3, 5)) : q.kind === "guiri" ? "#ffb79c" : pick(SKIN)));
    put("iHair", rgb(old ? pick(GREY) : q.kind === "guiri" ? "#e0b050" : pick(HAIR)));
    put("iPants", rgb(pick(PANTS)));
    put("iData", [q.seed, q.side, ACT[q.kind] ?? 0, pick(k.faces)]);
    put("iMore", [k.jacket ? (rnd() < 0.4 ? 4 : 0) : k.dress ? pick([2, 5, 5, 0, 1]) : pick([0, 0, 1, 1, 2, 3]), q.sit]);
  };
  // Trozos de plaza: 0 junto a la puerta, 1 el lado por el que entra la cámara, 2 y 3 el resto
  const sector = (q: P) => (Math.abs(q.a) < 0.6 ? 0 : q.a > 0 && q.a < 2.5 ? 1 : q.a < 0 && q.a > -1.9 ? 3 : 2);
  const fine: THREE.InstancedMesh[] = [], ink: THREE.InstancedMesh[] = [], plain: THREE.InstancedMesh[] = [];
  for (const kind in KINDS) {
    const all = people.filter((q) => q.kind === kind), isFine = (q: P) => near(q.a, q.row) || (q.row === 30 && q.a > 0.6 && q.a < 2.5) || q.y === 9.95 || (q.row < 9 && !!ACT[kind] && q.a > -0.6 && q.a < 2);
    const f = all.filter(isFine), rest = all.filter((q) => !isFine(q));
    if (f.length) {
      const geo = makePerson(KINDS[kind], true);
      for (const zone of [0, 1]) {
        const l = f.filter((q) => sector(q) === zone);
        if (!l.length) continue;
        const m = make(geo, fineMat, l, dress), k = new THREE.InstancedMesh(m.geometry, inkMat, l.length);
        k.instanceMatrix = m.instanceMatrix;
        k.boundingSphere = m.boundingSphere;
        m.userData.zone = k.userData.zone = zone;
        fine.push(m);
        ink.push(k);
      }
    }
    // Los sencillos, en cuatro cuartos de plaza: los que no se ven no se dibujan. Al final de cada lista va
    // la copia sencilla de los finos, que sale cuando la cámara está lejos
    const geo = makePerson(KINDS[kind], false), part: P[][] = [[], [], [], []], own = [0, 0, 0, 0];
    for (const q of rest) own[sector(q)] = part[sector(q)].push(q);
    for (const q of f) part[sector(q)].push(q);
    part.forEach((l, k) => {
      if (!l.length) return;
      const m = make(geo, plainMat, l, dress);
      m.userData.own = own[k];
      m.userData.zone = k;
      plain.push(m);
    });
  }
  const board = new THREE.PlaneGeometry(1.9, 0.95), stick = new THREE.PlaneGeometry(0.09, 1.3).translate(0, -1, -0.02), uv = stick.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 2);
  const banners = make(mergeGeometries([board, stick])!, signMaterial(signAtlas()), signs, (q, i, put) => put("iData", [q.seed, q.side, q.side * 8 + ((i * 5) % 8), 0]));
  return { fine, ink, plain, banners, count: people.length };
}
let made: ReturnType<typeof makeCrowd> | null = null;

export function PlazaCrowd() {
  const crowd = useMemo(() => (made ??= makeCrowd()), []);
  const quality = useQuality((s) => s.level), cinema = useArcadeGame((s) => s.phase === "cinema");
  const close = useRef("");
  // Los finos solo salen cuando la cámara los tiene cerca. Si el ordenador va justo, va menos gente a la
  // plaza y los finos pierden el contorno
  const dress = (near: boolean[]) => {
    const key = near.join() + quality;
    if (close.current === key) return;
    close.current = key;
    for (const m of crowd.plain) m.count = Math.ceil((near[m.userData.zone] ? m.userData.own : m.userData.full) * (quality >= 2 ? 0.45 : quality === 1 ? 0.7 : 1));
    for (const m of crowd.fine) m.visible = near[m.userData.zone];
    for (const m of crowd.ink) m.visible = near[m.userData.zone] && quality < 2;
  };
  const night = useMemo(() => new THREE.Color("#c9c4ea"), []);
  useFrame(({ scene, camera }) => {
    const c = camera.position;
    dress([cinema && Math.hypot(c.x, c.z - CZ - RING - 4) < 32, cinema && Math.hypot(c.x - RING - 4, c.z - CZ) < 32]);
    const put = (v: THREE.Vector4, f: THREE.Vector3, m: Mood) => {
      v.set(m.jump, m.arms, m.boo, m.scare);
      f.set(m.face, m.faceWas, m.faceAt);
    };
    put(U.uFriend.value, U.uFaceFriend.value, plaza.friend);
    put(U.uFoe.value, U.uFaceFoe.value, plaza.foe);
    U.uT.value = plaza.t;
    U.uWave.value = plaza.wave;
    U.uRage.value = plaza.rage;
    U.uFlood.value = glare.flood;
    U.uAmb.value.copy(night);
    U.uBeam.value.set(plaza.t * 0.45, -plaza.t * 0.33 + 2);
    const fog = scene.fog as THREE.Fog | null;
    if (fog) U.uFog.value.copy(fog.color), U.uFogR.value.set(fog.near, fog.far);
  });
  return (
    <>
      {crowd.plain.map((m, i) => <primitive key={i} object={m} dispose={null} />)}
      {crowd.fine.map((m, i) => <primitive key={i} object={m} dispose={null} />)}
      {crowd.ink.map((m, i) => <primitive key={i} object={m} dispose={null} />)}
      <primitive object={crowd.banners} dispose={null} />
    </>
  );
}
