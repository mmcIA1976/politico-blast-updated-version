import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useQuality } from "./quality";
import { CZ, GATE, RING, ROWS, plaza, rowR, rowY, type Mood } from "./plaza";

// Público de la plaza: cada persona tiene cuerpo, brazos, pelo, cara de cómic y, algunas, sombrero,
// abanico, banderín o pañuelo. Todas salen de una sola pieza que se dibuja muchas veces; los saltos,
// la ola, los aplausos y las caras los calcula la tarjeta gráfica, así que apenas cuesta.

// ---- La persona ---- color: 0 camisa 1 piel 2 pelo 3 adorno 4 blanco 5 oscuro 6 cara · hueso: 0 cuerpo 1-2 brazos 3 cabeza · adorno: 0 siempre 1 sombrero 2 abanico 3 banderín 4 pañuelo 5 melena
const part = (g: THREE.BufferGeometry, color: number, bone = 0, kind = 0, round = true) => {
  const f = g.index ? g.toNonIndexed() : g;
  if (!round) f.computeVertexNormals();
  const n = f.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([color, bone, kind], i * 3);
  f.setAttribute("aPart", new THREE.BufferAttribute(a, 3));
  return f;
};
const HEAD = 1.27; // altura del centro de la cabeza
const person = (() => {
  const head = new THREE.SphereGeometry(0.3, 8, 6).scale(1, 1.1, 0.95).translate(0, HEAD, 0);
  // La cara es un casquete pegado delante de la cabeza, con el dibujo encima
  const face = new THREE.PlaneGeometry(0.6, 0.62, 4, 3), p = face.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, Math.sqrt(Math.max(0, 1 - (x / 0.33) ** 2 * 0.86 - (y / 0.36) ** 2 * 0.86)) * 0.3 + 0.012);
  }
  face.translate(0, HEAD - 0.01, 0);
  face.computeVertexNormals();
  const arm = (s: number) => [
    part(new THREE.CylinderGeometry(0.085, 0.075, 0.44, 5, 1, true).translate(s * 0.34, 0.72, 0.03), 0, s < 0 ? 1 : 2),
    part(new THREE.IcosahedronGeometry(0.105, 0).translate(s * 0.34, 0.45, 0.03), 1, s < 0 ? 1 : 2),
  ];
  const fan = new THREE.CircleGeometry(0.3, 6, 0.25, Math.PI - 0.5).translate(0.34, 0.42, 0.16);
  const flag = new THREE.PlaneGeometry(0.62, 0.4, 3, 1).translate(0.66, -0.12, 0.06);
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.25, 0.33, 0.8, 8, 1, true).scale(1, 1, 0.72).translate(0, 0.6, 0), 0),
    part(new THREE.SphereGeometry(0.25, 8, 1, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.05, 0.35, 0.75).translate(0, 0.99, 0), 0),
    part(head, 1, 3),
    part(face, 6, 3),
    part(new THREE.SphereGeometry(0.33, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.52).rotateX(-0.42).scale(1.02, 1.08, 1).translate(0, HEAD + 0.035, -0.035), 2, 3),
    part(new THREE.SphereGeometry(0.3, 6, 3).scale(1.18, 1.25, 0.6).translate(0, HEAD - 0.14, -0.17), 2, 3, 5),
    ...arm(-1), ...arm(1),
    part(new THREE.CylinderGeometry(0.52, 0.52, 0.035, 9).translate(0, HEAD + 0.2, 0), 3, 3, 1),
    part(new THREE.CylinderGeometry(0.27, 0.29, 0.2, 6).translate(0, HEAD + 0.31, 0), 3, 3, 1),
    part(fan, 3, 2, 2, false),
    part(new THREE.CylinderGeometry(0.018, 0.018, 0.8, 4, 1, true).translate(0.34, 0.12, 0.06), 5, 2, 3),
    part(flag, 3, 2, 3, false),
    part(new THREE.PlaneGeometry(0.34, 0.34, 2, 1).translate(0.4, 0.22, 0.06), 4, 2, 4, false),
  ])!;
})();

// ---- Caras ---- 6 personas (filas) con 5 gestos (columnas), inventadas y dibujadas aquí
const FW = 128, FACES = 6, MOODS = 5;
function faceAtlas() {
  const c = document.createElement("canvas");
  c.width = FW * 8;
  c.height = FW * 8;
  const g = c.getContext("2d")!, ink = "#1a1016";
  g.lineCap = g.lineJoin = "round";
  const dot = (x: number, y: number, rx: number, ry: number, col: string, line = 0) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 7);
    g.fillStyle = col;
    g.fill();
    if (line) (g.lineWidth = line), (g.strokeStyle = ink), g.stroke();
  };
  const stroke = (w: number, col: string, ...p: number[]) => {
    g.beginPath();
    g.moveTo(p[0], p[1]);
    p.length > 4 ? g.quadraticCurveTo(p[2], p[3], p[4], p[5]) : g.lineTo(p[2], p[3]);
    g.lineWidth = w;
    g.strokeStyle = col;
    g.stroke();
  };
  for (let f = 0; f < FACES; f++) for (let m = 0; m < MOODS; m++) {
    g.save();
    g.translate(m * FW, f * FW);
    const big = f % 2 ? 1.12 : 1, gap = 23 + (f % 3) * 2, ey = 50;
    for (const s of [-1, 1]) {
      const x = 64 + s * gap, wide = m === 2 || m === 4;
      if (m === 1) stroke(7, ink, x - 13, ey + 5, x, ey - 14, x + 13, ey + 5); // ojos cerrados de alegría
      else {
        const ry = (wide ? 20 : m === 3 ? 12 : 16) * big;
        dot(x, ey, 14 * big, ry, "#ffffff", 5);
        dot(x + (m === 2 ? 0 : -s * 2), ey + 2, wide ? 4.5 : 7, wide ? 4.5 : 7.5, ink);
      }
      // Cejas
      const by = ey - (m === 2 || m === 4 ? 33 : m === 1 ? 28 : 25), tilt = m === 3 ? -11 : m === 2 ? 9 : 0;
      stroke(f === 2 || f === 4 ? 10 : 7, ink, x + s * 13, by + tilt * -0.6 + (m === 3 ? -4 : 0), x - s * 13, by - tilt);
      if (f === 1 || f === 5) dot(x + s * 6, 78, 9, 6, "rgba(255,70,80,.45)"); // colorete
    }
    stroke(6, "rgba(60,20,10,.75)", 60, 62, 72, 74, 60, 76); // nariz
    const my = 95;
    if (m === 0) stroke(7, ink, 45, my - 3, 64, my + 13, 83, my - 3);
    else if (m === 1 || m === 3) {
      g.beginPath();
      if (m === 1) g.moveTo(38, my - 9), g.quadraticCurveTo(64, my - 3, 90, my - 9), g.quadraticCurveTo(86, my + 25, 64, my + 25), g.quadraticCurveTo(42, my + 25, 38, my - 9);
      else g.moveTo(42, my + 16), g.quadraticCurveTo(46, my - 11, 64, my - 11), g.quadraticCurveTo(82, my - 11, 86, my + 16), g.quadraticCurveTo(64, my + 8, 42, my + 16);
      g.fillStyle = "#5a0f1c";
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = "#fff";
      g.fillRect(36, my - 14, 60, m === 1 ? 14 : 9);
      dot(64, my + 24, 17, 11, "#ff6b7a");
      g.restore();
      g.lineWidth = 5;
      g.strokeStyle = ink;
      g.stroke();
    } else if (m === 2) dot(64, my + 6, 13, 15, "#5a0f1c", 5);
    else dot(64, my + 5, 8, 10, "#5a0f1c", 5);
    if (f === 2 && m !== 2) stroke(11, ink, 42, my - 12, 64, my - 24, 86, my - 12); // bigote
    if (f === 4) for (const s of [-1, 1]) (g.beginPath(), g.ellipse(64 + s * gap, ey, 20, 20, 0, 0, 7), (g.lineWidth = 5), (g.strokeStyle = "#7a1f2b"), g.stroke()); // gafas
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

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
uniform vec3 uAmb, uFog; uniform vec2 uFogR, uBeam; uniform float uRage;
vec3 lit(vec3 c, float ramp, vec3 wp) {
  float a = atan(wp.x, wp.z - ${CZ.toFixed(1)});
  float b = max(cos(a - uBeam.x), cos(a - uBeam.y));
  c *= uAmb * ramp * (1. + smoothstep(.965, .985, b) * .75); // focos que barren las gradas
  c = mix(c, vec3(dot(c, vec3(.4, .5, .3))) * vec3(2.1, .28, .2), uRage * .62);
  return mix(c, uFog, smoothstep(uFogR.x, uFogR.y, distance(cameraPosition, wp)));
}`;
function crowdMaterial(faces: THREE.Texture) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uMap: { value: faces } },
    vertexShader: /* glsl */ `
      attribute vec3 aPart, iShirt, iSkin, iHair; attribute vec4 iData; // iData: azar, bando, adorno, cara
      uniform vec3 uFaceFriend, uFaceFoe;
      varying vec3 vCol, vN, vP; varying vec2 vUv; varying float vFace;
      ${MOVE}
      void main() {
        float seed = iData.x, kind = aPart.z, bone = aPart.y;
        vec3 p = position, n = normal, at = instanceMatrix[3].xyz;
        vec4 m; float up, hop; pose(at, seed, iData.y, m, up, hop);
        // Los adornos que no lleva se encogen hasta desaparecer
        if (kind > .5 && abs(kind - iData.z) > .25 && !(kind > 4.5 && iData.w > 5.5)) p = vec3(0., .5, 0.);
        float c = 1., s = 0., beat = uT * (6. + seed * 3.) + seed * 30.;
        if (bone > .5 && bone < 2.5) {
          float o = bone < 1.5 ? -1. : 1.;
          float a = .28 + up * 2.35 + sin(beat + o) * (.1 + up * .28);
          a = mix(a, 2.05 + sin(uT * 30. + seed * 9.) * .06, m.w);                  // manos a la cabeza
          a = mix(a, 1.9 + sin(uT * 13. + seed * 20.) * .45, m.z * step(.35, fract(seed * 7.) + (o > 0. ? .4 : 0.))); // puño en alto
          if (o > 0. && iData.z > 1.5 && iData.z < 2.5) a = mix(1.15 + sin(uT * 14. + seed * 9.) * .3, a, up); // abanicándose
          if (o > 0. && iData.z > 2.5 && iData.z < 4.5) a = max(a, 2.15 + sin(uT * (3. + seed * 2.) + seed * 9.) * .4); // banderín o pañuelo en alto
          if (kind > 2.5 && kind < 4.5) p.z += sin(p.x * 9. - uT * 11. + seed * 9.) * .07 * smoothstep(.36, .9, p.x);
          vec3 sh = vec3(o * .29, .93, 0.);
          p -= sh; c = cos(a * o); s = sin(a * o);
          p.xy = mat2(c, s, -s, c) * p.xy; n.xy = mat2(c, s, -s, c) * n.xy;
          p.z += a * .06; p += sh;
        }
        if (bone > 2.5) { // cabeza
          float r = sin(uT * (1.5 + seed) + seed * 50.) * .12 + sin(uT * 9. + seed * 9.) * .1 * m.x + sin(uT * 34.) * .05 * m.w;
          vec3 h = vec3(0., 1., 0.);
          p -= h; p *= 1.18; p.xy = mat2(cos(r), sin(r), -sin(r), cos(r)) * p.xy; p += h;
        }
        // Cuerpo: baile, inclinarse a gritar o encogerse
        float lean = m.z * .22 - m.w * .2 + sin(uT * 1.3 + seed * 20.) * .04;
        p.yz = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * p.yz;
        p.x += sin(uT * (1.1 + seed) + seed * 33.) * .05 * p.y;
        p.y = p.y * (1. - m.w * .13) + hop;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.);
        vN = normalize(mat3(instanceMatrix) * n); vP = w.xyz;
        float k = aPart.x;
        vCol = k < .5 ? iShirt : k < 1.5 ? iSkin : k < 2.5 ? iHair : k < 3.5 ? iShirt.gbr * .55 + .35 * vec3(1., .8, .3) : k < 4.5 ? vec3(.95) : vec3(.03, .02, .03);
        vFace = step(5.5, k);
        vec3 f = iData.y < .5 ? uFaceFriend : uFaceFoe;
        float col = uT - f.z > seed * .45 ? f.x : f.y;
        vUv = vec2((col + uv.x) / 8., 1. - (mod(iData.w, 6.) + 1. - uv.y) / 8.);
        if (vFace > .5) vCol = iSkin;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; varying vec3 vCol, vN, vP; varying vec2 vUv; varying float vFace;
      ${LIGHT}
      void main() {
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), v = normalize(cameraPosition - vP), c = vCol;
        float ramp = dot(n, normalize(vec3(-.35, .75, -.55))) > .15 ? 1. : .68;
        if (vFace > .5) { vec4 t = texture2D(uMap, vUv); if (t.a < .4) discard; c = t.rgb; ramp = 1.; }
        else if (dot(n, v) < .3) c *= .12; // contorno de tinta
        gl_FragColor = vec4(lit(c, ramp, vP), 1.);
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
        gl_FragColor = vec4(lit(c, 1.05, vP), 1.);
        #include <colorspace_fragment>
      }`,
  });
}

const SHIRT_FRIEND = ["#ffd34d", "#ff8a1a", "#3cb371", "#ffffff", "#e8392f", "#7ddc5a", "#ffb347"], SHIRT_FOE = ["#8e44c9", "#ff5fb8", "#5b4bd6", "#ffffff", "#c04be0", "#2d2a4a", "#ff8ad0"];
const SKIN = ["#f6cfae", "#eebb92", "#d99a6c", "#b97a4e", "#8d5a3b", "#f3c3a0"], HAIR = ["#2a1a14", "#4a2c1a", "#7a4a22", "#c98a3a", "#1a1216", "#9a9aa2", "#a8361f"];
const SECTORS = 8;

function makeCrowd() {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)];
  type P = { x: number; y: number; z: number; yaw: number; size: number; side: number; seed: number };
  const bins: P[][] = Array.from({ length: SECTORS }, () => []), signs: P[] = [];
  for (let i = 0; i < ROWS; i++) {
    const r = rowR(i), n = Math.floor((2 * Math.PI * r) / 1.62);
    for (let k = 0; k < n; k++) {
      if (rnd() < 0.14) continue;
      const a = ((k + (i % 2) * 0.5 + (rnd() - 0.5) * 0.3) / n) * Math.PI * 2, x = Math.sin(a) * r, z = CZ + Math.cos(a) * r;
      if (z > CZ && Math.abs(x) < GATE.half + 2.4 && r < RING + 11.4) continue; // hueco de la puerta y del palco
      if (z < CZ && Math.abs(x) < 4 && r > RING + 8) continue;
      const q: P = { x, y: rowY(i), z, yaw: a + Math.PI + (rnd() - 0.5) * 0.25, size: 1.08 + rnd() * 0.24, side: Math.sin(a) > 0 ? 0 : 1, seed: rnd() };
      bins[Math.floor((((a / (Math.PI * 2)) % 1) + 1) % 1 * SECTORS)].push(q);
      if (i > 0 && i < 9 && rnd() < 0.045) signs.push({ ...q, y: q.y + 2.25, seed: rnd() });
    }
  }
  // Tribunal del palco
  for (let k = 0; k < 4; k++) bins[0].push({ x: (k - 1.5) * 1.55 + 0.01, y: 8.35, z: CZ + RING + 8.35, yaw: Math.PI, size: 1.35, side: k % 2, seed: 0.2 + k * 0.17 });
  const faces = faceAtlas(), mat = crowdMaterial(faces), dummy = new THREE.Object3D(), col = new THREE.Color();
  const place = (m: THREE.InstancedMesh, i: number, q: P) => {
    dummy.position.set(q.x, q.y, q.z);
    dummy.rotation.set(0, q.yaw, 0);
    dummy.scale.setScalar(q.size);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  };
  const make = (geo: THREE.BufferGeometry, material: THREE.Material, list: P[], fill: (q: P, i: number, put: (name: string, v: number[]) => void) => void) => {
    const g = geo.clone(), data: Record<string, Float32Array> = {};
    const m = new THREE.InstancedMesh(g, material, list.length);
    list.forEach((q, i) => {
      place(m, i, q);
      fill(q, i, (name, v) => (data[name] ??= new Float32Array(list.length * v.length)).set(v, i * v.length));
    });
    for (const n in data) g.setAttribute(n, new THREE.InstancedBufferAttribute(data[n], data[n].length / list.length));
    m.computeBoundingSphere();
    m.boundingSphere!.radius += 1.5;
    m.userData.full = list.length;
    return m;
  };
  const rgb = (h: string) => col.set(h).toArray();
  const people = bins.map((list) => {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } // desordenados: con menos calidad faltan sueltos
    return make(person, mat, list, (q, _, put) => {
      const r = rnd(), kind = r < 0.17 ? 1 : r < 0.3 ? 2 : r < 0.42 ? 3 : r < 0.52 ? 4 : 0, face = Math.floor(rnd() * FACES);
      put("iShirt", rgb(pick(q.side ? SHIRT_FOE : SHIRT_FRIEND)));
      put("iSkin", rgb(pick(SKIN)));
      put("iHair", rgb(pick(HAIR)));
      put("iData", [q.seed, q.side, kind, face + (face % 2 ? 6 : 0)]); // las caras impares llevan melena
    });
  });
  const board = new THREE.PlaneGeometry(1.9, 0.95), stick = new THREE.PlaneGeometry(0.09, 1.3).translate(0, -1, -0.02), uv = stick.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 2);
  const banners = make(mergeGeometries([board, stick])!, signMaterial(signAtlas()), signs, (q, i, put) => put("iData", [q.seed, q.side, q.side * 8 + ((i * 5) % 8), 0]));
  return { people, banners };
}
let made: ReturnType<typeof makeCrowd> | null = null;

export function PlazaCrowd() {
  const crowd = useMemo(() => (made ??= makeCrowd()), []);
  const quality = useQuality((s) => s.level);
  useEffect(() => {
    // Si el ordenador va justo, va menos gente a la plaza
    for (const m of crowd.people) m.count = Math.ceil(m.userData.full * (quality >= 2 ? 0.45 : quality === 1 ? 0.7 : 1));
  }, [quality, crowd]);
  const night = useMemo(() => new THREE.Color("#c9c4ea"), []);
  useFrame(({ scene }) => {
    const put = (v: THREE.Vector4, f: THREE.Vector3, m: Mood) => {
      v.set(m.jump, m.arms, m.boo, m.scare);
      f.set(m.face, m.faceWas, m.faceAt);
    };
    put(U.uFriend.value, U.uFaceFriend.value, plaza.friend);
    put(U.uFoe.value, U.uFaceFoe.value, plaza.foe);
    U.uT.value = plaza.t;
    U.uWave.value = plaza.wave;
    U.uRage.value = plaza.rage;
    U.uAmb.value.copy(night);
    U.uBeam.value.set(plaza.t * 0.45, -plaza.t * 0.33 + 2);
    const fog = scene.fog as THREE.Fog | null;
    if (fog) U.uFog.value.copy(fog.color), U.uFogR.value.set(fog.near, fog.far);
  });
  return (
    <>
      {crowd.people.map((m, i) => <primitive key={i} object={m} dispose={null} />)}
      <primitive object={crowd.banners} dispose={null} />
    </>
  );
}
