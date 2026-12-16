import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import scoreFont from "@fontsource/inter/files/inter-latin-800-normal.woff?url";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { Part, PersonFigure, newRig, type Person } from "./CityLife";

// Militantes de Podemos (sátira política del nivel 2): grupos de dos o tres junto a los
// monumentos de Madrid. Pelo morado, camiseta morada con "PODEMOS", vaqueros; una con
// megáfono, otra con pancarta y otra con el puño en alto. Corean, y al atacar echan el brazo
// atrás por encima de la cabeza y lanzan.
const PURPLE = "#6b2a8f";
const HAIRS = ["#9b4dca", "#b05be0", "#7d3bb0"];
const SKINS = ["#f1c7a3", "#e0a77a", "#c68b5e"];
const G = {
  hairLong: new THREE.CapsuleGeometry(0.13, 0.26, 4, 10),
  bun: new THREE.SphereGeometry(0.09, 10, 8),
  cone: new THREE.ConeGeometry(1, 1, 14, 1, true),
  ring: new THREE.CylinderGeometry(1, 1, 1, 18),
  stick: new THREE.CylinderGeometry(0.02, 0.02, 1, 6),
  board: new THREE.BoxGeometry(1, 1, 1),
};

export type MilitanteVariant = 0 | 1 | 2;
export const militanteVariant = (id: string): MilitanteVariant => (id.charCodeAt(id.length - 1) % 3) as MilitanteVariant;

export function MilitanteEnemy({ id, health, maxHealth }: { id: string; health: number; maxHealth: number }) {
  const v = militanteVariant(id);
  const rig = useMemo(() => newRig(), []);
  const disc = useRef<THREE.Group>(null);
  const p = useMemo<Person>(
    () => ({
      kind: "vendor", x: 0, z: 0, baseX: 0, dir: 1, speed: 1, jacket: PURPLE, skin: SKINS[v], trousers: "#2d3e5c",
      hat: false, hair: HAIRS[v], umbrella: "#fff", phase: v * 1.3, state: "pause", t: 0, cheered: false, blend: 0,
    }),
    [v],
  );
  void health;
  void maxHealth;

  useFrame((s) => {
    const t = s.clock.elapsedTime + v * 0.7;
    const e = useArcadeGame.getState().enemies.find((x) => x.id === id);
    if (!rig.root || !e) return;
    const now = s.clock.getElapsedTime();
    const wind = !e.dying && e.shootTimer < 0.6 ? 1 - e.shootTimer / 0.6 : 0;
    const since = e.lastShotTime !== undefined ? now - e.lastShotTime : 9;
    const thrown = since < 0.35 ? 1 - since / 0.35 : 0;
    const beat = Math.sin(t * 5.5);
    // Corean: rebotan al ritmo y mueven la cabeza
    rig.root.position.y = Math.max(0, beat) * 0.05;
    rig.thighL!.rotation.x = rig.thighR!.rotation.x = 0;
    rig.shinL!.rotation.x = rig.shinR!.rotation.x = Math.max(0, -beat) * 0.15;
    rig.hips!.rotation.y = 0;
    rig.torso!.rotation.x = -wind * 0.25 + thrown * 0.35;
    rig.torso!.rotation.y = wind * 0.4 - thrown * 0.3;
    rig.head!.rotation.x = -0.1 + beat * 0.08;
    rig.head!.rotation.z = Math.sin(t * 2.75) * 0.08;
    // Brazo derecho: el que lanza (atrás por encima de la cabeza → adelante)
    const chant = v === 2 ? -2.6 + Math.max(0, beat) * 0.5 : v === 1 ? -0.5 : -0.3 + Math.max(0, beat) * 0.2;
    rig.armR!.rotation.x = THREE.MathUtils.lerp(chant, -2.9, wind) + thrown * 2.2;
    rig.foreR!.rotation.x = THREE.MathUtils.lerp(v === 2 ? -0.2 : -0.5, -1.4, wind) + thrown * 1.2;
    rig.armR!.rotation.z = 0.08;
    if (disc.current) disc.current.visible = wind > 0.05;
    // Brazo izquierdo: megáfono a la boca, pancarta en alto o puño
    if (v === 0) {
      rig.armL!.rotation.x = -1.35;
      rig.armL!.rotation.z = 0.55;
      rig.foreL!.rotation.x = -1.5;
    } else if (v === 1) {
      rig.armL!.rotation.x = -2.5 + beat * 0.1;
      rig.armL!.rotation.z = -0.15;
      rig.foreL!.rotation.x = -0.3;
    } else {
      rig.armL!.rotation.x = -0.2;
      rig.armL!.rotation.z = -0.12;
      rig.foreL!.rotation.x = -0.4;
    }
  });

  const hair = (
    <>
      {v === 0 && (
        // Megáfono delante de la boca, la boca ancha hacia delante
        <group position={[0, 0.06, 0.34]} rotation={[-Math.PI / 2, 0, 0]}>
          <Part geo={G.cone} color="#f2f2f2" at={[0, 0, 0]} scale={[0.13, 0.32, 0.13]} line={1.08} />
          <Part geo={G.ring} color="#e8392f" at={[0, -0.16, 0]} scale={[0.135, 0.03, 0.135]} line={0} />
        </group>
      )}
      <Part geo={G.hairLong} color={p.hair} at={[0, 0.02, -0.1]} scale={[1.12, 1, 0.7]} line={1.06} />
      {v === 2 && <Part geo={G.bun} color={p.hair} at={[0, 0.33, -0.08]} line={1.08} />}
    </>
  );
  const shirt = (
    <group position={[0, 0.34, 0.215]}>
      <Text font={scoreFont} fontSize={0.075} color="#ffffff" anchorX="center" anchorY="middle" outlineWidth={0.006} outlineColor="#2a0f3a" letterSpacing={0.02}>
        PODEMOS
      </Text>
      <mesh position={[0, -0.13, -0.01]}>
        <torusGeometry args={[0.05, 0.013, 6, 20]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
  const handL =
    v === 0 ? null : v === 1 ? (
      // Pancarta (compensa el giro del brazo alzado para quedar derecha)
      <group rotation={[2.8, 0, 0]}>
        <Part geo={G.stick} color="#8f6538" at={[0, 0.45, 0]} scale={[1, 1.1, 1]} line={1.2} />
        <Part geo={G.board} color="#f6efe0" at={[0, 0.95, 0.02]} scale={[0.85, 0.42, 0.03]} line={1.04} />
        <Text font={scoreFont} position={[0, 0.98, 0.04]} fontSize={0.1} color={PURPLE} anchorX="center" anchorY="middle">
          ¡SÍ SE PUEDE!
        </Text>
        <Text font={scoreFont} position={[0, 0.98, 0.0]} rotation={[0, Math.PI, 0]} fontSize={0.1} color={PURPLE} anchorX="center" anchorY="middle">
          ¡SÍ SE PUEDE!
        </Text>
      </group>
    ) : null;

  return (
    <group rotation={[0, Math.PI, 0]} scale={v === 2 ? [1.85, 1.58, 1.78] : [1.6, 1.6, 1.6]}>
      <PersonFigure
        p={p}
        rig={rig}
        extra={{
          torso: shirt,
          head: hair,
          handL,
          handR: (
            // El círculo morado que va a lanzar
            <group ref={disc} visible={false} position={[0, -0.04, 0.05]}>
              <mesh>
                <torusGeometry args={[0.1, 0.035, 8, 20]} />
                <meshToonMaterial color="#9b4dca" emissive="#5a1f80" emissiveIntensity={0.4} />
              </mesh>
            </group>
          ),
        }}
      />
    </group>
  );
}
