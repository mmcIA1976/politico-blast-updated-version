import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerDodge, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { sfxGrenade, sfxHorn } from "@/lib/retroSfx";
import { vfx } from "./Vfx";
import { FurgonetaModel, wheel, type FurgoRig } from "./Furgoneta";
import { HALF_L, HALF_W, HP, furgoInfo, newFurgo, rollSpots, start, step } from "./furgoMoves";
import { useNoReflect } from "./noReflect";
import { inkMat, mat } from "./toonBuild";

// Santiago: la furgoneta comunista de los hippies que viene a atropellarte (ver furgoMoves.ts).
// 8 disparos o una granada. 400 puntos y un poder.
const LEVEL = 1;
const SMOKE = 10, PAPERS = 26;
const POWERS = ["tripleShot", "speedBoost", "powerShot", "rapidFire"] as const;
const puffGeo = new THREE.SphereGeometry(1, 8, 6);
const smokeMat = new THREE.MeshBasicMaterial({ color: "#3a3638", transparent: true, opacity: 0.5, depthWrite: false });
const beamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0.35 } },
  vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "varying vec2 u; uniform float k; void main(){ float w = mix(0.12, 0.5, u.y); float s = 1.0 - smoothstep(w * 0.5, w, abs(u.x - 0.5)); gl_FragColor = vec4(1.0, 0.9, 0.55, s * (1.0 - u.y) * k); }",
});
const beamGeo = new THREE.PlaneGeometry(4.6, 8).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.06, 6.3);

export function FurgonetaLayer() {
  const level = useArcadeGame((s) => s.level);
  if (level !== LEVEL) return null;
  return <Furgo />;
}

function Furgo() {
  const { playPlayerDamage, playHit } = useAudio();
  const f = useMemo(newFurgo, []);
  const plan = useRef({ spots: rollSpots(), next: 0 });
  const holder = useRef<THREE.Group>(null), rig = useRef<FurgoRig>(null), beams = useRef<THREE.Mesh>(null);
  const puffs = useRef<(THREE.Mesh | null)[]>([]);
  const parts = useMemo(() => Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, t: 99 })), []);
  const partRefs = useRef<(THREE.Group | null)[]>([]);
  const wheelGeo = useMemo(() => wheel(), []);
  const papers = useMemo(() => Array.from({ length: PAPERS }, () => ({ x: 0, y: -5, z: 0, vx: 0, vy: 0, vz: 0, ph: Math.random() * 6, t: 99 })), []);
  const paperMesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const all = useRef<THREE.Group>(null);
  useNoReflect(all);
  const lastHurt = useRef(-9);
  useEffect(() => () => void Object.assign(furgoInfo, { active: false, soon: false }), []);

  useFrame((state, delta) => {
    const st = useArcadeGame.getState();
    if (st.phase !== "playing" || st.isLevelTransitioning) return;
    const dt = Math.min(delta, 0.05), t = state.clock.elapsedTime;
    const px = playerWorldPosition.x, pz = playerWorldPosition.z;
    const p = plan.current;
    // Partida nueva (o vuelta al principio): otros tres puntos
    if (p.next > 0 && pz < 5 && !f.on) plan.current = { spots: rollSpots(), next: 0 };
    if (st.launching) f.on = false;

    const at = p.spots[p.next] ?? Infinity;
    furgoInfo.soon = !f.on && pz > at - 22; // el tráfico deja de salir un poco antes
    if (!f.on && pz >= at) {
      // Espera a que se vaya el patinador, pero como mucho 25 m; y si ya has pasado de largo el tramo, se pierde
      if (p.next < 2 && pz >= p.spots[p.next + 1]) p.next++;
      else if (pz > at + 25 || !st.enemies.some((e) => e.type === "scooter")) {
        p.next++;
        start(f, px, pz);
        sfxHorn();
      }
    }
    furgoInfo.active = f.on && f.mode !== "dead";
    furgoInfo.x = f.x;
    furgoInfo.z = f.z;

    const explode = () => {
      f.mode = "dead";
      f.dieT = 0;
      st.addScore(400);
      st.addScorePopup({ id: `furgo${Math.floor(t * 10)}`, position: { x: f.x, y: 3.4, z: f.z }, points: 400, lifetime: 1.6, maxLifetime: 1.6 });
      sfxGrenade();
      vfx("explosion", f.x, 1.4, f.z, 0, 0, 1.6);
      parts.forEach((q, i) => Object.assign(q, { x: f.x + (i % 2 ? 1 : -1), y: 0.6, z: f.z + (i < 2 ? 1.4 : -1.4), vx: (i % 2 ? 1 : -1) * (3 + Math.random() * 4), vy: 7 + Math.random() * 4, vz: (Math.random() - 0.3) * 9, r: 0, t: 0 }));
      papers.forEach((q) => Object.assign(q, { x: f.x + (Math.random() - 0.5) * 2, y: 1.5 + Math.random(), z: f.z + (Math.random() - 0.5) * 4, vx: (Math.random() - 0.5) * 9, vy: 5 + Math.random() * 6, vz: (Math.random() - 0.5) * 9, t: 0 }));
      const colors = ["#b8231d", "#b8231d", "#e8d9b4", "#ffc928", "#26384a", "#1b1a1f"];
      st.addDebris(Array.from({ length: 26 }, (_, i) => {
        const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 7;
        return { id: `furgo${Math.floor(t * 10)}-${i}`, position: { x: f.x, y: 1.2, z: f.z + (Math.random() - 0.5) * 3 }, velocity: { x: Math.cos(a) * v, y: 5 + Math.random() * 7, z: Math.sin(a) * v }, color: colors[i % colors.length], size: 0.16 + Math.random() * 0.26, lifetime: 1.5 + Math.random() * 0.7 };
      }));
      st.addPowerUp({ id: `furgo-pu${Math.floor(t * 10)}`, position: { x: f.x, y: 0.5, z: f.z }, type: POWERS[Math.floor(Math.random() * POWERS.length)], collected: false });
    };

    if (f.on && f.mode !== "dead") {
      if (step(f, px, pz, dt) === "charge") sfxHorn();
      const over = (x: number, z: number, m: number) => Math.abs(x - f.x) < HALF_W + m && Math.abs(z - f.z) < HALF_L + m;
      // Atropello
      if (!playerDodge.active && t - lastHurt.current > 1.5 && over(px, pz, 0.35)) {
        lastHurt.current = t;
        playPlayerDamage();
        vfx("hitPlayer", px, 1, pz);
        if (!st.consumeArmorCharge()) st.loseLife();
      }
      // Se lleva por delante a los pulpos
      const run = st.enemies.filter((e) => e.type === "politician" && !e.dying && over(e.position.x, e.position.z, 0.5));
      if (run.length) {
        const ids = new Set(run.map((e) => e.id));
        st.mutateEnemies((es) => es.map((e) => (ids.has(e.id) ? { ...e, health: 0, dying: true, dyingProgress: 0 } : e)));
        run.forEach((e) => vfx("hitEnemy", e.position.x, 1.2, e.position.z));
        playHit();
      }
      for (const b of st.bullets) {
        if (!b.fromPlayer || !over(b.position.x, b.position.z, 0.25)) continue;
        st.removeBullet(b.id);
        f.hp -= b.damage || 1;
        f.hit = 1;
        playHit();
        vfx("hitEnemy", b.position.x, 1.3, f.z - HALF_L * 0.8);
        if (f.hp <= 0) break;
      }
      for (const g of st.grenades) if (g.exploding && Math.hypot(g.position.x - f.x, g.position.z - f.z) < 5) f.hp = 0;
      if (f.hp <= 0) explode();
      else if (f.z < pz - 20) f.on = false;
    } else if (f.on) {
      f.dieT += dt;
      if (f.dieT > 0.3) f.on = false;
    }

    // ---- Dibujo ----
    const g = holder.current, dmg = 1 - f.hp / HP;
    if (g) {
      g.visible = f.on;
      if (f.on) {
        const u = f.mode === "dead" ? f.dieT / 0.3 : 0; // salta por los aires un instante antes de deshacerse
        g.position.set(f.x, u * 1.6, f.z);
        g.rotation.set(-u * 0.5, f.yaw + u * 0.5, u * 0.7);
        rig.current?.pose({ t, speed: f.speed, steer: f.steer, hit: f.hit, damage: dmg, brake: f.brake });
        beamMat.uniforms.k.value = f.mode === "charge" ? (Math.sin(t * 30) > 0 ? 0.7 : 0.2) : 0.35; // ráfagas al embestir
        if (beams.current) beams.current.visible = u === 0;
      }
    }
    // Humo: poco por el escape; cuanto más tocada, más y más arriba
    puffs.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 1.5 + i / SMOKE) % 1;
      m.visible = f.on && f.mode !== "dead" && i < 3 + dmg * SMOKE;
      if (!m.visible) return;
      const engine = i >= 3; // las del morro salen con el daño
      m.position.set(f.x + (engine ? Math.sin(i * 5) * 0.5 : 0.6) + Math.sin(i * 9 + t) * 0.3 * u, engine ? 1.5 + u * 2.6 : 0.5 + u * 1.1, f.z + (engine ? -1.6 + u * 3.4 : 2.7 + u * 2.8));
      m.scale.setScalar((engine ? 0.3 : 0.2) + u * 0.6);
    });
    // Ruedas que salen rodando y panfletos que revolotean
    parts.forEach((q, i) => {
      const w = partRefs.current[i];
      if (!w) return;
      w.visible = q.t < 2.6;
      if (!w.visible) return;
      q.t += dt;
      q.vy -= 22 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      if (q.y < 0.46) {
        q.y = 0.46;
        q.vy = Math.abs(q.vy) > 1.5 ? Math.abs(q.vy) * 0.5 : 0;
      }
      q.r += dt * 11;
      w.position.set(q.x, q.y, q.z);
      w.rotation.set(q.r, Math.atan2(q.vx, q.vz), 0, "YXZ");
      w.scale.setScalar(Math.min(1, (2.6 - q.t) * 3));
    });
    const im = paperMesh.current;
    if (im) {
      im.visible = papers[0].t < 5;
      if (im.visible) {
        papers.forEach((q, i) => {
          q.t += dt;
          const ground = q.y < 0.05 && q.vy <= 0;
          q.vy = Math.max(-1.5, q.vy - 13 * dt);
          const k = Math.pow(0.18, dt);
          q.vx *= k;
          q.vz *= k;
          if (!ground) {
            q.x += (q.vx + Math.sin(t * 5 + q.ph) * 0.9) * dt;
            q.y += q.vy * dt;
            q.z += q.vz * dt;
            dummy.rotation.set(Math.sin(t * 6 + q.ph) * 1.1, q.ph + t * 1.5, Math.cos(t * 4 + q.ph) * 0.8);
          } else dummy.rotation.set(0, q.ph, 0);
          dummy.position.set(q.x, Math.max(0.05, q.y), q.z);
          dummy.scale.setScalar(Math.max(0.001, Math.min(1, (5 - q.t) * 2)));
          dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix);
        });
        im.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group ref={all}>
      <group ref={holder} visible={false}>
        <FurgonetaModel ref={rig} />
        <mesh ref={beams} geometry={beamGeo} material={beamMat} />
      </group>
      {Array.from({ length: SMOKE }, (_, i) => <mesh key={i} ref={(el) => (puffs.current[i] = el)} geometry={puffGeo} material={smokeMat} visible={false} />)}
      {parts.map((_, i) => (
        <group key={i} ref={(el) => (partRefs.current[i] = el)} visible={false}>
          <mesh geometry={wheelGeo.solid} material={mat} castShadow />
          <mesh geometry={wheelGeo.ink} material={inkMat} />
        </group>
      ))}
      <instancedMesh ref={paperMesh} args={[undefined as any, undefined as any, PAPERS]} frustumCulled={false} visible={false}>
        <boxGeometry args={[0.34, 0.012, 0.46]} />
        <meshToonMaterial color="#f3e7c8" />
      </instancedMesh>
    </group>
  );
}
