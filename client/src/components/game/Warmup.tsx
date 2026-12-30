import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useProgress } from "@react-three/drei";
import * as THREE from "three";
import { create } from "zustand";
import { useArcadeGame, type Enemy } from "@/lib/stores/useArcadeGame";
import { cityTheme } from "./cityThemes";
import { ENTRANCES_WARM, FoeBody, useFaces } from "./Enemies";
import { ComicPowerUp } from "./ComicPowerUp";
import { EnemyBullet } from "./Bullets";
import { GrenadeModel } from "./Grenades";
import { ScoreFx } from "./FloatingScores";
import { PowerGlow } from "./PowerGlow";
import { noteScene, releaseUnused } from "./release";
import { Motorbike } from "./Motorbike";
import { KenneyCar } from "./KenneyCar";
import { Carriage, Rider } from "./Traffic";

// La gráfica prepara cada dibujo nuevo (shader, texturas y formas) la primera vez que lo ve, y eso da un tirón. Aquí se
// adelanta con la pantalla tapada: la de carga al abrir el juego, el cartel de cada nivel y el arranque de cada huida.
//  1. se montan escondidos un ejemplar de cada enemigo, poder, bala y explosión, además de todo lo que ya hay en la escena;
//  2. se piden todos los shaders a la vez y se espera a que estén;
//  3. se dibuja todo una vez, bajo el suelo.
// Lo que se cree nuevo y salga en mitad de la partida hay que añadirlo a Showroom.
export const useWarm = create<{ ready: boolean; booted: boolean; part: number }>(() => ({ ready: false, booted: false, part: 0 }));
const LIMIT = 12; // segundos: pase lo que pase, no se espera más
const target: { value?: THREE.WebGLRenderTarget | null } = {};
const dot = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3));
const dotMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, fog: false });
type Program = { isReady?: () => boolean; getUniforms: () => unknown };
const used = new WeakSet<object>();

export function Warmup({ riding }: { riding: boolean }) {
  const { gl, scene, camera } = useThree();
  const room = useRef<THREE.Group>(null);
  const [open, setOpen] = useState(true);
  const s = useRef({ step: 0, frames: 0, since: performance.now(), textures: [] as THREE.Texture[], total: 1 });
  useLayoutEffect(() => {
    useWarm.setState({ ready: false, part: 0 });
    return () => useWarm.setState({ ready: true });
  }, []);
  useEffect(() => {
    // Si algo falla, el juego no se queda esperando
    const t = window.setTimeout(() => useWarm.setState({ ready: true, booted: true, part: 1 }), LIMIT * 1000);
    return () => clearTimeout(t);
  }, []);

  useFrame(() => {
    const w = s.current, all = gl.info.programs as unknown as Program[];
    if (w.step === 4) return void (++w.frames % 30 === 0 && noteScene(scene));
    w.frames++;
    if (w.step === 0) {
      // Todo cargado y el lienzo de verdad conocido (los shaders dependen de él)
      if (w.frames < 4 || target.value === undefined || (useProgress.getState().active && performance.now() - w.since < 8000)) return;
      // Primero se suelta lo del sitio anterior
      for (const o of releaseUnused(scene)) used.delete(o);
      const seen = new Set<THREE.Texture>();
      scene.traverse((o) => {
        for (const m of ([] as THREE.Material[]).concat((o as THREE.Mesh).material ?? [])) {
          for (const v of Object.values(m)) if (v instanceof THREE.Texture && !(v as unknown as { isRenderTargetTexture?: boolean }).isRenderTargetTexture && !used.has(v) && v.image) seen.add(v);
        }
      });
      w.textures = Array.from(seen);
      const before = gl.getRenderTarget();
      gl.setRenderTarget(target.value);
      // (hay piezas vacías a la espera de su forma: esas no)
      const full = { traverse: (f: (o: THREE.Object3D) => void) => scene.traverse((o) => ((o as THREE.Mesh).material && !(o as THREE.Mesh).geometry ? undefined : f(o))), traverseVisible: () => {} };
      try {
        gl.compile(full as unknown as THREE.Object3D, camera, scene);
      } catch (e) {
        console.warn("Preparación de shaders:", e); // se prepararán al verse, como antes
      }
      gl.setRenderTarget(before);
      w.total = w.textures.length + all.filter((p) => !used.has(p)).length || 1;
      w.step = 1;
    } else if (w.step === 1) {
      for (const t of w.textures.splice(0, 4)) gl.initTexture(t), used.add(t);
      let left = w.textures.length, n = 0;
      for (const p of all) {
        if (used.has(p)) continue;
        if (n < 8 && (!p.isReady || p.isReady())) p.getUniforms(), used.add(p), n++;
        else left++;
      }
      useWarm.setState({ part: Math.max(0, 1 - left / w.total) });
      if (!left) (w.step = 2), (w.frames = 0);
    } else if (w.step === 2) {
      // Un par de imágenes con todo puesto, bajo el suelo
      if (room.current) {
        room.current.visible = true;
        room.current.traverse((o) => void (o.frustumCulled = false));
      }
      if (w.frames > 3) {
        w.step = 4;
        setOpen(false);
        useWarm.setState({ ready: true, booted: true, part: 1 });
      }
    }
  });
  return (
    <>
      <mesh geometry={dot} material={dotMat} frustumCulled={false} onBeforeRender={(r) => void (target.value = r.getRenderTarget())} />
      {open && (
        <group ref={room} visible={false} position={[0, -60, 0]}>
          <Suspense fallback={null}><Showroom riding={riding} /></Suspense>
        </group>
      )}
    </>
  );
}

const AT = { x: 0, y: 0, z: 0 };
const foe = (type: Enemy["type"], more: Partial<Enemy> = {}): Enemy => ({ id: `muestra ${type}${more.fx ?? ""}`, type, position: AT, health: 1, maxHealth: 2, shootTimer: 9, movePattern: "straight", spawnTime: 0, initialX: 1, ...more });
const NO_LEGS = { current: [] };
const NOBODY = { current: null } as React.RefObject<THREE.Object3D>;

function Showroom({ riding }: { riding: boolean }) {
  const level = useArcadeGame((s) => s.level), faces = useFaces();
  const boom = (
    <>
      <GrenadeModel position={AT} exploding={false} explosionProgress={0} />
      <GrenadeModel position={AT} exploding explosionProgress={0.3} />
    </>
  );
  if (riding) return boom;
  const city = level <= 6 && !!cityTheme(level);
  return (
    <>
      {boom}
      {city && (["militante", "scooter", "booth", "petardero", "liberado"] as const).map((t) => <FoeBody key={t} enemy={foe(t)} level={level} faces={faces} />)}
      {city && ENTRANCES_WARM.map((fx) => <FoeBody key={fx} enemy={foe("politician", { fx })} level={level} faces={faces} />)}
      {(["tripleShot", "speedBoost", "powerShot", "rapidFire", "grenade"] as const).map((k) => <ComicPowerUp key={k} kind={k} />)}
      {(["tripleShot", "speedBoost", "powerShot", "rapidFire"] as const).map((type, i) => <PowerGlow key={type} powerUp={{ type, startedAt: 0, expiresAt: 1e9, duration: 1e9 }} slot={i} target={NOBODY} />)}
      <EnemyBullet id="muestra" bullet={{ id: "muestra", position: AT, direction: { x: 0, y: 0, z: 1 }, speed: 0, fromPlayer: false }} />
      <Motorbike />
      <Rider jacket="#3a3a48" />
      {level === 5 && <Carriage legs={NO_LEGS} />}
      <KenneyCar model={level === 5 ? "taxi-svq" : "sedan"} lights={level === 5} />
      {[100, 0, -1].map((points) => <ScoreFx key={points} popup={{ id: `muestra${points}`, position: AT, points, lifetime: 1, maxLifetime: 1.2 }} />)}
    </>
  );
}

// Pantalla de carga al abrir el juego, y la barra en los carteles de nivel si hiciera falta esperar
export function WarmScreen() {
  const { booted, ready, part } = useWarm();
  const moving = useArcadeGame((s) => s.isLevelTransitioning);
  useEffect(() => {
    if (booted) return;
    // Mientras carga no se puede empezar
    const stop = (e: Event) => (e.stopPropagation(), e.preventDefault());
    window.addEventListener("keydown", stop, true);
    return () => window.removeEventListener("keydown", stop, true);
  }, [booted]);
  if (booted && (ready || !moving)) return null;
  const bar = (
    <div style={{ width: "min(420px, 70vw)", height: 22, background: "#140d12", border: "4px solid #140d12", boxShadow: "6px 6px 0 rgba(20,13,18,.6)" }}>
      <div style={{ width: `${Math.round(6 + part * 94)}%`, height: "100%", background: "#ffd23a", transition: "width .2s" }} />
    </div>
  );
  if (booted) return <div style={{ position: "fixed", bottom: "12%", left: 0, right: 0, display: "flex", justifyContent: "center", zIndex: 1001, pointerEvents: "none" }}>{bar}</div>;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2000, display: "flex", flexDirection: "column", gap: 22, alignItems: "center", justifyContent: "center", background: "radial-gradient(circle at 50% 45%, #e8392f 0%, #a3201c 100%)" }}>
      <div style={{ background: "#ffd23a", color: "#140d12", border: "5px solid #140d12", boxShadow: "8px 8px 0 #140d12", padding: "10px 28px", transform: "rotate(-3deg)", font: "900 clamp(24px, 4vw, 46px) Inter, sans-serif" }}>PREPARANDO LA HUIDA…</div>
      {bar}
    </div>
  );
}
