import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { surfaceTime } from "./surface";
import { PLAZA_LEVEL, glare } from "./plaza";
import { finale } from "./finaleMoves";
import { jefa } from "./jefa";
import { cityTheme, type CityTheme } from "./cityThemes";

// Luz de atardecer; las sombras acompañan al jugador
// Reloj de los destellos del agua
function SurfaceClock() {
  useFrame((s) => {
    surfaceTime.value = s.clock.elapsedTime % 3600;
  });
  return null;
}

// Calles con sombras fijas (árboles y casas): el mapa de sombras cubre siempre toda la calle, de
// acera a acera y de debajo de la pantalla hasta más allá del horizonte. Así ninguna aparece ni
// desaparece al moverse. Y avanza a saltos de un píxel exacto, para que los bordes no tiemblen.
const MAP = 2048, ALONG = 37, ACROSS = 30;
function StreetSun({ theme }: { theme: CityTheme }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const axes = useMemo(() => {
    const dir = new THREE.Vector3(-9, theme.sun.height, (theme.sun.z ?? 2) - 8).normalize(); // hacia el sol
    const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
    return { dir, right, up: dir.clone().cross(right), t: new THREE.Vector3() };
  }, [theme]);
  useFrame(() => {
    const light = sun.current;
    if (!light) return;
    const { dir, right, up, t } = axes;
    t.set(0, 0, playerWorldPosition.z + 21);
    const a = t.dot(right), b = t.dot(up);
    const pa = (2 * ALONG) / MAP, pb = (2 * ACROSS) / MAP;
    t.addScaledVector(right, Math.round(a / pa) * pa - a).addScaledVector(up, Math.round(b / pb) * pb - b);
    light.target.position.copy(t);
    light.position.copy(t).addScaledVector(dir, 50);
    light.target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={theme.hemi} />
      <directionalLight
        ref={sun}
        color={theme.sun.color}
        intensity={theme.sun.intensity}
        castShadow
        shadow-mapSize-width={MAP}
        shadow-mapSize-height={MAP}
        shadow-camera-near={5}
        shadow-camera-far={100}
        shadow-camera-left={-ALONG}
        shadow-camera-right={ALONG}
        shadow-camera-top={ACROSS}
        shadow-camera-bottom={-ACROSS}
        shadow-bias={-0.0006}
        shadow-radius={4} // más de 3 = bordes que se difuminan con la distancia (surface.ts)
      />
    </>
  );
}

function SunsetLights({ theme }: { theme: CityTheme }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    const light = sun.current;
    if (!light) return;
    const { x, z } = playerWorldPosition;
    light.position.set(x - 9, theme.sun.height, z + (theme.sun.z ?? 2));
    light.target.position.set(x, 0, z + 8);
    light.target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={theme.hemi} />
      <directionalLight
        ref={sun}
        color={theme.sun.color}
        intensity={theme.sun.intensity}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={60}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-bias={-0.0005}
      />
    </>
  );
}

// La plaza de noche: dos focos de verdad, desde dos torres opuestas (el cálido hace las sombras), y una luz
// más que solo se enciende con los cohetes y las explosiones, con su color y desde donde estallan
function PlazaFloods({ theme }: { theme: CityTheme }) {
  const key = useRef<THREE.DirectionalLight>(null), fill = useRef<THREE.DirectionalLight>(null), fire = useRef<THREE.DirectionalLight>(null), sky = useRef<THREE.HemisphereLight>(null);
  useFrame(() => {
    if (!key.current || !fill.current || !fire.current || !sky.current) return;
    const p = finale.on ? jefa : playerWorldPosition, x = p.x, z = p.z + (finale.on ? 0 : 8), f = glare.flood;
    for (const [l, d] of [[key.current, glare.key], [fill.current, glare.fill], [fire.current, glare.dir]] as const) {
      l.target.position.set(x, 0, z);
      l.position.set(x, 0, z).addScaledVector(d, 55);
      l.target.updateMatrixWorld();
    }
    key.current.intensity = 1.95 * f;
    fill.current.intensity = 0.85 * f;
    sky.current.intensity = theme.hemi[2] * (0.42 + 0.4 * f);
    const k = Math.max(glare.fire.r, glare.fire.g, glare.fire.b);
    fire.current.intensity = k * 2.4;
    if (k > 0.001) fire.current.color.copy(glare.fire).multiplyScalar(1 / k);
  });
  return (
    <>
      <hemisphereLight ref={sky} args={theme.hemi} />
      <directionalLight ref={key} color="#ffe0b0" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-far={110} shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-bias={-0.0006} shadow-radius={4} />
      <directionalLight ref={fill} color="#a9c4ff" />
      <directionalLight ref={fire} intensity={0} />
    </>
  );
}

export function Lights() {
  const level = useArcadeGame((s) => s.level);
  const theme = cityTheme(level);
  return (
    <>
      <SurfaceClock />
      {!theme ? <DefaultLights /> : level === PLAZA_LEVEL ? <PlazaFloods key="plaza" theme={theme} /> : theme.treeShadows ? <StreetSun key="street" theme={theme} /> : <SunsetLights key="sunset" theme={theme} />}
    </>
  );
}

function DefaultLights() {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[5, 10, 5]}
        intensity={1}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={50}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
      />
      <directionalLight position={[-5, 5, -5]} intensity={0.3} />
    </>
  );
}
