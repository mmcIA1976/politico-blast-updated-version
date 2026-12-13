import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { builder } from "./cityBuilder";
import type { CityTheme } from "./cityThemes";

// Plaza de toros para el jefe final: arena de albero, barrera roja con burladeros,
// tendidos de sol y sombra y fachada neomudéjar de ladrillo con arcos y banderas.
export const BULLRING_CENTER_Z = 59 * 6 + 25; // centro de la zona de juego del jefe
export const BULLRING_RADIUS = 34; // radio del ruedo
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
    ringBox(R, a, [(2 * Math.PI * R) / N + 0.05, 1.5, 0.35], 0.75, "#a52a2a", 0.02);
    ringBox(R, a, [(2 * Math.PI * R) / N + 0.05, 0.14, 0.5], 1.55, "#5a1d1d");
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    ringBox(R - 1.3, a, [3.2, 1.7, 0.3], 0.85, "#a52a2a", 0.05);
    ringBox(R - 1.3, a, [3.2, 0.3, 0.32], 1.2, "#ffc400");
  }
  // Puerta de chiqueros (toriles)
  ringBox(R - 0.05, Math.PI * 1.5, [4, 1.5, 0.4], 0.76, "#5a1d1d", 0.04);
  ringBox(R - 0.1, Math.PI * 1.5, [3.6, 0.2, 0.42], 1.1, "#ffc400");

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
  // Público
  const crowd = ["#e8392f", "#ffffff", "#2d5c9e", "#ffd34d", "#3cb371", "#ff7ad9", "#1d1b22", "#ff8a1a"];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < ROWS; i++) {
    const r0 = R + 2.75 + i * 1.5;
    for (let k = 0; k < 110; k++) {
      if (rnd() < 0.3) continue;
      const a = (k / 110) * Math.PI * 2 + i * 0.37;
      b.shape(ball, [Math.cos(a) * r0, 2.75 + i * 0.85, cz + Math.sin(a) * r0], [0.33, 0.42, 0.33], crowd[Math.floor(rnd() * crowd.length)], 0.02);
    }
  }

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
  // Palco presidencial, al fondo frente a la cámara
  const pa = Math.PI / 2;
  ringBox(R + 9, pa, [8, 4, 3], 8.5, "#f2e6d0", 0.08);
  ringBox(R + 7.4, pa, [6.5, 1.4, 0.2], 7.6, "#d4101f", 0.04);
  ringBox(R + 7.3, pa, [6.5, 0.45, 0.22], 7.6, "#ffc400");
  ringBox(R + 9, pa, [8.6, 0.8, 3.4], 10.9, "#8a3a22", 0.05);
  return b.build();
}

export function Bullring({ theme }: { theme: CityTheme }) {
  const gl = useThree((s) => s.gl);
  const geo = useMemo(() => makeBullring(), []);
  const fillMat = useMemo(() => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp, side: THREE.DoubleSide }), []);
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
      <fog attach="fog" args={[theme.sky, theme.fog[0], theme.fog[1]]} />
      <mesh geometry={geo.fill} material={fillMat} receiveShadow />
      <mesh geometry={geo.ink} material={inkMat} />
    </>
  );
}
