import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useArcadeGame, type Bullet, type PlayerBulletStyle } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { muzzleOffset } from "@/lib/stores/playerPositionRef";

// Trazadoras del jugador: alargadas y brillantes, cada estilo con su color
const PLAYER_BULLET_COLORS: Record<PlayerBulletStyle, string> = {
  default: "#ffe14a",
  triple: "#ff2f66", // el rojo del aro de x3 (ver PowerGlow)
  power: "#ff6a00",
  rapid: "#a63dff", // el violeta del aro de RATATÁ
};
const PLAYER_BULLET_SCALE: Record<PlayerBulletStyle, number> = { default: 1, triple: 1.1, power: 1.7, rapid: 1 };

// Trazadora de shooter moderno: núcleo blanco incandescente, halo de color y estela que se desvanece.
// Todo con mezcla aditiva para que brille. La estela sale hacia atrás (-z local).
const TRAIL_LEN = 2.2;
function trailTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 32;
  const g = c.getContext("2d")!;
  for (let y = 0; y < 32; y++) {
    const v = 1 - Math.abs(y - 15.5) / 16;
    const grad = g.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.7, `rgba(255,255,255,${0.55 * v * v})`);
    grad.addColorStop(0.95, `rgba(255,255,255,${v * v})`);
    grad.addColorStop(1, `rgba(255,255,255,${v})`);
    g.fillStyle = grad;
    g.fillRect(0, y, 256, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Dos planos cruzados (horizontal y vertical) para que la estela se vea desde la cámara alta
const trailGeo = mergeGeometries([
  new THREE.PlaneGeometry(TRAIL_LEN, 0.5).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0, -TRAIL_LEN / 2),
  new THREE.PlaneGeometry(TRAIL_LEN, 0.5).rotateY(Math.PI / 2).translate(0, 0, -TRAIL_LEN / 2),
])!;
const glowGeo = new THREE.PlaneGeometry(0.85, 0.85).rotateX(-Math.PI / 2);
// Proyectil corto (bala), no una raya larga
const coreGeo = new THREE.CapsuleGeometry(0.09, 0.14, 4, 10).rotateX(Math.PI / 2);
let textures: { trail: THREE.Texture; glow: THREE.Texture } | null = null;
const getTextures = () => (textures ??= { trail: trailTexture(), glow: glowTexture() });
const additive = (map: THREE.Texture, color: string) =>
  new THREE.MeshBasicMaterial({ map, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const coreMat = new THREE.MeshBasicMaterial({ color: "#fffbe8", toneMapped: false });
// Con x3 y RATATÁ la propia bala va del color del aro; y su estela y halo tiñen en vez de solo
// sumar luz, para que el color aguante también sobre la arena clara
const PLAYER_CORES: Partial<Record<PlayerBulletStyle, THREE.Material>> = {
  triple: new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff6a90").multiplyScalar(2.2), toneMapped: false }),
  rapid: new THREE.MeshBasicMaterial({ color: new THREE.Color("#c98aff").multiplyScalar(2.2), toneMapped: false }),
};
const tinted = (map: THREE.Texture, color: string) => {
  const m = additive(map, color);
  m.blending = THREE.NormalBlending;
  m.color.multiplyScalar(1.7); // brilla como el neón del aro
  return m;
};

const PLAYER_STYLES: PlayerBulletStyle[] = ["default", "triple", "power", "rapid"];
const MAX_PLAYER_BULLETS_PER_STYLE = 120;

// ---------- Balas enemigas ----------
// Las posiciones del almacén se actualizan cada dos fotogramas; para que se muevan con
// fluidez, al dibujarlas se adelantan lo que han avanzado desde que se creó ese dato.
const born = new WeakMap<Bullet, number>();
export function liveOffset(b: Bullet, now: number) {
  let t0 = born.get(b);
  if (t0 === undefined) born.set(b, (t0 = now));
  return Math.min(now - t0, 0.08) * b.speed;
}

// Rayo de plasma magenta: núcleo blanco alargado, funda brillante, halo que late y estela
const orbInk = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const orbCore = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false });
let enemyMats: { glow: THREE.Material; trail: THREE.Material; sheath: THREE.Material; hot: THREE.Material; banana: THREE.Material; rose: THREE.Material } | null = null;
const getEnemyMats = () => {
  if (enemyMats) return enemyMats;
  const t = getTextures();
  return (enemyMats = {
    glow: additive(t.glow, "#d64cff"),
    trail: additive(t.trail, "#d23cff"),
    // Opaca (no aditiva) para que se vea igual sobre asfalto oscuro que sobre arena clara
    sheath: new THREE.MeshBasicMaterial({ color: "#e040ff", toneMapped: false }),
    hot: additive(t.glow, "#ffffff"),
    banana: additive(t.trail, "#ffd23a"),
    rose: additive(t.trail, "#ff2a6a"),
  });
};
const ballGeo = new THREE.SphereGeometry(0.2, 14, 10);
const ballInk = new THREE.MeshBasicMaterial({ color: "#2a0a33", side: THREE.BackSide });
const MAGENTA = new THREE.Color("#e040ff");
const GLOW = new THREE.Color("#d64cff");
const RED = new THREE.Color("#ff2a1a");
const RED_GLOW = new THREE.Color("#ff3a20");
// Retrasos (s) de las copias de la estela, de la más cercana a la más lejana
const GHOSTS = [0.02, 0.04, 0.06, 0.08, 0.1];
const ghostMats = (() => {
  const make = (c: string) =>
    GHOSTS.map((_, i) => {
      const mm = new THREE.MeshBasicMaterial({ map: getTextures().glow, color: c, transparent: true, opacity: 0.55 * (1 - i / GHOSTS.length), depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      return mm;
    });
  return { orb: make("#e040ff"), banana: make("#ffd23a"), rose: make("#ff2a6a") };
})();
const bananaGeo = new THREE.CapsuleGeometry(0.15, 0.5, 4, 8);
const stemGeo = new THREE.BoxGeometry(0.1, 0.18, 0.06);
const roseGeo = new THREE.SphereGeometry(0.2, 10, 8);
const petalGeo = new THREE.ConeGeometry(0.12, 0.15, 6);
const stalkGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6);
const flat = (c: string) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const bananaMat = flat("#ffdd00");
const brownMat = flat("#8B4513");
const roseMat = flat("#ff0040");
const greenMat = flat("#228B22");

export function EnemyBullet({ id, bullet }: { id: string; bullet: Bullet }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const start = useRef<{ t: number; x: number; y: number; z: number } | null>(null);
  const spin = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const ghosts = useRef<(THREE.Mesh | null)[]>([]);
  // Materiales propios para poder enrojecer este proyectil al acercarse al jugador
  const m = getEnemyMats();
  const mats = useMemo(() => ({ sheath: (m.sheath as THREE.MeshBasicMaterial).clone(), glow: (m.glow as THREE.MeshBasicMaterial).clone(), ghosts: ghostMats.orb.map((g) => g.clone()) }), [m]);
  useEffect(() => () => {
    mats.sheath.dispose();
    mats.glow.dispose();
    mats.ghosts.forEach((g) => g.dispose());
  }, [mats]);
  // Todos los enemigos disparan el mismo proyectil (antes plátanos y rosas en algunos niveles)
  const kind = "orb" as "orb" | "banana" | "rose";
  const seed = useMemo(() => Math.random() * 10, []);
  const ref = useRef(bullet);
  ref.current = bullet;

  useFrame((state) => {
    // Siempre el dato más reciente del almacén (no esperar a que React vuelva a pintar)
    const b = useArcadeGame.getState().bullets.find((x) => x.id === id) ?? ref.current;
    const g = root.current;
    if (!g) return;
    const now = performance.now() / 1000;
    const k = liveOffset(b, now);
    g.position.set(b.position.x + b.direction.x * k, b.position.y, b.position.z + b.direction.z * k);
    g.rotation.y = Math.atan2(b.direction.x, b.direction.z);
    // Salida: la bala nace pequeña y crece en una décima de segundo (las chispas las pone Vfx)
    if (!start.current) start.current = { t: now, x: g.position.x, y: g.position.y, z: g.position.z };
    const age = now - start.current.t;
    if (body.current) body.current.scale.setScalar(Math.min(1, 0.25 + age / 0.1));

    // Estela: las balas van en línea recta, así que las copias se colocan detrás, a la
    // distancia que la bala recorre en cada retraso (sin pasar del punto de salida)
    const travelled = Math.hypot(g.position.x - start.current.x, g.position.z - start.current.z);
    GHOSTS.forEach((lag, i) => {
      const gm = ghosts.current[i];
      if (!gm) return;
      const d = b.speed * lag;
      gm.visible = d < travelled;
      gm.position.set(g.position.x - b.direction.x * d, g.position.y, g.position.z - b.direction.z * d);
      gm.scale.setScalar((kind === "orb" ? 1.4 : 1.1) * (0.9 * (1 - i / GHOSTS.length) + 0.2));
    });

    // Se pone roja al acercarse al jugador (aviso de peligro)
    const dist = Math.hypot(g.position.x - playerWorldPosition.x, g.position.z - playerWorldPosition.z);
    const danger = THREE.MathUtils.clamp(1 - (dist - 2.5) / 6, 0, 1);
    mats.sheath.color.copy(MAGENTA).lerp(RED, danger);
    mats.glow.color.copy(GLOW).lerp(RED_GLOW, danger);
    for (const gm of mats.ghosts) gm.color.copy(MAGENTA).lerp(RED, danger);

    const t = state.clock.elapsedTime + seed;
    if (glow.current) glow.current.scale.setScalar(1.3 + danger * 0.35 + Math.sin(t * (22 + danger * 18)) * 0.12);
    if (spin.current) spin.current.rotation.z = t * (kind === "banana" ? 14 : 6);
  });

  return (
    <>
    {/* Estela sutil: unas pocas copias tenues de la bola en las posiciones por las que acaba
        de pasar, cada vez más pequeñas y transparentes */}
    {GHOSTS.map((_, i) => (
      <mesh key={i} ref={(el) => (ghosts.current[i] = el)} geometry={glowGeo} material={mats.ghosts[i]} visible={false} renderOrder={4} />
    ))}
    <group ref={root} scale={kind === "orb" ? 1.6 : 1.2}>
    <group ref={body}>
      <mesh ref={glow} geometry={glowGeo} material={mats.glow} scale={1.3} renderOrder={6} />
      {kind === "orb" && (
        // Proyectil de energía: bola magenta con núcleo blanco y halo
        <>
          <mesh geometry={ballGeo} material={ballInk} scale={1.22} />
          <mesh geometry={ballGeo} material={mats.sheath} renderOrder={8} />
          <mesh geometry={ballGeo} material={orbCore} scale={0.55} renderOrder={9} />
        </>
      )}
      {kind === "banana" && (
        <group ref={spin}>
          <group rotation={[0, 0, Math.PI / 4]}>
            <mesh geometry={bananaGeo} material={bananaMat} />
            <mesh geometry={bananaGeo} material={orbInk} scale={1.15} />
            <mesh geometry={stemGeo} material={brownMat} position={[0, 0.42, 0]} />
          </group>
        </group>
      )}
      {kind === "rose" && (
        <group ref={spin}>
          <mesh geometry={roseGeo} material={roseMat} />
          <mesh geometry={roseGeo} material={orbInk} scale={1.2} />
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} geometry={petalGeo} material={roseMat} position={[Math.cos(i * 1.57) * 0.15, Math.sin(i * 1.57) * 0.15, 0]} rotation={[0, 0, i * 1.57 - Math.PI / 2]} />
          ))}
          <mesh geometry={stalkGeo} material={greenMat} position={[0, -0.25, 0]} />
        </group>
      )}
    </group>
    </group>
    </>
  );
}

export function Bullets() {
  const muzzleGroup = useRef<THREE.Group>(null);
  const bullets = useArcadeGame(s => s.bullets);
  const updateBullets = useArcadeGame(s => s.updateBullets);
  const isLevelTransitioning = useArcadeGame(s => s.isLevelTransitioning);
  const frameCounter = useRef(0);
  const pendingDelta = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const playerBuckets = useMemo(
    () => ({
      default: [] as Bullet[],
      triple: [] as Bullet[],
      power: [] as Bullet[],
      rapid: [] as Bullet[],
    }),
    []
  );
  const refDefault = useRef<THREE.InstancedMesh>(null);
  const refTriple = useRef<THREE.InstancedMesh>(null);
  const refPower = useRef<THREE.InstancedMesh>(null);
  const refRapid = useRef<THREE.InstancedMesh>(null);
  const refs: Record<PlayerBulletStyle, React.RefObject<THREE.InstancedMesh>> = {
    default: refDefault,
    triple: refTriple,
    power: refPower,
    rapid: refRapid,
  };
  const trailRefs = useRef<Partial<Record<PlayerBulletStyle, THREE.InstancedMesh | null>>>({});
  const glowRefs = useRef<Partial<Record<PlayerBulletStyle, THREE.InstancedMesh | null>>>({});
  const layerMats = useMemo(() => {
    const t = getTextures();
    const out = {} as Record<PlayerBulletStyle, { trail: THREE.Material; glow: THREE.Material }>;
    for (const st of PLAYER_STYLES) {
      const layer = PLAYER_CORES[st] ? tinted : additive;
      out[st] = { trail: layer(t.trail, PLAYER_BULLET_COLORS[st]), glow: layer(t.glow, PLAYER_BULLET_COLORS[st]) };
    }
    return out;
  }, []);
  
  useFrame((_, rawDelta) => {
    muzzleGroup.current?.position.set(muzzleOffset.x, muzzleOffset.y, Math.max(0, muzzleOffset.z - 0.5));
    // Pausar durante transiciones de nivel
    if (isLevelTransitioning) return;
    
    frameCounter.current++;
    // Optimización: el almacén se actualiza cada 2 fotogramas, pero con el tiempo de los
    // dos (antes solo contaba uno y las balas iban a la mitad de su velocidad)
    pendingDelta.current += Math.min(rawDelta, 0.05);
    if (frameCounter.current % 2 !== 0) return;
    const delta = Math.min(pendingDelta.current, 0.1);
    pendingDelta.current = 0;
    // Siempre la lista actual del almacén: la del último pintado de React podía ir con retraso,
    // y al escribirla se perdían o retrocedían balas recién disparadas (parecían atascarse)
    const bullets = useArcadeGame.getState().bullets;
    if (bullets.length === 0) return;
    
    const playerZ = playerWorldPosition.z;
    let needsUpdate = false;
    const updatedBullets: Bullet[] = [];
    
    for (let i = 0; i < bullets.length; i++) {
      const bullet = bullets[i];
      const newX = bullet.position.x + bullet.direction.x * bullet.speed * delta;
      const newY = bullet.position.y + bullet.direction.y * bullet.speed * delta;
      const newZ = bullet.position.z + bullet.direction.z * bullet.speed * delta;
      
      const maxDistanceBehind = bullet.fromPlayer ? 25 : 5;
      const maxDistanceAhead = 50; // antes 20 para las enemigas: las disparadas desde arriba de la pantalla se borraban al salir
      const isBehindPlayer = newZ < playerZ - maxDistanceBehind;
      const tooFarAhead = newZ > playerZ + maxDistanceAhead;
      
      if (Math.abs(newX) < 40 && !isBehindPlayer && !tooFarAhead && Math.abs(newY) < 20) {
        if (newX !== bullet.position.x || newY !== bullet.position.y || newZ !== bullet.position.z) {
          needsUpdate = true;
        }
        updatedBullets.push({
          ...bullet,
          position: { x: newX, y: newY, z: newZ }
        });
      } else {
        needsUpdate = true;
      }
    }
    
    if (needsUpdate) {
      updateBullets(updatedBullets);
    }
  });
  
  // Las trazadoras del jugador se colocan cada fotograma (con el mismo adelanto que las enemigas)
  useFrame(() => {
    const bullets = useArcadeGame.getState().bullets;
    const now = performance.now() / 1000;
    playerBuckets.default.length = 0;
    playerBuckets.triple.length = 0;
    playerBuckets.power.length = 0;
    playerBuckets.rapid.length = 0;
    
    for (let i = 0; i < bullets.length; i++) {
      const bullet = bullets[i];
      if (bullet.fromPlayer) {
        const style = bullet.style ?? "default";
        playerBuckets[style].push(bullet);
      }
    }
    
    PLAYER_STYLES.forEach((style) => {
      const mesh = refs[style].current;
      const trail = trailRefs.current[style];
      const glow = glowRefs.current[style];
      if (!mesh || !trail || !glow) return;
      const bucket = playerBuckets[style];
      const count = Math.min(bucket.length, MAX_PLAYER_BULLETS_PER_STYLE);
      const k = PLAYER_BULLET_SCALE[style];
      for (let i = 0; i < count; i++) {
        const b = bucket[i];
        const yaw = Math.atan2(b.direction.x, b.direction.z);
        const ko = liveOffset(b, now);
        const bx = b.position.x + b.direction.x * ko;
        const bz = b.position.z + b.direction.z * ko;
        // Estela fugaz: crece al salir del cañón y a los pocos metros se encoge
        // hasta quedar en una colita, de modo que solo se ve el proyectil
        const d = bz - playerWorldPosition.z;
        const grow = Math.min(1, Math.max(0.05, d / 1.2));
        const fade = Math.min(1, Math.max(0.12, 1 - (d - 2) / 4));
        const travelled = grow * fade;
        dummy.position.set(bx, b.position.y, bz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(k);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        dummy.scale.set(k * 0.8, k, k * travelled * 0.32); // estela corta y sutil
        dummy.updateMatrix();
        trail.setMatrixAt(i, dummy.matrix);
        dummy.scale.setScalar(k);
        dummy.updateMatrix();
        glow.setMatrixAt(i, dummy.matrix);
      }
      dummy.position.set(0, -999, 0);
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      for (let i = count; i < MAX_PLAYER_BULLETS_PER_STYLE; i++) {
        mesh.setMatrixAt(i, dummy.matrix);
        trail.setMatrixAt(i, dummy.matrix);
        glow.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      trail.instanceMatrix.needsUpdate = true;
      glow.instanceMatrix.needsUpdate = true;
    });
  });
  
  const enemyBullets = useMemo(() => bullets.filter((b) => !b.fromPlayer), [bullets]);
  
  return (
    <group>
      {/* Las balas del jugador se dibujan desplazadas hasta la boca del fusil */}
      <group ref={muzzleGroup}>
      {PLAYER_STYLES.map((style) => (
        <group key={style}>
          <instancedMesh ref={(el) => (trailRefs.current[style] = el)} args={[trailGeo, layerMats[style].trail, MAX_PLAYER_BULLETS_PER_STYLE]} frustumCulled={false} renderOrder={5} />
          <instancedMesh ref={(el) => (glowRefs.current[style] = el)} args={[glowGeo, layerMats[style].glow, MAX_PLAYER_BULLETS_PER_STYLE]} frustumCulled={false} renderOrder={6} />
          <instancedMesh ref={refs[style]} args={[coreGeo, PLAYER_CORES[style] ?? coreMat, MAX_PLAYER_BULLETS_PER_STYLE]} frustumCulled={false} renderOrder={7} />
        </group>
      ))}
      </group>
      {/* Cada bala enemiga se coloca a sí misma en el mundo (antes se sumaba dos veces la
          posición y aparecían lejos del enemigo que disparaba) */}
      {enemyBullets.map((bullet) => (
        <EnemyBullet key={bullet.id} id={bullet.id} bullet={bullet} />
      ))}
    </group>
  );
}

// ---------- El mismo proyectil enemigo, para otras partes del juego (p. ej. la policía de la
// minifase en moto). Se coloca a mano cada fotograma con place(). ----------
export type OrbHandle = { place: (x: number, y: number, z: number, dx: number, dz: number, speed: number, travelled: number, distToPlayer: number, t: number) => void; hide: () => void };
export const EnemyOrb = React.forwardRef<OrbHandle>(function EnemyOrb(_, ref) {
  const root = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const ghosts = useRef<(THREE.Mesh | null)[]>([]);
  const m = getEnemyMats();
  const mats = useMemo(() => ({ sheath: (m.sheath as THREE.MeshBasicMaterial).clone(), glow: (m.glow as THREE.MeshBasicMaterial).clone(), ghosts: ghostMats.orb.map((g) => g.clone()) }), [m]);
  React.useImperativeHandle(ref, () => ({
    place(x, y, z, dx, dz, speed, travelled, dist, t) {
      const g = root.current;
      if (!g) return;
      g.visible = true;
      g.position.set(x, y, z);
      g.rotation.y = Math.atan2(dx, dz);
      GHOSTS.forEach((lag, i) => {
        const gm = ghosts.current[i];
        if (!gm) return;
        const d = speed * lag;
        gm.visible = d < travelled;
        gm.position.set(x - dx * d, y, z - dz * d);
        gm.scale.setScalar(1.4 * (0.9 * (1 - i / GHOSTS.length) + 0.2));
      });
      const danger = THREE.MathUtils.clamp(1 - (dist - 2.5) / 6, 0, 1);
      mats.sheath.color.copy(MAGENTA).lerp(RED, danger);
      mats.glow.color.copy(GLOW).lerp(RED_GLOW, danger);
      for (const gm of mats.ghosts) gm.color.copy(MAGENTA).lerp(RED, danger);
      if (glow.current) glow.current.scale.setScalar(1.3 + danger * 0.35 + Math.sin(t * (22 + danger * 18)) * 0.12);
    },
    hide() {
      if (root.current) root.current.visible = false;
      ghosts.current.forEach((gm) => gm && (gm.visible = false));
    },
  }), [mats]);
  return (
    <>
      {GHOSTS.map((_, i) => (
        <mesh key={i} ref={(el) => (ghosts.current[i] = el)} geometry={glowGeo} material={mats.ghosts[i]} visible={false} renderOrder={4} />
      ))}
      <group ref={root} visible={false}>
        <group scale={1.6}>
          <mesh ref={glow} geometry={glowGeo} material={mats.glow} scale={1.3} renderOrder={6} />
          <mesh geometry={ballGeo} material={ballInk} scale={1.22} />
          <mesh geometry={ballGeo} material={mats.sheath} renderOrder={8} />
          <mesh geometry={ballGeo} material={orbCore} scale={0.55} renderOrder={9} />
        </group>
      </group>
    </>
  );
});
