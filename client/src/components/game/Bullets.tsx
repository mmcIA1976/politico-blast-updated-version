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
  triple: "#5fe0ff",
  power: "#ff6a00",
  rapid: "#ffb020",
};
const PLAYER_BULLET_SCALE: Record<PlayerBulletStyle, number> = { default: 1, triple: 1, power: 1.7, rapid: 0.85 };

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
const coreGeo = new THREE.CapsuleGeometry(0.07, 0.5, 3, 8).rotateX(Math.PI / 2);
let textures: { trail: THREE.Texture; glow: THREE.Texture } | null = null;
const getTextures = () => (textures ??= { trail: trailTexture(), glow: glowTexture() });
const additive = (map: THREE.Texture, color: string) =>
  new THREE.MeshBasicMaterial({ map, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const coreMat = new THREE.MeshBasicMaterial({ color: "#fffbe8", toneMapped: false });

// Bala enemiga genérica: orbe morado con núcleo claro y contorno, bien distinta de las del jugador
const orbInk = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const orbMat = new THREE.MeshBasicMaterial({ color: "#b44dff", toneMapped: false });
const orbCore = new THREE.MeshBasicMaterial({ color: "#f3d9ff", toneMapped: false });
const orbGeo = new THREE.IcosahedronGeometry(0.26, 1);

const PLAYER_STYLES: PlayerBulletStyle[] = ["default", "triple", "power", "rapid"];
const MAX_PLAYER_BULLETS_PER_STYLE = 120;

function EnemyBullet({ bullet }: { bullet: Bullet }) {
  if (bullet.id.startsWith("banana")) {
    return (
      <group rotation={[0, 0, Math.PI / 4]}>
        <mesh>
          <capsuleGeometry args={[0.15, 0.5, 4, 8]} />
          <meshBasicMaterial color="#ffdd00" />
        </mesh>
        <mesh position={[0.2, 0, 0]}>
          <boxGeometry args={[0.1, 0.18, 0.03]} />
          <meshBasicMaterial color="#8B4513" />
        </mesh>
      </group>
    );
  }
  
  if (bullet.id.startsWith("rose")) {
    return (
      <group>
        <mesh position={[0, 0, 0]}>
          <sphereGeometry args={[0.2, 8, 8]} />
          <meshBasicMaterial color="#ff0040" />
        </mesh>
        <mesh position={[0, 0, 0.15]} rotation={[Math.PI / 6, 0, 0]}>
          <coneGeometry args={[0.12, 0.15, 6]} />
          <meshBasicMaterial color="#ff0040" />
        </mesh>
        <mesh position={[0, 0, -0.15]} rotation={[-Math.PI / 6, 0, 0]}>
          <coneGeometry args={[0.12, 0.15, 6]} />
          <meshBasicMaterial color="#ff0040" />
        </mesh>
        <mesh position={[0.15, 0, 0]} rotation={[0, 0, -Math.PI / 6]}>
          <coneGeometry args={[0.12, 0.15, 6]} />
          <meshBasicMaterial color="#ff0040" />
        </mesh>
        <mesh position={[-0.15, 0, 0]} rotation={[0, 0, Math.PI / 6]}>
          <coneGeometry args={[0.12, 0.15, 6]} />
          <meshBasicMaterial color="#ff0040" />
        </mesh>
        <mesh position={[0, -0.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.4, 6]} />
          <meshBasicMaterial color="#228B22" />
        </mesh>
      </group>
    );
  }
  
  return (
    <group>
      <mesh geometry={orbGeo} material={orbMat} />
      <mesh geometry={orbGeo} material={orbCore} scale={0.45} />
      <mesh geometry={orbGeo} material={orbInk} scale={1.25} />
    </group>
  );
}

export function Bullets() {
  const muzzleGroup = useRef<THREE.Group>(null);
  const bullets = useArcadeGame(s => s.bullets);
  const updateBullets = useArcadeGame(s => s.updateBullets);
  const isLevelTransitioning = useArcadeGame(s => s.isLevelTransitioning);
  const frameCounter = useRef(0);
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
    for (const st of PLAYER_STYLES) out[st] = { trail: additive(t.trail, PLAYER_BULLET_COLORS[st]), glow: additive(t.glow, PLAYER_BULLET_COLORS[st]) };
    return out;
  }, []);
  
  useFrame((_, rawDelta) => {
    muzzleGroup.current?.position.set(muzzleOffset.x, muzzleOffset.y, Math.max(0, muzzleOffset.z - 0.5));
    // Pausar durante transiciones de nivel
    if (isLevelTransitioning) return;
    
    const delta = Math.min(rawDelta, 0.05);
    frameCounter.current++;
    
    // Optimización: solo actualizar cada 2 frames
    if (frameCounter.current % 2 !== 0) return;
    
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
      const maxDistanceAhead = bullet.fromPlayer ? 50 : 20;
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
  
  useEffect(() => {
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
        // Estela fugaz: crece al salir del cañón y a los pocos metros se encoge
        // hasta quedar en una colita, de modo que solo se ve el proyectil
        const d = b.position.z - playerWorldPosition.z;
        const grow = Math.min(1, Math.max(0.05, d / 1.2));
        const fade = Math.min(1, Math.max(0.12, 1 - (d - 2) / 4));
        const travelled = grow * fade;
        dummy.position.set(b.position.x, b.position.y, b.position.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(k);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        dummy.scale.set(k, k, k * travelled);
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
  }, [bullets, dummy, playerBuckets]);
  
  const enemyBullets = useMemo(() => bullets.filter((b) => !b.fromPlayer), [bullets]);
  
  return (
    <group>
      {/* Las balas del jugador se dibujan desplazadas hasta la boca del fusil */}
      <group ref={muzzleGroup}>
      {PLAYER_STYLES.map((style) => (
        <group key={style}>
          <instancedMesh ref={(el) => (trailRefs.current[style] = el)} args={[trailGeo, layerMats[style].trail, MAX_PLAYER_BULLETS_PER_STYLE]} frustumCulled={false} renderOrder={5} />
          <instancedMesh ref={(el) => (glowRefs.current[style] = el)} args={[glowGeo, layerMats[style].glow, MAX_PLAYER_BULLETS_PER_STYLE]} frustumCulled={false} renderOrder={6} />
          <instancedMesh ref={refs[style]} args={[coreGeo, coreMat, MAX_PLAYER_BULLETS_PER_STYLE]} frustumCulled={false} renderOrder={7} />
        </group>
      ))}
      </group>
      {enemyBullets.map((bullet) => (
        <group key={bullet.id} position={[bullet.position.x, bullet.position.y, bullet.position.z]}>
          <EnemyBullet bullet={bullet} />
        </group>
      ))}
    </group>
  );
}
