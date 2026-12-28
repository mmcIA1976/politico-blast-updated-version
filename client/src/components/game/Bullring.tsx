import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Ink, toonRamp } from "./comic";
import type { CityTheme } from "./cityThemes";
import { CZ, GATE, RING, glare, plaza } from "./plaza";
import { PlazaCrowd } from "./PlazaCrowd";
import { PlazaLights } from "./PlazaLights";
import { useTexture } from "@react-three/drei";
import { PBR, pbrTexture, sandMaterial, stoneMaterial, woodMaterial } from "./pbr";
import { makePlaza, signTexture } from "./plazaBuild";

// Plaza de toros para el jefe final: el edificio se construye en plazaBuild.ts, el público está en
// PlazaCrowd y los focos en PlazaLights.
export const BULLRING_CENTER_Z = CZ; // centro de la zona de juego del jefe
export const BULLRING_RADIUS = RING; // radio del ruedo
// Se construye una vez y se guarda
let built: ReturnType<typeof makePlaza> | null = null;

export function Bullring({ theme }: { theme: CityTheme }) {
  const gl = useThree((s) => s.gl);
  const geo = useMemo(() => (built ??= makePlaza()), []);
  const fillMat = useMemo(() => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp, side: THREE.DoubleSide }), []);
  const [sand, ring, wood, stone] = useTexture([PBR.sand, PBR.ring, PBR.wood, PBR.stone]);
  const stoneMat = useMemo(() => stoneMaterial(pbrTexture(stone, true, 4)), [stone]);
  const [woodMat, doorMat] = useMemo(() => {
    const t = pbrTexture(wood, true, 8);
    return [woodMaterial(t), woodMaterial(t, "#a5222a")];
  }, [wood]);
  const sandMat = useMemo(() => sandMaterial(pbrTexture(sand, true, 8), pbrTexture(ring, false, 4)), [sand, ring]);
  const signMat = useMemo(() => new THREE.MeshBasicMaterial({ map: signTexture(), color: "#e4dcd2" }), []);
  const nearSide = useRef<THREE.Group>(null);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true }), []);
  const doors = useRef<(THREE.Group | null)[]>([]), fog = useRef<THREE.Fog>(null);
  const tones = useMemo(() => ({ calm: new THREE.Color(theme.sky), rage: new THREE.Color("#5a0d1c") }), [theme]);
  useFrame(({ scene, camera }) => {
    // Con la cámara por fuera de la plaza, la galería de este lado taparía la pelea
    if (nearSide.current) nearSide.current.visible = Math.hypot(camera.position.x, camera.position.z - CZ) < RING + 15;
    doors.current.forEach((d, i) => d && (d.rotation.y = (i ? 1 : -1) * plaza.gate * 1.75));
    // Con el jefe furioso se enrojece también el cielo
    fog.current?.color.copy(tones.calm).lerp(tones.rage, plaza.rage);
    // Los fuegos tiñen un poco el cielo
    if (fog.current) (fog.current.color.r += glare.fire.r * 0.026), (fog.current.color.g += glare.fire.g * 0.026), (fog.current.color.b += glare.fire.b * 0.026);
    signMat.color.set("#e4dcd2").multiplyScalar(0.45 + 0.55 * glare.flood);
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
      {[geo.main, geo.near].map((g, i) => (
        <group key={i} ref={i ? nearSide : undefined}>
          <mesh geometry={g.fill} material={fillMat} receiveShadow />
          <mesh geometry={g.ink} material={inkMat} />
          {g.glow && <mesh geometry={g.glow} material={glowMat} />}
        </group>
      ))}
      <mesh material={sandMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, CZ]} receiveShadow><circleGeometry args={[RING + 0.1, 96]} /></mesh>
      <mesh geometry={geo.stone.fill} material={stoneMat} receiveShadow />
      <mesh geometry={geo.stone.ink} material={inkMat} />
      <mesh geometry={geo.wood.fill} material={woodMat} receiveShadow />
      <mesh geometry={geo.wood.ink} material={inkMat} />
      <mesh geometry={geo.signs} material={signMat} />
      {[-1, 1].map((s, i) => (
        <group key={s} ref={(el) => (doors.current[i] = el)} position={[s * GATE.half, 0, CZ + RING - 1]}>
          <mesh material={doorMat} position={[-s * GATE.half / 2, GATE.h / 2, 0]} castShadow>
            <boxGeometry args={[GATE.half - 0.04, GATE.h, 0.26]} />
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
useTexture.preload([PBR.sand, PBR.ring, PBR.wood, PBR.stone]);
