import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sfxScene } from "@/lib/retroSfx";
import { toonRamp } from "./comic";
import { SCENE, scene, smooth } from "./introScene";
import { PulpoPolitico } from "./PulpoPolitico";

// Final de la escena inicial: el pulpo que huye revienta a media carrera y de él salen varios, que
// se van corriendo por la calle y por las fachadas. Son los mismos pulpos que luego son enemigos.
const WALL = 19.1; // plano de las fachadas a los dos lados
const GONE = 66; // a partir de aquí ya los tapa la niebla
// wall: 1 fachada izquierda, -1 derecha, 0 calzada · y z: dónde caen · dir: 1 calle arriba, -1 hacia ti
// climb: trepa hacia arriba · at: plano de la pared, si no es el de las casas
type Run = { wall: -1 | 0 | 1; dir: 1 | -1; x: number; y: number; z: number; at: number; fly: number; high: number; speed: number; ph: number; size: number; climb: boolean };
const road = (x: number, z: number, at: number, dir: 1 | -1 = 1): Run => ({ wall: 0, dir, x, y: 0, z, at, high: 3, fly: 0.62, speed: dir < 0 ? 9.5 : 10.5 + ((z * 7) % 4), ph: z * 1.7 + x, size: 0.86 + ((z * 3) % 5) * 0.035, climb: false });
const wall = (side: -1 | 1, y: number, z: number, at: number, dir: 1 | -1 = 1, plane = WALL, climb = false): Run => ({ wall: side, dir, x: plane, y, z, at, high: 3.5, fly: 0.75, speed: climb ? 5 : 7 + ((z * 3) % 3), ph: z * 1.7, size: 0.95, climb });
const RUNS: Run[] = [
  wall(1, 6.6, 15, 0), wall(-1, 3, 13.6, 0.04, 1, 12.7, true), road(3.4, 17, 0.08), road(-4.6, 18, 0.1),
  wall(1, 7.2, 21, 0.16), road(7.6, 20, 0.2), wall(-1, 6.6, 31, 0.22), road(-1, 21, 0.28),
  road(5.2, 9, 0.3, -1), wall(1, 6.2, 25, 0.36, -1), road(-8, 15, 0.4), wall(-1, 4, 20, 0.46, 1, 15.9, true), road(-5.6, 10, 0.5, -1),
];
const PUFFS = Array.from({ length: 22 }, (_, i) => {
  const a = i * 2.4, up = ((i * 37) % 22) / 22;
  return { x: Math.cos(a) * (1.2 + up * 1.3), y: up * 2.6 - 0.4, z: Math.sin(a) * (1.1 + up), size: 0.45 + ((i * 13) % 9) / 14 };
});
const zero = new THREE.Matrix4().makeScale(0, 0, 0), m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), from = new THREE.Vector3();
const X = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3(), wallQ = new THREE.Quaternion();

export function PulpoSwarm({ origin }: { origin: React.MutableRefObject<THREE.Vector3> }) {
  const groups = useRef<(THREE.Group | null)[]>([]);
  const last = useRef(0);
  const smoke = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const a = new THREE.InstancedMesh(g, new THREE.MeshToonMaterial({ color: "#f4efe6", gradientMap: toonRamp }), PUFFS.length), b = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }), PUFFS.length);
    a.frustumCulled = b.frustumCulled = false;
    return [a, b];
  }, []);

  useFrame(() => {
    const t = scene.t - SCENE.burst, was = last.current;
    last.current = t;
    const heard = (at: number) => was <= at && t > at && t - at < 0.3;
    if (heard(0)) sfxScene("caparazon", 0.7);
    from.copy(origin.current).setY(1.4);
    RUNS.forEach((c, i) => {
      const g = groups.current[i];
      if (!g) return;
      const k = t - c.at;
      if (heard(c.at)) sfxScene("salto", 0.24, 0.8 + ((i * 7) % 10) / 18, -(c.wall ? c.wall : c.x / 12) * 0.7);
      g.visible = k > 0 && !(c.climb && k > 3.2) && c.z + (c.climb ? 0 : c.dir) * Math.max(0, k - c.fly) * c.speed < GONE;
      if (!g.visible) return;
      const f = Math.min(1, k / c.fly), run = Math.max(0, k - c.fly), go = run * c.speed * Math.min(1, 0.4 + run * 2), sway = Math.sin(run * 3.1 + c.ph) * Math.min(1, run);
      // A dónde llega (si es pared, los pies van en la fachada y sube y baja por ella)
      const hop = run > 0 ? Math.abs(Math.sin(run * 9 + c.ph)) * 0.22 : 0;
      if (c.wall) p.set(c.wall * (c.x - 0.5 - hop), c.y + (c.climb ? go : sway * 0.7), c.climb ? c.z + sway * 0.5 : c.z + go * c.dir);
      else p.set(c.x + sway * 0.8, 0.5 + hop, c.z + go * c.dir);
      g.position.lerpVectors(from, p, f);
      g.position.y += Math.sin(f * Math.PI) * c.high * (f < 1 ? 1 : 0);
      // Mira hacia donde corre; en la pared, tumbado con la espalda a la calle
      up.set(-c.wall, c.wall ? 0 : 1, 0);
      if (c.climb) back.set(0, -1, 0);
      else back.set(0, 0, -c.dir);
      X.crossVectors(up, back);
      wallQ.setFromRotationMatrix(m.makeBasis(X, up, back));
      up.set(0, 1, 0);
      back.set(0, 0, -c.dir);
      X.crossVectors(up, back);
      g.quaternion.setFromRotationMatrix(m.makeBasis(X, up, back)).slerp(wallQ, smooth(f, 0.35, 0.95));
      const land = run > 0 && run < 0.2 ? Math.sin((run / 0.2) * Math.PI) * 0.25 : 0, grow = c.size * Math.min(1, 0.3 + k / 0.3);
      g.scale.set(grow * (1 + land), grow * (1 - land), grow * (1 + land));
    });
    PUFFS.forEach((u, i) => {
      const k = t > 0 && t < 0.75 ? Math.min(1, t / 0.08) * (1 - (t / 0.75) ** 3) ** 0.6 * u.size * 1.25 : 0, d = 1 - Math.exp(-t * 5);
      if (k > 0) m.compose(p.set(from.x + u.x * d * 1.5, Math.max(0.2, from.y + u.y * d + t * 0.5), from.z + u.z * d * 1.5), q.identity(), s.setScalar(k));
      smoke[0].setMatrixAt(i, k > 0 ? m : zero);
      if (k > 0) m.scale(s.setScalar(1 + 0.045 / k));
      smoke[1].setMatrixAt(i, k > 0 ? m : zero);
    });
    smoke[0].instanceMatrix.needsUpdate = smoke[1].instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      {RUNS.map((_, i) => (
        <group key={i} visible={false} ref={(el) => (groups.current[i] = el)}>
          <PulpoPolitico health={1} maxHealth={1} hitColor="#ffff00" />
        </group>
      ))}
      <primitive object={smoke[0]} dispose={null} />
      <primitive object={smoke[1]} dispose={null} />
    </>
  );
}
