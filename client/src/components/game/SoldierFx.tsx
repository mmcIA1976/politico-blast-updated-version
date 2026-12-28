import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { muzzleOffset, playerDodge, playerFly, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { cityTheme } from "./cityThemes";
import { gapHere, hasSolidMap } from "./solidMap";
import { CZ, PLAZA_LEVEL, RING } from "./plaza";
import { uLow } from "./surface";

// Casquillos, polvo y chispas. Cada cosa es una sola malla repetida (instancias) y su vuelo lo calcula la tarjeta
// gráfica a partir de dónde y cuándo salió: aquí solo se apunta la salida, y las más viejas se van reutilizando
class Swarm {
  mesh: THREE.Mesh;
  private i = 0;
  private last = -99;
  constructor(geo: THREE.BufferGeometry, private n: number, private life: number, public mat: THREE.ShaderMaterial) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = geo.index;
    for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    for (const k of ["iA", "iB", "iC"]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(k === "iA" ? -99 : 0), 4).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
  }
  // de dónde y cuándo sale · velocidad y azar · color y tamaño
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: THREE.Color, size: number, wait = 0) {
    const a = this.mesh.geometry.attributes as Record<string, THREE.BufferAttribute>;
    a.iA.setXYZW(this.i, x, y, z, clock + wait);
    a.iB.setXYZW(this.i, vx, vy, vz, Math.random());
    a.iC.setXYZW(this.i, c.r, c.g, c.b, size);
    a.iA.needsUpdate = a.iB.needsUpdate = a.iC.needsUpdate = true;
    this.i = (this.i + 1) % this.n;
    this.last = clock + wait;
  }
  tick() {
    this.mat.uniforms.uT.value = clock;
    this.mesh.visible = clock < 0.3 || clock < this.last + this.life; // el primer instante se dibuja vacía, para que no dé un tirón al estrenarla
  }
}
let clock = 0;
const light = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(0.5, 0.5, 0.5) }, uDay: { value: 1 } };
const HEAD = "attribute vec4 iA, iB, iC; uniform float uT; uniform vec3 uSun, uSunC, uSky; uniform float uDay;";
const shader = (vertexShader: string, fragmentShader: string, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, ...light }, vertexShader: HEAD + vertexShader, fragmentShader, toneMapped: false, ...extra });
const OUT = "\n#include <colorspace_fragment>\n}";

// El casquillo y, vuelta del revés y algo más gorda, su línea de tinta (ink = 1)
function shellGeo() {
  const part = (fat: number) => {
    const g = mergeGeometries([new THREE.CylinderGeometry(0.05 + fat, 0.056 + fat, 0.21 + fat * 2, 7), new THREE.CylinderGeometry(0.068 + fat, 0.068 + fat, 0.035 + fat * 2, 7).translate(0, -0.105, 0)])!;
    g.setAttribute("ink", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(fat ? 1 : 0), 1));
    if (fat) g.index!.array.reverse();
    return g;
  };
  return mergeGeometries([part(0), part(0.018)])!;
}
// Casquillo de latón: sale por el lado del fusil, da vueltas, bota dos veces y se queda unos segundos en el suelo
const casings = () => new Swarm(
  shellGeo(), 64, 6, shader(`
  attribute float ink; varying vec3 vC;
  vec3 turn(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1. - cos(a)); }
  void main() {
    const float G = 15., LOW = .055; float t = uT - iA.w, h = iA.y - LOW, v = iB.y;
    float t1 = (v + sqrt(v * v + 2. * G * h)) / G, hit = G * t1 - v, v2 = hit * .38, t2 = 2. * v2 / G, v3 = v2 * .35, t3 = 2. * v3 / G;
    float a = min(t, t1), b = clamp(t - t1, 0., t2), c = clamp(t - t1 - t2, 0., t3), y = t < t1 ? h + v * a - .5 * G * a * a : t < t1 + t2 ? v2 * b - .5 * G * b * b : v3 * c - .5 * G * c * c;
    vec3 at = vec3(iA.x, LOW + max(y, 0.), iA.z); at.xz += iB.xz * (a + b * .5 + c * .25);
    // Las vueltas se van acabando con los botes, y acaba tumbado
    float r = iB.w, spin = (a * 20. + b * 11. + c * 5.) * (.7 + r * .6), all = t1 + t2 + t3, lie = smoothstep(t1 + t2 * .5, all, t);
    vec3 axis = normalize(vec3(cos(r * 40.), .35, sin(r * 40.))), flat_ = vec3(cos(r * 40.), 0., sin(r * 40.));
    float quarter = 1.5708, ang = mix(spin, (floor((all > 0. ? (t1 * 20. + t2 * 11. + t3 * 5.) * (.7 + r * .6) : 0.) / 3.14159) * 3.14159) + quarter, lie);
    axis = normalize(mix(axis, flat_, lie));
    vec3 p = turn(position, axis, ang) * iC.w * step(0., t) * (1. - smoothstep(5., 5.8, t)), n = turn(normal, axis, ang);
    vec3 view = normalize(cameraPosition - at); float d = dot(n, uSun), s = pow(max(dot(n, normalize(uSun + view)), 0.), 18.);
    vC = iC.rgb * (uSky * .8 + uSunC * (d > .35 ? .75 : d > 0. ? .4 : .08)) + (uSunC + uSky) * s * vec3(1., .85, .5) * 1.3;
    if (ink > .5) vC = vec3(.012, .008, .014);
    gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.);
  }`, `varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.);${OUT}`));

// Bocanada de polvo de cómic: bolas de dos tonos que se hinchan, suben un poco y se deshacen encogiendo
const puffs = () => new Swarm(new THREE.IcosahedronGeometry(1, 2), 56, 0.8, shader(`
  varying vec3 vC; varying float vA;
  void main() {
    float t = uT - iA.w, life = .42 + iB.w * .28, k = clamp(t / life, 0., 1.), go = (1. - exp(-t * 5.)) / 5.;
    vec3 at = iA.xyz + iB.xyz * go; at.y += k * .18; float s = iC.w * step(0., t) * step(k, .999) * (.35 + .95 * sqrt(k)) * (1. - smoothstep(.55, 1., k));
    vec3 p = normal * s; p.y *= .8; float d = dot(normal, normalize(uSun + vec3(0., .6, 0.)));
    vC = iC.rgb * (d > .25 ? 1. : .74) * uDay; vA = .92 - k * .3;
    gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.);
  }`, `varying vec3 vC; varying float vA; void main() { gl_FragColor = vec4(vC, vA);${OUT}`, { transparent: true, depthWrite: false }));

// Chispas: rayitas al rojo que salen disparadas, caen, botan una vez y se apagan
const sparks = () => new Swarm(new THREE.PlaneGeometry(1, 1), 160, 0.75, shader(`
  varying vec3 vC; varying vec2 vU;
  void main() {
    const float G = 17.; float t = uT - iA.w, life = .28 + iB.w * .42, k = clamp(t / life, 0., 1.), v = iB.y, h = iA.y - .03;
    float t1 = (v + sqrt(v * v + 2. * G * h)) / G, v2 = (G * t1 - v) * .45, b = max(t - t1, 0.), a = min(t, t1);
    vec3 at = iA.xyz; at.xz += iB.xz * (a + b * .6); at.y = .03 + max(0., t < t1 ? h + v * a - .5 * G * a * a : v2 * b - .5 * G * b * b);
    vec3 dir = vec3(iB.x, t < t1 ? v - G * a : v2 - G * b, iB.z);
    vec4 A = viewMatrix * vec4(at, 1.), B = viewMatrix * vec4(at - dir * .04, 1.); vec2 l = A.xy - B.xy; l = length(l) > 1e-4 ? normalize(l) : vec2(0., 1.);
    float on = step(0., t) * step(k, .999), w = iC.w * (1. - k * .7) * on;
    vec4 q = mix(B, A, position.y + .5); q.xy += vec2(-l.y, l.x) * position.x * w + l * position.y * w; q.xyz = mix(A.xyz, q.xyz, on);
    vC = mix(vec3(2.4, 2.1, 1.3), iC.rgb * 1.6, smoothstep(0., .45, k)); vU = uv - .5;
    gl_Position = projectionMatrix * q;
  }`, `varying vec3 vC; varying vec2 vU; void main() { float r = max(abs(vU.x) * 2., abs(vU.y) * 1.6); if (r > .98) discard; gl_FragColor = vec4(vC * (1. - r * .35), 1.);${OUT}`, { side: THREE.DoubleSide }));

const make = () => ({ brass: casings(), dust: puffs(), spark: sparks() });
let fx: ReturnType<typeof make> | null = null;
const BRASS = new THREE.Color("#e0a63a"), HOT = new THREE.Color("#ff7a18"), ground = new THREE.Color("#cbbfa8"), tint = new THREE.Color();
let soft = 1, wet = false;
const R = (a: number, b: number) => a + Math.random() * (b - a);

// (x, y, z): la ventana del fusil · (dx, dz): hacia dónde escupe
export function eject(x: number, y: number, z: number, dx: number, dz: number, vx: number, vz: number, size: number) {
  const k = R(1.7, 2.9);
  fx?.brass.add(x, y, z, dx * k + vx * 0.35 + R(-0.4, 0.4), R(2.6, 4), dz * k + vz * 0.35 + R(-0.4, 0.4), BRASS, size);
}
export function puff(x: number, z: number, vx: number, vz: number, size: number, wait = 0) {
  if (!fx || uLow.value > 1.5) return;
  fx.dust.add(x, 0.06, z, vx, wet ? R(0.8, 1.6) : R(0.2, 0.9), vz, tint.copy(ground).multiplyScalar(R(0.88, 1.08)), size * soft, wait);
}
// (dx, dz): hacia donde rebotan
export function burst(x: number, y: number, z: number, dx: number, dz: number, n: number) {
  if (!fx || uLow.value > 1.5) return;
  if (uLow.value > 0.5) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) {
    const a = R(0, Math.PI * 2), k = R(1.5, 5.5);
    fx.spark.add(x, y, z, Math.cos(a) * k + dx * R(1, 5), R(0.5, 5.5), Math.sin(a) * k + dz * R(1, 5), HOT, R(0.055, 0.11));
  }
}

const seen = new Set<string>(), alive = new Set<string>();
const was = { dodge: false, y: 0, roll: 0 };
export function SoldierFx() {
  const level = useArcadeGame((s) => s.level), root = useRef<THREE.Group>(null);
  const set = useMemo(make, []);
  useEffect(() => {
    fx = set;
    clock = 0;
    return () => {
      if (fx === set) fx = null;
      Object.values(set).forEach((s) => (s.mesh.geometry.dispose(), s.mat.dispose()));
    };
  }, [set]);
  useEffect(() => {
    const t = cityTheme(level);
    wet = level === 1 || level === 6; // llueve: en vez de polvo, salpica
    ground.set(wet ? "#b4c6d8" : level === PLAZA_LEVEL ? "#f6dcaa" : t?.park ? "#fae3b4" : level === 3 ? "#d8b9a4" : t?.night ? "#8f93b4" : "#c3c4d4");
    light.uDay.value = t?.night ? 0.8 : 1;
    soft = wet ? 0.55 : level === PLAZA_LEVEL || t?.park ? 1.15 : 0.85; // en el asfalto se levanta menos
    if (!t) return;
    light.uSun.value.set(-9, t.sun.height, (t.sun.z ?? 2) - 8).normalize();
    light.uSunC.value.set(t.sun.color).multiplyScalar(Math.min(1.3, t.sun.intensity / 2));
    light.uSky.value.set(t.hemi[0]).multiplyScalar(t.hemi[2] / 2.2);
  }, [level]);

  useFrame((_, delta) => {
    const st = useArcadeGame.getState();
    if (st.phase === "paused") return;
    clock += Math.min(delta, 0.05);
    const p = playerWorldPosition;

    // Voltereta: sale levantando polvo, deja un rastro y frena con otra bocanada
    if (playerDodge.active !== was.dodge) for (let i = 0; i < 6; i++) puff(p.x + R(-0.4, 0.4), p.z + R(-0.4, 0.4), R(-1.8, 1.8) - playerDodge.dir * 0.6, R(-1.6, 1.6), R(0.2, 0.34), i * 0.012);
    if (playerDodge.active && clock > was.roll) (was.roll = clock + 0.045), puff(p.x + R(-0.2, 0.2), p.z + R(-0.3, 0.3), R(-0.6, 0.6), R(-0.8, 0.8), R(0.18, 0.28));
    was.dodge = playerDodge.active;
    // Golpe contra el suelo después de volar
    const y = playerFly.on ? playerFly.y : 0;
    if (was.y > 0.25 && y <= 0.25) for (let i = 0; i < 10; i++) puff(p.x, p.z, Math.cos(i * 0.63) * 3, Math.sin(i * 0.63) * 3, R(0.26, 0.42));
    was.y = y;

    // Balas que dan en algo macizo: coches, farolas, fachadas, la barrera de la plaza
    alive.clear();
    const solid = hasSolidMap(st.level);
    for (const b of st.bullets) if (b.fromPlayer) {
      alive.add(b.id);
      if (seen.has(b.id)) continue;
      const x = b.position.x + muzzleOffset.x, z = b.position.z;
      if (st.level === PLAZA_LEVEL ? Math.hypot(x, z - CZ) > RING - 0.2 : solid && gapHere(x, z, st.obstacles) < 0.05) {
        seen.add(b.id);
        burst(x, 1.05, z, -b.direction.x, -b.direction.z, 9);
      }
    }
    seen.forEach((id) => !alive.has(id) && seen.delete(id));
    set.brass.tick();
    set.dust.tick();
    set.spark.tick();
  });
  return (
    <group ref={root}>
      <primitive object={set.brass.mesh} />
      <primitive object={set.dust.mesh} />
      <primitive object={set.spark.mesh} />
    </group>
  );
}
