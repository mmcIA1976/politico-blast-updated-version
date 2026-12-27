import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Ink, toonRamp } from "./comic";
import { builder } from "./cityBuilder";
import type { CityTheme } from "./cityThemes";
import { CZ, GATE, RING, plaza } from "./plaza";
import { PlazaCrowd } from "./PlazaCrowd";
import { PlazaLights, TOWERS } from "./PlazaLights";

// Plaza de toros para el jefe final: arena de albero, barrera roja con burladeros,
// tendidos de sol y sombra y fachada neomudéjar de ladrillo con arcos y banderas. El público está en
// PlazaCrowd y los focos en PlazaLights.
export const BULLRING_CENTER_Z = CZ; // centro de la zona de juego del jefe
export const BULLRING_RADIUS = RING; // radio del ruedo
const R = BULLRING_RADIUS;

const ball = new THREE.IcosahedronGeometry(1, 1);

function makeBullring() {
  const b = builder();
  const cz = BULLRING_CENTER_Z;
  const ringBox = (r: number, a: number, size: [number, number, number], y: number, color: string, outline = 0) =>
    b.shape(new THREE.BoxGeometry(...size).rotateY(-a + Math.PI / 2), [Math.cos(a) * r, y, cz + Math.sin(a) * r], [1, 1, 1], color, outline);

  // Ruedo: albero con las dos rayas blancas concéntricas
  b.shape(new THREE.CylinderGeometry(R, R, 0.1, 96), [0, -0.05, cz], [1, 1, 1], "#e2b56a");
  for (let i = 0; i < 50; i++) b.box([0.4 + Math.random(), 0.01, 0.12], [(Math.random() - 0.5) * 70, 0.005, cz + (Math.random() - 0.5) * 70], "#d1a157");
  for (const rr of [R - 7, R - 9]) for (let i = 0; i < 120; i++) if (i % 2 === 0) ringBox(rr, (i / 120) * Math.PI * 2, [rr * 0.05, 0.02, 0.16], 0.01, "#ffffff");

  // Barrera roja de madera con remate y burladeros
  const N = 96;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    if (Math.sin(a) > 0 && Math.abs(Math.cos(a) * R) < GATE.half + 0.9) continue; // hueco de la puerta
    ringBox(R, a, [(2 * Math.PI * R) / N + 0.05, 1.5, 0.35], 0.75, "#a52a2a", 0.02);
    ringBox(R, a, [(2 * Math.PI * R) / N + 0.05, 0.14, 0.5], 1.55, "#5a1d1d");
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    ringBox(R - 1.3, a, [3.2, 1.7, 0.3], 0.85, "#a52a2a", 0.05);
    ringBox(R - 1.3, a, [3.2, 0.3, 0.32], 1.2, "#ffc400");
  }
  // Puerta de toriles, al fondo: caseta de ladrillo con arco encalado y túnel negro (las hojas, aparte)
  const gz = cz + R - 0.8, gh = GATE.half, gy = GATE.h;
  b.box([gh * 2 + 3.4, 7.7, 9], [0, 3.85, gz + 5.2], "#a8482a", 0.06);
  b.box([gh * 2, gy, 0.2], [0, gy / 2, gz + 0.66], "#080407");
  for (const s of [-1, 1]) {
    b.box([0.9, gy + 0.5, 1], [s * (gh + 0.45), (gy + 0.5) / 2, gz + 0.35], "#f7ecd8", 0.05);
    b.box([1.15, 0.45, 1.2], [s * (gh + 0.45), 0.22, gz + 0.3], "#ffc400", 0.05);
    b.glow(ball, [s * (gh + 0.45), gy + 1.25, gz - 0.35], [0.3, 0.4, 0.3], "#ffcf6b");
  }
  b.box([gh * 2 + 2.6, 0.75, 1.1], [0, gy + 0.65, gz + 0.3], "#f7ecd8", 0.05);
  b.box([gh * 2 + 3.8, 0.35, 9.4], [0, 7.8, gz + 5.1], "#ffc400", 0.05);

  // Callejón y tendidos: filas escalonadas, mitad de sol y mitad de sombra, con tono alterno
  const band = (pts: THREE.Vector2[], start: number, color: string) => b.shape(new THREE.LatheGeometry(pts, 48, start, Math.PI), [0, 0, cz], [1, 1, 1], color, 0);
  const wall = [new THREE.Vector2(R + 0.2, 0), new THREE.Vector2(R + 0.2, 1.6), new THREE.Vector2(R + 2, 1.6)];
  band(wall, 0, "#cfc6b0");
  band(wall, Math.PI, "#cfc6b0");
  const ROWS = 10;
  for (let i = 0; i < ROWS; i++) {
    const r0 = R + 2 + i * 1.5;
    const y0 = 1.6 + i * 0.85;
    const pts = [new THREE.Vector2(r0, y0), new THREE.Vector2(r0, y0 + 0.85), new THREE.Vector2(r0 + 1.5, y0 + 0.85)];
    band(pts, 0, i % 2 ? "#e9c46a" : "#d9ae4f"); // sol
    band(pts, Math.PI, i % 2 ? "#9aa2c2" : "#858daf"); // sombra
  }
  const RE = R + 2 + ROWS * 1.5;
  band([new THREE.Vector2(RE, 1.6 + ROWS * 0.85), new THREE.Vector2(RE, 0)], 0, "#8a3a22");
  band([new THREE.Vector2(RE, 1.6 + ROWS * 0.85), new THREE.Vector2(RE, 0)], Math.PI, "#8a3a22");
  // Fachada neomudéjar: muro de ladrillo con arcos de herradura y franja de azulejos
  const M = 48;
  const RO = R + 2 + 10 * 1.5 + 0.6;
  for (let i = 0; i < M; i++) {
    const a = (i / M) * Math.PI * 2;
    const w = (2 * Math.PI * RO) / M + 0.08;
    ringBox(RO, a, [w, 14, 1.2], 7, "#b5532f", 0.05);
    ringBox(RO - 0.62, a, [w * 0.5, 3.2, 0.1], 12, "#2a1d18");
    ringBox(RO - 0.62, a, [w * 0.62, 0.5, 0.12], 13.8, "#f2e6d0");
    ringBox(RO - 0.62, a, [w, 0.6, 0.1], 10.9, i % 2 ? "#2d7fbf" : "#f2e6d0");
    ringBox(RO, a, [w, 0.5, 1.6], 14.25, "#8a3a22", 0.03);
    if (i % 2 === 0) ringBox(RO, a, [0.7, 0.9, 0.7], 14.9, "#b5532f", 0.03);
  }
  // Banderas de España sobre la fachada
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.13;
    const x = Math.cos(a) * RO;
    const z = cz + Math.sin(a) * RO;
    b.box([0.15, 4, 0.15], [x, 16.5, z], "#3a2a22", 0.03);
    b.shape(new THREE.BoxGeometry(2.2, 0.36, 0.06).rotateY(-a + Math.PI / 2), [x + Math.cos(a + Math.PI / 2) * 1.1, 18.1, z + Math.sin(a + Math.PI / 2) * 1.1], [1, 1, 1], "#d4101f", 0.02);
    b.shape(new THREE.BoxGeometry(2.2, 0.72, 0.06).rotateY(-a + Math.PI / 2), [x + Math.cos(a + Math.PI / 2) * 1.1, 17.55, z + Math.sin(a + Math.PI / 2) * 1.1], [1, 1, 1], "#ffc400", 0);
    b.shape(new THREE.BoxGeometry(2.2, 0.36, 0.06).rotateY(-a + Math.PI / 2), [x + Math.cos(a + Math.PI / 2) * 1.1, 17.0, z + Math.sin(a + Math.PI / 2) * 1.1], [1, 1, 1], "#d4101f", 0);
  }
  // Palco del tribunal, al fondo, encima de la puerta
  const pz = cz + R + 8.6;
  b.box([8.6, 2.2, 3.6], [0, 8.9, pz + 0.3], "#f2e6d0", 0.06);
  b.box([7.8, 1.1, 0.16], [0, 9.55, pz - 1.6], "#c4121f", 0.04);
  b.box([7.8, 0.22, 0.2], [0, 9.1, pz - 1.62], "#ffc400");
  b.box([8.4, 4, 0.3], [0, 11.8, pz + 2], "#7a1f2b");
  for (const x of [-4.1, 4.1]) b.box([0.35, 4.2, 0.35], [x, 11.8, pz - 1.4], "#f2e6d0", 0.04);
  b.box([9.4, 0.5, 4.4], [0, 14, pz + 0.2], "#c4121f", 0.06);
  for (let k = 0; k < 9; k++) b.box([0.52, 0.55, 0.12], [-4.16 + k * 1.04, 13.55, pz - 2.02], k % 2 ? "#ffc400" : "#c4121f", 0.03);

  // Torres de focos sobre la fachada
  for (const t of TOWERS) {
    const a = Math.atan2(t.z - cz, t.x), rr = Math.hypot(t.x, t.z - cz);
    ringBox(rr, a, [0.5, 11, 0.5], 18, "#3a3550", 0.05);
    ringBox(rr - 0.3, a, [5, 2.8, 0.5], 23.4, "#2a2638", 0.06);
    for (let i = 0; i < 8; i++) {
      const w = -1.8 + (i % 4) * 1.2, y = 22.8 + Math.floor(i / 4) * 1.2;
      b.glow(ball, [Math.cos(a) * (rr - 0.7) - Math.sin(a) * w, y, t.z - Math.sin(a) * 0.7 + Math.cos(a) * w], [0.45, 0.45, 0.45], "#fff3cf");
    }
  }
  // Guirnaldas de farolillos alrededor de la plaza, de poste en poste
  const POSTS = 26, rl = R + 15.6;
  for (let k = 0; k < POSTS; k++) {
    const a0 = (k / POSTS) * Math.PI * 2, a1 = ((k + 1) / POSTS) * Math.PI * 2;
    if (Math.sin((a0 + a1) / 2) < 0.97) ringBox(rl, a0, [0.16, 5, 0.16], 12.4, "#3a2a22", 0.03);
    for (let i = 0; i <= 7; i++) {
      const u = i / 7, a = a0 + (a1 - a0) * u, y = 14.7 - Math.sin(u * Math.PI) * 1.5;
      if (i % 2) b.glow(ball, [Math.cos(a) * rl, y - 0.35, cz + Math.sin(a) * rl], [0.33, 0.42, 0.33], ["#ff5a4a", "#ffd34d", "#6fe07a", "#5ac8ff", "#ff8ad0"][(k * 4 + i) % 5]);
      ringBox(rl, a, [(2 * Math.PI * rl) / POSTS / 7, 0.05, 0.05], y, "#1c1418");
    }
  }
  return b.build();
}

export function Bullring({ theme }: { theme: CityTheme }) {
  const gl = useThree((s) => s.gl);
  const geo = useMemo(() => makeBullring(), []);
  const fillMat = useMemo(() => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp, side: THREE.DoubleSide }), []);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true }), []);
  const doors = useRef<(THREE.Group | null)[]>([]), fog = useRef<THREE.Fog>(null);
  const tones = useMemo(() => ({ calm: new THREE.Color(theme.sky), rage: new THREE.Color("#5a0d1c") }), [theme]);
  useFrame(({ scene }) => {
    doors.current.forEach((d, i) => d && (d.rotation.y = (i ? 1 : -1) * plaza.gate * 1.75));
    // Con el jefe furioso se enrojece también el cielo
    fog.current?.color.copy(tones.calm).lerp(tones.rage, plaza.rage);
    if (scene.background instanceof THREE.Color) scene.background.copy(fog.current?.color ?? tones.calm);
  });
  const inkMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }), []);
  useEffect(() => {
    const previous = gl.toneMapping;
    gl.toneMapping = THREE.NoToneMapping;
    return () => {
      gl.toneMapping = previous;
    };
  }, [gl]);
  return (
    <>
      <fog ref={fog} attach="fog" args={[theme.sky, theme.fog[0], theme.fog[1]]} />
      <mesh geometry={geo.fill} material={fillMat} receiveShadow />
      <mesh geometry={geo.ink} material={inkMat} />
      {geo.glow && <mesh geometry={geo.glow} material={glowMat} />}
      {[-1, 1].map((s, i) => (
        <group key={s} ref={(el) => (doors.current[i] = el)} position={[s * GATE.half, 0, CZ + RING - 1]}>
          <mesh position={[-s * GATE.half / 2, GATE.h / 2, 0]} castShadow>
            <boxGeometry args={[GATE.half - 0.04, GATE.h, 0.26]} />
            <meshToonMaterial color="#a5222a" gradientMap={toonRamp} />
            <Ink width={0.05} />
          </mesh>
          {[0.8, 3, 5.3].map((y) => (
            <mesh key={y} position={[-s * GATE.half / 2, y, -0.17]}>
              <boxGeometry args={[GATE.half - 0.2, 0.28, 0.1]} />
              <meshToonMaterial color="#ffc400" gradientMap={toonRamp} />
            </mesh>
          ))}
        </group>
      ))}
      <PlazaCrowd />
      <PlazaLights />
    </>
  );
}
