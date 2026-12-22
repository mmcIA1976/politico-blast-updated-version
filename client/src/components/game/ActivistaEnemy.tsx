import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerDodge, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { ActivistaModel, pepinoGeo, rodajaGeo, type ActivistaRig } from "./Activista";
import { inkMat, mat } from "./toonBuild";
import { vfx } from "./Vfx";

// Las activistas de Madrid como enemigas (el modelo está en Activista.tsx) y sus pepinos rosa.
const SCALE = 1.6;
const variantOf = (id: string) => ((parseInt(id.replace(/\D/g, ""), 10) || 0) % 3) as 0 | 1 | 2;

export function ActivistaEnemy({ id }: { id: string }) {
  const v = variantOf(id);
  const rig = useRef<ActivistaRig>(null);
  const turn = useRef<THREE.Group>(null);
  const S = useMemo(() => ({ hp: NaN, hit: 0 }), []);
  useFrame((state, delta) => {
    const e = useArcadeGame.getState().enemies.find((q) => q.id === id);
    if (!e || !rig.current || !turn.current) return;
    const dt = Math.min(delta, 0.05), now = state.clock.elapsedTime;
    if (e.health < S.hp) S.hit = 1;
    S.hp = e.health;
    S.hit = Math.max(0, S.hit - dt / 0.35);
    const near = e.position.z > playerWorldPosition.z - 3;
    const wind = !e.dying && near && e.shootTimer < 0.95 ? Math.min(1, 1 - e.shootTimer / 0.95) : 0;
    const since = e.lastShotTime !== undefined ? now - e.lastShotTime : 9;
    const thrown = !e.dying && since < 0.42 ? 1 - since / 0.42 : 0;
    const q = e.dying ? Math.min(1, (e.dyingProgress || 0) * 2.1) : 0;
    // Mira hacia el jugador, sin girarse del todo
    const want = Math.max(-0.7, Math.min(0.7, Math.atan2(-(playerWorldPosition.x - e.position.x), -(playerWorldPosition.z - e.position.z))));
    if (!e.dying) turn.current.rotation.y += (Math.PI + want - turn.current.rotation.y) * Math.min(1, dt * 5);
    // Al final de la caída se encoge y desaparece
    const out = e.dying ? 1 - Math.max(0, ((e.dyingProgress || 0) - 0.82) / 0.18) : 1;
    turn.current.scale.setScalar(Math.max(0.001, out));
    rig.current.pose({ t: now, x: -e.position.x, z: -e.position.z, wind, thrown, hit: S.hit * S.hit * (1 - q), fall: q * q * (3 - 2 * q) }, dt);
  });
  return (
    <group position={[0, -0.5, 0]}>
      <group ref={turn} rotation={[0, Math.PI, 0]}>
        <ActivistaModel ref={rig} v={v} scale={SCALE} />
      </group>
    </group>
  );
}

// ---- Pepinos en vuelo ----
type Pepino = { on: boolean; x0: number; z0: number; x1: number; z1: number; h: number; T: number; t: number; spin: number };
const PEPINOS: Pepino[] = Array.from({ length: 8 }, () => ({ on: false, x0: 0, z0: 0, x1: 0, z1: 0, h: 2, T: 1, t: 0, spin: 0 }));
const HAND_Y = 2.5, GROUND = 0.16;
export function throwPepino(x: number, z: number, tx: number, tz: number) {
  const p = PEPINOS.find((q) => !q.on);
  if (!p) return;
  const d = Math.hypot(tx - x, tz - z);
  Object.assign(p, { on: true, x0: x, z0: z - 0.7, x1: tx, z1: tz, h: 1.5 + d * 0.1, T: Math.max(0.8, Math.min(1.5, d / 12.5)), t: 0, spin: Math.random() * 6 });
}
// Rodajas que saltan al romperse
type Slice = { life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number };
const SLICES = 32;
const ringGeo = new THREE.RingGeometry(0.82, 1, 36).rotateX(-Math.PI / 2);
const discGeo = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);

export function PepinoLayer() {
  const level = useArcadeGame((s) => s.level);
  const { playPlayerDamage } = useAudio();
  const lastHit = useRef(-9);
  const slices = useMemo<Slice[]>(() => Array.from({ length: SLICES }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0 })), []);
  const M = useMemo(() => {
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
      const im = new THREE.InstancedMesh(g, m, n);
      im.frustumCulled = false;
      im.visible = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      return im;
    };
    const pair = (g: { solid: THREE.BufferGeometry; ink: THREE.BufferGeometry }, n: number) => {
      const solid = inst(g.solid, mat, n), ink = inst(g.ink, inkMat, n);
      ink.instanceMatrix = solid.instanceMatrix;
      solid.castShadow = true;
      return { solid, ink };
    };
    const flat = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    return { pep: pair(pepinoGeo(), PEPINOS.length), cut: pair(rodajaGeo(), SLICES), ring: inst(ringGeo, flat("#ff2f9a", 0.85), PEPINOS.length), shade: inst(discGeo, flat("#3a0a28", 0.38), PEPINOS.length), dummy: new THREE.Object3D() };
  }, []);
  useEffect(() => {
    PEPINOS.forEach((p) => (p.on = false));
    slices.forEach((s) => (s.life = 0));
  }, [level, slices]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05), now = state.clock.elapsedTime;
    const st = useArcadeGame.getState();
    const d = M.dummy;
    let any = false;
    const burst = (x: number, y: number, z: number) => {
      let n = 0;
      for (const s of slices) {
        if (s.life > 0 || n >= 6) continue;
        const a = n * 1.05 + Math.random();
        Object.assign(s, { life: 0.9, x, y, z, vx: Math.cos(a) * (1.5 + Math.random() * 1.6), vz: Math.sin(a) * (1.5 + Math.random() * 1.6), vy: 3 + Math.random() * 2, r: Math.random() * 6 });
        n++;
      }
    };
    PEPINOS.forEach((p, i) => {
      if (p.on) {
        p.t += dt;
        const k = Math.min(1, p.t / p.T);
        const x = p.x0 + (p.x1 - p.x0) * k, z = p.z0 + (p.z1 - p.z0) * k;
        const y = HAND_Y + (GROUND - HAND_Y) * k + 4 * p.h * k * (1 - k);
        const near = Math.hypot(playerWorldPosition.x - x, playerWorldPosition.z - z);
        const hits = st.phase === "playing" && !playerDodge.active && now - lastHit.current > 0.6 && near < 0.85 && y < 2.1;
        if (hits) {
          lastHit.current = now;
          playPlayerDamage();
          vfx("hitPlayer", playerWorldPosition.x, 1, playerWorldPosition.z);
          if (!st.consumeArmorCharge()) st.loseLife();
        }
        if (hits || k >= 1) {
          p.on = false;
          vfx("hitEnemy", x, y + 0.2, z, 0, -1, 0.8);
          burst(x, y + 0.15, z);
        } else {
          any = true;
          d.position.set(x, y, z);
          d.rotation.set(0, Math.atan2(p.x1 - p.x0, p.z1 - p.z0), 0);
          d.rotateX(p.spin + p.t * 13); // voltea hacia delante
          d.scale.setScalar(2.3);
          d.updateMatrix();
          M.pep.solid.setMatrixAt(i, d.matrix);
          d.rotation.set(0, 0, 0);
          // Aro donde va a caer, que se cierra, y su sombra
          d.position.set(p.x1, 0.05, p.z1);
          d.scale.setScalar(1.55 - k * 0.8);
          d.updateMatrix();
          M.ring.setMatrixAt(i, d.matrix);
          d.position.set(x, 0.045, z);
          d.scale.set(0.3 + k * 0.25, 1, 0.3 + k * 0.25);
          d.updateMatrix();
          M.shade.setMatrixAt(i, d.matrix);
          return;
        }
      }
      d.scale.setScalar(0);
      d.updateMatrix();
      for (const m of [M.pep.solid, M.ring, M.shade]) m.setMatrixAt(i, d.matrix);
    });
    M.pep.solid.visible = M.pep.ink.visible = M.ring.visible = M.shade.visible = any;
    for (const m of [M.pep.solid, M.ring, M.shade]) m.instanceMatrix.needsUpdate = true;

    let cut = false;
    slices.forEach((s, i) => {
      if (s.life > 0) {
        cut = true;
        s.life -= dt;
        s.vy -= 14 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        if (s.y < 0.07) (s.y = 0.07), (s.vy = Math.abs(s.vy) * 0.35), (s.vx *= 0.6), (s.vz *= 0.6);
        s.r += dt * 9 * Math.min(1, Math.hypot(s.vx, s.vz));
      }
      d.position.set(s.x, s.y, s.z);
      d.rotation.set(s.r, i, 0);
      d.scale.setScalar(s.life > 0 ? 1.9 * Math.min(1, s.life / 0.2) : 0);
      d.updateMatrix();
      M.cut.solid.setMatrixAt(i, d.matrix);
    });
    d.rotation.set(0, 0, 0);
    M.cut.solid.visible = M.cut.ink.visible = cut;
    M.cut.solid.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      {[M.pep.solid, M.pep.ink, M.cut.solid, M.cut.ink, M.shade, M.ring].map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  );
}
