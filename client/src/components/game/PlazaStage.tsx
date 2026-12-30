import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame, type PowerUp } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerSafe, playerSlip, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { say } from "@/lib/voices";
import { fightMix, sfxScene, startCrowd } from "@/lib/retroSfx";
import { Ink, toonRamp } from "./comic";
import { kinded } from "./surface";
import { PLAZA_CAM } from "./Camera";
import { JEFA, jefa, resetJefa } from "./jefa";
import { FIN, endFinale, finale, startFinale } from "./finaleMoves";
import { Finale } from "./Finale";
import { scene as intro } from "./introMoves";
import { curtain } from "./SpeedTransition";
import { CZ, PLAZA_LEVEL, RING, S7, endShow, feel, glare, isBoss, plaza, resetPlaza, show, startShow, stepMood } from "./plaza";

// Lo que pasa en la plaza: la escena de entrada, cómo reacciona el público a la pelea y lo que tira.
const { lerp, clamp, smoothstep: smooth } = THREE.MathUtils;
export function PlazaStage() {
  const level = useArcadeGame((s) => s.level);
  const riding = useArcadeGame((s) => !!s.ride);
  return level === PLAZA_LEVEL && !riding ? <Stage /> : null;
}

// ---- Objetos que vuelan ----
type Kind = "tomato" | "cushion" | "gift";
type Item = { on: boolean; kind: Kind; t: number; fly: number; x0: number; y0: number; z0: number; x1: number; z1: number; down: number; used: boolean; seed: number };
const GIFTS: PowerUp["type"][] = ["tripleShot", "grenade", "rapidFire", "powerShot", "grenade", "speedBoost"];
const LIE = 4.5; // segundos que dura en el suelo lo que tiran
const slip = () => {
  if (playerSafe() || playerSlip.t > 0) return false;
  playerSlip.t = 0.7;
  playerSlip.dir = Math.random() < 0.5 ? -1 : 1;
  useAudio.getState().playDodge?.();
  return true;
};
const toon = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: toonRamp });
const splat = (() => {
  const s = new THREE.Shape(), n = 18;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, r = i % 2 ? 0.95 : 0.55 + ((i * 37) % 10) / 45; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  return new THREE.ShapeGeometry(s);
})();

const pos = new THREE.Vector3(), look = new THREE.Vector3(), p2 = new THREE.Vector3(), l2 = new THREE.Vector3();
function Stage() {
  const { camera } = useThree();
  const cinema = useArcadeGame((s) => s.phase === "cinema");
  const run = useRef({ entered: false, hp: 0, lives: 0, armor: 0, raging: false, dead: false, nextWave: 9, nextBad: 7, nextGift: 5, gift: 0, ole: -9, crowd: null as ReturnType<typeof startCrowd>, was: 0 });
  const items = useMemo<Item[]>(() => Array.from({ length: 7 }, () => ({ on: false, kind: "tomato", t: 0, fly: 1, x0: 0, y0: 0, z0: 0, x1: 0, z1: 0, down: 0, used: false, seed: 0 })), []);
  const warn = useRef<(THREE.Mesh | null)[]>([]), refs = useRef<(THREE.Group | null)[]>([]), marks = useRef<(THREE.Mesh | null)[]>([]), stains = useRef<(THREE.Mesh | null)[]>([]), puffs = useRef<(THREE.Mesh | null)[]>([]);
  const M = useMemo(() => ({
    tomato: toon("#e8291c"), leaf: toon("#3c9a3c"), cushion: toon("#e0a020"), stripe: toon("#c4121f"), gift: toon("#37a84a"), ribbon: toon("#ffd34d"),
    mark: new THREE.MeshBasicMaterial({ color: "#ff2a1a", transparent: true, opacity: 0.5, depthWrite: false }), good: new THREE.MeshBasicMaterial({ color: "#8dff6a", transparent: true, opacity: 0.55, depthWrite: false }),
    fill: new THREE.MeshBasicMaterial({ color: "#ff2a1a", transparent: true, opacity: 0.2, depthWrite: false }),
    stain: new THREE.MeshBasicMaterial({ color: "#a3150d", transparent: true, opacity: 0.9, depthWrite: false }), smoke: kinded(new THREE.MeshToonMaterial({ color: "#cfc6e4", gradientMap: toonRamp, transparent: true, opacity: 0.62, depthWrite: false }), "none"),
  }), []);

  useEffect(() => {
    resetPlaza();
    const r = run.current;
    return () => {
      fightMix(false);
      r.crowd?.stop();
      r.crowd = null;
      jefa.id = "";
      if (show.on) endShow(true);
    };
  }, []);
  // Al salir de la escena, la lente vuelve a la del juego
  useEffect(() => {
    if (!cinema) return;
    const cam = camera as THREE.PerspectiveCamera;
    return () => {
      cam.fov = 60;
      cam.updateProjectionMatrix();
    };
  }, [cinema, camera]);

  const toss = (kind: Kind, x1: number, z1: number) => {
    const it = items.find((q) => !q.on);
    if (!it) return;
    // Sale de la grada de su bando que cae más cerca, dentro de lo que se ve
    const side = kind === "gift" ? 1 : -1, a = side * (0.5 + Math.random() * 1.1), r = RING + 4 + Math.random() * 6;
    const d = Math.hypot(x1, z1 - CZ), k = d > RING - 3.5 ? (RING - 3.5) / d : 1;
    Object.assign(it, { on: true, kind, t: 0, fly: kind === "gift" ? 1.5 : 1.35, x0: Math.sin(a) * r, y0: 5.5, z0: CZ + Math.cos(a) * r, x1: x1 * k, z1: CZ + (z1 - CZ) * k, down: 0, used: false, seed: Math.random() });
  };

  useFrame((_, delta) => {
    const st = useArcadeGame.getState(), dt = Math.min(delta, 0.05), r = run.current, live = st.phase === "playing" || st.phase === "cinema";
    if (st.phase === "paused") return void r.crowd?.set(0);
    plaza.t += dt;
    stepMood(dt);
    const boss = st.enemies.find((e) => e.type === "boss"), px = playerWorldPosition.x, pz = playerWorldPosition.z;
    r.crowd ??= startCrowd();
    const fighting = show.music && !finale.on && !r.dead; // en la pelea manda la música
    fightMix(fighting);
    r.crowd?.set(live && !useAudio.getState().isMuted ? (finale.on && finale.t > FIN.oh + 1.3 && finale.t < FIN.party ? 0 : 1) * (fighting ? 0.11 : 0.16) + (fighting ? 0.08 : 0.12) * Math.max(plaza.friend.jump, plaza.foe.jump) : 0);
    if (!live) return;

    // ---- Entrada ----
    if (!r.entered && boss && st.phase === "playing" && !st.isLevelTransitioning && curtain.target === 0) {
      r.entered = true;
      r.hp = boss.health;
      r.lives = st.lives;
      r.armor = st.armorCharges;
      intro.soldier = true;
      if (show.seen) {
        useAudio.getState().playBossEntrance();
        say([30, 31, 32], 2);
        plaza.gate = 1;
      } else {
        startShow();
        r.was = 0;
      }
    }
    const t = show.on ? (show.t += dt) : show.t, was = r.was, hit = (at: number) => show.on && was < at && t >= at;
    r.was = t;
    if (show.on && boss) {
      if (hit(0.05)) feel("friend", "cheer", 3.2), feel("foe", "boo", 3.2), sfxScene("plazaOvacion", 0.5);
      if (hit(1.1)) plaza.wave = plaza.t;
      if (hit(S7.horns)) feel("friend", "wow", 4.5), feel("foe", "wow", 2.5), sfxScene("plazaClarines", 0.75);
      if (hit(S7.open)) sfxScene("plazaPorton", 0.8);
      if (hit(S7.open + 0.6)) music();
      if (hit(S7.out + 0.7)) feel("foe", "cheer", 3), feel("friend", "scare", 3.6), sfxScene("plazaSusto", 0.55);
      if (hit(S7.roar + 0.7)) line();
      if (hit(S7.roar)) sfxScene("rugido", 0.8), (plaza.shake = 1);
      plaza.gate = smooth(t, S7.open, S7.open + 0.9);
      plaza.smoke = smooth(t, S7.open + 0.2, S7.out) * (1 - smooth(t, S7.stop + 0.6, S7.roar + 1.6));
      plaza.rage += ((t > S7.roar && t < S7.back + 0.4 ? 1 : 0) - plaza.rage) * Math.min(1, dt * 6);
      put(boss.id, lerp(CZ + RING + 9, CZ + 20, smooth(t, S7.out - 0.3, S7.stop)));
      // Sale reptando, se enrosca, se yergue y ruge
      const coil = clamp((t - S7.stop) / (S7.roar - S7.stop), 0, 1), roar = t > S7.roar - 0.15 && t < S7.back + 0.2;
      Object.assign(jefa, { yaw: Math.PI, clip: t < S7.stop ? "Reptar" : coil < 1 ? "Desenroscar" : "Reposo", time: t > S7.stop && coil < 1 ? (1 - coil) * 1.75 : null, gesture: roar ? "rugir" : t < S7.stop ? "senalar" : "punos", laugh: 0, rage: plaza.rage });
      if (t >= S7.end) {
        endShow();
        resetJefa(boss.id);
        r.nextWave = plaza.t + 9;
        r.nextBad = plaza.t + 6;
        r.nextGift = plaza.t + 4;
      } else shoot(t);
    } else if (r.entered && r.was >= S7.end && show.seen && boss && !show.music) {
      // Se la han saltado: el jefe ya está en su sitio y suena su música
      music();
      line();
      plaza.gate = 1;
      plaza.smoke = plaza.rage = 0;
      put(boss.id, CZ + 20);
      resetJefa(boss.id);
      feel("friend", "cheer", 2);
      r.nextWave = plaza.t + 9;
      r.nextBad = plaza.t + 6;
      r.nextGift = plaza.t + 4;
    }
    if (!show.on) plaza.smoke *= 1 - Math.min(1, dt * 2);
    if (finale.on) plaza.rage *= 1 - Math.min(1, dt * 3);
    if (!finale.on || finale.t < FIN.sky - 0.6) glare.fire.multiplyScalar(Math.exp(-dt * 5)); // los fogonazos se apagan
    plaza.shake *= 1 - Math.min(1, dt * 1.6);
    plaza.boss.on = !!boss && (!show.on || t > S7.out - 0.4);
    if (boss) (plaza.boss.x = boss.position.x), (plaza.boss.z = boss.position.z);

    // ---- El público reacciona a la pelea ----
    if (r.entered && !show.on && st.phase === "playing") {
      if (boss && isBoss(boss)) {
        if (boss.health < r.hp && plaza.t - r.ole > 0.9) {
          r.ole = plaza.t;
          feel("friend", "cheer", 1.5);
          feel("foe", "boo", 1.3);
          sfxScene("plazaOle", 0.42, 0.95 + Math.random() * 0.1, 0.3);
        }
        r.hp = boss.health;
        const raging = !!boss.enraged;
        if (raging && !r.raging) feel("friend", "scare", 2.6), feel("foe", "wow", 2.4), sfxScene("plazaSusto", 0.5);
        r.raging = raging;
      } else if (r.hp > 0 && !r.dead) {
        r.dead = true;
        items.forEach((q) => (q.on = false));
        startFinale();
      }
      if (st.lives < r.lives || st.armorCharges < r.armor) {
        feel("friend", "boo", 2);
        feel("foe", "cheer", 2);
        sfxScene("plazaAbucheo", 0.5, 1, 0.3);
      }
      r.lives = st.lives;
      r.armor = st.armorCharges;
      if (r.dead) return;
      plaza.rage += ((r.dead ? 0 : jefa.rage) - plaza.rage) * Math.min(1, dt * 4);
      if (plaza.t > r.nextWave) {
        r.nextWave = plaza.t + 17 + Math.random() * 6;
        plaza.wave = plaza.t;
      }
      if (!r.dead) {
        // Los del jefe: tomates y almohadillas, hacia donde vas a estar
        if (plaza.t > r.nextBad) {
          r.nextBad = plaza.t + 6 + Math.random() * 3;
          const n = 2 + (Math.random() < 0.4 ? 1 : 0);
          for (let i = 0; i < n; i++) toss(Math.random() < 0.65 ? "tomato" : "cushion", px + (i ? (Math.random() - 0.5) * 11 : 0), pz + (i ? (Math.random() - 0.3) * 9 : 0));
        }
        // Los tuyos: munición y granadas, cerca pero con que moverse
        if (plaza.t > r.nextGift) {
          r.nextGift = plaza.t + 9 + Math.random() * 3;
          if (st.powerUps.filter((q) => !q.collected).length < 3) toss("gift", px + (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 5), pz + (Math.random() - 0.4) * 9);
        }
      }
    }

    // ---- Lo que vuela ----
    items.forEach((it, i) => {
      const g = refs.current[i], mark = marks.current[i], stain = stains.current[i];
      if (!g || !mark || !stain) return;
      g.visible = mark.visible = stain.visible = false;
      if (!it.on) return;
      it.t += dt;
      const u = Math.min(1, it.t / it.fly);
      g.children.forEach((c, k) => (c.visible = k === (it.kind === "tomato" ? 0 : it.kind === "cushion" ? 1 : 2)));
      if (u < 1) {
        g.visible = mark.visible = true;
        g.position.set(lerp(it.x0, it.x1, u), lerp(it.y0, 0.3, u) + Math.sin(u * Math.PI) * 7, lerp(it.z0, it.z1, u));
        g.rotation.set(it.t * 7, it.t * 4 + it.seed * 6, 0);
        mark.material = it.kind === "gift" ? M.good : M.mark;
        mark.position.set(it.x1, 0.045, it.z1);
        mark.scale.setScalar((it.kind === "gift" ? 0.9 : 1.1) * (0.35 + 0.65 * u));
        return;
      }
      if (!it.down) {
        it.down = 0.001;
        if (it.kind === "gift") {
          const type = GIFTS[r.gift++ % GIFTS.length];
          st.addPowerUp({ id: `plaza${Math.floor(plaza.t * 100)}`, position: { x: it.x1, y: 0.5, z: it.z1 }, type, collected: false });
          it.on = false;
          return;
        }
        if (it.kind === "tomato") sfxScene("plazaTomate", 0.5, 0.9 + it.seed * 0.25, clamp(-it.x1 / 20, -1, 1));
      }
      it.down += dt;
      if (it.down > LIE) it.on = false;
      const fade = 1 - smooth(it.down, LIE - 0.6, LIE);
      if (it.kind === "tomato") {
        stain.visible = true;
        stain.position.set(it.x1, 0.05 + i * 0.002, it.z1);
        stain.rotation.z = it.seed * 6;
        stain.scale.setScalar((0.75 + Math.min(1, it.down * 9) * 0.35) * fade);
      } else {
        g.visible = true;
        g.position.set(it.x1, 0.16, it.z1);
        g.rotation.set(0, it.seed * 6, 0);
        g.scale.setScalar(fade);
      }
      if (it.down < LIE) g.scale.setScalar(Math.max(0.01, fade));
      // Si te da o lo pisas, resbalas. No quita vida
      if (!it.used && st.phase === "playing" && fade > 0.5 && Math.hypot(px - it.x1, pz - it.z1) < 1) it.used = slip();
      if (it.used && it.kind === "tomato" && it.down < LIE - 0.6) it.down = LIE - 0.6;
    });
    for (const it of items) if (it.on && !it.down) { const g = refs.current[items.indexOf(it)]; g?.scale.setScalar(1); }

    // Avisos en la arena: el círculo del coletazo y la calle de la embestida
    const ring = warn.current[0], fill = warn.current[1], lane = warn.current[2], fight = !show.on && !r.dead && !!boss;
    if (ring && fill && lane) {
      ring.visible = fill.visible = fight && jefa.ring > 0;
      for (const m of [ring, fill]) m.position.set(jefa.x, m === ring ? 0.05 : 0.045, jefa.z);
      ring.scale.setScalar(JEFA.tail.reach);
      fill.scale.setScalar(Math.max(0.01, JEFA.tail.reach * jefa.ring));
      lane.visible = fight && jefa.lane > 0;
      const len = RING * 1.5;
      lane.position.set(jefa.x + Math.sin(jefa.yaw) * len * 0.5, 0.05, jefa.z + Math.cos(jefa.yaw) * len * 0.5);
      lane.rotation.set(-Math.PI / 2, 0, jefa.yaw);
      lane.scale.set(JEFA.charge.hit * 2 * (0.4 + 0.6 * jefa.lane), len, 1);
      M.fill.opacity = 0.16 + (Math.sin(plaza.t * 22) > 0 ? 0.12 : 0) * Math.max(jefa.ring, jefa.lane);
    }

    // Humo de la puerta
    puffs.current.forEach((m, i) => {
      if (!m) return;
      const k = (plaza.t * 0.45 + i * 0.317) % 1, a = i * 2.4;
      m.visible = plaza.smoke > 0.03;
      m.position.set(Math.sin(a) * (0.6 + k * 4.6), 0.25 + k * 3 * (0.25 + (i % 4) * 0.3), CZ + RING - 1 - k * (3 + (i % 5) * 1.3));
      m.scale.setScalar(Math.sin(Math.sqrt(k) * Math.PI) * (0.7 + (i % 3) * 0.35) * plaza.smoke);
    });
  });

  const music = () => {
    show.music = true;
    useAudio.getState().playBossEntrance();
  };
  const line = () => {
    if (!show.spoke) say([30, 31, 32], 1);
    show.spoke = true;
  };
  const put = (id: string, z: number) => useArcadeGame.getState().mutateEnemies((l) => l.map((e) => (e.id === id ? { ...e, position: { x: 0, y: 0.7, z }, initialX: 0, lastEnrageTime: clock.current } : e)));
  const clock = useRef(0);
  useFrame((s) => void (clock.current = s.clock.elapsedTime));

  // ---- La cámara de la escena ----
  const shoot = (t: number) => {
    let fov = 48;
    if (t < 3.3) {
      // Por delante de la grada de los tuyos
      const a = lerp(0.75, 1.75, smooth(t, -0.6, 3.5)), up = smooth(t, 0, 3.3);
      pos.set(Math.sin(a) * (RING - 5.5), lerp(3.6, 6.2, up), CZ + Math.cos(a) * (RING - 5.5));
      look.set(Math.sin(a + 0.32) * (RING + 7), lerp(5, 6, up), CZ + Math.cos(a + 0.32) * (RING + 7));
    } else if (t < S7.open) {
      // La plaza entera, con el palco y la puerta al fondo
      const k = smooth(t, 3.1, S7.open + 0.4);
      pos.set(lerp(-13, -3, k), lerp(17, 9, k), CZ + lerp(-37, -12, k));
      look.set(0, lerp(5, 7, k), CZ + RING + 4);
      fov = 56;
    } else if (t < S7.stop) {
      const k = smooth(t, S7.open, S7.stop);
      pos.set(lerp(3.4, 5.4, k), lerp(1.7, 2.5, k), CZ + lerp(17, 8.5, k));
      look.set(0, lerp(2.9, 3.1, k), CZ + lerp(RING, 21, k));
    } else {
      // Primer plano mientras se yergue y ruge
      const k = smooth(t, S7.stop, S7.roar);
      pos.set(lerp(4.6, 1.5, k), lerp(2.6, 4.3, k), CZ + 20 - lerp(12, 7.6, k));
      look.set(0, lerp(3, 4.7, k), CZ + 20);
      const s = plaza.shake * 0.1;
      pos.x += Math.sin(t * 83) * s;
      pos.y += Math.sin(t * 71) * s;
      // Y de vuelta detrás del soldado
      const b = smooth(t, S7.back, S7.end), z = playerWorldPosition.z;
      pos.lerp(p2.set(playerWorldPosition.x, PLAZA_CAM.y, z + PLAZA_CAM.z), b);
      look.lerp(l2.set(playerWorldPosition.x, 0, z + PLAZA_CAM.look), b);
      fov = lerp(48, 60, b);
    }
    camera.position.copy(pos);
    camera.lookAt(look);
    const cam = camera as THREE.PerspectiveCamera;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  };

  return (
    <>
      <Finale />
      <mesh ref={(el) => (warn.current[0] = el)} material={M.mark} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={3}><ringGeometry args={[0.96, 1, 64]} /></mesh>
      <mesh ref={(el) => (warn.current[1] = el)} material={M.fill} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={3}><circleGeometry args={[1, 64]} /></mesh>
      <mesh ref={(el) => (warn.current[2] = el)} material={M.fill} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={3}><planeGeometry /></mesh>
      {items.map((_, i) => (
        <group key={i}>
          <group ref={(el) => (refs.current[i] = el)} visible={false}>
            <group>
              <mesh material={M.tomato} scale={[0.42, 0.36, 0.42]}><sphereGeometry args={[1, 12, 8]} /><Ink width={0.05} /></mesh>
              <mesh material={M.leaf} position={[0, 0.34, 0]}><coneGeometry args={[0.2, 0.14, 5]} /></mesh>
            </group>
            <group>
              <mesh material={M.cushion}><boxGeometry args={[1, 0.28, 1]} /><Ink width={0.05} /></mesh>
              <mesh material={M.stripe}><boxGeometry args={[1.02, 0.3, 0.3]} /></mesh>
            </group>
            <group>
              <mesh material={M.gift}><boxGeometry args={[0.8, 0.7, 0.8]} /><Ink width={0.05} /></mesh>
              <mesh material={M.ribbon}><boxGeometry args={[0.83, 0.73, 0.2]} /></mesh>
              <mesh material={M.ribbon}><boxGeometry args={[0.2, 0.73, 0.83]} /></mesh>
            </group>
          </group>
          <mesh ref={(el) => (marks.current[i] = el)} material={M.mark} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={3}><ringGeometry args={[0.72, 1, 26]} /></mesh>
          <mesh ref={(el) => (stains.current[i] = el)} material={M.stain} geometry={splat} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={3} />
        </group>
      ))}
      {Array.from({ length: 34 }, (_, i) => (
        <mesh key={i} ref={(el) => (puffs.current[i] = el)} material={M.smoke} visible={false}><icosahedronGeometry args={[0.8, 2]} /></mesh>
      ))}
    </>
  );
}

// Se salta con cualquier tecla o clic
export function PlazaOverlay() {
  const on = useArcadeGame((s) => s.phase === "cinema" && s.level === PLAZA_LEVEL);
  useEffect(() => {
    if (!on) return;
    const t0 = performance.now(), last = finale.on, skip = () => (last ? performance.now() - t0 > FIN.skip * 1000 && endFinale(true) : performance.now() - t0 > 600 && endShow(true));
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || ["Shift", "Control", "Alt", "Meta"].includes(e.key) || /^F\d/.test(e.key)) return;
      if (e.code === "Escape") e.stopImmediatePropagation();
      skip();
    };
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", skip);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", skip);
    };
  }, [on]);
  if (!on) return null;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, fontFamily: "'Inter', sans-serif", userSelect: "none" }}>
      {finale.on && <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: 0, animation: "plaza-flash 0.7s ease-out" }} />}
      <style>{"@keyframes plaza-flash { from { opacity: 0.95; } to { opacity: 0; } } @keyframes plaza-hint { 0%, 100% { opacity: 0; } 12%, 80% { opacity: 0.75; } }"}</style>
      <div style={{ position: "absolute", right: 18, bottom: 14, color: "#fff", fontSize: 13, fontWeight: 600, letterSpacing: 0.5, textShadow: "0 1px 3px #000", opacity: 0, animation: `plaza-hint 5s ${finale.on ? FIN.skip : 1}s ease-in-out` }}>Pulsa para saltar</div>
    </div>
  );
}
