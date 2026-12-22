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
// Van como un disparo: rectos, dando vueltas y a la altura del cuerpo, hacia donde estabas. Si dan a
// alguien o a algo se rompen en rodajas; si fallan, siguen y se pierden.
type Pepino = { on: boolean; x: number; z: number; dx: number; dz: number; t: number };
const PEPINOS: Pepino[] = Array.from({ length: 10 }, () => ({ on: false, x: 0, z: 0, dx: 0, dz: -1, t: 0 }));
const SPEED = 15, HIT = 0.75;
export function throwPepino(x: number, z: number, tx: number, tz: number) {
  const p = PEPINOS.find((q) => !q.on);
  if (!p) return;
  const d = Math.hypot(tx - x, tz - z) || 1;
  const dx = (tx - x) / d, dz = (tz - z) / d;
  Object.assign(p, { on: true, x: x + dx * 0.8, z: z + dz * 0.8, dx, dz, t: 0 });
}
// Rodajas que saltan al romperse
type Slice = { life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number };
const SLICES = 32;
// Estela rosa que se desvanece hacia atrás (la pieza va de z = 0 a z = -1)
const trailGeo = (() => {
  const g = new THREE.PlaneGeometry(1, 1, 6, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
  const p = g.attributes.position, c = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) c.set([1, 0.16, 0.6, Math.pow(1 + p.getZ(i), 1.6) * Math.max(0, 1 - Math.abs(p.getX(i)) * 2) * 0.75], i * 4);
  g.setAttribute("color", new THREE.BufferAttribute(c, 4));
  return g;
})();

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
    const trail = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    return { pep: pair(pepinoGeo(), PEPINOS.length), cut: pair(rodajaGeo(), SLICES), trail: inst(trailGeo, trail, PEPINOS.length), dummy: new THREE.Object3D() };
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
    // Las rodajas salen despedidas hacia donde iba el pepino
    const burst = (x: number, y: number, z: number, dx: number, dz: number) => {
      let n = 0;
      for (const s of slices) {
        if (s.life > 0 || n >= 6) continue;
        const a = n * 1.05 + Math.random();
        Object.assign(s, { life: 0.9, x, y, z, vx: dx * 2 + Math.cos(a) * (1.4 + Math.random() * 1.4), vz: dz * 2 + Math.sin(a) * (1.4 + Math.random() * 1.4), vy: 2 + Math.random() * 2.5, r: Math.random() * 6 });
        n++;
      }
    };
    PEPINOS.forEach((p, i) => {
      if (p.on) {
        const px = p.x, pz = p.z;
        p.t += dt;
        p.x += p.dx * SPEED * dt;
        p.z += p.dz * SPEED * dt;
        // Sale de la mano, en alto, y baja enseguida a la altura del cuerpo
        const y = 1.1 + Math.max(0, 1 - p.t * 4) ** 2 * 1.1;
        // Distancia del jugador al tramo recorrido en este fotograma
        const sx = p.x - px, sz = p.z - pz, L2 = sx * sx + sz * sz || 1;
        const k = Math.max(0, Math.min(1, ((playerWorldPosition.x - px) * sx + (playerWorldPosition.z - pz) * sz) / L2));
        const near = Math.hypot(playerWorldPosition.x - (px + sx * k), playerWorldPosition.z - (pz + sz * k));
        const hits = st.phase === "playing" && !playerDodge.active && now - lastHit.current > 0.6 && near < HIT;
        if (hits) {
          lastHit.current = now;
          playPlayerDamage();
          vfx("hitPlayer", playerWorldPosition.x, 1, playerWorldPosition.z);
          if (!st.consumeArmorCharge()) st.loseLife();
        }
        // Farolas, bancos, casetas...
        const crash = !hits && p.t > 0.12 && st.obstacles.some((o) => o.size.y > 0.6 && Math.abs(p.x - o.position.x) < o.size.x / 2 + 0.2 && Math.abs(p.z - o.position.z) < o.size.z / 2 + 0.2);
        if (hits || crash) {
          p.on = false;
          vfx("hitEnemy", p.x, y, p.z, p.dx, p.dz, 1);
          burst(p.x, y, p.z, crash ? -p.dx * 0.6 : p.dx, crash ? -p.dz * 0.6 : p.dz);
        } else if (p.t > 4 || p.z < playerWorldPosition.z - 14 || Math.abs(p.x) > 40) p.on = false;
        else {
          any = true;
          const yaw = Math.atan2(p.dx, p.dz);
          d.position.set(p.x, y, p.z);
          // Volteando punta sobre cola, como un cuchillo lanzado (unas tres vueltas por segundo).
          // El plano de giro va algo ladeado para que las vueltas se lean desde la cámara alta
          d.rotation.set(0, yaw, 0);
          d.rotateZ(0.95);
          d.rotateX(p.t * 19 - 0.6);
          d.scale.setScalar(2.2);
          d.updateMatrix();
          M.pep.solid.setMatrixAt(i, d.matrix);
          d.rotation.set(0, yaw, 0);
          d.scale.set(0.42, 1, Math.min(1.5, p.t * SPEED));
          d.updateMatrix();
          M.trail.setMatrixAt(i, d.matrix);
          return;
        }
      }
      d.scale.setScalar(0);
      d.updateMatrix();
      M.pep.solid.setMatrixAt(i, d.matrix);
      M.trail.setMatrixAt(i, d.matrix);
    });
    M.pep.solid.visible = M.pep.ink.visible = M.trail.visible = any;
    M.pep.solid.instanceMatrix.needsUpdate = M.trail.instanceMatrix.needsUpdate = true;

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
      {[M.pep.solid, M.pep.ink, M.cut.solid, M.cut.ink, M.trail].map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  );
}
