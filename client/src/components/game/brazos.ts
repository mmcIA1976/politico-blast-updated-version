// Lo que hace el cangrejo con los brazos mientras no está disparando ni recibiendo. Cada uno lleva
// su propio orden, su ritmo y su mano preferida, así que no hay dos haciendo lo mismo a la vez.
// Cada brazo: x hacia fuera, y altura, z hacia delante (metros del modelo) · p pinza (+ cerrada,
// - abierta) · b giro de la muñeca (+ hacia fuera)
export type Hand = { x: number; y: number; z: number; p: number; b: number };
export type Pose = { main: Hand; off: Hand; turn: number; lean: number };
const { sin, cos, abs, max, min, PI } = Math;
const OPEN = -0.38, SHUT = 0.48;
const set = (h: Hand, x: number, y: number, z: number, p: number, b = 0) => Object.assign(h, { x, y, z, p, b });
// Chasquido: abierta casi todo el rato y se cierra de golpe `n` veces por segundo
const snap = (t: number, n: number, o = 0) => { const q = (((t * n + o) % 1) + 1) % 1; return q < 0.42 ? SHUT : OPEN; };
const punch = (q: number) => { const v = ((q % 1) + 1) % 1; return v < 0.18 ? v / 0.18 : v < 0.34 ? 1 : max(0, 1 - (v - 0.34) / 0.3); };

type Act = { secs: number; go: (t: number, u: number, o: Pose) => void }; // t segundos, u de 0 a 1
export const ACTS: Record<string, Act> = {
  // Boxea: directos por turnos, cerrando la pinza al final de cada uno
  boxeo: { secs: 2.4, go: (t, _u, o) => {
    const a = punch(t * 1.6), b = punch(t * 1.6 + 0.5);
    set(o.main, 0.42 - a * 0.16, 0.95 + a * 0.05, 0.2 + a * 0.38, a > 0.75 ? SHUT : OPEN);
    set(o.off, 0.42 - b * 0.16, 0.95 + b * 0.05, 0.2 + b * 0.38, b > 0.75 ? SHUT : OPEN);
    o.turn = (b - a) * 0.3;
  } },
  // Castañuelas: las dos en alto, repicando y meneándose
  castañuelas: { secs: 2.2, go: (t, _u, o) => {
    const s = sin(t * 7);
    set(o.main, 0.46 + s * 0.08, 1.24 + abs(s) * 0.08, 0.1, snap(t, 6), s * 0.35);
    set(o.off, 0.46 - s * 0.08, 1.24 + abs(cos(t * 7)) * 0.08, 0.1, snap(t, 6, 0.5), -s * 0.35);
    o.turn = s * 0.14; o.lean = s * 0.1;
  } },
  // Amenaza con una bien alta, abriéndola despacio y cerrándola de golpe; la otra, a la cintura
  amenaza: { secs: 2.1, go: (t, _u, o) => {
    const q = (t * 1.1) % 1;
    set(o.main, 0.4 + sin(t * 3) * 0.05, 1.33, 0.12, q < 0.72 ? SHUT - (q / 0.72) * 0.95 : SHUT, sin(t * 5) * 0.3);
    set(o.off, 0.46, 0.66 + sin(t * 3) * 0.03, 0.24, 0.2, 0.2);
    o.lean = -0.1;
  } },
  // Da palmas con las pinzas delante del pecho
  palmas: { secs: 1.7, go: (t, _u, o) => {
    const c = max(0, sin(t * 11)) ** 0.6;
    set(o.main, 0.27 + (1 - c) * 0.3, 0.92 + c * 0.08, 0.42, c > 0.6 ? SHUT : OPEN, -0.2 * c);
    set(o.off, 0.27 + (1 - c) * 0.3, 0.92 + c * 0.08, 0.42, c > 0.6 ? SHUT : OPEN, -0.2 * c);
  } },
  // Saluda con una, de lado a lado, abriendo y cerrando
  saludo: { secs: 1.9, go: (t, _u, o) => {
    const s = sin(t * 9);
    set(o.main, 0.5 + s * 0.13, 1.24 - abs(s) * 0.04, 0.14, snap(t, 2.8), s * 0.55);
    set(o.off, 0.55, 0.8 + sin(t * 4) * 0.04, 0.2, OPEN);
    o.lean = s * 0.05;
  } },
  // Te apunta con el brazo estirado y da tijeretazos
  tijeras: { secs: 2, go: (t, u, o) => {
    const r = min(1, u * 5, (1 - u) * 5), j = snap(t, 3.4) > 0 ? 0.05 : 0;
    set(o.main, 0.5 - r * 0.24, 0.94 + r * 0.03, 0.2 + r * 0.36 + j, snap(t, 3.4));
    set(o.off, 0.56, 0.98, -0.02, 0.1);
    o.turn = -0.32 * r;
  } },
  // Se frota las pinzas, tramando algo
  frota: { secs: 2.2, go: (t, _u, o) => {
    const c = cos(t * 10) * 0.07, s = sin(t * 10) * 0.05;
    set(o.main, 0.26, 0.9 + c, 0.4 + s, 0.25 + sin(t * 20) * 0.2, -0.15);
    set(o.off, 0.26, 0.9 - c, 0.4 - s, 0.25 - sin(t * 20) * 0.2, -0.15);
    o.lean = 0.06 * sin(t * 5);
  } },
  // Saca músculo: brazos en escuadra, apretando a golpes
  músculo: { secs: 1.8, go: (t, _u, o) => {
    const k = max(0, sin(t * 7)) ** 0.5;
    set(o.main, 0.5 - k * 0.08, 1.14 + k * 0.08, 0.02, k > 0.5 ? SHUT : OPEN, -0.5 * k);
    set(o.off, 0.5 - k * 0.08, 1.14 + k * 0.08, 0.02, k > 0.5 ? SHUT : OPEN, -0.5 * k);
  } },
  // Aletea: los brazos abiertos suben y bajan, uno al revés que el otro
  aleteo: { secs: 2, go: (t, _u, o) => {
    const s = sin(t * 6.5);
    set(o.main, 0.63, 0.98 + s * 0.26, 0.08, s > 0.3 ? OPEN : 0.2, s * 0.3);
    set(o.off, 0.63, 0.98 - s * 0.26, 0.08, s < -0.3 ? OPEN : 0.2, -s * 0.3);
    o.lean = s * 0.12;
  } },
  // Molinete: da vueltas con una como si fuera a lanzarla
  molinete: { secs: 1.8, go: (t, _u, o) => {
    const a = t * 11;
    set(o.main, 0.5 + cos(a) * 0.12, 1.06 + sin(a) * 0.2, 0.16 + cos(a) * 0.14, sin(a) > 0 ? SHUT : OPEN, cos(a) * 0.4);
    set(o.off, 0.5, 0.86, 0.26, snap(t, 1.6));
    o.turn = cos(a) * 0.1;
  } },
};
const NAMES = Object.keys(ACTS);

// Preparar el disparo: tres maneras, una por cangrejo
export const WINDUPS: ((s: number, o: Pose) => void)[] = [
  (s, o) => { set(o.main, 0.62, 1.12 + s * 0.06, -0.12, s > 0 ? SHUT : OPEN); set(o.off, 0.62, 1.12 - s * 0.06, -0.12, s > 0 ? OPEN : SHUT); },
  (s, o) => { set(o.main, 0.42, 1.34 + s * 0.05, 0, s > 0 ? SHUT : OPEN, s * 0.3); set(o.off, 0.42, 1.34 - s * 0.05, 0, s > 0 ? SHUT : OPEN, -s * 0.3); },
  (s, o) => { set(o.main, 0.6, 1.2, -0.16, s > 0 ? SHUT : OPEN, s * 0.3); set(o.off, 0.36, 0.95, 0.4 + s * 0.03, OPEN); o.turn = 0.35; },
];

const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const hand = (): Hand => ({ x: 0.6, y: 0.94, z: 0.18, p: 0, b: 0 });
let turnOf = Math.floor(Math.random() * NAMES.length);
export function newArms() {
  // Se baraja, pero el primer gesto va rotando entre cangrejos: los que salen seguidos empiezan distinto
  const deck = shuffle([...NAMES]), first = NAMES[turnOf++ % NAMES.length];
  deck.splice(deck.indexOf(first), 1);
  deck.unshift(first);
  return { deck, at: 0, t: -Math.random() * 0.8, side: Math.random() < 0.5 ? 1 : -1, pace: 0.85 + Math.random() * 0.4, rest: 0.4 + Math.random() * 0.5, seed: Math.random() * 20, wind: Math.floor(Math.random() * WINDUPS.length), shot: Math.floor(Math.random() * 3), pose: { main: hand(), off: hand(), turn: 0, lean: 0 } as Pose };
}
export type Arms = ReturnType<typeof newArms>;

// Avanza el repertorio. Entre un gesto y otro hay un descanso corto, meciéndolas y con algún chasquido
export function stepArms(a: Arms, dt: number) {
  const o = a.pose, act = ACTS[a.deck[a.at]];
  o.turn = o.lean = 0;
  a.t += dt * a.pace;
  if (a.t > act.secs) {
    a.t = -a.rest * (0.6 + Math.random() * 0.8);
    if (++a.at >= a.deck.length) {
      const last = a.deck[a.deck.length - 1];
      shuffle(a.deck);
      if (a.deck[0] === last) a.deck.push(a.deck.shift()!);
      a.at = 0;
    }
    if (Math.random() < 0.5) a.side = -a.side;
  }
  a.seed += dt * a.pace;
  const t = a.seed;
  if (a.t < 0) {
    set(o.main, 0.58 + sin(t * 2.9) * 0.07, 0.95 + sin(t * 2.4) * 0.12, 0.18 + sin(t * 2.1) * 0.1, snap(t, 1.5), sin(t * 3.1) * 0.2);
    set(o.off, 0.58 + sin(t * 2.6 + 2) * 0.07, 0.93 + sin(t * 2.2 + 1.7) * 0.12, 0.18 + sin(t * 1.9 + 3) * 0.1, snap(t, 1.2, 0.4), sin(t * 2.7 + 1) * 0.2);
  } else act.go(a.t, a.t / act.secs, o);
  return o;
}
