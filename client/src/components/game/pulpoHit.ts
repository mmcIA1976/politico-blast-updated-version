import type { Bullet, Enemy } from "@/lib/stores/useArcadeGame";

// Impacto en pulpos y cangrejos: cuenta todo el cuerpo (chaqueta, brazos y casi todos los
// tentáculos o patas), no solo el centro. Es un óvalo tumbado en el suelo, algo más ancho que hondo.
const WIDE = 1.45, DEEP = 1.15;
const HIGH = 1.3; // si va por el aire más alto que esto, la bala pasa por debajo
// Lo que tarda en verse en su sitio según por dónde entre (PulpoFx, SpawnFx)
const ENTER = { drop: 0.45, leap: 0.7, bounce: 0.55, manhole: 0.85 };
const DIG = 0.8; // los cangrejos salen escarbando del suelo

export function hitsPulpo(b: Bullet, e: Enemy, now: number, delta: number, crab = false) {
  if (e.dying || now - e.spawnTime < (crab ? DIG : ENTER[e.fx ?? "drop"])) return false;
  if (e.position.y - b.position.y > HIGH) return false;
  // Se mira todo el tramo recorrido desde la última comprobación, para que a pocos fps no se lo salte
  const back = b.speed * delta * 2.2, zx = b.direction.x / WIDE, zz = b.direction.z / DEEP;
  const px = (b.position.x - e.position.x) / WIDE, pz = (b.position.z - e.position.z) / DEEP;
  const s = Math.max(0, Math.min(back, (px * zx + pz * zz) / (zx * zx + zz * zz || 1)));
  return (px - zx * s) ** 2 + (pz - zz * s) ** 2 < 1;
}
