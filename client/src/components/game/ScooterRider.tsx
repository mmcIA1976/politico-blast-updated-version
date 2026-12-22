import { kinded } from "./surface";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toonRamp } from "./comic";

// Enemigo del patinete eléctrico: patinete con luces y conductor de cómic (casco, gafas,
// sudadera). Se orienta hacia donde se mueve, las ruedas giran y deja líneas de velocidad.
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const toon = (color: string, glow = false) =>
  kinded(new THREE.MeshToonMaterial({ color, gradientMap: toonRamp, emissive: glow ? color : "#000000", emissiveIntensity: glow ? 0.9 : 0 }), "none");

const M = {
  deck: toon("#2b2d3a"),
  grip: toon("#15151c"),
  accent: toon("#19c2ff"),
  metal: toon("#b9bfcc"),
  tyre: toon("#1d1b22"),
  rim: toon("#ffd34d"),
  light: toon("#fff3a6", true),
  tail: toon("#ff3040", true),
  jeans: toon("#3557a8"),
  shoe: toon("#f4f4f4"),
  glove: toon("#222028"),
  helmet: toon("#f2f2f2"),
  stripe: toon("#e8312a"),
  goggles: toon("#2a2f45"),
  lens: toon("#7fe8ff", true),
  scarf: toon("#5b3fa8"),
};

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  sphere: new THREE.SphereGeometry(1, 16, 12),
  helmet: new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
  torso: new THREE.CapsuleGeometry(0.22, 0.28, 4, 12),
};

type V3 = [number, number, number];

function Part({ geo, mat, at, scale, rot, line = 0.06, quat }: { geo: THREE.BufferGeometry; mat: THREE.Material; at: V3; scale: V3; rot?: V3; line?: number; quat?: THREE.Quaternion }) {
  const outline: V3 = [scale[0] + line, scale[1] + line, scale[2] + line];
  return (
    <group position={at} rotation={rot} quaternion={quat}>
      <mesh geometry={geo} material={mat} scale={scale} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={outline} />}
    </group>
  );
}

// Cápsula que va de un punto a otro (para brazos y piernas)
function Limb({ from, to, r, mat }: { from: V3; to: V3; r: number; mat: THREE.Material }) {
  const { mid, quat, geo } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const mid = a.add(b).multiplyScalar(0.5);
    const geo = new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 4, 10);
    return { mid: mid.toArray() as V3, quat, geo };
  }, [from, to, r]);
  return (
    <group position={mid} quaternion={quat}>
      <mesh geometry={geo} material={mat} castShadow />
      <mesh geometry={geo} material={ink} scale={1.14} />
    </group>
  );
}

function Wheel({ z, spin }: { z: number; spin: React.RefObject<THREE.Group> }) {
  return (
    <group position={[0, 0.17, z]}>
      <group ref={spin}>
        <Part geo={G.cyl} mat={M.tyre} at={[0, 0, 0]} rot={[0, 0, Math.PI / 2]} scale={[0.17, 0.11, 0.17]} line={0.05} />
        <Part geo={G.cyl} mat={M.rim} at={[0, 0, 0]} rot={[0, 0, Math.PI / 2]} scale={[0.08, 0.13, 0.08]} line={0} />
        <Part geo={G.box} mat={M.rim} at={[0, 0, 0]} scale={[0.135, 0.3, 0.04]} line={0} />
      </group>
    </group>
  );
}

export function ScooterRider({ hitColor, hit }: { hitColor: string; hit: boolean }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const front = useRef<THREE.Group>(null);
  const back = useRef<THREE.Group>(null);
  const lines = useRef<THREE.Group>(null);
  const hoodie = useMemo(() => toon("#ff7a1a"), []);
  const last = useRef<THREE.Vector3 | null>(null);
  const heading = useRef(Math.PI);
  const speed = useRef(0);

  useEffect(() => {
    hoodie.emissive.set(hit ? hitColor : "#000000");
    hoodie.emissiveIntensity = hit ? 0.7 : 0;
  }, [hit, hitColor, hoodie]);

  useFrame((state, delta) => {
    const g = root.current;
    if (!g || !g.parent) return;
    const dt = Math.min(delta, 0.05);
    const pos = g.parent.getWorldPosition(new THREE.Vector3());
    if (last.current) {
      const dx = pos.x - last.current.x;
      const dz = pos.z - last.current.z;
      const v = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
      if (v < 60) speed.current += (v - speed.current) * Math.min(1, dt * 8);
      if (Math.hypot(dx, dz) > 0.005) {
        const target = Math.atan2(dx, dz);
        let diff = Math.atan2(Math.sin(target - heading.current), Math.cos(target - heading.current));
        const step = diff * Math.min(1, dt * 8);
        heading.current += step;
        // Se tumba hacia dentro de la curva
        const lean = Math.max(-0.5, Math.min(0.5, (-step / Math.max(dt, 1e-3)) * 0.12));
        g.rotation.z += (lean - g.rotation.z) * Math.min(1, dt * 7);
      }
    }
    last.current = pos;
    g.rotation.order = "YXZ";
    g.rotation.y = heading.current;

    const spin = speed.current * dt / 0.17;
    if (front.current) front.current.rotation.x += spin;
    if (back.current) back.current.rotation.x += spin;

    const t = state.clock.elapsedTime;
    if (body.current) {
      body.current.position.y = Math.sin(t * 18) * 0.015 * Math.min(1, speed.current / 6);
      body.current.rotation.x = Math.min(0.25, speed.current * 0.02);
    }
    if (lines.current) {
      const fast = speed.current > 6;
      lines.current.visible = fast;
      if (fast) lines.current.children.forEach((c, i) => (c.scale.z = 0.6 + Math.abs(Math.sin(t * 25 + i * 1.7)) * 1.2));
    }
  });

  return (
    <group ref={root}>
      {/* Patinete */}
      <Part geo={G.box} mat={M.deck} at={[0, 0.22, 0]} scale={[0.42, 0.08, 1.45]} />
      <Part geo={G.box} mat={M.grip} at={[0, 0.265, -0.05]} scale={[0.34, 0.02, 1.1]} line={0} />
      <Part geo={G.box} mat={M.accent} at={[0, 0.2, 0]} scale={[0.44, 0.03, 1.2]} line={0} />
      <Wheel z={0.62} spin={front} />
      <Wheel z={-0.62} spin={back} />
      <Part geo={G.box} mat={M.tail} at={[0, 0.3, -0.74]} scale={[0.24, 0.06, 0.04]} line={0.03} />
      <Part geo={G.cyl} mat={M.metal} at={[0, 0.72, 0.68]} rot={[0.12, 0, 0]} scale={[0.045, 1.0, 0.045]} />
      <Part geo={G.cyl} mat={M.metal} at={[0, 1.22, 0.74]} rot={[0, 0, Math.PI / 2]} scale={[0.035, 0.66, 0.035]} />
      <Part geo={G.box} mat={M.light} at={[0, 1.0, 0.75]} scale={[0.16, 0.1, 0.06]} line={0.03} />

      {/* Conductor */}
      <group ref={body}>
        <Limb from={[-0.11, 0.3, -0.25]} to={[-0.12, 0.9, -0.12]} r={0.1} mat={M.jeans} />
        <Limb from={[0.11, 0.3, 0.12]} to={[0.12, 0.9, -0.08]} r={0.1} mat={M.jeans} />
        <Part geo={G.box} mat={M.shoe} at={[-0.11, 0.3, -0.2]} scale={[0.16, 0.1, 0.3]} line={0.04} />
        <Part geo={G.box} mat={M.shoe} at={[0.11, 0.3, 0.17]} scale={[0.16, 0.1, 0.3]} line={0.04} />
        <Part geo={G.torso} mat={hoodie} at={[0, 1.15, 0.04]} rot={[0.35, 0, 0]} scale={[1, 1, 0.8]} line={0.08} />
        <Part geo={G.sphere} mat={hoodie} at={[0, 1.36, -0.12]} scale={[0.2, 0.12, 0.12]} line={0.04} />
        <Limb from={[-0.24, 1.36, 0.08]} to={[-0.32, 1.22, 0.7]} r={0.075} mat={hoodie} />
        <Limb from={[0.24, 1.36, 0.08]} to={[0.32, 1.22, 0.7]} r={0.075} mat={hoodie} />
        <Part geo={G.sphere} mat={M.glove} at={[-0.32, 1.22, 0.72]} scale={[0.07, 0.07, 0.07]} line={0.03} />
        <Part geo={G.sphere} mat={M.glove} at={[0.32, 1.22, 0.72]} scale={[0.07, 0.07, 0.07]} line={0.03} />
        {/* Cabeza: braga hasta la nariz, casco y gafas de esquí */}
        <Part geo={G.sphere} mat={M.scarf} at={[0, 1.6, 0.2]} scale={[0.19, 0.2, 0.19]} />
        <Part geo={G.helmet} mat={M.helmet} at={[0, 1.66, 0.2]} scale={[0.23, 0.23, 0.24]} />
        <Part geo={G.box} mat={M.stripe} at={[0, 1.86, 0.2]} scale={[0.07, 0.04, 0.46]} line={0} />
        <Part geo={G.box} mat={M.goggles} at={[0, 1.68, 0.36]} scale={[0.34, 0.1, 0.06]} line={0.03} />
        <Part geo={G.box} mat={M.lens} at={[-0.08, 1.68, 0.39]} scale={[0.12, 0.07, 0.02]} line={0} />
        <Part geo={G.box} mat={M.lens} at={[0.08, 1.68, 0.39]} scale={[0.12, 0.07, 0.02]} line={0} />
      </group>

      {/* Líneas de velocidad */}
      <group ref={lines} visible={false}>
        {[-0.35, 0, 0.35].map((x, i) => (
          <mesh key={i} position={[x, 0.7 + i * 0.35, -1.3]}>
            <boxGeometry args={[0.04, 0.04, 0.9]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.8} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
