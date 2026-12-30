import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { sfxExplosion, sfxScene } from "@/lib/retroSfx";
import { say } from "@/lib/voices";
import { FIN, endFinale, finale } from "./finaleMoves";
import { jefa, jefaBody } from "./jefa";
import { CZ, RING, feel, flash, glare, plaza } from "./plaza";
import { useQuality } from "./quality";
import { vfx } from "./Vfx";

// Lo que se ve y se oye en el final (finale.ts lleva el reloj): cámara, fuegos artificiales, confeti y lo que
// tira el público. Cada cosa son miles de copias en una sola orden de dibujo: la tarjeta gráfica calcula sola
// dónde va cada una, con el reloj y unos números al azar
const { lerp, smoothstep: smooth } = THREE.MathUtils;
const tint = new THREE.Color();
const pos = new THREE.Vector3(), look = new THREE.Vector3(), o = new THREE.Object3D();


// ---- Fuegos ---- cada cohete: x, y, cuándo estalla, forma (0 bola, 1 palmera, 2 anillo, 3 corazón) y colores
const GOLD = "#ffc23d", RED = "#ff3d5f", BLUE = "#4dbdff", GREEN = "#6dff7a", PINK = "#ff7ad0", WHITE = "#fff2d0";
const ROCKETS: [number, number, number, number, string, string][] = [
  [-20, 36, 0.5, 0, GOLD, RED], [18, 40, 0.95, 2, BLUE, WHITE], [0, 44, 1.4, 1, GOLD, WHITE], [28, 34, 1.85, 0, GREEN, GOLD], [-28, 41, 2.2, 1, PINK, WHITE],
  [0, 40, 2.7, 3, RED, PINK], [-14, 34, 3.3, 2, GREEN, WHITE], [22, 43, 3.65, 1, BLUE, WHITE],
  // Traca final, todos casi a la vez
  [-32, 35, 4.3, 0, RED, GOLD], [-17, 43, 4.42, 1, GOLD, WHITE], [0, 38, 4.54, 0, BLUE, WHITE], [17, 44, 4.66, 1, GOLD, WHITE], [32, 35, 4.78, 0, PINK, GOLD], [0, 47, 5.0, 2, WHITE, GOLD],
];
const SPARKS = 96, TAIL = 6;
function rockets() {
  const n = ROCKETS.length * SPARKS * TAIL, dir = new Float32Array(n * 3), at = new Float32Array(n * 4), tr = new Float32Array(n * 2), col = new Float32Array(n * 3), c = new THREE.Color();
  let k = 0;
  for (const [x, y, t, form, c0, c1] of ROCKETS) for (let i = 0; i < SPARKS; i++) {
    const u = 1 - (2 * (i + 0.5)) / SPARKS, a = i * 2.39996, q = Math.sqrt(1 - u * u), seed = Math.random(), w = (i / SPARKS) * Math.PI * 2;
    let d = [Math.cos(a) * q, u, Math.sin(a) * q], v = 0.8 + seed * 0.3;
    if (form === 1) { const arm = (i % 12) / 12 * Math.PI * 2, f = Math.floor(i / 12) / 8; d = [Math.cos(arm) * 0.95, 0.5 + 0.12 * (i % 2), Math.sin(arm) * 0.95]; v = 0.45 + f * 0.65; }
    if (form === 2) { const inner = i % 3 === 0; d = [Math.cos(w) * 0.95 - Math.sin(w) * 0.25, Math.sin(w) * 0.75 + Math.cos(w) * 0.25, Math.sin(w) * 0.5]; v = inner ? 0.45 : 1.05; }
    if (form === 3) d = [(16 * Math.sin(w) ** 3) / 17, (13 * Math.cos(w) - 5 * Math.cos(2 * w) - 2 * Math.cos(3 * w) - Math.cos(4 * w)) / 17, 0], (v = 1);
    c.set(form === 0 ? (i % 4 ? c0 : c1) : form === 2 && i % 3 === 0 ? c1 : c0);
    for (let j = 0; j < TAIL; j++, k++) {
      dir.set([d[0] * v, d[1] * v, d[2] * v], k * 3);
      at.set([x, y, t, seed], k * 4);
      tr.set([j / TAIL, form], k * 2);
      c.toArray(col, k * 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(dir, 3));
  g.setAttribute("aAt", new THREE.BufferAttribute(at, 4));
  g.setAttribute("aTr", new THREE.BufferAttribute(tr, 2));
  g.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: -9 }, uH: { value: 700 } },
    vertexShader: `attribute vec4 aAt; attribute vec3 aCol; attribute vec2 aTr; uniform float uT, uH; varying vec4 vC;
      void main(){ float palm = step(.5, aTr.y) * step(aTr.y, 1.5), heart = step(2.5, aTr.y), life = palm > .5 ? 3. : 2.2, b = uT - aAt.z, up = .7;
        vec3 c = vec3(aAt.x, aAt.y, ${(CZ + RING + 26).toFixed(1)}), p; float s, on;
        if (b < 0.) { float k = 1. + b / up - aTr.x * .22 - aAt.w * .05; p = c + vec3(sin(k * 11.) * .35 + (aAt.w - .5) * .25 * aTr.x, (k * (2. - k) - 1.) * 26., 0.); s = .42 * (1. - aTr.x); on = step(0., k) * step(-up, b) * step(aAt.w, .12); }
        else { float q = max(0., b - aTr.x * (palm > .5 ? .5 : .26)), e = 1. - exp(-q * 2.3), old = b / life; p = c + position * (heart > .5 ? 13. : 17.) * e - vec3(0., q * q * (palm > .5 ? 1.7 : heart > .5 ? .5 : 1.3), 0.);
          s = 1.05 * (1. - aTr.x * .75) * (1. - old * .7); on = step(old, 1.) * (old > .55 ? step(.45, fract(aAt.w * 9. + b * 8.)) : 1.); }
        vC = vec4(mix(aCol, vec3(1.), exp(-max(b, 0.) * 5.) * .8) * (1. - aTr.x * .7), on); vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = s * uH / -v.z * on; }`,
    fragmentShader: `varying vec4 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (vC.a < .5 || r > 1.) discard; gl_FragColor = vec4(vC.rgb * (1. - r * r), 1.);
      #include <colorspace_fragment>
    }`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

// ---- Lo que vuela por la plaza ---- iA: de dónde sale · iB: dónde cae · iC: cuándo, cuánto tarda, altura, azar
type Fly = { from: [number, number, number]; to: [number, number, number]; at: number; time: number; high: number; color: string };
const flying = (geo: THREE.BufferGeometry, n: number, make: (i: number) => Fly, paper: boolean) => {
  const g = new THREE.InstancedBufferGeometry(), A = new Float32Array(n * 3), B = new Float32Array(n * 3), T = new Float32Array(n * 4), col = new Float32Array(n * 3), c = new THREE.Color();
  g.index = geo.index;
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  if (!geo.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
  for (let i = 0; i < n; i++) {
    const f = make(i);
    A.set(f.from, i * 3);
    B.set(f.to, i * 3);
    T.set([f.at, f.time, f.high, Math.random()], i * 4);
    c.set(f.color).toArray(col, i * 3);
  }
  g.setAttribute("iA", new THREE.InstancedBufferAttribute(A, 3));
  g.setAttribute("iB", new THREE.InstancedBufferAttribute(B, 3));
  g.setAttribute("iC", new THREE.InstancedBufferAttribute(T, 4));
  g.setAttribute("iCol", new THREE.InstancedBufferAttribute(col, 3));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uT: { value: -9 }, uDim: { value: 1 }, uFire: { value: glare.fire }, uFireDir: { value: glare.dir } },
    // color negro en la pieza: se queda del color propio de cada copia; si no, manda el de la pieza
    vertexShader: `attribute vec3 iA, iB, iCol, color; attribute vec4 iC; uniform float uT, uDim; uniform vec3 uFire, uFireDir; varying vec3 vC;
      vec3 rx(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
      vec3 ry(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }
      void main(){ float t = uT - iC.x, k = clamp(t / iC.y, 0., 1.), air = 1. - k, r = iC.w; vec3 p = position, n = normal, at;
        ${paper ? `// Sale disparado y se frena; luego baja planeando
        float e = 1. - exp(-t * 2.6); at = mix(iA, iB, e); at.y = mix(iA.y + iC.z * e, iB.y, smoothstep(.12, 1., k)); at.xz += vec2(sin(t * 3. + r * 40.), cos(t * 2.4 + r * 30.)) * .7 * smoothstep(0., 1., t) * smoothstep(0., .15, air);
        float spin = (t * (5. + r * 6.) + r * 40.) * step(.001, air);` : `at = mix(iA, iB, k); at.y += sin(k * 3.14159) * iC.z; float spin = k < 1. ? (1. - k) * (9. + r * 9.) : 0.;`}
        p = ry(rx(p, spin), r * 6.283 + spin * .4); n = ry(rx(n, spin), r * 6.283 + spin * .4);
        vec4 w = vec4(p * step(0., t) + at, 1.); if (distance(at, cameraPosition) < ${paper ? "4." : "9."}) w.xyz = at;
        float d = dot(n, vec3(${glare.key.toArray().map((v) => v.toFixed(3)).join(", ")})); ${paper ? "d = abs(d);" : ""}
        vC = (dot(color, vec3(1.)) < .01 ? iCol : ${paper ? "iCol" : "color"}) * ((d > .3 ? 1. : d > -.1 ? .8 : .58) * uDim + uFire * (.35 + .65 * step(.2, ${paper ? "abs(dot(n, uFireDir))" : "dot(n, uFireDir)"})) * .8); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
};
const rnd = Math.random, spot = (r0: number, r1: number) => { const a = rnd() * Math.PI * 2, r = Math.sqrt(lerp(r0 * r0, r1 * r1, rnd())); return [Math.sin(a) * r, CZ + Math.cos(a) * r]; };
// Confeti: diez cañones repartidos por la barrera, tres descargas cada uno
const confetti = (n: number) => flying(new THREE.PlaneGeometry(0.2, 0.32).rotateX(-Math.PI / 2), n, (i) => {
  const gun = i % 10, a = (gun < 5 ? 1 : -1) * (0.45 + (gun % 5) * 0.52), shot = Math.floor(i / 10) % 3, reach = 5 + Math.sqrt(rnd()) * 21, b = a + (rnd() - 0.5) * 0.75, R0 = RING + 0.8, R1 = R0 - reach;
  return { from: [Math.sin(a) * R0, 1.6, CZ + Math.cos(a) * R0], to: [Math.sin(b) * R1, 0.03 + rnd() * 0.05, CZ + Math.cos(b) * R1], at: shot * 1.5 + (gun % 5) * 0.09 + rnd() * 0.12, time: 4 + rnd() * 3.5, high: 7 + rnd() * 9, color: [GOLD, RED, BLUE, GREEN, PINK, "#ffffff"][i % 6] };
}, true);
const paint = (g: THREE.BufferGeometry, c: string | null) => {
  const n = g.attributes.position.count, v = c ? new THREE.Color(c) : new THREE.Color(0, 0, 0), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) v.toArray(a, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
};
const tossed = (geo: THREE.BufferGeometry, n: number, low: number, colors: string[]) => flying(geo, n, (i) => {
  const a = (rnd() < 0.62 ? 1 : -1) * (0.25 + rnd() * 2.7), row = rnd() * 9, r = RING + 2.5 + row * 1.5, [x, z] = spot(2, 25);
  return { from: [Math.sin(a) * r, 5 + row * 0.85, CZ + Math.cos(a) * r], to: [x, low, z], at: 0.3 + rnd() * 5, time: 1.7 + rnd() * 0.7, high: 5 + rnd() * 5, color: colors[i % colors.length] };
}, false);
// Sombreros: el ala y la copa toman el color de cada uno; la cinta va siempre oscura
const hatRain = (n: number) => tossed(mergeGeometries([
  paint(new THREE.CylinderGeometry(0.58, 0.6, 0.05, 14), null), paint(new THREE.CylinderGeometry(0.27, 0.32, 0.34, 12).translate(0, 0.19, 0), null), paint(new THREE.CylinderGeometry(0.325, 0.33, 0.1, 12, 1, true).translate(0, 0.08, 0), "#2b1620"),
])!, n, 0.04, ["#f2d27a", "#c4313a", "#3a3f63", "#f4efe2", "#2f8f5b", "#6a3fa0"]);
const flowerRain = (n: number) => tossed(mergeGeometries([
  paint(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 4).rotateX(Math.PI / 2), "#2f8a3a"), paint(new THREE.SphereGeometry(0.17, 7, 5).translate(0, 0.04, 0.42), null), paint(new THREE.SphereGeometry(0.12, 6, 4).scale(1, 0.4, 1.6).translate(0.1, 0, 0.02), "#3c9a3c"),
])!, n, 0.12, ["#e0182f", "#ff5f7a", "#ffffff", "#e0182f", "#ffd34d"]);

export function Finale() {
  const on = useArcadeGame((s) => s.phase === "cinema") && finale.on;
  return on ? <Scene /> : null;
}
function Scene() {
  const { camera, size } = useThree();
  const less = [1, 0.6, 0.35][useQuality.getState().level]; // si el ordenador va justo, menos de todo
  const { fire, paper, hats, flowers } = useMemo(() => ({ fire: rockets(), paper: confetti(Math.round(2400 * less)), hats: hatRain(Math.round(260 * less)), flowers: flowerRain(Math.round(420 * less)) }), []);
  useEffect(() => () => [fire, paper, hats, flowers].forEach((m) => (m.geometry.dispose(), (m.material as THREE.Material).dispose())), []);
  const run = useRef({ was: -1, a: 0, boom: 0, next: 0 });
  useFrame((_, delta) => {
    if (!finale.on) return;
    const dt = Math.min(delta, 0.05), r = run.current, t = (finale.t += dt), was = r.was, hit = (at: number) => was < at && t >= at;
    r.was = t;
    const c = Math.cos(jefa.yaw), s = Math.sin(jefa.yaw), body = (k: number, out: { x: number; z: number }) => {
      const q = jefaBody[Math.floor(k * jefaBody.length)] ?? { f: 0, s: 0 };
      out.x = jefa.x + q.f * s + q.s * c;
      out.z = jefa.z + q.f * c - q.s * s;
    };

    // ---- Lo que pasa ----
    if (was < 0) {
      // La cámara la coge de cara. Si delante no hay sitio (está contra la barrera), con el destello se vuelve
      // hacia el centro y se separa un poco de las tablas
      const out = Math.hypot(jefa.x, jefa.z - CZ), k = Math.min(1, (RING - 10) / (out || 1));
      if (Math.hypot(jefa.x + s * 15, jefa.z + c * 15 - CZ) > RING - 3) jefa.yaw = Math.atan2(-jefa.x + 0.01, CZ - jefa.z);
      jefa.x *= k;
      jefa.z = CZ + (jefa.z - CZ) * k;
      useArcadeGame.getState().mutateEnemies((l) => l.map((e) => (e.type === "boss" ? { ...e, position: { ...e.position, x: jefa.x, z: jefa.z } } : e)));
      r.a = jefa.yaw - 0.55;
    }
    if (hit(0)) flash("#fff0d0", 1.6, c, 1.5, -s), sfxExplosion(0.9), feel("friend", "wow", 9), feel("foe", "scare", 5), (plaza.shake = 1);
    if (t < FIN.down && t > r.next) {
      // Estallidos a lo largo del cuerpo, cada vez más seguidos
      r.next = t + (t < FIN.fall ? 0.5 : 0.3);
      body(Math.random(), o.position);
      vfx("explosion", o.position.x, 1.4 + Math.random() * 1.6, o.position.z, 0, 1, 0.7);
      sfxExplosion(0.25);
      flash("#ff8a30", 1, o.position.x - jefa.x, 2.5, o.position.z - jefa.z);
    }
    if (hit(FIN.talk)) say(46);
    if (hit(FIN.down)) {
      sfxExplosion(0.8);
      plaza.shake = 1.5;
      for (let i = 0; i < 9; i++) body(i / 9, o.position), vfx("hitEnemy", o.position.x, 0.3, o.position.z, Math.sin(i * 2.4), Math.cos(i * 2.4));
    }
    if (hit(FIN.oh)) sfxScene("plazaOh", 0.85), feel("foe", "wow", 4);
    if (hit(FIN.party)) {
      plaza.wave = plaza.t + 1.4;
      feel("friend", "cheer", 30);
      feel("foe", "cheer", 30); // hasta los suyos acaban celebrándolo
      sfxScene("plazaOvacion", 0.85);
      sfxScene("plazaCharanga", 0.6);
    }
    if (hit(FIN.wide + 0.2)) sfxScene("plazaOvacion", 0.6, 1.06);
    while (r.boom < ROCKETS.length && t > FIN.sky + ROCKETS[r.boom][2] - 0.52) sfxScene("plazaCohete", 0.26, 0.9 + (r.boom % 3) * 0.12, ROCKETS[r.boom][0] / -50), r.boom++;

    const u = (fire.material as THREE.ShaderMaterial).uniforms;
    fire.visible = t > FIN.sky - 0.5;
    paper.visible = hats.visible = flowers.visible = t > FIN.party;
    for (const m of [paper, hats, flowers]) (m.material as THREE.ShaderMaterial).uniforms.uT.value = t - FIN.party;
    u.uT.value = t - FIN.sky;
    u.uH.value = size.height * 1.1;

    // ---- Luz ---- la plaza se apaga al caer ella y en los fuegos; con la ovación se encienden los focos
    const flood = t < FIN.fall ? 1 : t < FIN.party ? 0.4 : t < FIN.sky ? 1 : 0.3;
    glare.flood += (flood - glare.flood) * Math.min(1, dt * (flood === 1 ? 14 : 2.2));
    if (t > FIN.sky - 0.6) {
      // Cada cohete alumbra con su color desde donde ha estallado; si coinciden varios, se suman
      glare.fire.set(0, 0, 0);
      glare.dir.set(0, 0.001, 0);
      for (const [x, y, at, , color] of ROCKETS) {
        const b = t - FIN.sky - at;
        if (b < 0 || b > 2.4) continue;
        const k = Math.exp(-b * 1.9) * (0.9 + 0.1 * Math.sin(b * 60 + x));
        tint.set(color).multiplyScalar(k);
        glare.fire.add(tint);
        glare.dir.x += (x - jefa.x * 0.3) * k;
        glare.dir.y += y * k;
        glare.dir.z += (RING + 20) * k;
      }
      glare.dir.normalize();
      const top = Math.max(glare.fire.r, glare.fire.g, glare.fire.b);
      if (top > 1.5) glare.fire.multiplyScalar(1.5 / top);
    }
    for (const m of [paper, hats, flowers]) (m.material as THREE.ShaderMaterial).uniforms.uDim.value = 0.45 + 0.55 * glare.flood;

    // ---- Cámara ----
    let fov = 48;
    // Si la jefa ha caído junto a esa grada, se enseña el otro trozo
    const far = Math.hypot(jefa.x - 28, jefa.z - CZ - 6) < 14 ? 2.0 : 1.15;
    if (t < FIN.crowd) {
      const k = smooth(t, FIN.fall - 0.4, FIN.down), a = r.a + t * 0.13, d = lerp(lerp(9.5, 8, smooth(t, 0, FIN.fall)), 15, k);
      pos.set(jefa.x + Math.sin(a) * d, lerp(3.6, 6.4, k), jefa.z + Math.cos(a) * d);
      look.set(jefa.x, lerp(3.7, 1.7, k), jefa.z);
    } else if (t < FIN.hush) {
      const a = far + (t - FIN.crowd) * 0.05;
      pos.set(Math.sin(a) * (RING - 4), 4.6, CZ + Math.cos(a) * (RING - 4));
      look.set(Math.sin(a + 0.1) * (RING + 7), 5.2, CZ + Math.cos(a + 0.1) * (RING + 7));
      fov = lerp(44, 38, smooth(t, FIN.crowd, FIN.hush));
    } else if (t < FIN.party) {
      const k = (t - FIN.hush) / (FIN.party - FIN.hush);
      pos.set(-6 + k * 1.2, 19, CZ - 31 + k);
      look.set(jefa.x * 0.5, 0, CZ + (jefa.z - CZ) * 0.5 + 3);
      fov = 56;
    } else if (t < FIN.wide) {
      const k = smooth(t, FIN.party, FIN.wide), a = far - 0.2 + k * 0.45;
      pos.set(Math.sin(a) * (RING - 6), lerp(4, 5.6, k), CZ + Math.cos(a) * (RING - 6));
      look.set(Math.sin(a + 0.15) * (RING + 7), lerp(5, 6.5, k), CZ + Math.cos(a + 0.15) * (RING + 7));
      fov = 52;
    } else {
      const k = smooth(t, FIN.wide, FIN.end);
      pos.set(lerp(-7, -2, k), lerp(4.5, 8, k), CZ - lerp(20, 27, k));
      look.set(0, lerp(19, 15, k), CZ + RING + 6);
      fov = 66;
    }
    const q = plaza.shake * 0.14;
    pos.x += Math.sin(t * 83) * q;
    pos.y += Math.sin(t * 71) * q;
    camera.position.copy(pos);
    camera.lookAt(look);
    const cam = camera as THREE.PerspectiveCamera;
    if (cam.fov !== fov) (cam.fov = fov), cam.updateProjectionMatrix();
    if (t >= FIN.end) endFinale();
  });
  return (
    <>
      <primitive object={paper} />
      <primitive object={hats} />
      <primitive object={flowers} />
      <primitive object={fire} />
    </>
  );
}
