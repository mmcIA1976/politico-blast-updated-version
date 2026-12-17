import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerDodge, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { sfxGrenade } from "@/lib/retroSfx";
import { vfx } from "./Vfx";
import { Part, PersonFigure, newRig, poseRig, type Person } from "./CityLife";

// Valencia: punkis que lanzan petardos (barrenos) en honor a las Fallas. Caminan por los
// laterales del paseo y, al tenerte cerca, encienden la mecha y lanzan el barreno en
// parábola hacia donde estás; cae, chisporrotea la mecha un momento y revienta. Si te pilla
// dentro de la onda, te quita vida (la voltereta lateral te libra).

// ---- Barrenos en vuelo / en el suelo (cola compartida con GameManager) ----
export type Barreno = { on: boolean; x0: number; z0: number; x1: number; z1: number; t: number; fly: number; fuse: number; boom: number; spin: number };
export const BARRENOS: Barreno[] = Array.from({ length: 10 }, () => ({ on: false, x0: 0, z0: 0, x1: 0, z1: 0, t: 0, fly: 1, fuse: 0, boom: 0, spin: 0 }));
const FUSE = 0.65; // lo que tarda en reventar una vez en el suelo
const RADIUS = 1.9; // onda de la explosión
export function throwBarreno(x: number, z: number, tx: number, tz: number) {
  const b = BARRENOS.find((q) => !q.on);
  if (!b) return;
  const d = Math.hypot(tx - x, tz - z);
  Object.assign(b, { on: true, x0: x, z0: z, x1: tx, z1: tz, t: 0, fly: 0.75 + d * 0.025, fuse: FUSE, boom: 0, spin: Math.random() * 6 });
}

const G = {
  stick: new THREE.CylinderGeometry(0.09, 0.09, 0.5, 10),
  band: new THREE.CylinderGeometry(0.095, 0.095, 0.12, 10),
  fuse: new THREE.CylinderGeometry(0.015, 0.015, 0.22, 4),
  spark: new THREE.SphereGeometry(0.08, 8, 6),
  ring: new THREE.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2),
  mohawk: new THREE.BoxGeometry(0.05, 0.16, 0.3),
  spike: new THREE.ConeGeometry(0.03, 0.08, 4),
};
const sparkMat = new THREE.MeshBasicMaterial({ color: "#ffe07a", toneMapped: false });
const warnMat = new THREE.MeshBasicMaterial({ color: "#ff3b30", transparent: true, opacity: 0.55, depthWrite: false });

function BarrenoMesh() {
  return (
    <group>
      <Part geo={G.stick} color="#e8392f" at={[0, 0, 0]} line={1.12} />
      <Part geo={G.band} color="#ffd34d" at={[0, 0.12, 0]} line={0} />
      <Part geo={G.band} color="#ffd34d" at={[0, -0.12, 0]} line={0} />
      <Part geo={G.fuse} color="#3a2a20" at={[0, 0.34, 0]} line={0} />
    </group>
  );
}

export function BarrenoLayer() {
  const groups = useRef<(THREE.Group | null)[]>([]);
  const sparks = useRef<(THREE.Mesh | null)[]>([]);
  const warns = useRef<(THREE.Mesh | null)[]>([]);
  const lastHit = useRef(-9);
  const { playPlayerDamage } = useAudio();
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const st = useArcadeGame.getState();
    BARRENOS.forEach((b, i) => {
      const g = groups.current[i];
      const sp = sparks.current[i];
      const w = warns.current[i];
      if (!b.on) {
        if (g) g.visible = false;
        if (w) w.visible = false;
        return;
      }
      let x: number, y: number, z: number;
      if (b.t < b.fly) {
        b.t += dt;
        const u = Math.min(1, b.t / b.fly);
        x = b.x0 + (b.x1 - b.x0) * u;
        z = b.z0 + (b.z1 - b.z0) * u;
        y = 1.6 + u * -1.45 + Math.sin(u * Math.PI) * 3.2;
        b.spin += dt * 12;
      } else {
        // En el suelo: la mecha chisporrotea y la marca roja avisa de la onda
        x = b.x1;
        z = b.z1;
        y = 0.12;
        b.fuse -= dt;
        if (b.fuse <= 0) {
          vfx("explosion", x, 0.5, z, 0, 1, 0.9);
          sfxGrenade();
          const dx = playerWorldPosition.x - x;
          const dz = playerWorldPosition.z - z;
          if (st.phase === "playing" && !playerDodge.active && Math.hypot(dx, dz) < RADIUS && t - lastHit.current > 0.8) {
            lastHit.current = t;
            playPlayerDamage();
            vfx("hitPlayer", playerWorldPosition.x, 1, playerWorldPosition.z);
            if (!st.consumeArmorCharge()) st.loseLife();
          }
          b.on = false;
          if (g) g.visible = false;
          if (w) w.visible = false;
          return;
        }
      }
      if (g) {
        g.visible = true;
        g.position.set(x, y, z);
        g.rotation.set(b.t < b.fly ? b.spin : Math.PI / 2, b.spin * 0.3, 0);
      }
      if (sp) sp.scale.setScalar(0.7 + Math.sin(t * 40 + i) * 0.35);
      if (w) {
        w.visible = true;
        w.position.set(b.x1, 0.03, b.z1);
        const k = b.t < b.fly ? Math.min(1, b.t / b.fly) : 1;
        w.scale.setScalar(RADIUS * (0.4 + 0.6 * k));
        (w.material as THREE.MeshBasicMaterial).opacity = b.t < b.fly ? 0.25 : 0.4 + Math.sin(t * 25) * 0.25;
      }
    });
  });
  return (
    <>
      {BARRENOS.map((_, i) => (
        <group key={i}>
          <group ref={(el) => (groups.current[i] = el)} visible={false}>
            <BarrenoMesh />
            <mesh ref={(el) => (sparks.current[i] = el)} geometry={G.spark} material={sparkMat} position={[0, 0.47, 0]} />
          </group>
          <mesh ref={(el) => (warns.current[i] = el)} geometry={G.ring} material={warnMat} visible={false} />
        </group>
      ))}
    </>
  );
}

// ---- El punki ----
const HAIR = ["#ff2d9a", "#39e05a", "#2fb8ff", "#ff8a1a"];
const JACK = ["#1e1b22", "#2a2630", "#3a1d1d"];
export function PetarderoEnemy({ id }: { id: string }) {
  const v = id.charCodeAt(id.length - 1) % 4;
  const rig = useMemo(() => newRig(), []);
  const barreno = useRef<THREE.Group>(null);
  const p = useMemo<Person>(
    () => ({
      kind: "vendor", x: 0, z: 0, baseX: 0, dir: 1, speed: 1.3, jacket: JACK[v % 3], skin: ["#f1c7a3", "#e0a77a", "#c68b5e", "#8d5a3b"][v], trousers: v % 2 ? "#2d3e5c" : "#1e1b22",
      hat: false, hair: "#1e1b22", umbrella: "#fff", phase: v * 1.7, state: "walk", t: 99, cheered: false, blend: 1,
    }),
    [v],
  );
  useFrame((s) => {
    const e = useArcadeGame.getState().enemies.find((q) => q.id === id);
    if (!e || !rig.root) return;
    const now = s.clock.getElapsedTime();
    const wind = e.shootTimer < 0.7 ? 1 - e.shootTimer / 0.7 : 0;
    const since = e.lastShotTime !== undefined ? now - e.lastShotTime : 9;
    const thrown = since < 0.3 ? 1 - since / 0.3 : 0;
    p.state = wind > 0 || thrown > 0 ? "pause" : "walk";
    p.blend = p.state === "walk" ? 1 : 0;
    poseRig(rig, p, now);
    // Enciende el barreno con el mechero (mano izquierda) y lo lanza por encima del hombro
    if (wind > 0 || thrown > 0) {
      rig.armR!.rotation.x = THREE.MathUtils.lerp(-0.4, -2.8, wind) + thrown * 2.4;
      rig.foreR!.rotation.x = THREE.MathUtils.lerp(-0.6, -1.2, wind) + thrown;
      rig.armL!.rotation.x = -1.2 * wind;
      rig.foreL!.rotation.x = -1.3 * wind;
      rig.torso!.rotation.y = 0.35 * wind - 0.3 * thrown;
    }
    if (barreno.current) barreno.current.visible = wind > 0.05;
  });
  return (
    <group scale={1.35}>
      <PersonFigure
        p={p}
        rig={rig}
        extra={{
          // Cresta de colores, chupa con tachuelas
          head: (
            <>
              {[-0.1, 0, 0.1].map((z, k) => (
                <Part key={k} geo={G.mohawk} color={HAIR[v]} at={[0, 0.3 + (k === 1 ? 0.04 : 0), z]} scale={[1, 1 + (k === 1 ? 0.3 : 0), 0.4]} line={1.1} />
              ))}
            </>
          ),
          torso: (
            <>
              {[-0.12, 0.12].map((x) => (
                <Part key={x} geo={G.spike} color="#d6d9e2" at={[x, 0.52, 0.2]} rot={[Math.PI / 2, 0, 0]} line={0} />
              ))}
              {[-0.2, 0.2].map((x) => (
                <Part key={"s" + x} geo={G.spike} color="#d6d9e2" at={[x, 0.48, 0]} line={0} />
              ))}
            </>
          ),
          handR: (
            <group ref={barreno} visible={false} position={[0, -0.05, 0.05]} scale={0.8}>
              <BarrenoMesh />
              <mesh geometry={G.spark} material={sparkMat} position={[0, 0.47, 0]} />
            </group>
          ),
        }}
      />
    </group>
  );
}
