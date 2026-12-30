import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerSafe, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { sfxGrenade } from "@/lib/retroSfx";
import { vfx } from "./Vfx";
import { FirePuddle, Molotov, Punk, RG, ink, tm, type PunkRefs } from "./RideProps";
import { levelStart } from "./rideConfig";
import { Fuse } from "./fuse";

// Bilbao: motos de cross con dos punkis. Unas bajan desde arriba de la pantalla y otras te
// adelantan desde abajo; el de detrás enciende un cóctel molotov y te lo tira. Con 4 disparos
// la moto derrapa y vuelca. 300 puntos.

type Bike = {
  on: boolean; dead: boolean; dir: 1 | -1; x: number; x0: number; z: number; t: number; hp: number; hitT: number;
  thrown: boolean; aim: number; dieT: number; spin: number;
};
type Molo = { on: boolean; x0: number; z0: number; x1: number; z1: number; t: number; T: number };
type Puddle = { on: boolean; x: number; z: number; life: number };

const LEVEL = 6;
// Momentos de salida (z del jugador) y desde dónde vienen
const SPOTS: { at: number; dir: 1 | -1 }[] = [
  { at: 18, dir: -1 }, // desde arriba
  { at: 62, dir: 1 }, // desde abajo
  { at: 108, dir: -1 },
  { at: 150, dir: 1 },
  { at: 192, dir: -1 },
];
const HP = 4;
const SPEED_DOWN = 9; // hacia el jugador (bajando)
const SPEED_UP = 16; // adelantando al jugador
const MOLO_HIT = 1.2;
const PUDDLE_R = 1.3;

const G = {
  wheel: new THREE.TorusGeometry(0.34, 0.11, 6, 16).rotateY(Math.PI / 2),
  hub: new THREE.CylinderGeometry(0.1, 0.1, 0.16, 8).rotateZ(Math.PI / 2),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  knob: new THREE.BoxGeometry(0.06, 0.06, 0.06),
  dust: new THREE.SphereGeometry(1, 8, 6),
};
const dustMat = new THREE.MeshBasicMaterial({ color: "#c9c2b2", transparent: true, opacity: 0.4, depthWrite: false });

// Moto de cross mirando hacia +z: ruedas de tacos, guardabarros altos, dorsal y manillar ancho
function CrossBike({ color }: { color: string }) {
  const P = ({ geo, c, at, s, r }: { geo: THREE.BufferGeometry; c: string; at: [number, number, number]; s?: [number, number, number]; r?: [number, number, number] }) => (
    <group position={at} rotation={r}>
      <mesh geometry={geo} material={tm(c)} scale={s} castShadow />
      <mesh geometry={geo} material={ink} scale={s ? (s.map((v) => v * 1.08) as [number, number, number]) : [1.08, 1.08, 1.08]} />
    </group>
  );
  return (
    <group>
      {[-0.72, 0.72].map((z) => (
        <group key={z} position={[0, 0.45, z]}>
          <P geo={G.wheel} c="#1e1e22" at={[0, 0, 0]} />
          <mesh geometry={G.hub} material={tm("#b9bcc4")} />
          {Array.from({ length: 10 }, (_, k) => {
            const a = (k / 10) * Math.PI * 2;
            return <mesh key={k} geometry={G.knob} material={tm("#111")} position={[0, Math.cos(a) * 0.45, Math.sin(a) * 0.45]} />;
          })}
        </group>
      ))}
      {/* Chasis, depósito y asiento largo */}
      <P geo={G.box} c="#3a3a40" at={[0, 0.65, 0]} s={[0.18, 0.18, 1.1]} r={[0.1, 0, 0]} />
      <P geo={G.box} c={color} at={[0, 0.95, 0.25]} s={[0.36, 0.28, 0.6]} />
      <P geo={G.box} c="#1e1e22" at={[0, 1.02, -0.3]} s={[0.3, 0.1, 0.8]} />
      {/* Guardabarros altos y dorsal con número */}
      <P geo={G.box} c={color} at={[0, 0.98, 0.85]} s={[0.24, 0.05, 0.6]} r={[-0.25, 0, 0]} />
      <P geo={G.box} c={color} at={[0, 1.0, -0.95]} s={[0.22, 0.05, 0.55]} r={[0.35, 0, 0]} />
      <P geo={G.box} c="#f2f2ee" at={[0, 1.05, 0.62]} s={[0.36, 0.3, 0.04]} r={[-0.3, 0, 0]} />
      {/* Horquilla, manillar y tubo de escape */}
      {[-0.12, 0.12].map((x) => <P key={x} geo={G.cyl} c="#c9ccd4" at={[x, 0.85, 0.62]} s={[0.035, 0.75, 0.035]} r={[-0.35, 0, 0]} />)}
      <P geo={G.cyl} c="#2a2a2e" at={[0, 1.22, 0.5]} s={[0.03, 0.8, 0.03]} r={[0, 0, Math.PI / 2]} />
      <P geo={G.cyl} c="#8a8d94" at={[0.2, 0.8, -0.45]} s={[0.06, 0.6, 0.06]} r={[1.3, 0, 0]} />
    </group>
  );
}

export function PunkBikerLayer() {
  const level = useArcadeGame((s) => s.level);
  const { playHit, playPlayerDamage } = useAudio();
  const start = levelStart(LEVEL);
  const bikes = useMemo<Bike[]>(() => SPOTS.map(() => ({ on: false, dead: false, dir: -1, x: 0, x0: 0, z: 0, t: 0, hp: HP, hitT: 0, thrown: false, aim: 0, dieT: 0, spin: 0 })), []);
  const fired = useRef<boolean[]>(SPOTS.map(() => false));
  const molos = useMemo<Molo[]>(() => Array.from({ length: 5 }, () => ({ on: false, x0: 0, z0: 0, x1: 0, z1: 0, t: 0, T: 0.9 })), []);
  const puddles = useMemo<Puddle[]>(() => Array.from({ length: 5 }, () => ({ on: false, x: 0, z: 0, life: 0 })), []);
  const bikeRefs = useRef<(THREE.Group | null)[]>([]);
  const tiltRefs = useRef<(THREE.Group | null)[]>([]);
  const riderRefs = useRef(SPOTS.map(() => [{ current: { root: null, arm: null, bottle: null } }, { current: { root: null, arm: null, bottle: null } }] as React.MutableRefObject<PunkRefs>[]));
  const dustRefs = useRef<(THREE.Mesh | null)[][]>(SPOTS.map(() => []));
  const moloRefs = useRef<(THREE.Group | null)[]>([]);
  const puddleRefs = useRef<(THREE.Group | null)[]>([]);
  const lastHit = useRef(-9);
  // Nueva partida o nuevo nivel: todo de cero
  useMemo(() => {
    bikes.forEach((b) => (b.on = false));
    fired.current = SPOTS.map(() => false);
    molos.forEach((m) => (m.on = false));
    puddles.forEach((p) => (p.on = false));
  }, [level, bikes, molos, puddles]);

  useFrame((state, delta) => {
    if (level !== LEVEL) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const st = useArcadeGame.getState();
    const playing = st.phase === "playing";
    const px = playerWorldPosition.x;
    const pz = playerWorldPosition.z;
    const hurt = () => {
      if (!playing || playerSafe() || t - lastHit.current < 1) return;
      lastHit.current = t;
      playPlayerDamage();
      vfx("hitPlayer", px, 1, pz);
      if (!st.consumeArmorCharge()) st.loseLife();
    };

    // Salidas
    SPOTS.forEach((sp, i) => {
      if (fired.current[i] || pz < start + sp.at) return;
      fired.current[i] = true;
      const b = bikes[i];
      const x0 = (i % 2 ? -1 : 1) * (3 + Math.random() * 3);
      Object.assign(b, { on: true, dead: false, dir: sp.dir, x: x0, x0, z: sp.dir < 0 ? pz + 40 : pz - 16, t: 0, hp: HP, hitT: 0, thrown: false, aim: 0, dieT: 0, spin: 0 });
    });

    const bullets = st.bullets;
    bikes.forEach((b, i) => {
      const g = bikeRefs.current[i];
      if (!b.on) {
        if (g) g.visible = false;
        return;
      }
      b.t += dt;
      b.hitT = Math.max(0, b.hitT - dt);
      const riders = riderRefs.current[i];
      if (b.dead) {
        // Derrapa, vuelca y se queda un rato tirada
        b.dieT += dt;
        b.z += b.dir * Math.max(0, 6 - b.dieT * 8) * dt;
        b.spin = Math.min(1.45, b.spin + dt * 4);
        if (b.dieT > 4 || Math.abs(b.z - pz) > 50) b.on = false;
      } else {
        // Avanza haciendo eses
        b.z += b.dir * (b.dir < 0 ? SPEED_DOWN : SPEED_UP) * dt;
        const nx = b.x0 + Math.sin(b.t * 1.4 + i) * 4.5;
        b.x = Math.max(-11, Math.min(11, nx));
        const ahead = (b.z - pz) * (b.dir < 0 ? 1 : 1);
        // El de detrás enciende el cóctel (aviso) y lo lanza hacia el jugador
        const inRange = b.dir < 0 ? ahead > 8 && ahead < 19 : ahead > 5 && ahead < 13;
        if (!b.thrown && b.aim <= 0 && inRange) b.aim = 0.5;
        if (b.aim > 0) {
          b.aim -= dt;
          if (b.aim <= 0 && !b.thrown) {
            b.thrown = true;
            const m = molos.find((q) => !q.on);
            if (m) Object.assign(m, { on: true, x0: b.x, z0: b.z - b.dir * 1.0, x1: px + (Math.random() - 0.5) * 1.2, z1: pz + 1.2 + (Math.random() - 0.5) * 1.5, t: 0, T: 0.9 });
          }
        }
        // Atropello
        if (Math.abs(b.x - px) < 1.3 && Math.abs(b.z - pz) < 2.2) hurt();
        // Disparos del jugador
        for (const bl of bullets) {
          if (Math.abs(bl.position.x - b.x) < 1.4 && Math.abs(bl.position.z - b.z) < 2.2) {
            st.removeBullet(bl.id);
            b.hp--;
            b.hitT = 0.12;
            playHit();
            vfx("hitEnemy", b.x, 1.2, b.z);
            if (b.hp <= 0) {
              b.dead = true;
              b.dieT = 0;
              st.addScore(300);
              st.addScorePopup({ id: `bike${i}${Math.floor(t * 10)}`, position: { x: b.x, y: 2.5, z: b.z }, points: 300, lifetime: 1.5, maxLifetime: 1.5 });
              sfxGrenade();
              vfx("hitEnemy", b.x, 1, b.z, 0, 0, 2);
            }
            break;
          }
        }
        // Granadas
        for (const gr of st.grenades) if (gr.exploding && Math.hypot(gr.position.x - b.x, gr.position.z - b.z) < 4 && !b.dead) {
          b.dead = true;
          b.dieT = 0;
          st.addScore(300);
        }
        // Si sale de la pantalla sin haber sido destruida, da la vuelta y vuelve a pasar
        // (tirando otro cóctel) mientras sigamos en Bilbao
        const gone = (b.dir < 0 && b.z < pz - 18) || (b.dir > 0 && b.z > pz + 48);
        if (gone) {
          if (pz > start + 220) b.on = false;
          else {
            b.dir = b.dir < 0 ? 1 : -1;
            b.z = b.dir < 0 ? pz + 40 : pz - 16;
            b.thrown = false;
            b.aim = 0;
            b.x0 = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 3);
          }
        }
      }
      if (g) {
        g.visible = true;
        g.position.set(b.x, b.hitT > 0 ? 0.08 : 0, b.z);
        const vx = Math.cos(b.t * 1.4 + i) * 4.5 * 1.4;
        g.rotation.y = (b.dir > 0 ? 0 : Math.PI) + (b.dead ? 0.6 : Math.atan2(vx, b.dir < 0 ? SPEED_DOWN : SPEED_UP) * b.dir);
      }
      const tl = tiltRefs.current[i];
      if (tl) tl.rotation.z = b.dead ? b.spin : -Math.cos(b.t * 1.4 + i) * 0.25;
      // Brazo del de detrás: levanta el cóctel encendido antes de lanzarlo
      const back = riders[1].current;
      if (back.arm) back.arm.rotation.x = b.aim > 0 ? -2.6 : b.thrown ? -0.4 : -0.2;
      if (back.bottle) back.bottle.visible = !b.thrown;
      const front = riders[0].current;
      if (front.arm) front.arm.rotation.x = -1.3;
      if (front.bottle) front.bottle.visible = false; // el cóctel solo lo lleva el de detrás
      if (front.armL) front.armL.rotation.x = -1.3; // las dos manos en el manillar
      for (const q of [front, back]) {
        if (q.legL) q.legL.rotation.set(-0.9, 0, -0.35); // sentados
        if (q.legR) q.legR.rotation.set(-0.9, 0, 0.35);
      }
      // Polvo detrás de la rueda
      dustRefs.current[i].forEach((d, k) => {
        if (!d) return;
        const u = (t * 2 + k / 4) % 1;
        d.visible = !b.dead || b.dieT < 1;
        d.position.set((Math.sin(k * 3) * 0.5) * u, 0.4 + u * 0.6, -1.6 - u * 2.6);
        d.scale.setScalar(0.35 + u * 0.8);
      });
    });

    // Cócteles en vuelo
    molos.forEach((m, i) => {
      const g = moloRefs.current[i];
      if (!m.on) {
        if (g) g.visible = false;
        return;
      }
      m.t += dt;
      const u = Math.min(1, m.t / m.T);
      const x = m.x0 + (m.x1 - m.x0) * u;
      const z = m.z0 + (m.z1 - m.z0) * u;
      const y = 1.6 + Math.sin(u * Math.PI) * 2.6 - u * 1.5;
      if (g) {
        g.visible = true;
        g.position.set(x, y, z);
        g.rotation.x = m.t * 9;
      }
      if (u >= 1) {
        m.on = false;
        if (Math.hypot(px - m.x1, pz - m.z1) < MOLO_HIT) hurt();
        const p = puddles.find((q) => !q.on);
        if (p) Object.assign(p, { on: true, x: m.x1, z: m.z1, life: 0 });
        vfx("hitEnemy", m.x1, 0.5, m.z1, 0, 0, 1.4);
      }
    });
    // Charcos de fuego
    puddles.forEach((p, i) => {
      const g = puddleRefs.current[i];
      if (!p.on) {
        if (g) g.visible = false;
        return;
      }
      p.life += dt;
      if (p.life > 3) p.on = false;
      if (Math.hypot(px - p.x, pz - p.z) < PUDDLE_R) hurt();
      if (g) {
        g.visible = p.on;
        g.position.set(p.x, 0, p.z);
        g.scale.setScalar(Math.min(1, p.life * 6) * (p.life > 2.5 ? (3 - p.life) * 2 : 1) * 0.85);
      }
    });
  });

  if (level !== LEVEL) return null;
  const colors = ["#39e639", "#ff6a1a", "#2fd0ff", "#ff2fa0", "#ffd400"];
  return (
    <>
      {SPOTS.map((_, i) => (
        <group key={i} ref={(el) => (bikeRefs.current[i] = el)} visible={false}>
          <group ref={(el) => (tiltRefs.current[i] = el)} scale={1.7}>
            <Fuse id={`cross ${colors[i % colors.length]}`}><CrossBike color={colors[i % colors.length]} /></Fuse>
            {/* Conductor delante y el del cóctel detrás, sentado de lado */}
            <group position={[0, 0.25, 0.05]} scale={0.8}>
              <Punk ref={riderRefs.current[i][0]} variant={i * 2} />
            </group>
            <group position={[0, 0.3, -0.55]} rotation={[0, Math.PI * 0.6, 0]} scale={0.8}>
              <Punk ref={riderRefs.current[i][1]} variant={i * 2 + 1} />
            </group>
          </group>
          {Array.from({ length: 4 }, (_, k) => (
            <mesh key={k} ref={(el) => (dustRefs.current[i][k] = el)} geometry={G.dust} material={dustMat} />
          ))}
        </group>
      ))}
      {molos.map((_, i) => (
        <group key={i} ref={(el) => (moloRefs.current[i] = el)} visible={false} scale={1.3}>
          <Molotov />
        </group>
      ))}
      {puddles.map((_, i) => (
        <group key={i} ref={(el) => (puddleRefs.current[i] = el)} visible={false}>
          <FirePuddle />
        </group>
      ))}
    </>
  );
}
// (RG se importa para que el árbol de dependencias cargue los materiales compartidos)
void RG;
