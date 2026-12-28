import { useAudio } from "@/lib/stores/useAudio";

// Frases de los personajes. Las voces sintéticas se quitaron: cada número está en silencio hasta
// que tenga su grabación en RECORDINGS. Siguen siendo sintéticas «¡Granada!» (en useAudio) y las de la
// jefa final (SYNTH), que hacían más gracia.
export const PHRASES: Record<number, string> = {
  1: "¡No os metáis con Jésica, que es muy trabajadora!",
  2: "¡Jésica es inocente!",
  3: "¡Yo no sabía nada de los ERE!",
  4: "¡Los medios mienten!",
  5: "¡Eso es bulo de la derecha!",
  6: "¡Pedro es nuestro líder!",
  7: "¡Viva el PSOE!",
  8: "¡No pasarán!",
  9: "¡Viva la república!",
  10: "¡La ultra derecha nos ataca!",
  11: "¡Detener a los fascistas!",
  12: "¡A ver si te atreves a subirte a un tren!",
  13: "¡Renfe está en sus mejores momentos!",
  14: "¡Aquí en el Senado no se puede legislar!",
  15: "¡Pedro Sánchez es el puto amo!",
  16: "¡Si no van los trenes pedalea!",
  17: "¡Los trenes no van por culpa de Franco!",
  18: "¡Renfe funciona perfectamente!",
  19: "¡Eso es bulo!",
  20: "¡Basta de bulos!",
  21: "¡El poder legislativo me lo paso por el ombligo!",
  22: "¡La culpa es del PP!",
  23: "¡Eso es desinformación de la ultraderecha!",
  24: "¡Vox es el nuevo fascismo!",
  25: "¡Los bulos de la derecha!",
  26: "¡Eso lo dice la fachosfera!",
  27: "¡Un segarro amego!",
  28: "¡De las pagas cobro más que tú pringao!",
  29: "¡Tu racista!",
  30: "¡Soy la jefa, y vengo a por tu dinero!",
  31: "¡Te voy a subir los impuestos quiero tu dinero!",
  32: "¡Hacienda viene a por ti facha!",
  33: "¡Vas a saber lo que es hacienda!",
  34: "¡Te voy a crujir a impuestos!",
  35: "¡Tu dinero es mío fascista!",
  36: "¡La jefa siempre gana!",
  37: "¡Paga tus impuestos facha!",
  38: "¡Hacienda somos todos!",
  39: "¡Me cago en la mar llena de fascistas!",
  40: "¡Yo mopongoo!",
  41: "¡Soy Yolanda Díaz y vengo a por ti fascista!",
  42: "¡Subir los impuestos a los ricos es bonito!",
  43: "¡La izquierda es feminista!",
  44: "¡Viva el comunismo!",
  45: "¡Sumar!",
  46: "¡Esto... no desgrava!",
};

// Grabaciones que ya tenemos: número → tomas de la misma frase, que se van alternando
const RECORDINGS: Record<number, string[]> = {};
// Voz del navegador, con el tono y la velocidad que tenía cada frase al principio
const SYNTH: Record<number, { rate: number; pitch: number; volume: number }> = {
  39: { rate: 1.1, pitch: 1.3, volume: 1 },
  40: { rate: 1.3, pitch: 1.5, volume: 1 },
};
for (const id of [30, 31, 32]) SYNTH[id] = { rate: 1, pitch: 0.8, volume: 1 };
for (const id of [33, 34, 35, 36, 37, 38]) SYNTH[id] = { rate: 1, pitch: 0.9, volume: 1 };
SYNTH[46] = { rate: 0.8, pitch: 0.75, volume: 1 };
const VOLUME = 0.34;
const turn: Record<number, number> = {};
const nextTake = (id: number) => {
  const takes = RECORDINGS[id];
  turn[id] = turn[id] === undefined ? Math.floor(Math.random() * takes.length) : (turn[id] + 1) % takes.length;
  return takes[turn[id]];
};

const pick = (ids: number[], not = 0) => {
  const a = ids.filter((i) => i !== not);
  return a[Math.floor(Math.random() * a.length)] ?? ids[0];
};
let last = 0;
let lastTime = 0;

// Dice una de las frases (al azar si hay varias), las veces seguidas que se pida
export function say(ids: number | number[], times = 1) {
  const id = Array.isArray(ids) ? pick(ids, last) : ids;
  last = id;
  const synth = SYNTH[id];
  if (synth && !RECORDINGS[id]) {
    const audio = useAudio.getState();
    if (audio.isMuted || audio.speechQueue.length > 1) return; // que no se le acumulen
    lastTime = Date.now();
    for (let i = 0; i < times; i++) audio.enqueueSpeech({ text: PHRASES[id], ...synth });
    return;
  }
  if (!RECORDINGS[id] || useAudio.getState().isMuted) return;
  lastTime = Date.now(); // las que aún no están grabadas no hacen esperar a las demás
  const play = () => {
    const a = new Audio(nextTake(id));
    a.volume = VOLUME;
    a.onended = () => {
      if (--times > 0 && !useAudio.getState().isMuted) play();
    };
    void a.play().catch(() => {});
  };
  play();
}

// Enemigos normales al salir y jefas durante el combate, con un descanso mínimo entre frases
export function sayTaunt(level: number, boss: 0 | 1 | 2 = 0) {
  if (Date.now() - lastTime < (boss ? 4000 : 6000)) return;
  if (boss === 2) say([42, 43, 44]);
  else if (boss === 1) say([33, 34, 35, 36, 37, 38]);
  else if (level === 8) say([12, 13, 14, 15, 16, 17, 18]);
  else if (level > 8) say([16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]);
  else if (level === 1) say([1, 2, 3, 10, 11]);
  else if (level === 2) say([4, 5, 10, 11]);
  else if (level === 3) say([6, 7, 10, 11]);
  else say([8, 9, 10, 11]);
}
