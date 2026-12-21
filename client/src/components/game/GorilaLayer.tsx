import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerDodge, playerSlip, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { sfxGrenade } from "@/lib/retroSfx";
import { vfx } from "./Vfx";
import { GorilaModel, poseGorila, type GorilaRig } from "./Gorila";
import { Part } from "./CityLife";
import { levelStart } from "./rideConfig";

// Barcelona: gorila revisor. Baja por la calle desde arriba, se para delante de ti, se golpea
// el pecho (aviso) y ataca: plátanos en arco que dejan cáscaras resbaladizas, o un pisotón con
// onda expansiva. 5 disparos (o una granada) y 250 puntos. Como mucho uno en pantalla.

const LEVEL = 3;
const SPOTS = [28, 70, 112, 154, 196]; // metros desde el principio del nivel
const HP = 5;
const HOLD = 17; // distancia a la que se planta delante del jugador
const END = 214; // a partir de aquí (metros del nivel) ya no se queda: se va

type State = "walk" | "hop" | "chest" | "throw" | "stomp" | "leave" | "dead";
// Saltos: de (hx0, hr0) a (hx1, hr1) en distancia relativa al jugador; hops = saltos que quedan tras éste
type Gor = { on: boolean; x: number; z: number; y: number; flip: number; t: number; st: State; stT: number; hp: number; hit: number; next: "throw" | "stomp"; thrown: boolean; dieT: number; side: number;
  hx0: number; hx1: number; hr0: number; hr1: number; hh: number; hd: number; hT: number; hops: number; hopLen: number; flipHop: number; after: State };
type Dust = { on: boolean; x: number; z: number; t: number };
type Banana = { on: boolean; x0: number; z0: number; x1: number; z1: number; t: number };
type Peel = { on: boolean; x: number; z: number; life: number };
type Wave = { on: boolean; x: number; z: number; r: number; hitDone: boolean };

const G = {
  banana: (() => {
    const pts = Array.from({ length: 9 }, (_, i) => {
      const a = -0.9 + (i / 8) * 1.8;
      return new THREE.Vector3(Math.sin(a) * 0.32, Math.cos(a) * 0.32 - 0.3, 0);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.065, 8);
  })(),
  peel: new THREE.CircleGeometry(1, 5),
  ring: new THREE.RingGeometry(0.85, 1, 40),
  puff: new THREE.SphereGeometry(0.5, 10, 6),
};
const dustMat = new THREE.MeshBasicMaterial({ color: "#c9b79a", transparent: true, opacity: 0.5, depthWrite: false });
const waveMat = new THREE.MeshBasicMaterial({ color: "#fff3c8", transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });

export function GorilaLayer() {
  const level = useArcadeGame((s) => s.level);
  if (level !== LEVEL) return null;
  return <Gorilas />;
}

function Gorilas() {
  const face = useTexture("/textures/oscar_puente_face2.png");
  const { playHit, playPlayerDamage } = useAudio();
  const start = levelStart(LEVEL);
  const gors = useMemo<Gor[]>(() => SPOTS.map(() => ({ on: false, x: 0, z: 0, y: 0, flip: 0, t: 0, st: "walk", stT: 0, hp: HP, hit: 0, next: "throw", thrown: false, dieT: 0, side: 1, hx0: 0, hx1: 0, hr0: 0, hr1: 0, hh: 0, hd: 1, hT: 0, hops: 0, hopLen: 0, flipHop: -1, after: "chest" })), []);
  const dusts = useMemo<Dust[]>(() => Array.from({ length: 6 }, () => ({ on: false, x: 0, z: 0, t: 0 })), []);
  const dRefs = useRef<(THREE.Mesh | null)[]>([]);
  const fRefs = useRef<(THREE.Group | null)[]>([]);
  const fired = useRef(SPOTS.map(() => false));
  const bananas = useMemo<Banana[]>(() => Array.from({ length: 9 }, () => ({ on: false, x0: 0, z0: 0, x1: 0, z1: 0, t: 0 })), []);
  const peels = useMemo<Peel[]>(() => Array.from({ length: 9 }, () => ({ on: false, x: 0, z: 0, life: 0 })), []);
  const waves = useMemo<Wave[]>(() => Array.from({ length: 3 }, () => ({ on: false, x: 0, z: 0, r: 0, hitDone: false })), []);
  const rigs = useRef<(GorilaRig | null)[]>([]);
  const gRefs = useRef<(THREE.Group | null)[]>([]);
  const bRefs = useRef<(THREE.Group | null)[]>([]);
  const pRefs = useRef<(THREE.Group | null)[]>([]);
  const wRefs = useRef<(THREE.Mesh | null)[]>([]);
  const lastHurt = useRef(-9);

  // Prepara el siguiente salto. En la entrada avanza hacia ti; si no, se recoloca en tu carril.
  const nextHop = (g: Gor, px: number, pz: number, entering: boolean) => {
    const idx = Math.round((46 - HOLD) / Math.max(1, g.hopLen)) - g.hops; // nº de salto (0..)
    g.st = "hop";
    g.stT = 0;
    g.hT = 0;
    g.hx0 = g.x;
    g.hr0 = g.z - pz;
    if (g.after === "leave") {
      g.hx1 = g.x;
      g.hr1 = g.hr0 + 16;
      g.hh = 2.4;
      g.hd = 0.95;
    } else if (entering) {
      g.hr1 = Math.max(HOLD, g.hr0 - g.hopLen);
      g.hx1 = g.x + Math.max(-3.5, Math.min(3.5, px - g.x)) + (Math.random() - 0.5) * 2;
      g.hh = 2.4 + Math.random() * 1.0;
      g.hd = 0.95 + Math.random() * 0.2;
    } else {
      g.hr1 = HOLD + (Math.random() - 0.3) * 2;
      g.hx1 = Math.max(-8, Math.min(8, px + (Math.random() - 0.5) * 4));
      g.hh = 1.3;
      g.hd = 0.7;
    }
    g.flip = 0;
    (g as Gor & { doFlip?: boolean }).doFlip = entering && idx === g.flipHop;
    g.hops--;
  };
  const dust = (x: number, z: number) => {
    for (let k = 0; k < 2; k++) {
      const d = dusts.find((q) => !q.on);
      if (d) Object.assign(d, { on: true, x: x + (k ? 0.5 : -0.5), z, t: 0 });
    }
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const st = useArcadeGame.getState();
    const playing = st.phase === "playing";
    const px = playerWorldPosition.x;
    const pz = playerWorldPosition.z;
    const hurt = () => {
      if (!playing || playerDodge.active || t - lastHurt.current < 1) return;
      lastHurt.current = t;
      playPlayerDamage();
      vfx("hitPlayer", px, 1, pz);
      if (!st.consumeArmorCharge()) st.loseLife();
    };
    // Salidas (una cada vez)
    SPOTS.forEach((at, i) => {
      if (fired.current[i] || pz < start + at || gors.some((g) => g.on)) return;
      fired.current[i] = true;
      const g = gors[i];
      Object.assign(g, { on: true, x: (Math.random() - 0.5) * 14, z: pz + 46, y: 0, flip: 0, t: 0, stT: 0, hp: HP, hit: 0, next: Math.random() < 0.5 ? "throw" : "stomp", thrown: false, dieT: 0, side: Math.random() < 0.5 ? -1 : 1 });
      // Entrada: 2 o 3 saltos grandes; a veces (no siempre) uno de ellos con voltereta
      const n = Math.random() < 0.5 ? 2 : 3;
      g.hops = n;
      g.hopLen = (46 - HOLD) / n;
      g.flipHop = Math.random() < 0.55 ? Math.floor(Math.random() * n) : -1;
      g.after = "chest";
      nextHop(g, px, pz, true);
    });

    gors.forEach((g, i) => {
      const grp = gRefs.current[i];
      if (!g.on) {
        if (grp) grp.visible = false;
        return;
      }
      g.t += dt;
      g.stT += dt;
      g.hit = Math.max(0, g.hit - dt);
      const r = rigs.current[i];
      const setState = (s: State) => {
        g.st = s;
        g.stT = 0;
        g.thrown = false;
      };
      if (g.st === "dead") {
        g.dieT += dt;
        const f = fRefs.current[i];
        if (f) f.rotation.x = 0;
        if (grp) {
          grp.rotation.x = Math.min(Math.PI / 2, g.dieT * 4);
          grp.position.y = -Math.max(0, g.dieT - 0.6) * 0.8;
        }
        if (g.dieT > 2) g.on = false;
        return;
      }
      if (g.st === "hop") {
        g.hT += dt;
        const u = Math.min(1, g.hT / g.hd);
        // fase en el aire (entre agacharse y aterrizar)
        const a = Math.max(0, Math.min(1, (u - 0.15) / 0.7));
        const e = a * a * (3 - 2 * a);
        g.x = g.hx0 + (g.hx1 - g.hx0) * e;
        g.z = pz + g.hr0 + (g.hr1 - g.hr0) * e;
        g.y = Math.sin(a * Math.PI) * g.hh;
        g.flip = (g as Gor & { doFlip?: boolean }).doFlip ? -Math.PI * 2 * e : 0;
        if (r) poseGorila(r, "jump", t, u);
        if (u >= 1) {
          g.y = 0;
          g.flip = 0;
          dust(g.x, g.z);
          if (g.after === "leave") {
            if (g.z - pz > 44) g.on = false;
            else nextHop(g, px, pz, false);
          } else if (g.hops > 0) nextHop(g, px, pz, true);
          else setState(g.after);
        }
      } else if (g.st === "walk") {
        // Baja deprisa mientras está lejos; luego se acerca a tu carril
        const dz = g.z - pz;
        g.z -= (dz > HOLD + 2 ? 6 : 0) * dt;
        g.x += Math.max(-2.5 * dt, Math.min(2.5 * dt, px - g.x));
        if (r) poseGorila(r, "walk", t);
        if (dz <= HOLD + 2) setState("chest");
      } else if (g.st === "chest") {
        g.z += (pz + HOLD - g.z) * Math.min(1, dt * 2);
        if (r) poseGorila(r, "chest", t, Math.min(1, g.stT * 3));
        if (g.stT > 1.0) setState(g.next);
      } else if (g.st === "throw") {
        g.z += (pz + HOLD - g.z) * Math.min(1, dt * 2);
        const k = Math.min(1, g.stT / 0.9);
        if (r) poseGorila(r, "throw", t, k);
        if (k > 0.62 && !g.thrown) {
          g.thrown = true;
          // Dos o tres plátanos en abanico hacia donde estás
          const n = Math.random() < 0.5 ? 2 : 3;
          for (let b = 0; b < n; b++) {
            const ban = bananas.find((q) => !q.on);
            if (!ban) break;
            const off = (b - (n - 1) / 2) * 2.2;
            Object.assign(ban, { on: true, x0: g.x + 0.6, z0: g.z - 1, x1: px + off, z1: pz + 1.5 + Math.random(), t: 0 });
          }
          useAudio.getState().playHit?.();
        }
        if (g.stT > 1.3) {
          g.next = "stomp";
          g.hops = 0;
          g.after = "chest";
          nextHop(g, px, pz, false); // vuelve a ponerse a distancia
        }
      } else if (g.st === "stomp") {
        g.z += (pz + HOLD - 3 - g.z) * Math.min(1, dt * 2);
        const k = Math.min(1, g.stT / 0.85);
        if (r) poseGorila(r, "stomp", t, k);
        if (k >= 1 && !g.thrown) {
          g.thrown = true;
          const w = waves.find((q) => !q.on);
          if (w) Object.assign(w, { on: true, x: g.x, z: g.z, r: 0.5, hitDone: false });
          sfxGrenade();
          vfx("hitEnemy", g.x, 0.3, g.z, 0, 0, 2);
        }
        if (g.stT > 1.5) {
          g.next = "throw";
          g.hops = 0;
          g.after = "chest";
          nextHop(g, px, pz, false);
        }
      }
      // No se va: sigue atacando hasta que lo derribas. Solo al final del nivel se marcha
      // saltando hacia arriba de la pantalla para no meterse en la transición.
      if (pz > start + END && g.after !== "leave" && g.st !== "hop") {
        g.after = "leave";
        nextHop(g, px, pz, false);
      }
      if (g.z < pz - 8) g.on = false;

      // Disparos del jugador y granadas
      for (const bl of st.bullets) {
        if (!bl.fromPlayer) continue;
        if (Math.abs(bl.position.x - g.x) < 1.2 && Math.abs(bl.position.z - g.z) < 1.3) {
          st.removeBullet(bl.id);
          g.hp--;
          g.hit = 0.15;
          playHit();
          vfx("hitEnemy", g.x, 1.6, g.z);
          break;
        }
      }
      for (const gr of st.grenades) if (gr.exploding && Math.hypot(gr.position.x - g.x, gr.position.z - g.z) < 4) g.hp = 0;
      if (g.hp <= 0) {
        g.st = "dead";
        g.dieT = 0;
        st.addScore(250);
        st.addScorePopup({ id: `gor${i}${Math.floor(t * 10)}`, position: { x: g.x, y: 3, z: g.z }, points: 250, lifetime: 1.5, maxLifetime: 1.5 });
        sfxGrenade();
      }
      // Choque cuerpo a cuerpo
      if (g.y < 0.8 && Math.abs(g.x - px) < 1.2 && Math.abs(g.z - pz) < 1.2) hurt();
      if (grp) {
        grp.visible = true;
        grp.position.set(g.x, g.y, g.z);
        grp.rotation.set(0, 0, 0);
        const f = fRefs.current[i];
        if (f) f.rotation.x = g.flip;
        grp.scale.setScalar(g.hit > 0 ? 1.06 : 1);
      }
      if (r?.banana) r.banana.visible = g.st === "throw" && !g.thrown;
    });

    dusts.forEach((d, i) => {
      const m = dRefs.current[i];
      if (d.on) {
        d.t += dt;
        if (d.t > 0.6) d.on = false;
      }
      if (m) {
        m.visible = d.on;
        m.position.set(d.x, 0.08 + d.t * 0.6, d.z);
        m.scale.setScalar(0.6 + d.t * 2.4);
        (m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - d.t / 0.6);
      }
    });
    // Plátanos en vuelo: arco hasta el suelo, y al caer dejan la cáscara
    bananas.forEach((b, i) => {
      const grp = bRefs.current[i];
      if (!b.on) {
        if (grp) grp.visible = false;
        return;
      }
      b.t += dt;
      const u = Math.min(1, b.t / 1.0);
      if (grp) {
        grp.visible = true;
        grp.position.set(b.x0 + (b.x1 - b.x0) * u, 2.6 + Math.sin(u * Math.PI) * 3.2 - u * 2.5, b.z0 + (b.z1 - b.z0) * u);
        grp.rotation.set(t * 8, t * 5, 0);
      }
      if (u >= 1) {
        b.on = false;
        if (Math.hypot(px - b.x1, pz - b.z1) < 1.0) hurt();
        const p = peels.find((q) => !q.on);
        if (p) Object.assign(p, { on: true, x: b.x1, z: b.z1, life: 0 });
      }
    });
    // Cáscaras en el suelo: si las pisas, resbalas
    peels.forEach((p, i) => {
      const grp = pRefs.current[i];
      if (!p.on) {
        if (grp) grp.visible = false;
        return;
      }
      p.life += dt;
      if (p.life > 5) p.on = false;
      if (playing && !playerDodge.active && playerSlip.t <= 0 && Math.hypot(px - p.x, pz - p.z) < 0.8) {
        p.on = false;
        playerSlip.t = 0.7;
        playerSlip.dir = Math.random() < 0.5 ? -1 : 1;
        useAudio.getState().playDodge?.();
      }
      if (grp) {
        grp.visible = p.on;
        grp.position.set(p.x, 0.04, p.z);
      }
    });
    // Onda del pisotón: anillo que se abre; daña al pasar por donde estás
    waves.forEach((w, i) => {
      const m = wRefs.current[i];
      if (!w.on) {
        if (m) m.visible = false;
        return;
      }
      w.r += dt * 9;
      const d = Math.hypot(px - w.x, pz - w.z);
      if (!w.hitDone && Math.abs(d - w.r) < 0.7) {
        w.hitDone = true;
        hurt();
      }
      if (w.r > 9) w.on = false;
      if (m) {
        m.visible = w.on;
        m.position.set(w.x, 0.06, w.z);
        m.scale.setScalar(w.r);
        (m.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - w.r / 9);
      }
    });
  });

  return (
    <>
      {SPOTS.map((_, i) => (
        <group key={i} ref={(el) => (gRefs.current[i] = el)} visible={false} scale={1.35}>
          <group ref={(el) => (fRefs.current[i] = el)} position={[0, 1.3, 0]}>
            <group position={[0, -1.3, 0]}>
              <GorilaModel ref={(el) => (rigs.current[i] = el)} face={face} />
            </group>
          </group>
        </group>
      ))}
      {bananas.map((_, i) => (
        <group key={i} ref={(el) => (bRefs.current[i] = el)} visible={false} scale={1.4}>
          <Part geo={G.banana} color="#ffd83a" at={[0, 0, 0]} line={1.12} />
        </group>
      ))}
      {peels.map((_, i) => (
        <group key={i} ref={(el) => (pRefs.current[i] = el)} visible={false}>
          {[0, 1.3, 2.6, 3.9].map((a) => (
            <Part key={a} geo={G.peel} color="#f2cf3a" at={[Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22]} rot={[-Math.PI / 2, 0, a]} scale={[0.28, 0.12, 1]} line={1.1} />
          ))}
          <Part geo={G.peel} color="#6b4a2a" at={[0, 0.01, 0]} rot={[-Math.PI / 2, 0, 0]} scale={[0.1, 0.1, 1]} line={0} />
        </group>
      ))}
      {dusts.map((_, i) => (
        <mesh key={i} ref={(el) => (dRefs.current[i] = el)} geometry={G.puff} material={dustMat.clone()} visible={false} />
      ))}
      {waves.map((_, i) => (
        <mesh key={i} ref={(el) => (wRefs.current[i] = el)} geometry={G.ring} material={waveMat.clone()} rotation={[-Math.PI / 2, 0, 0]} visible={false} />
      ))}
    </>
  );
}
