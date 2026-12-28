import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { CZ, RING, glare, plaza } from "./plaza";

// Luces de la noche de gala: haces de los focos (pintados, no son luces de verdad, para no frenar el
// juego), charcos de luz en la arena bajo el jefe y el jugador, confeti y estrellas.
const RF = RING + 21.5;
export const TOWERS = [0.6, -0.6, 2.35, -2.35].map((a) => new THREE.Vector3(Math.sin(a) * RF, 23, CZ + Math.cos(a) * RF));
const RAGE = new THREE.Color("#ff2a18");

const beamGeo = new THREE.CylinderGeometry(0.05, 1, 1, 20, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2); // apunta a +z
const beamMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { uCol: { value: new THREE.Color("#ffe9b8") }, uK: { value: 0.2 } },
  vertexShader: `varying float vL; varying vec3 vN, vV; void main(){ vL = position.z; vec4 w = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * vec3(normal.xy, 0.); vV = -w.xyz; gl_Position = projectionMatrix * w; }`,
  fragmentShader: `uniform vec3 uCol; uniform float uK; varying float vL; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); gl_FragColor = vec4(uCol * uK * e * (1. - vL * .72), 1.); }`,
});
const poolMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
  uniforms: { uCol: { value: new THREE.Color("#ffe2a0") }, uK: { value: 0.3 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform vec3 uCol; uniform float uK; varying vec2 vUv; void main(){ float r = length(vUv); float a = smoothstep(1., .9, r) * (.7 + .3 * smoothstep(1., .2, r)); if (a < .01) discard; gl_FragColor = vec4(uCol * uK * a, 1.); }`,
});

const CONF = 260;
function confetti() {
  const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(0.22, 0.34);
  g.index = base.index;
  g.setAttribute("position", base.attributes.position);
  const at = new Float32Array(CONF * 4), col = new Float32Array(CONF * 3), c = new THREE.Color();
  for (let i = 0; i < CONF; i++) {
    at.set([(Math.random() - 0.5) * 46, Math.random(), (Math.random() - 0.35) * 46, Math.random()], i * 4);
    c.set(["#ffd34d", "#ff4d6d", "#4dc3ff", "#7ddc5a", "#ff8ad0", "#ffffff"][i % 6]).toArray(col, i * 3);
  }
  g.setAttribute("iAt", new THREE.InstancedBufferAttribute(at, 4));
  g.setAttribute("iCol", new THREE.InstancedBufferAttribute(col, 3));
  g.instanceCount = CONF;
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() } },
    vertexShader: `attribute vec4 iAt; attribute vec3 iCol; uniform float uT; uniform vec3 uC; varying vec3 vC;
      void main(){ float f = iAt.w, y = 5. + iAt.y * 17. - uT * (3.2 + f * 2.); float a = uT * (4. + f * 6.) + f * 40.; vec3 p = position;
      p.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.yz; p.xz = mat2(cos(a * .6), sin(a * .6), -sin(a * .6), cos(a * .6)) * p.xz;
      p += vec3(iAt.x + sin(uT * 2. + f * 30.) * .8, max(y, .04), iAt.z + cos(uT * 1.6 + f * 20.) * .6) + uC; vC = iCol; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}
function sky() {
  const p = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i++) {
    const a = Math.random() * 6.283, h = 0.06 + Math.random() * 0.8;
    p.set([Math.cos(a) * Math.cos(h) * 300, Math.sin(h) * 300, CZ + Math.sin(a) * Math.cos(h) * 300], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  return g;
}

export function PlazaLights() {
  const beams = useRef<(THREE.Mesh | null)[]>([]), pools = useRef<(THREE.Mesh | null)[]>([]);
  const mats = useMemo(() => ({ beams: TOWERS.map(beamMat), pools: [poolMat(), poolMat()], stars: new THREE.PointsMaterial({ color: "#dfe4ff", size: 1.7, sizeAttenuation: false, fog: false }) }), []);
  const paper = useMemo(confetti, []), stars = useMemo(sky, []);
  const aim = useMemo(() => TOWERS.map(() => new THREE.Vector3(0, 0, CZ)), []);
  const warm = useMemo(() => new THREE.Color("#ffe2a8"), []), cool = useMemo(() => new THREE.Color("#a9c8ff"), []);
  useFrame((_, delta) => {
    const k = Math.min(1, Math.min(delta, 0.05) * 10), b = plaza.boss, p = playerWorldPosition;
    TOWERS.forEach((from, i) => {
      const m = beams.current[i];
      if (!m) return;
      // Dos focos siguen al jefe y dos al jugador; sin jefe, se pasean por la arena
      const boss = i % 2 === 0;
      const x = boss ? (b.on ? b.x : Math.sin(plaza.t * 0.9 + i) * 16) : p.x, z = boss ? (b.on ? b.z : CZ + Math.cos(plaza.t * 0.7 + i) * 14) : p.z;
      aim[i].x += (x - aim[i].x) * k;
      aim[i].z += (z - aim[i].z) * k;
      m.position.copy(from);
      m.lookAt(aim[i]);
      const r = boss ? 4.2 : 3;
      m.scale.set(r, r, from.distanceTo(aim[i]));
      const u = mats.beams[i].uniforms;
      u.uCol.value.copy(boss ? warm : cool).lerp(RAGE, boss ? plaza.rage : plaza.rage * 0.6);
      u.uK.value = ((i < 2 ? 0.2 : 0.09) + plaza.rage * 0.12) * (1.5 - 0.5 * glare.flood);
    });
    [aim[0], aim[1]].forEach((a, i) => {
      const m = pools.current[i];
      if (!m) return;
      m.position.set(a.x, 0.03 + i * 0.004, a.z);
      const u = mats.pools[i].uniforms;
      u.uCol.value.copy(i ? cool : warm).lerp(RAGE, i ? 0 : plaza.rage);
      u.uK.value = i ? 0.2 : 0.42;
    });
    const age = plaza.t - plaza.party;
    paper.visible = age < 9;
    const u = (paper.material as THREE.ShaderMaterial).uniforms;
    u.uT.value = age;
    if (age < 0.1) u.uC.value.set(p.x * 0.5, 0, p.z);
  });
  return (
    <>
      {TOWERS.map((_, i) => <mesh key={i} ref={(el) => (beams.current[i] = el)} geometry={beamGeo} material={mats.beams[i]} frustumCulled={false} renderOrder={6} />)}
      {[4.4, 3].map((r, i) => (
        <mesh key={r} ref={(el) => (pools.current[i] = el)} material={mats.pools[i]} rotation={[-Math.PI / 2, 0, 0]} scale={r * 2} renderOrder={2}><planeGeometry /></mesh>
      ))}
      <primitive object={paper} dispose={null} />
      <points geometry={stars} material={mats.stars} frustumCulled={false} />
    </>
  );
}
