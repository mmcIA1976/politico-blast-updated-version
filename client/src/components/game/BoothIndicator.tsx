import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";

// Durante los primeros segundos tras aparecer una caseta: flecha roja rebotando encima,
// anillo en el suelo y otra flecha a los pies del soldado que apunta hacia ella.
const SHOW_FOR = 6;
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const red = new THREE.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false, transparent: true });
const ringMat = new THREE.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide });

const ringGeo = new THREE.RingGeometry(0.85, 1, 40);
// Flecha gruesa que apunta hacia -y (para colgar sobre la caseta)
const downArrow = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.35, 1.4);
  s.lineTo(0.35, 1.4);
  s.lineTo(0.35, 0.6);
  s.lineTo(0.8, 0.6);
  s.lineTo(0, -0.3);
  s.lineTo(-0.8, 0.6);
  s.lineTo(-0.35, 0.6);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }).translate(0, 0, -0.15);
})();
// Flecha plana que apunta hacia +z (sobre el suelo, junto al soldado)
const groundArrow = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0);
  s.lineTo(0.3, 0);
  s.lineTo(0.3, 1.1);
  s.lineTo(0.75, 1.1);
  s.lineTo(0, 2.0);
  s.lineTo(-0.75, 1.1);
  s.lineTo(-0.3, 1.1);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }).rotateX(Math.PI / 2).rotateY(Math.PI);
})();

export function BoothIndicator() {
  // Selector que devuelve el propio objeto (no un array nuevo) para no forzar renders
  const booth = useArcadeGame((s) => s.enemies.find((e) => e.type === "booth" && !e.dying));
  const over = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const compass = useRef<THREE.Group>(null);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const age = booth ? t - booth.spawnTime : 99;
    const on = !!booth && age < SHOW_FOR;
    const fade = on ? Math.min(1, (SHOW_FOR - age) / 1) : 0;
    red.opacity = fade;
    ringMat.opacity = fade * 0.7;
    if (over.current) {
      over.current.visible = on;
      if (on && booth) {
        over.current.position.set(booth.position.x, 5.3 + Math.abs(Math.sin(t * 5)) * 0.7, booth.position.z);
        over.current.rotation.y = t * 1.5;
      }
    }
    if (ring.current) {
      ring.current.visible = on;
      if (on && booth) {
        const k = (t * 1.2) % 1;
        ring.current.position.set(booth.position.x, 0.08, booth.position.z);
        ring.current.scale.setScalar(1.5 + k * 2.5);
      }
    }
    if (compass.current) {
      compass.current.visible = on;
      if (on && booth) {
        tmp.set(booth.position.x - playerWorldPosition.x, 0, booth.position.z - playerWorldPosition.z);
        const yaw = Math.atan2(tmp.x, tmp.z);
        compass.current.position.set(playerWorldPosition.x + Math.sin(yaw) * 1.8, 0.12, playerWorldPosition.z + Math.cos(yaw) * 1.8);
        compass.current.rotation.y = yaw;
        compass.current.scale.setScalar(1.7 + Math.sin(t * 8) * 0.12);
      }
    }
  });

  return (
    <>
      <group ref={over} visible={false}>
        <mesh geometry={downArrow} material={red} />
        <mesh geometry={downArrow} material={ink} scale={1.12} />
      </group>
      <mesh ref={ring} geometry={ringGeo} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} visible={false} />
      <group ref={compass} visible={false}>
        <mesh geometry={groundArrow} material={red} />
        <mesh geometry={groundArrow} material={ink} scale={[1.15, 1.5, 1.1]} position={[0, -0.02, 0]} />
      </group>
    </>
  );
}
