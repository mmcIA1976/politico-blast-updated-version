import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import * as THREE from "three";
import scoreFont from "@fontsource/inter/files/inter-latin-800-normal.woff?url";
import { toonRamp } from "./comic";

export type PowerUpKind = "tripleShot" | "speedBoost" | "powerShot" | "rapidFire" | "grenade";

// Letreros y colores de cada coleccionable
const THEME: Record<PowerUpKind, { label: string; base: string; core: string; text: string }> = {
  tripleShot: { label: "x3", base: "#ff3b6b", core: "#ffd400", text: "#ffd400" },
  speedBoost: { label: "¡TURBO!", base: "#22d46b", core: "#eaff5a", text: "#eaff5a" },
  powerShot: { label: "¡MEGA!", base: "#ff6a00", core: "#ffd400", text: "#ffffff" },
  rapidFire: { label: "¡RATATÁ!", base: "#b44dff", core: "#ff7ad9", text: "#ffd400" },
  grenade: { label: "+1", base: "#2f9e44", core: "#b6ff6a", text: "#ffffff" },
};
export const POWERUP_CHARS = "x3¡TURBO!MEGARATÁ+1";

const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const mats = new Map<string, THREE.MeshToonMaterial>();
function toon(color: string, glow = 0) {
  const key = color + glow;
  if (!mats.has(key)) mats.set(key, new THREE.MeshToonMaterial({ color, gradientMap: toonRamp, emissive: glow ? color : "#000000", emissiveIntensity: glow }));
  return mats.get(key)!;
}

type V3 = [number, number, number];
function P({ geo, color, at = [0, 0, 0], rot, scale = [1, 1, 1], line = 0.07, glow = 0 }: { geo: THREE.BufferGeometry; color: string; at?: V3; rot?: V3; scale?: V3; line?: number; glow?: number }) {
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={toon(color, glow)} scale={scale} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={scale.map((s) => s * (1 + line)) as V3} />}
    </group>
  );
}

function star(spikes: number, outer: number, inner: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r = i % 2 ? inner : outer;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

const G = {
  casing: new THREE.CylinderGeometry(0.11, 0.11, 0.42, 14),
  tip: new THREE.ConeGeometry(0.11, 0.24, 14),
  rim: new THREE.CylinderGeometry(0.125, 0.125, 0.05, 14),
  bigCasing: new THREE.CylinderGeometry(0.22, 0.22, 0.55, 18),
  bigTip: new THREE.SphereGeometry(0.22, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  flame: new THREE.ConeGeometry(0.16, 0.5, 8),
  bolt: (() => {
    const s = new THREE.Shape();
    const pts: [number, number][] = [[0.12, 0.62], [-0.28, 0.02], [-0.02, 0.02], [-0.16, -0.62], [0.3, 0.08], [0.04, 0.08], [0.2, 0.62]];
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1 });
    g.center();
    return g;
  })(),
  strap: new THREE.TorusGeometry(0.45, 0.05, 6, 24, Math.PI * 1.15),
  grenadeBody: new THREE.SphereGeometry(0.3, 16, 12),
  grenadeRing: new THREE.TorusGeometry(0.3, 0.035, 6, 20),
  grenadeTop: new THREE.CylinderGeometry(0.1, 0.12, 0.14, 10),
  lever: new THREE.BoxGeometry(0.06, 0.32, 0.05),
  pin: new THREE.TorusGeometry(0.09, 0.022, 6, 14),
  spark: new THREE.OctahedronGeometry(0.09, 0),
  baseStar: new THREE.ShapeGeometry(star(10, 0.95, 0.62)),
  baseInk: new THREE.ShapeGeometry(star(10, 1.06, 0.7)),
  baseCore: new THREE.ShapeGeometry(star(10, 0.6, 0.4)),
  sparkle: new THREE.ShapeGeometry(star(4, 0.14, 0.04)),
};

function Bullet({ at, rot }: { at: V3; rot: V3 }) {
  return (
    <group position={at} rotation={rot}>
      <P geo={G.casing} color="#ffc93c" />
      <P geo={G.rim} color="#d9962a" at={[0, -0.2, 0]} line={0.05} />
      <P geo={G.tip} color="#ff3b2f" at={[0, 0.33, 0]} />
    </group>
  );
}

function Item({ kind }: { kind: PowerUpKind }) {
  switch (kind) {
    case "tripleShot":
      return (
        <group position={[0, -0.05, 0]}>
          <Bullet at={[-0.26, -0.05, 0]} rot={[0, 0, 0.45]} />
          <Bullet at={[0, 0.06, 0]} rot={[0, 0, 0]} />
          <Bullet at={[0.26, -0.05, 0]} rot={[0, 0, -0.45]} />
        </group>
      );
    case "speedBoost":
      return <P geo={G.bolt} color="#ffe14a" glow={0.35} line={0.1} />;
    case "powerShot":
      return (
        <group rotation={[0, 0, 0.25]}>
          <P geo={G.bigCasing} color="#ffb21e" />
          <P geo={G.bigTip} color="#ff3b2f" at={[0, 0.275, 0]} />
          {[0, 1, 2].map((i) => (
            <group key={i} position={[(i - 1) * 0.13, -0.3, 0]} userData={{ flicker: i + 1, axis: "y" }}>
              <P geo={G.flame} color={i === 1 ? "#ffe14a" : "#ff5a1f"} glow={0.8} line={0} at={[0, -0.25 - (i === 1 ? 0.08 : 0), 0]} rot={[Math.PI, 0, 0]} />
            </group>
          ))}
        </group>
      );
    case "rapidFire":
      return (
        <group rotation={[0, 0, Math.PI * 0.5 + 0.55]} position={[0, -0.15, 0]}>
          <P geo={G.strap} color="#6b4430" line={0.12} />
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i / 5) * Math.PI * 1.05 + 0.05;
            return <Bullet key={i} at={[Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0]} rot={[0, 0, a - Math.PI / 2]} />;
          })}
        </group>
      );
    case "grenade":
      return (
        <group>
          <P geo={G.grenadeBody} color="#4f8a2a" scale={[1, 1.15, 1]} />
          {[-0.12, 0.05, 0.2].map((y, i) => (
            <P key={i} geo={G.grenadeRing} color="#3a6b1e" at={[0, y - 0.04, 0]} rot={[Math.PI / 2, 0, 0]} scale={[1 - Math.abs(y) * 0.9, 1 - Math.abs(y) * 0.9, 1]} line={0} />
          ))}
          <P geo={G.grenadeTop} color="#9aa0aa" at={[0, 0.38, 0]} />
          <P geo={G.lever} color="#9aa0aa" at={[0.14, 0.3, 0]} rot={[0, 0, -0.35]} />
          <P geo={G.pin} color="#ffd34d" at={[-0.15, 0.42, 0]} rot={[0, Math.PI / 2, 0]} line={0.15} />
          <group position={[0, 0.52, 0]} userData={{ flicker: 4, axis: "all" }}>
            <P geo={G.spark} color="#ffe14a" glow={1} line={0} />
          </group>
        </group>
      );
  }
}

export function ComicPowerUp({ kind }: { kind: PowerUpKind }) {
  const theme = THEME[kind];
  const float = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const base = useRef<THREE.Group>(null);
  const sparkles = useRef<THREE.Group>(null);
  const label = useRef<THREE.Group>(null);
  const time = useRef(Math.random() * 10);

  useFrame((_, delta) => {
    time.current += delta;
    const t = time.current;
    if (float.current) float.current.position.y = 0.75 + Math.sin(t * 3) * 0.14;
    // Los objetos planos se balancean de cara a la cámara; los redondos giran entero
    if (spin.current) spin.current.rotation.y = kind === "grenade" || kind === "powerShot" ? t * 1.8 : Math.sin(t * 2.2) * 0.6;
    if (base.current) {
      base.current.rotation.z = t * 0.8;
      const p = 1.25 * (1 + Math.sin(t * 6) * 0.06);
      base.current.scale.set(p, p, p);
    }
    if (sparkles.current) {
      sparkles.current.rotation.y = -t * 2.5;
      sparkles.current.children.forEach((c, i) => {
        const s = 0.6 + Math.abs(Math.sin(t * 5 + i * 2.1)) * 0.9;
        c.scale.set(s, s, s);
      });
    }
    if (label.current) {
      label.current.rotation.z = Math.sin(t * 4) * 0.08;
      const s = 1 + Math.abs(Math.sin(t * 4)) * 0.12;
      label.current.scale.set(s, s, s);
    }
  });

  return (
    <group>
      {/* Estrella de cómic en el suelo */}
      <group ref={base} position={[0, -0.47, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={1.25}>
        <mesh geometry={G.baseInk} position={[0, 0, -0.002]}>
          <meshBasicMaterial color="#140d12" toneMapped={false} />
        </mesh>
        <mesh geometry={G.baseStar}>
          <meshBasicMaterial color={theme.base} toneMapped={false} />
        </mesh>
        <mesh geometry={G.baseCore} position={[0, 0, 0.002]}>
          <meshBasicMaterial color={theme.core} toneMapped={false} />
        </mesh>
      </group>

      {/* Objeto flotando y girando */}
      <group ref={float}>
        <group ref={spin} scale={1.5}>
          <ItemAnimated kind={kind} time={time} />
        </group>
        <group ref={sparkles}>
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2;
            return (
              <Billboard key={i} position={[Math.cos(a) * 0.95, 0.1 + i * 0.25, Math.sin(a) * 0.95]}>
                <mesh geometry={G.sparkle}>
                  <meshBasicMaterial color="#ffffff" toneMapped={false} />
                </mesh>
              </Billboard>
            );
          })}
        </group>
      </group>

      {/* Letrero */}
      <Billboard position={[0, 2.25, 0]}>
        <group ref={label}>
          <Text
            font={scoreFont}
            characters={POWERUP_CHARS}
            fontSize={kind === "tripleShot" || kind === "grenade" ? 0.85 : 0.6}
            color={theme.text}
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.08}
            outlineColor="#140d12"
          >
            {theme.label}
          </Text>
        </group>
      </Billboard>
    </group>
  );
}

// Las llamas y la chispa de la mecha parpadean
function ItemAnimated({ kind, time }: { kind: PowerUpKind; time: React.MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null);
  const flickers = useRef<THREE.Object3D[]>([]);
  useFrame(() => {
    if (!group.current) return;
    if (!flickers.current.length) group.current.traverse((o) => o.userData.flicker && flickers.current.push(o));
    for (const o of flickers.current) {
      const v = 0.75 + Math.abs(Math.sin(time.current * 20 + o.userData.flicker * 2)) * 0.7;
      if (o.userData.axis === "y") o.scale.y = v;
      else o.scale.setScalar(v);
    }
  });
  return (
    <group ref={group}>
      <Item kind={kind} />
    </group>
  );
}

export function PowerUpFontWarmup() {
  return <Text font={scoreFont} characters={POWERUP_CHARS} visible={false}>x</Text>;
}
