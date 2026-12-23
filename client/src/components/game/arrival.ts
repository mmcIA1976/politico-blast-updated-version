import { curtain } from "./SpeedTransition";

// Llegada a la ciudad (niveles 2 a 6): la cámara empieza baja detrás del personaje, que entra
// corriendo solo, y sube hasta la vista normal. Cualquier tecla nueva devuelve el control.
const TIME = 3.2; // segundos hasta la vista normal
const HOLD = 0.7; // con la cámara baja, mientras se retira el telón
const RUN_TIME = 2.5;
export const RUN_SPEED = 4.2; // m/s: trote (el personaje normal corre a 10,8)

export const arrival = { on: false, run: false, t: 0, held: 0 };

export function startArrival(level: number) {
  arrival.on = arrival.run = level >= 2 && level <= 6;
  arrival.t = 0;
  arrival.held = 0;
}

// Avanza la llegada; `keys` es un bit por cada mando pulsado. Devuelve la velocidad a la que
// corre solo el personaje (0 si ya lo lleva el jugador)
export function stepArrival(dt: number, keys: number) {
  if (!arrival.on) return 0;
  // Lo que ya venía pulsado de la transición no cuenta: solo lo que se pulse ahora
  // y con el telón ya casi retirado
  if (curtain.target > 0) return 0; // el nivel aún se está montando
  if (arrival.t < 0.4) arrival.held = keys;
  if (keys & ~arrival.held) arrival.run = false;
  arrival.held &= keys;
  arrival.t += dt * (arrival.run || arrival.t > RUN_TIME ? 1 : 2);
  if (arrival.t >= RUN_TIME) arrival.run = false;
  if (arrival.t >= TIME) arrival.on = false;
  if (!arrival.run) return 0;
  return RUN_SPEED * Math.min(1, (RUN_TIME - arrival.t) / 0.35);
}

// 1 = cámara baja, 0 = vista normal
export function lowCamera() {
  if (!arrival.on) return 0;
  const k = Math.max(0, Math.min(1, (arrival.t - HOLD) / (TIME - HOLD)));
  return 1 - k * k * k * (k * (k * 6 - 15) + 10);
}
