import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import * as THREE from "three";
import scoreFont from "@fontsource/inter/files/inter-latin-800-normal.woff?url";
import { toonRamp } from "./comic";

// Caseta de campaña de cómic: tarima, mostrador a rayas, carpa con festón, megáfono,
// folletos, globos y bandera. Encima gira un escudo dorado: al destruirla da armadura.
// El frente mira a -z (al jugador).
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  roof: new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4),
  pole: new THREE.CylinderGeometry(0.06, 0.06, 1, 8),
  tri: new THREE.ConeGeometry(0.22, 0.35, 3).rotateX(Math.PI),
  horn: new THREE.CylinderGeometry(0.22, 0.06, 0.6, 12, 1, true).rotateZ(Math.PI / 2),
  ball: new THREE.SphereGeometry(1, 14, 10),
  shield: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.55);
    s.quadraticCurveTo(0.45, 0.5, 0.45, 0.25);
    s.quadraticCurveTo(0.45, -0.25, 0, -0.55);
    s.quadraticCurveTo(-0.45, -0.25, -0.45, 0.25);
    s.quadraticCurveTo(-0.45, 0.5, 0, 0.55);
    return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }).translate(0, 0, -0.06);
  })(),
};

function P({ geo, mat, at, scale = [1, 1, 1], rot, line = 0.06 }: { geo: THREE.BufferGeometry; mat: THREE.Material; at: [number, number, number]; scale?: [number, number, number]; rot?: [number, number, number]; line?: number }) {
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={mat} scale={scale} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={scale.map((v) => v + line) as [number, number, number]} />}
    </group>
  );
}

export function BoothStand({ health, maxHealth, hitColor }: { health: number; maxHealth: number; hitColor: string }) {
  const hit = health < maxHealth;
  const mats = useMemo(() => {
    const mk = (c: string) => new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp });
    return { red: mk("#e53935"), dark: mk("#9e1c1c"), white: mk("#fff6e8"), wood: mk("#a86b3c"), pole: mk("#3a3a48"), gold: mk("#ffc93c"), blue: mk("#2d5c9e"), paper: mk("#ffffff") };
  }, []);
  useEffect(() => {
    for (const k of ["red", "dark", "white", "wood"] as const) {
      mats[k].emissive.set(hit ? hitColor : "#000000");
      mats[k].emissiveIntensity = hit ? 0.55 : 0;
    }
  }, [hit, hitColor, mats]);

  const roof = useRef<THREE.Group>(null);
  const flag = useRef<THREE.Group>(null);
  const shield = useRef<THREE.Group>(null);
  const balloons = useRef<THREE.Group>(null);
  // Cuanto más dañada, más se tuerce el tejado
  const damage = 1 - health / maxHealth;
  // Aparición: la caseta brota del suelo con un rebote, entre una nube de polvo
  const root = useRef<THREE.Group>(null);
  const dust = useRef<THREE.Group>(null);
  const born = useRef(-1);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (born.current < 0) born.current = t;
    const a = t - born.current;
    if (root.current) {
      const k = a >= 0.7 ? 1 : a < 0.45 ? (a / 0.45) * 1.15 : 1.15 - ((a - 0.45) / 0.25) * 0.15;
      root.current.scale.set(k, k, k);
    }
    if (dust.current) {
      dust.current.visible = a < 1.1;
      const d = Math.min(1, a / 1.1);
      dust.current.scale.setScalar(1 + d * 2.2);
      dust.current.children.forEach((c) => (((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - d)));
    }
    if (flag.current) flag.current.rotation.y = Math.sin(t * 3) * 0.35;
    if (shield.current) {
      shield.current.rotation.y = t * 2;
      shield.current.position.y = 4.35 + Math.sin(t * 2.5) * 0.12;
    }
    if (balloons.current) balloons.current.position.y = Math.sin(t * 1.8) * 0.1;
    if (roof.current) roof.current.rotation.z = damage * 0.35 + (hit ? Math.sin(t * 30) * 0.02 : 0);
  });

  return (
    <group>
      <group ref={dust}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <mesh key={i} position={[Math.cos((i / 8) * Math.PI * 2) * 1.6, 0.35, Math.sin((i / 8) * Math.PI * 2) * 1.6]} scale={0.5 + (i % 3) * 0.15}>
            <icosahedronGeometry args={[1, 1]} />
            <meshBasicMaterial color="#e9dcc4" transparent opacity={0.75} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <group ref={root} scale={0}>
      {/* Tarima y mostrador a rayas */}
      <P geo={G.box} mat={mats.wood} at={[0, 0.12, 0]} scale={[3.2, 0.24, 2.6]} />
      <P geo={G.box} mat={mats.red} at={[0, 0.8, -0.65]} scale={[2.9, 1.1, 0.9]} />
      {[-1.1, -0.35, 0.4, 1.15].map((x) => (
        <mesh key={x} geometry={G.box} material={mats.white} position={[x, 0.8, -1.115]} scale={[0.35, 1.1, 0.02]} />
      ))}
      <P geo={G.box} mat={mats.dark} at={[0, 1.38, -0.65]} scale={[3.0, 0.08, 1.0]} line={0.04} />
      {/* Cartel del mostrador */}
      <P geo={G.box} mat={mats.white} at={[0, 0.82, -1.14]} scale={[1.8, 0.55, 0.04]} line={0.04} />
      <Text font={scoreFont} characters="¡VOTA!" fontSize={0.36} color="#e53935" anchorX="center" anchorY="middle" position={[0, 0.82, -1.17]} rotation={[0, Math.PI, 0]} outlineWidth={0.02} outlineColor="#140d12">
        ¡VOTA!
      </Text>
      {/* Fondo de la caseta */}
      <P geo={G.box} mat={mats.dark} at={[0, 1.2, 1.1]} scale={[2.9, 2.2, 0.1]} line={0.04} />
      {/* Postes y carpa con festón */}
      {[[-1.4, -1.1], [1.4, -1.1], [-1.4, 1.1], [1.4, 1.1]].map(([x, z]) => (
        <P key={`${x}${z}`} geo={G.pole} mat={mats.pole} at={[x, 1.35, z]} scale={[1, 2.5, 1]} line={0.04} />
      ))}
      <group ref={roof} position={[0, 2.6, 0]}>
        <P geo={G.roof} mat={mats.red} at={[0, 0.45, 0]} scale={[2.35, 1.0, 1.95]} line={0.05} />
        {Array.from({ length: 9 }, (_, i) => (
          <group key={i}>
            <P geo={G.tri} mat={i % 2 ? mats.red : mats.white} at={[-1.6 + i * 0.4, -0.12, -1.35]} line={0.08} />
            <P geo={G.tri} mat={i % 2 ? mats.white : mats.red} at={[-1.6 + i * 0.4, -0.12, 1.35]} line={0.08} />
          </group>
        ))}
        {/* Bandera */}
        <P geo={G.pole} mat={mats.pole} at={[0, 1.4, 0]} scale={[0.8, 1.1, 0.8]} line={0.04} />
        <group ref={flag} position={[0, 1.8, 0]}>
          <P geo={G.box} mat={mats.red} at={[0.4, 0, 0]} scale={[0.8, 0.5, 0.04]} line={0.04} />
        </group>
      </group>
      {/* Megáfono y folletos */}
      <P geo={G.horn} mat={mats.white} at={[-0.9, 1.65, -0.8]} rot={[0, 0.6, 0.2]} line={0.06} />
      {[0, 1, 2].map((i) => (
        <P key={i} geo={G.box} mat={i % 2 ? mats.paper : mats.gold} at={[0.6 + i * 0.12, 1.47 + i * 0.03, -0.75]} rot={[0, i * 0.3, 0]} scale={[0.4, 0.04, 0.55]} line={0.03} />
      ))}
      {/* Globos */}
      <group ref={balloons} position={[1.45, 0, -1.1]}>
        {[0, 1, 2].map((i) => (
          <group key={i}>
            <P geo={G.ball} mat={i === 1 ? mats.white : mats.red} at={[Math.cos(i * 2) * 0.3, 3.3 + i * 0.25, Math.sin(i * 2) * 0.3]} scale={[0.28, 0.34, 0.28]} line={0.04} />
            <mesh geometry={G.pole} material={mats.paper} position={[Math.cos(i * 2) * 0.15, 2.4 + i * 0.12, Math.sin(i * 2) * 0.15]} scale={[0.15, 1.7, 0.15]} />
          </group>
        ))}
      </group>
      {/* Escudo de armadura girando encima */}
      <group ref={shield} position={[0, 4.35, 0]}>
        <mesh geometry={G.shield} material={mats.gold} castShadow />
        <mesh geometry={G.shield} material={ink} scale={1.12} />
        <mesh geometry={G.shield} material={mats.blue} scale={[0.68, 0.68, 1.3]} />
      </group>
      </group>
    </group>
  );
}
