import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import * as THREE from "three";
import scoreFont from "@fontsource/inter/files/inter-latin-800-normal.woff?url";
import { toonRamp } from "./comic";
import { sfxClank } from "@/lib/retroSfx";
import { playerFall, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { FALL, HOLES, LID_SHAKE, clearHoles, type Hole } from "./holes";

// Bocas de alcantarilla abiertas y sus tapas: tiembla, sale volando dando vueltas y se queda
// tirada al lado del agujero
const SLOTS = 8;
const disc = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
const rim = new THREE.RingGeometry(1.1, 1.36, 28).rotateX(-Math.PI / 2);
const lidGeo = new THREE.CylinderGeometry(1.12, 1.12, 0.13, 24);
const lidInk = new THREE.CylinderGeometry(1.2, 1.2, 0.17, 24);
const rib = new THREE.BoxGeometry(1.5, 0.05, 0.14);
const rung = new THREE.BoxGeometry(0.5, 0.01, 0.07);
const flat = (color: string) => new THREE.MeshBasicMaterial({ color, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const rimMat = flat("#9a9ca6"), wallMat = flat("#4b4440"), darkMat = flat("#08070b"), rungMat = flat("#8f8a86");
const lidMat = new THREE.MeshToonMaterial({ color: "#7b808c", gradientMap: toonRamp });
const ribMat = new THREE.MeshToonMaterial({ color: "#555a66", gradientMap: toonRamp });
const inkMat = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });

export function Manholes() {
  const groups = useRef<(THREE.Group | null)[]>([]), lids = useRef<(THREE.Group | null)[]>([]), mouths = useRef<(THREE.Group | null)[]>([]);
  const cry = useRef<THREE.Group>(null);
  const level = useArcadeGame((s) => s.level);
  const clanks = useMemo(() => new WeakMap<Hole, number>(), []);
  const menu = useArcadeGame((s) => s.phase === "menu");
  useEffect(() => clearHoles, [level, menu]); // calle nueva o partida nueva: todo tapado

  useFrame((state) => {
    const now = state.clock.elapsedTime, pz = playerWorldPosition.z;
    while (HOLES.length && (HOLES[0].z < pz - 30 || HOLES.length > SLOTS)) HOLES.shift();
    for (let i = 0; i < SLOTS; i++) {
      const g = groups.current[i], l = lids.current[i], m = mouths.current[i], h = HOLES[i];
      if (!g || !l || !m) continue;
      g.visible = !!h;
      if (!h) continue;
      const a = now - h.t0;
      g.position.set(h.x, 0.02, h.z);
      m.scale.setScalar(Math.max(0.001, Math.min(1, a / 0.15)));
      if (a < LID_SHAKE) {
        // Tiembla cada vez más
        const k = Math.max(0, a) / LID_SHAKE;
        l.position.set(Math.sin(a * 60) * 0.07 * k, 0.09 + Math.abs(Math.sin(a * 34)) * 0.22 * k, 0);
        l.rotation.set(Math.sin(a * 41) * 0.16 * k, 0, Math.cos(a * 37) * 0.16 * k);
        l.scale.setScalar(Math.max(0.001, Math.min(1, a / 0.15)));
      } else {
        const u = Math.min(1, (a - LID_SHAKE) / 0.95), b = Math.max(0, a - LID_SHAKE - 0.95);
        const wob = u >= 1 ? Math.max(0, 1 - b / 0.5) : 0;
        l.position.set(h.spin * 2.7 * u, 0.09 + Math.sin(u * Math.PI) * 4.6, 0.4 * u);
        l.rotation.set(u < 1 ? u * Math.PI * 6 : Math.sin(b * 40) * 0.2 * wob, 0, u < 1 ? u * Math.PI * 2 * h.spin : Math.cos(b * 36) * 0.2 * wob);
        l.scale.setScalar(1);
        const c = clanks.get(h) ?? 0;
        if (c === 0 || (c === 1 && u >= 1)) {
          clanks.set(h, c + 1);
          sfxClank();
        }
      }
    }
    if (cry.current) {
      const f = playerFall, k = f.t - FALL.slide;
      cry.current.visible = f.on && k > 0 && f.t < FALL.out - 0.3;
      cry.current.position.set(f.hx, 2.9 + Math.max(0, k) * 0.8, f.hz);
      cry.current.scale.setScalar(Math.min(1, Math.max(0.01, k / 0.15)));
    }
  });

  return (
    <>
      {Array.from({ length: SLOTS }, (_, i) => (
        <group key={i} ref={(el) => (groups.current[i] = el)} visible={false}>
          <group ref={(el) => (mouths.current[i] = el)}>
            <mesh geometry={rim} material={rimMat} position={[0, 0.004, 0]} />
            {/* La pared del fondo, que es la que se ve desde la cámara, con sus escalones */}
            <mesh geometry={disc} material={wallMat} position={[0, 0.008, 0]} scale={1.12} />
            <mesh geometry={disc} material={darkMat} position={[0, 0.012, -0.12]} scale={[1.02, 1, 0.99]} />
            <mesh geometry={rung} material={rungMat} position={[0, 0.016, 0.9]} />
            <mesh geometry={rung} material={rungMat} position={[0, 0.016, 0.7]} scale={[0.9, 1, 0.8]} />
          </group>
          <group ref={(el) => (lids.current[i] = el)} scale={0.001}>
            <mesh geometry={lidGeo} material={lidMat} castShadow />
            <mesh geometry={lidInk} material={inkMat} />
            {[-0.45, 0, 0.45].map((d) => (
              <mesh key={d} geometry={rib} material={ribMat} position={[0, 0.08, d]} />
            ))}
          </group>
        </group>
      ))}
      <group ref={cry} visible={false}>
        <Billboard>
          <Text font={scoreFont} fontSize={0.95} color="#ffdd00" outlineWidth={0.1} outlineColor="#1a0d12" anchorX="center" anchorY="middle">
            ¡AAAH!
          </Text>
        </Billboard>
      </group>
    </>
  );
}
