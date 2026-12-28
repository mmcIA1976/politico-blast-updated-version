import * as THREE from "three";

export const playerWorldPosition = new THREE.Vector3(0, 0.5, 0);
export const playerWorldDirection = new THREE.Vector3(0, 0, 1);

export function updatePlayerWorldPosition(x: number, y: number, z: number) {
  playerWorldPosition.set(x, y, z);
}

export function updatePlayerWorldDirection(x: number, y: number, z: number) {
  playerWorldDirection.set(x, y, z);
}

// Distancia del centro del jugador a la boca del fusil (la actualiza el soldado cada fotograma).
// Solo se usa para dibujar las balas saliendo del cañón; la lógica de impactos no cambia.
export const muzzleOffset = new THREE.Vector3(0.3, 0.6, 0.6);

// Voltereta lateral para esquivar: mientras dura, las balas y los coches no hacen daño.
// request: -1/1 la pide el mando (LB/RB); el doble toque lo detecta el propio jugador.
export const playerDodge = { active: false, t: 0, dir: 0, request: 0, cooldown: 0 };

// Resbalón (cáscara de plátano del gorila): durante t segundos el jugador no controla y patina
export const playerSlip = { t: 0, dir: 1 };

// Caída por una alcantarilla abierta (holes.ts): on mientras está dentro; safe, los segundos que
// parpadea al salir, sin que nada le haga daño
export const playerFall = { on: false, t: 0, safe: 0, hurt: false, fx: 0, fz: 0, hx: 0, hz: 0, tx: 0, tz: 0 };
// Agarrado por un pulpo (grab.ts): on mientras lo tiene o va por el aire; safe, el parpadeo de después
export const playerGrab = { on: false, safe: 0 };
// Por los aires de un golpe (fly.ts). (ax, az): eje de las vueltas; ang: lo girado; low: tumbado, de 0 a 1;
// dead: era la última vida y se queda en el suelo
export const playerFly = { on: false, dead: false, t: 0, y: 0, vx: 0, vy: 0, vz: 0, ax: 1, az: 0, ang: 0, hops: 0, down: 0, low: 0, up: 13.5, turns: 2 };
// ¿Está ahora a salvo? (voltereta, dentro de la alcantarilla, agarrado o recién salido)
export const playerSafe = () => playerDodge.active || playerFall.on || playerFall.safe > 0 || playerGrab.on || playerGrab.safe > 0 || playerFly.on;

// Cambio de sitio de golpe (accesos rápidos de nivel): el soldado lo recoge en su siguiente fotograma.
// Así no se pierde si la ciudad nueva todavía se está cargando
export const playerJump = { to: null as { x: number; y: number; z: number } | null };
