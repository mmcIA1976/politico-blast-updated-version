import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Ink, toonRamp } from "./comic";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

type V3 = [number, number, number];

// Algo más grande que la caja original para que se lea bien desde la cámara
const SCALE = 1.3;

const C = {
  olive: "#7a9a3c",
  oliveDark: "#4c5e26",
  helmet: "#6b8f33",
  skin: "#e2a679",
  boot: "#2a2018",
  metal: "#26252b",
  wood: "#7a4a26",
};

function Part({ size, at, color, rot, ink = 0.05, glow }: { size: V3; at: V3; color: string; rot?: V3; ink?: number; glow?: boolean }) {
  return (
    <mesh position={at} rotation={rot} castShadow>
      <boxGeometry args={size} />
      <meshToonMaterial color={color} gradientMap={toonRamp} emissive={glow ? color : "#000000"} emissiveIntensity={glow ? 0.6 : 0} />
      {ink > 0 && <Ink width={ink} />}
    </mesh>
  );
}

// Soldado de cómic hecho con piezas sencillas. Mira hacia +Z; los pies quedan en y = -0.5
// porque el grupo del jugador está a 0.5 de altura.
export function Commando() {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const flash = useRef<THREE.Group>(null);
  const prev = useRef(new THREE.Vector3(playerWorldPosition.x, 0, playerWorldPosition.z));
  const walk = useRef(0);
  const stride = useRef(0);
  const yaw = useRef(0);
  const lastBullet = useRef<unknown>(null);
  const flashTime = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const dx = playerWorldPosition.x - prev.current.x;
    const dz = playerWorldPosition.z - prev.current.z;
    prev.current.set(playerWorldPosition.x, 0, playerWorldPosition.z);
    const dist = Math.hypot(dx, dz);
    const moving = dist > 0.002 && dist < 2;

    // Siempre mira al frente, porque las balas salen siempre hacia delante.
    // Al moverse de lado solo se inclina un poco hacia ese lado.
    const lateral = moving ? Math.sign(dx) : 0;
    yaw.current += (lateral * 0.25 - yaw.current) * Math.min(1, dt * 10);

    // Zancada: piernas y brazo libre se balancean
    stride.current += ((moving ? 1 : 0) - stride.current) * Math.min(1, dt * 10);
    walk.current += dt * 11 * stride.current;
    const swing = Math.sin(walk.current) * 0.7 * stride.current;
    const t = state.clock.elapsedTime;
    if (root.current) root.current.rotation.z = -yaw.current * 0.6;
    if (legL.current) legL.current.rotation.x = swing;
    if (legR.current) legR.current.rotation.x = -swing;
    if (armL.current) armL.current.rotation.x = -swing * 0.8;
    if (body.current) {
      body.current.position.y = Math.abs(Math.sin(walk.current)) * 0.06 * stride.current + Math.sin(t * 2) * 0.012;
      body.current.rotation.z = Math.sin(walk.current) * 0.04 * stride.current;
    }

    // Fogonazo cada vez que sale una bala nueva
    const bullets = useArcadeGame.getState().bullets;
    const newest = bullets.length ? bullets[bullets.length - 1].id : null;
    if (newest !== null && newest !== lastBullet.current) flashTime.current = 0.07;
    lastBullet.current = newest;
    flashTime.current = Math.max(0, flashTime.current - dt);
    if (flash.current) {
      const on = flashTime.current > 0;
      flash.current.visible = on;
      if (on) {
        flash.current.rotation.z = Math.random() * Math.PI;
        flash.current.scale.setScalar(0.8 + Math.random() * 0.5);
      }
    }
  });

  return (
    <group position={[0, 0.5 * (SCALE - 1), 0]} scale={SCALE}>
    <group ref={root}>
      {/* Piernas (pivotan en la cadera) */}
      {[
        [-0.14, legL],
        [0.14, legR],
      ].map(([x, ref]) => (
        <group key={x as number} ref={ref as React.RefObject<THREE.Group>} position={[x as number, 0.27, 0]}>
          <Part size={[0.22, 0.6, 0.26]} at={[0, -0.3, 0]} color={C.olive} />
          <Part size={[0.26, 0.17, 0.38]} at={[0, -0.69, 0.05]} color={C.boot} />
        </group>
      ))}

      <group ref={body}>
        {/* Tronco, chaleco y cinturón */}
        <Part size={[0.6, 0.6, 0.34]} at={[0, 0.58, 0]} color={C.olive} />
        <Part size={[0.64, 0.4, 0.4]} at={[0, 0.66, 0]} color={C.oliveDark} />
        <Part size={[0.62, 0.09, 0.38]} at={[0, 0.31, 0]} color={C.boot} ink={0.02} />
        <Part size={[0.1, 0.62, 0.06]} at={[0.08, 0.62, 0.21]} rot={[0, 0, 0.6]} color="#c9a03a" ink={0.02} />
        {/* Bandera en la espalda */}
        <Part size={[0.36, 0.08, 0.02]} at={[0, 0.76, -0.21]} color="#c60b1e" ink={0} />
        <Part size={[0.36, 0.1, 0.02]} at={[0, 0.67, -0.21]} color="#ffc400" ink={0} />
        <Part size={[0.36, 0.08, 0.02]} at={[0, 0.58, -0.21]} color="#c60b1e" ink={0} />
        <Part size={[0.3, 0.32, 0.14]} at={[0, 0.62, -0.28]} color={C.oliveDark} />

        {/* Cabeza, casco y gafas */}
        <Part size={[0.32, 0.3, 0.3]} at={[0, 1.04, 0.01]} color={C.skin} />
        <Part size={[0.44, 0.18, 0.44]} at={[0, 1.24, 0]} color={C.helmet} />
        <Part size={[0.5, 0.05, 0.5]} at={[0, 1.15, 0.02]} color={C.helmet} />
        <Part size={[0.34, 0.08, 0.06]} at={[0, 1.1, 0.17]} color={C.metal} ink={0.02} />
        <Part size={[0.1, 0.07, 0.03]} at={[-0.08, 1.1, 0.2]} color="#9fe0ff" ink={0} glow />
        <Part size={[0.1, 0.07, 0.03]} at={[0.08, 1.1, 0.2]} color="#9fe0ff" ink={0} glow />
        <Part size={[0.05, 0.04, 0.16]} at={[0.06, 0.95, 0.2]} color="#c9774a" ink={0.015} />

        {/* Brazo libre */}
        <group ref={armL} position={[-0.38, 0.84, 0]}>
          <Part size={[0.17, 0.46, 0.2]} at={[0, -0.22, 0]} color={C.olive} />
          <Part size={[0.15, 0.13, 0.15]} at={[0, -0.5, 0]} color={C.skin} ink={0.02} />
        </group>

        {/* Brazo derecho sujetando el fusil */}
        <group position={[0.38, 0.84, 0]} rotation={[-1.25, 0, 0]}>
          <Part size={[0.17, 0.46, 0.2]} at={[0, -0.22, 0]} color={C.olive} />
          <Part size={[0.15, 0.13, 0.15]} at={[0, -0.5, 0]} color={C.skin} ink={0.02} />
        </group>
        <group position={[0.24, 0.7, 0.32]}>
          <Part size={[0.11, 0.14, 0.7]} at={[0, 0, 0.1]} color={C.metal} />
          <Part size={[0.1, 0.16, 0.24]} at={[0, -0.03, -0.32]} color={C.wood} />
          <Part size={[0.08, 0.2, 0.09]} at={[0, -0.16, 0.12]} color={C.metal} ink={0.02} />
          <Part size={[0.05, 0.05, 0.3]} at={[0, 0.02, 0.6]} color={C.metal} ink={0.02} />
          {/* Fogonazo */}
          <group ref={flash} position={[0, 0.02, 0.85]} visible={false}>
            <mesh>
              <circleGeometry args={[0.22, 5]} />
              <meshBasicMaterial color="#ffe35a" side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0, 0.01]} rotation={[0, 0, 0.6]}>
              <circleGeometry args={[0.12, 5]} />
              <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
    </group>
  );
}
