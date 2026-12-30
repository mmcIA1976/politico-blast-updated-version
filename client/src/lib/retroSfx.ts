// Efectos de sonido sintetizados al estilo de las recreativas de los 80 (Web Audio, sin
// archivos): ondas cuadradas y de sierra con barridos de tono, ruido "de 8 bits" a baja
// resolución y ecos cortos. Cada disparo varía un poco el tono para que no canse.
import { useAudio } from "@/lib/stores/useAudio";
import { sirenWave, type SirenKind } from "@/lib/sirenWave";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let crunch: AudioBuffer | null = null;
let white: AudioBuffer | null = null;
let echoBus: GainNode | null = null;

// Nivel general de todos los efectos de sonido (1 = como estaba). La metralleta va aparte.
export const SFX_LEVEL = 0.45;
let sfxOut: GainNode | null = null;
let rawOut: GainNode | null = null;
let rideBoomIn: GainNode | null = null;
// Las explosiones de las transiciones suenan un 40 % más bajas que en los niveles
const RIDE_BOOM = 0.6;
function audio() {
  if (useAudio.getState().isMuted) return null;
  if (!ctx) {
    const W = window as unknown as { webkitAudioContext?: typeof AudioContext };
    ctx = new (window.AudioContext || W.webkitAudioContext!)();
    master = ctx.createGain();
    master.gain.value = 1.3;
    // Compresor suave para que muchos disparos a la vez no saturen
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    // Volumen general de los efectos, DESPUÉS del compresor (si se baja antes, el compresor
    // se lo come y no se nota)
    sfxOut = ctx.createGain();
    sfxOut.gain.value = SFX_LEVEL;
    master.connect(comp).connect(sfxOut).connect(ctx.destination);
    // Copia exacta de la cadena de antes (ganancia + compresor, sin volumen general) para la
    // metralleta, que debe sonar igual que siempre
    rawOut = ctx.createGain();
    rawOut.gain.value = 1.3;
    const comp2 = ctx.createDynamicsCompressor();
    comp2.threshold.value = -14;
    comp2.ratio.value = 4;
    rawOut.connect(comp2).connect(ctx.destination);
    // Explosiones de las transiciones: misma cadena que los efectos, con su propio volumen final
    rideBoomIn = ctx.createGain();
    rideBoomIn.gain.value = 1.3;
    const comp3 = ctx.createDynamicsCompressor();
    comp3.threshold.value = -14;
    comp3.ratio.value = 4;
    const rbOut = ctx.createGain();
    rbOut.gain.value = SFX_LEVEL * RIDE_BOOM;
    rideBoomIn.connect(comp3).connect(rbOut).connect(ctx.destination);
    // Ruido "de chip": valores que se mantienen varias muestras (suena granulado, a 8 bits)
    const len = Math.floor(ctx.sampleRate * 1.2);
    crunch = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = crunch.getChannelData(0);
    let v = 0;
    for (let i = 0; i < len; i++) {
      if (i % 9 === 0) v = Math.random() * 2 - 1;
      d[i] = v;
    }
    // Eco corto de sala de máquinas, compartido por todos los disparos
    echoBus = ctx.createGain();
    const dl = ctx.createDelay(0.5);
    dl.delayTime.value = 0.075;
    const fbk = ctx.createGain();
    fbk.gain.value = 0.24;
    echoBus.connect(master);
    echoBus.connect(dl);
    dl.connect(fbk).connect(dl);
    fbk.connect(master);
    white = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
    const w = white.getChannelData(0);
    for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

// Voz de oscilador con barrido de tono y envolvente rápida
function sweep(c: AudioContext, type: OscillatorType, f0: number, f1: number, dur: number, vol: number, at = 0, out: AudioNode = master!) {
  const t = c.currentTime + at;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(c: AudioContext, buf: AudioBuffer, dur: number, vol: number, filterFrom: number, filterTo: number, at = 0, out: AudioNode = master!) {
  const t = c.currentTime + at;
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(filterFrom, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, filterTo), t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.2);
  s.stop(t + dur + 0.02);
}

const jitter = (k = 0.05) => 1 + (Math.random() * 2 - 1) * k;

// ---------- Capas modernas ----------
let reverb: GainNode | null = null;
function bus(c: AudioContext) {
  // Reverberación corta generada (ruido estéreo que decae): da cuerpo y espacio
  if (reverb) return reverb;
  const len = Math.floor(c.sampleRate * 0.9);
  const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const conv = c.createConvolver();
  conv.buffer = ir;
  const wet = c.createGain();
  wet.gain.value = 0.15;
  reverb = c.createGain();
  reverb.connect(conv).connect(wet).connect(master!);
  return reverb;
}
// Sierra filtrada con barrido de tono y de filtro resonante, en estéreo (dos voces desafinadas)
function laser(c: AudioContext, f0: number, f1: number, cut0: number, cut1: number, dur: number, vol: number, q = 7) {
  const t = c.currentTime;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.Q.value = q;
  f.frequency.setValueAtTime(cut0, t);
  f.frequency.exponentialRampToValueAtTime(cut1, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  f.connect(g);
  g.connect(master!);
  g.connect(bus(c));
  for (const [det, pan] of [[-14, -0.45], [14, 0.45]] as const) {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.detune.value = det;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const p = c.createStereoPanner();
    p.pan.value = pan;
    o.connect(p).connect(f);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}
function thump(c: AudioContext, f0: number, f1: number, dur: number, vol: number) {
  sweep(c, "sine", f0, f1, dur, vol);
}
function band(c: AudioContext, buf: AudioBuffer, freq0: number, freq1: number, q: number, dur: number, vol: number, toReverb = true) {
  const t = c.currentTime;
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = q;
  f.frequency.setValueAtTime(freq0, t);
  f.frequency.exponentialRampToValueAtTime(freq1, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master!);
  if (toReverb) g.connect(bus(c));
  s.start(t, Math.random() * 0.1);
  s.stop(t + dur + 0.02);
}

// ---------- Sonidos grabados (Kenney Sci-Fi Sounds e Impact Sounds, CC0) ----------
// Rutas escritas una a una para que el empaquetado en un solo HTML las incluya
const SAMPLE_URLS: Record<string, string> = {
  impactPlate_light_001: "/sounds/sfx/impactPlate_light_001.mp3",
  impactSoft_medium_003: "/sounds/sfx/impactSoft_medium_003.mp3",
  laserRetro_001: "/sounds/sfx/laserRetro_001.mp3",
  impactSoft_heavy_000: "/sounds/sfx/impactSoft_heavy_000.mp3",
  impactPunch_medium_000: "/sounds/sfx/impactPunch_medium_000.mp3",
  impactPunch_medium_001: "/sounds/sfx/impactPunch_medium_001.mp3",
  impactPunch_medium_002: "/sounds/sfx/impactPunch_medium_002.mp3",
  impactPunch_heavy_000: "/sounds/sfx/impactPunch_heavy_000.mp3",
  impactPunch_heavy_001: "/sounds/sfx/impactPunch_heavy_001.mp3",
  impactPunch_heavy_002: "/sounds/sfx/impactPunch_heavy_002.mp3",
  impactMetal_light_000: "/sounds/sfx/impactMetal_light_000.mp3",
  impactMetal_light_001: "/sounds/sfx/impactMetal_light_001.mp3",
  forceField_000: "/sounds/sfx/forceField_000.mp3",
  explosionCrunch_003: "/sounds/sfx/explosionCrunch_003.mp3",
  latidos: "/sounds/escena/latidos.mp3",
  pinza: "/sounds/escena/pinza.mp3",
  caparazon: "/sounds/escena/caparazon.mp3",
  rugido: "/sounds/escena/rugido.mp3",
  hincha: "/sounds/escena/hincha.mp3",
  salto: "/sounds/escena/salto.mp3",
  patas: "/sounds/escena/patas.mp3",
  plazaMurmullo: "/sounds/plaza/murmullo.mp3",
  plazaOvacion: "/sounds/plaza/ovacion.mp3",
  plazaAbucheo: "/sounds/plaza/abucheo.mp3",
  plazaSusto: "/sounds/plaza/susto.mp3",
  plazaOle: "/sounds/plaza/ole.mp3",
  plazaOh: "/sounds/plaza/oh.mp3",
  plazaCharanga: "/sounds/plaza/charanga.mp3",
  plazaCohete: "/sounds/plaza/cohete.mp3",
  plazaClarines: "/sounds/plaza/clarines.mp3",
  plazaPorton: "/sounds/plaza/porton.mp3",
  plazaTomate: "/sounds/plaza/tomate.mp3",
};
const buffers = new Map<string, AudioBuffer>();
let loading = false;
function loadSamples(c: AudioContext) {
  if (loading) return;
  loading = true;
  for (const [name, url] of Object.entries(SAMPLE_URLS)) {
    fetch(url)
      .then((r) => r.arrayBuffer())
      .then((b) => c.decodeAudioData(b))
      .then((buf) => buffers.set(name, buf))
      .catch(() => {});
  }
}
// Precarga en cuanto el jugador toca algo (los navegadores no dejan crear audio antes)
if (typeof window !== "undefined") {
  const warm = () => {
    const c = audio();
    if (c) loadSamples(c);
    window.removeEventListener("pointerdown", warm);
    window.removeEventListener("keydown", warm);
  };
  window.addEventListener("pointerdown", warm);
  window.addEventListener("keydown", warm);
}

// direct: salta el compresor (pasa sólo por el volumen general); raw: va tal cual, sin el volumen general
type PlayOpts = { vol: number; rate?: number; jitter?: number; lowpass?: number; highpass?: number; reverb?: number; maxDur?: number; at?: number; direct?: boolean; raw?: boolean; rideBoom?: boolean };
// Reproduce una de las muestras (al azar) con tono, filtro y reverberación
function sample(names: string[], o: PlayOpts) {
  const c = audio();
  if (!c) return false;
  loadSamples(c);
  const name = names[Math.floor(Math.random() * names.length)];
  const buf = buffers.get(name);
  if (!buf) return false;
  const t = c.currentTime + (o.at ?? 0);
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = (o.rate ?? 1) * jitter(o.jitter ?? 0.05);
  const g = c.createGain();
  g.gain.value = o.vol;
  let node: AudioNode = src;
  if (o.highpass) {
    // Quita graves (para que no se pise con los bajos de la música)
    const f = c.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = o.highpass;
    f.Q.value = 0.6;
    node.connect(f);
    node = f;
  }
  if (o.lowpass) {
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = o.lowpass;
    f.Q.value = 0.5;
    node.connect(f);
    node = f;
  }
  node.connect(g);
  g.connect(o.raw ? rawOut! : o.rideBoom ? rideBoomIn! : o.direct ? sfxOut! : master!);
  if (o.reverb) {
    const r = c.createGain();
    r.gain.value = o.reverb;
    g.connect(r).connect(bus(c));
  }
  if (o.maxDur) {
    // Recorta con un fundido para quedarse solo con el principio
    g.gain.setValueAtTime(o.vol, t + o.maxDur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.maxDur);
    src.start(t);
    src.stop(t + o.maxDur + 0.02);
  } else src.start(t);
  return true;
}

// Pelea contra la jefa: los efectos bajan un 25 % y las voces del público casi a la mitad, para que mande la música
let fight = false;
export function fightMix(on: boolean) {
  if (on === fight || !ctx || !sfxOut) return;
  fight = on;
  sfxOut.gain.setTargetAtTime(SFX_LEVEL * (on ? 0.75 : 1), ctx.currentTime, 0.3);
}
const CROWD = ["plazaOvacion", "plazaAbucheo", "plazaSusto", "plazaOle", "plazaOh"];

// Escena de Valencia: suenan tal cual se eligieron, con el volumen de la página de prueba
const playing: AudioBufferSourceNode[] = [];
export function sfxScene(name: string, vol: number, rate = 1, pan = 0) {
  const c = audio(), buf = buffers.get(name);
  if (!c || !buf) return;
  const src = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner();
  src.buffer = buf;
  src.playbackRate.value = rate;
  g.gain.value = (vol / SFX_LEVEL) * (fight && CROWD.includes(name) ? 0.7 : 1);
  p.pan.value = pan;
  src.connect(g).connect(p).connect(sfxOut!);
  src.start();
  playing.push(src);
  src.onended = () => void playing.splice(playing.indexOf(src), 1);
}
// Murmullo del público de la plaza: en bucle, con el volumen que se le vaya pidiendo
export function startCrowd() {
  const c = audio(), buf = buffers.get("plazaMurmullo");
  if (!c || !buf) return null;
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = buf;
  src.loop = true;
  g.gain.value = 0;
  src.connect(g).connect(sfxOut!);
  src.start();
  return { set: (v: number) => void g.gain.setTargetAtTime(v / SFX_LEVEL, c.currentTime, 0.25), stop: () => src.stop() };
}
export const stopSceneSfx = () => [...playing].forEach((s) => s.stop());

// Sonidos elegidos por el autor en el selector (tal cual, sin filtros ni capas añadidas):
//  - disparo normal: "Chapa ligera 2"   - disparo rápido: "Golpe blando 4"
//  - disparo potente: "Láser retro 2"   - disparo enemigo: "Golpe blando fuerte 1"
export function sfxPlayerShot(style: "default" | "triple" | "power" | "rapid" | "air" = "default") {
  // Helicóptero y avión: la metralleta sin graves y más baja, mezclada con la chapa también
  // baja, para que no tape los bajos de la música
  if (style === "air") {
    sample(["impactSoft_medium_003"], { vol: 0.3, jitter: 0, raw: true, highpass: 420 });
    sample(["impactPlate_light_001"], { vol: 0.12, jitter: 0.04 });
    return;
  }
  // Normal y potente bajados tres veces un 20 % (al principio 0.6); la ráfaga de metralleta
  // (más grave) se queda como le gusta al autor
  // El láser pasaba por el compresor y los recortes apenas se notaban: va directo, ya un 30 %
  // por debajo de como se oía
  if (style === "power") sample(["laserRetro_001"], { vol: 0.15, jitter: 0, direct: true });
  // La ráfaga de metralleta suena exactamente como antes (le gusta al autor): mismo volumen y
  // misma cadena de siempre, sin el volumen general de efectos
  else if (style === "rapid") sample(["impactSoft_medium_003"], { vol: 0.448, jitter: 0, raw: true });
  else sample(["impactPlate_light_001"], { vol: 0.197, jitter: 0 }); // la chapa: bajada varias veces, a 1/3 del original
}

let lastEnemy = -1;
export function sfxEnemyShot() {
  const c = audio();
  if (!c) return;
  if (c.currentTime - lastEnemy < 0.08) return;
  lastEnemy = c.currentTime;
  sample(["impactSoft_heavy_000"], { vol: 0.256, jitter: 0 }); // al principio 0.5 (−20 % tres veces)
}

// Aciertas a un enemigo: puñetazo grabado con un toque metálico suave
let lastHit = -1;
export function sfxEnemyHit() {
  const c = audio();
  if (!c) return;
  if (c.currentTime - lastHit < 0.05) return;
  lastHit = c.currentTime;
  sample(["impactPunch_medium_000", "impactPunch_medium_001", "impactPunch_medium_002"], { vol: 0.352, jitter: 0.08 });
  sample(["impactMetal_light_000", "impactMetal_light_001"], { vol: 0.077, rate: 0.8, lowpass: 3000 });
}

// Te alcanzan: golpe fuerte grabado más un zumbido de energía que se apaga
export function sfxPlayerHit() {
  const c = audio();
  if (!c) return;
  sample(["impactPunch_heavy_000", "impactPunch_heavy_001", "impactPunch_heavy_002"], { vol: 0.8, jitter: 0.05 });
  sample(["forceField_000"], { vol: 0.45, rate: 1.2, lowpass: 3500, maxDur: 0.5, reverb: 0.4 });
  thump(c, 80, 30, 0.25, 0.5);
}

// Te han dado: arpegio descendente de cuadrada con ruido, el clásico "¡ay!" de recreativa
export function sfxPlayerDamage() {
  const c = audio();
  if (!c) return;
  const notes = [880, 660, 494, 330, 220];
  notes.forEach((f, i) => sweep(c, "square", f, f * 0.94, 0.07, 0.16, i * 0.055));
  noise(c, crunch!, 0.35, 0.28, 2500, 150);
}

// Granada: "Explosión seca 4" (Kenney Sci-Fi explosionCrunch_003), elegida en el selector
export function sfxGrenade(ride = false) {
  sample(["explosionCrunch_003"], { vol: 0.8, jitter: 0, rideBoom: ride });
}

// Bocinazo de la furgoneta: dos trompetas desafinadas, corto y largo
export function sfxHorn() {
  const c = audio();
  if (!c) return;
  for (const [at, len] of [[0, 0.16], [0.24, 0.62]]) for (const f of [311, 392, 466]) sweep(c, "sawtooth", f * 0.97, f, len, 0.1, at);
}

// Explosión de 8 bits: ruido granulado que se oscurece, con un bajón de tono
export function sfxExplosion(big = 1) {
  const c = audio();
  if (!c) return;
  noise(c, crunch!, 0.9 * big, 0.55, 2400, 70);
  sweep(c, "square", 140, 30, 0.5 * big, 0.22);
  sweep(c, "triangle", 90, 25, 0.7 * big, 0.3);
}

// ---------- Sirena de las patrullas (transición en coche) ----------
export const SIREN_KIND: SirenKind = "yelp";
let sirenBuf: AudioBuffer | null = null;
export type SirenVoice = { set: (vol: number, pan: number, rate: number) => void; stop: (dying?: boolean) => void };
export function startSiren(): SirenVoice | null {
  const c = audio();
  if (!c) return null;
  if (!sirenBuf) {
    const w = sirenWave(SIREN_KIND, c.sampleRate);
    sirenBuf = c.createBuffer(1, w.length, c.sampleRate);
    sirenBuf.getChannelData(0).set(w);
  }
  const src = c.createBufferSource();
  src.buffer = sirenBuf;
  src.loop = true;
  const g = c.createGain();
  g.gain.value = 0;
  const p = c.createStereoPanner();
  src.connect(g).connect(p).connect(sfxOut!);
  src.start();
  let done = false;
  return {
    set: (vol, pan, rate) => {
      if (done) return;
      const t = c.currentTime;
      g.gain.setTargetAtTime(useAudio.getState().isMuted ? 0 : vol, t, 0.08);
      p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, 0.08);
      src.playbackRate.setTargetAtTime(rate, t, 0.15);
    },
    // dying: la patrulla ha reventado y la sirena se desinfla
    stop: (dying = false) => {
      if (done) return;
      done = true;
      const t = c.currentTime;
      g.gain.setTargetAtTime(0, t + (dying ? 0.25 : 0), dying ? 0.2 : 0.1);
      if (dying) src.playbackRate.setTargetAtTime(0.35, t, 0.3);
      src.stop(t + (dying ? 1.4 : 0.6));
    },
  };
}

// Caída al río: golpe sordo contra el agua y salpicadura que cae
export function sfxSplash() {
  const c = audio();
  if (!c) return;
  thump(c, 130, 42, 0.28, 0.7);
  noise(c, white!, 0.28, 0.6, 5200, 700);
  noise(c, crunch!, 0.75, 0.3, 2600, 380, 0.08);
  for (let i = 0; i < 6; i++) sweep(c, "sine", 520 + Math.random() * 500, 980 + Math.random() * 600, 0.05, 0.1, 0.3 + i * 0.08 + Math.random() * 0.04);
}

// Bala contra la chapa de un coche
let lastClank = -1;
export function sfxClank() {
  const c = audio();
  if (!c || c.currentTime - lastClank < 0.06) return;
  lastClank = c.currentTime;
  sample(["impactMetal_light_000", "impactMetal_light_001"], { vol: 0.3, rate: 1.1 });
}
// El conductor se enfada: dos pitidos cortos y uno largo (la moto, más agudos)
export function sfxBeep(moto = false) {
  const c = audio();
  if (!c) return;
  for (const [at, len] of [[0, 0.09], [0.14, 0.09], [0.28, 0.4]]) for (const f of moto ? [620, 780] : [415, 523]) sweep(c, "square", f, f * 0.99, len, 0.07, at);
}

// Caerse por la alcantarilla: silbido de caída y golpe hueco al fondo
export function sfxFall() {
  const c = audio();
  if (!c) return;
  sweep(c, "square", 980, 150, 0.6, 0.09);
}
export function sfxBottom() {
  const c = audio();
  if (!c) return;
  thump(c, 110, 38, 0.3, 0.7);
  noise(c, crunch!, 0.3, 0.3, 1400, 200);
}
