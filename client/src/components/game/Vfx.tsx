import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { burst } from "./SoldierFx";
import {
  BatchedRenderer,
  ParticleSystem,
  RenderMode,
  ConstantValue,
  IntervalValue,
  ColorRange,
  ColorOverLife,
  SizeOverLife,
  SpeedOverLife,
  ApplyForce,
  Gradient,
  PiecewiseBezier,
  Bezier,
  SphereEmitter,
  ConeEmitter,
  PointEmitter,
  Vector3 as QVector3,
  Vector4 as QVector4,
  type Behavior,
} from "three.quarks";

// Efectos de partículas con three.quarks: chispas al disparar, impactos y explosiones.
// Cualquier parte del juego llama a vfx(tipo, x, y, z, dirección) y el gestor lo lanza en el
// siguiente fotograma desde un grupo de sistemas reutilizables (sin crear nada al vuelo).
export type VfxKind = "muzzle" | "hitPlayer" | "hitEnemy" | "explosion";
type Req = { kind: VfxKind; x: number; y: number; z: number; dx: number; dz: number; scale: number };
const queue: Req[] = [];
export function vfx(kind: VfxKind, x: number, y: number, z: number, dx = 0, dz = 1, scale = 1) {
  if (kind === "hitEnemy") burst(x, y, z, dx, dz, 8);
  if (queue.length < 64) queue.push({ kind, x, y, z, dx, dz, scale });
}

// ---------- Texturas dibujadas en canvas ----------
function radial(stops: [number, string][], size = 64) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function smokeTex() {
  // Borla de humo irregular: varias manchas suaves superpuestas
  const s = 128;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 14; i++) {
    const x = s / 2 + (rnd() - 0.5) * s * 0.4;
    const y = s / 2 + (rnd() - 0.5) * s * 0.4;
    const r = s * (0.18 + rnd() * 0.18);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function ringTex() {
  return radial([
    [0, "rgba(255,255,255,0)"],
    [0.62, "rgba(255,255,255,0)"],
    [0.8, "rgba(255,255,255,0.9)"],
    [1, "rgba(255,255,255,0)"],
  ], 128);
}

const add = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const norm = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide });

const v4 = (hex: string, a = 1) => {
  const c = new THREE.Color(hex);
  return new QVector4(c.r, c.g, c.b, a);
};
const v3 = (hex: string) => {
  const c = new THREE.Color(hex);
  return new QVector3(c.r, c.g, c.b);
};
const fadeOut = (from: string, to: string) => new ColorOverLife(new Gradient([[v3(from), 0], [v3(to), 1]], [[1, 0], [0, 1]]));
const grow = (a: number, b: number) => new SizeOverLife(new PiecewiseBezier([[new Bezier(a, a + (b - a) * 0.6, b, b), 0]]));
const shrink = () => new SizeOverLife(new PiecewiseBezier([[new Bezier(1, 0.8, 0.4, 0), 0]]));
const slow = () => new SpeedOverLife(new PiecewiseBezier([[new Bezier(1, 0.5, 0.2, 0.05), 0]]));

type Spec = {
  life: [number, number];
  speed: [number, number];
  size: [number, number];
  color: [string, string];
  count: number;
  shape: "sphere" | "cone" | "point";
  render: RenderMode;
  mat: THREE.Material;
  behaviors: () => Behavior[];
  speedFactor?: number;
};

function makeSystem(s: Spec) {
  const shape =
    s.shape === "sphere" ? new SphereEmitter({ radius: 0.15, thickness: 1 }) : s.shape === "cone" ? new ConeEmitter({ radius: 0.05, angle: 0.45, thickness: 1 }) : new PointEmitter();
  return new ParticleSystem({
    duration: 2,
    looping: false,
    worldSpace: true,
    startLife: new IntervalValue(s.life[0], s.life[1]),
    startSpeed: new IntervalValue(s.speed[0], s.speed[1]),
    startSize: new IntervalValue(s.size[0], s.size[1]),
    startColor: new ColorRange(v4(s.color[0]), v4(s.color[1])),
    emissionOverTime: new ConstantValue(0),
    emissionBursts: [{ time: 0, count: new ConstantValue(s.count), cycle: 1, interval: 0.01, probability: 1 }],
    shape,
    material: s.mat,
    renderMode: s.render,
    speedFactor: s.speedFactor ?? (s.render === RenderMode.StretchedBillBoard ? 0.06 : 0),
    behaviors: s.behaviors(),
  });
}

const POOL = 6;

export function VfxManager() {
  const scene = useThree((s) => s.scene);
  const { batch, pools } = useMemo(() => {
    const batch = new BatchedRenderer();
    const glow = radial([[0, "rgba(255,255,255,1)"], [0.3, "rgba(255,255,255,0.6)"], [1, "rgba(255,255,255,0)"]]);
    const spark = radial([[0, "rgba(255,255,255,1)"], [0.5, "rgba(255,255,255,0.5)"], [1, "rgba(255,255,255,0)"]], 32);
    const smoke = smokeTex();
    const ring = ringTex();
    const mGlow = add(glow);
    const mSpark = add(spark);
    const mFire = add(smoke);
    const mSmoke = norm(smoke);
    const mRing = add(ring);
    const mDebris = new THREE.MeshBasicMaterial({ map: spark, color: "#2a2220", transparent: true, depthWrite: false });
    const down = new QVector3(0, -1, 0);
    const up = new QVector3(0, 1, 0);

    // Cada efecto son varias capas (sistemas) que se lanzan juntas
    const kinds: Record<VfxKind, Spec[]> = {
      // Chispas magenta y destello al salir el disparo enemigo
      muzzle: [
        { life: [0.12, 0.26], speed: [5, 11], size: [0.08, 0.16], color: ["#ffffff", "#f070ff"], count: 12, shape: "cone", render: RenderMode.StretchedBillBoard, mat: mSpark, behaviors: () => [fadeOut("#ffffff", "#c020ff"), slow()] },
        { life: [0.1, 0.14], speed: [0, 0], size: [1.4, 1.8], color: ["#ff9cff", "#e040ff"], count: 1, shape: "point", render: RenderMode.BillBoard, mat: mGlow, behaviors: () => [fadeOut("#ffffff", "#a020ff"), grow(0.6, 1.3)] },
      ],
      // Impacto contra el soldado: estallido de chispas, destello y aro
      hitPlayer: [
        { life: [0.18, 0.4], speed: [4, 10], size: [0.08, 0.18], color: ["#ffffff", "#ff6cff"], count: 22, shape: "sphere", render: RenderMode.StretchedBillBoard, mat: mSpark, behaviors: () => [fadeOut("#ffffff", "#b000ff"), slow(), new ApplyForce(down, new ConstantValue(8))] },
        { life: [0.16, 0.2], speed: [0, 0], size: [2.4, 2.8], color: ["#ffd0ff", "#ff60ff"], count: 1, shape: "point", render: RenderMode.BillBoard, mat: mGlow, behaviors: () => [fadeOut("#ffffff", "#9000ff"), grow(0.5, 1.4)] },
        { life: [0.3, 0.3], speed: [0, 0], size: [1, 1], color: ["#ff9cff", "#ff9cff"], count: 1, shape: "point", render: RenderMode.HorizontalBillBoard, mat: mRing, behaviors: () => [fadeOut("#ffb0ff", "#8000ff"), grow(0.6, 3.2)] },
      ],
      // Tus balas contra un enemigo: chispas amarillas
      hitEnemy: [
        { life: [0.12, 0.28], speed: [4, 9], size: [0.07, 0.14], color: ["#ffffff", "#ffd23a"], count: 12, shape: "sphere", render: RenderMode.StretchedBillBoard, mat: mSpark, behaviors: () => [fadeOut("#fff6c0", "#ff7a00"), slow()] },
        { life: [0.08, 0.1], speed: [0, 0], size: [1.2, 1.4], color: ["#fff1a0", "#ffb020"], count: 1, shape: "point", render: RenderMode.BillBoard, mat: mGlow, behaviors: () => [fadeOut("#ffffff", "#ff8000"), grow(0.5, 1.1)] },
      ],
      // Granada: bola de fuego, humo que sube, chispas, metralla con gravedad y onda en el suelo
      explosion: [
        { life: [0.45, 0.85], speed: [1.5, 5], size: [1.6, 3.2], color: ["#fff2a0", "#ff8a1a"], count: 26, shape: "sphere", render: RenderMode.BillBoard, mat: mFire, behaviors: () => [new ColorOverLife(new Gradient([[v3("#fff4c0", ), 0], [v3("#ff9a1a"), 0.3], [v3("#c0300a"), 0.65], [v3("#2a1a14"), 1]], [[1, 0], [0.9, 0.5], [0, 1]])), grow(0.5, 1.5), slow()] },
        { life: [1.1, 1.9], speed: [0.8, 2.4], size: [1.6, 2.8], color: ["#ffffff", "#e8e4e0"], count: 10, shape: "sphere", render: RenderMode.BillBoard, mat: mSmoke, behaviors: () => [new ColorOverLife(new Gradient([[v3("#c4bcb2"), 0], [v3("#8a847e"), 1]], [[0, 0], [0, 0.18], [0.45, 0.35], [0, 1]])), grow(0.5, 1.9), new ApplyForce(up, new ConstantValue(1.4)), slow()] },
        { life: [0.25, 0.6], speed: [10, 20], size: [0.1, 0.2], color: ["#ffffff", "#ffd060"], count: 34, shape: "sphere", render: RenderMode.StretchedBillBoard, mat: mSpark, behaviors: () => [fadeOut("#fff6c0", "#ff5a00"), slow(), new ApplyForce(down, new ConstantValue(10))] },
        { life: [0.6, 1.1], speed: [6, 12], size: [0.12, 0.26], color: ["#2a2220", "#1a1412"], count: 18, shape: "sphere", render: RenderMode.StretchedBillBoard, mat: mDebris, behaviors: () => [new ApplyForce(down, new ConstantValue(22)), shrink()], speedFactor: 0.03 },
        { life: [0.45, 0.45], speed: [0, 0], size: [1, 1], color: ["#ffd8a0", "#ffd8a0"], count: 1, shape: "point", render: RenderMode.HorizontalBillBoard, mat: mRing, behaviors: () => [fadeOut("#ffe0b0", "#ff6000"), grow(1, 9)] },
        { life: [0.14, 0.18], speed: [0, 0], size: [6, 7], color: ["#fff8d0", "#ffd070"], count: 1, shape: "point", render: RenderMode.BillBoard, mat: mGlow, behaviors: () => [fadeOut("#ffffff", "#ff8000"), grow(0.6, 1.2)] },
      ],
    };

    const pools = {} as Record<VfxKind, { layers: ParticleSystem[]; root: THREE.Object3D }[]>;
    (Object.keys(kinds) as VfxKind[]).forEach((k) => {
      pools[k] = [];
      for (let i = 0; i < (k === "explosion" ? 3 : POOL); i++) {
        const root = new THREE.Object3D();
        const layers = kinds[k].map((spec) => {
          const sys = makeSystem(spec);
          sys.pause();
          batch.addSystem(sys);
          root.add(sys.emitter);
          return sys;
        });
        pools[k].push({ layers, root });
      }
    });
    return { batch, pools };
  }, []);

  useEffect(() => {
    scene.add(batch);
    const roots = Object.values(pools).flatMap((p) => p.map((x) => x.root));
    roots.forEach((r) => scene.add(r));
    return () => {
      scene.remove(batch);
      roots.forEach((r) => scene.remove(r));
    };
  }, [scene, batch, pools]);

  const next = useMemo(() => ({ muzzle: 0, hitPlayer: 0, hitEnemy: 0, explosion: 0 }) as Record<VfxKind, number>, []);
  useFrame((_, delta) => {
    while (queue.length) {
      const r = queue.shift()!;
      const pool = pools[r.kind];
      const slot = pool[next[r.kind]++ % pool.length];
      slot.root.position.set(r.x, r.y, r.z);
      // Los conos de chispas apuntan en la dirección del disparo
      slot.root.rotation.set(0, Math.atan2(r.dx, r.dz), 0);
      slot.root.scale.setScalar(r.scale);
      slot.root.updateMatrixWorld(true);
      for (const sys of slot.layers) {
        sys.emitter.rotation.set(0, 0, 0);
        sys.restart();
        sys.play();
      }
    }
    batch.update(Math.min(delta, 0.05));
  });
  return null;
}
