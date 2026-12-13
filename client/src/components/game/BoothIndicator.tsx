import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";

// Cuando la caseta entra en tu campo de visión: unos segundos de flecha roja rebotando encima,
// y anillo rojo en el suelo a su alrededor.
const SHOW_FOR = 6;
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const red = new THREE.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false, transparent: true });
const ringMat = new THREE.MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide });

const ringGeo = new THREE.RingGeometry(0.85, 1, 40);
// Flecha gruesa que apunta hacia -y (para colgar sobre la caseta)
export const downArrow = (() => {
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
export function BoothIndicator() {
  // Selector que devuelve el propio objeto (no un array nuevo) para no forzar renders
  const booth = useArcadeGame((s) => s.enemies.find((e) => e.type === "booth" && !e.dying));
  const over = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  // La flecha sale unos segundos cuando la caseta entra en tu campo de visión
  const seenAt = useRef<{ id: string; t: number } | null>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (booth && seenAt.current?.id !== booth.id && booth.position.z - playerWorldPosition.z < 32 && booth.position.z > playerWorldPosition.z - 4) {
      seenAt.current = { id: booth.id, t };
    }
    const age = booth && seenAt.current?.id === booth.id ? t - seenAt.current.t : 99;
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
  });

  return (
    <>
      <group ref={over} visible={false}>
        <mesh geometry={downArrow} material={red} />
        <mesh geometry={downArrow} material={ink} scale={1.12} />
      </group>
      <mesh ref={ring} geometry={ringGeo} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} visible={false} />
    </>
  );
}
