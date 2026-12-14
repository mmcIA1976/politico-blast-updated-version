// Efectos de sonido sintetizados al estilo de las recreativas de los 80 (Web Audio, sin
// archivos): ondas cuadradas y de sierra con barridos de tono, ruido "de 8 bits" a baja
// resolución y ecos cortos. Cada disparo varía un poco el tono para que no canse.
import { useAudio } from "@/lib/stores/useAudio";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let crunch: AudioBuffer | null = null;
let white: AudioBuffer | null = null;
let echoBus: GainNode | null = null;

function audio() {
  if (useAudio.getState().isMuted) return null;
  if (!ctx) {
    const W = window as unknown as { webkitAudioContext?: typeof AudioContext };
    ctx = new (window.AudioContext || W.webkitAudioContext!)();
    master = ctx.createGain();
    master.gain.value = 0.9;
    // Compresor suave para que muchos disparos a la vez no saturen
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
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

// Disparo del jugador: "¡piuuu!" láser de cuadrada que cae en picado, con una segunda voz
// de sierra una quinta por debajo y un chasquido de ruido al principio
export function sfxPlayerShot(style: "default" | "triple" | "power" | "rapid" = "default") {
  const c = audio();
  if (!c) return;
  const j = jitter();
  const out = echoBus!;
  if (style === "power") {
    sweep(c, "square", 900 * j, 70, 0.26, 0.2, 0, out);
    sweep(c, "sawtooth", 450 * j, 40, 0.3, 0.14, 0, out);
    noise(c, crunch!, 0.18, 0.22, 5000, 300, 0, out);
    return;
  }
  const len = style === "rapid" ? 0.07 : 0.11;
  const top = (style === "rapid" ? 1900 : 1500) * j;
  sweep(c, "square", top, 160, len, 0.13, 0, out);
  sweep(c, "sawtooth", top * 0.667, 110, len * 1.1, 0.07, 0, out);
  noise(c, white!, 0.03, 0.12, 8000, 2000, 0, out);
}

// Disparo enemigo: "¡zuiu!" más grave, sube y baja, con vibrato rápido
let lastEnemy = 0;
export function sfxEnemyShot() {
  const c = audio();
  if (!c) return;
  const now = c.currentTime;
  if (now - lastEnemy < 0.07) return; // muchos a la vez: uno basta
  lastEnemy = now;
  const t = now;
  const o = c.createOscillator();
  o.type = "square";
  const j = jitter(0.08);
  o.frequency.setValueAtTime(320 * j, t);
  o.frequency.exponentialRampToValueAtTime(760 * j, t + 0.05);
  o.frequency.exponentialRampToValueAtTime(140 * j, t + 0.22);
  const lfo = c.createOscillator();
  lfo.frequency.value = 38;
  const lg = c.createGain();
  lg.gain.value = 40;
  lfo.connect(lg).connect(o.frequency);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  o.connect(g).connect(master!);
  o.start(t);
  lfo.start(t);
  o.stop(t + 0.26);
  lfo.stop(t + 0.26);
}

// Acierto en un enemigo: crujido de ruido de 8 bits con un golpe de tono que cae
let lastHit = 0;
export function sfxEnemyHit() {
  const c = audio();
  if (!c) return;
  if (c.currentTime - lastHit < 0.04) return;
  lastHit = c.currentTime;
  noise(c, crunch!, 0.11, 0.3, 3500, 400);
  sweep(c, "square", 260 * jitter(), 55, 0.09, 0.14);
}

// Te han dado: arpegio descendente de cuadrada con ruido, el clásico "¡ay!" de recreativa
export function sfxPlayerDamage() {
  const c = audio();
  if (!c) return;
  const notes = [880, 660, 494, 330, 220];
  notes.forEach((f, i) => sweep(c, "square", f, f * 0.94, 0.07, 0.16, i * 0.055));
  noise(c, crunch!, 0.35, 0.28, 2500, 150);
}

// Explosión de 8 bits: ruido granulado que se oscurece, con un bajón de tono
export function sfxExplosion(big = 1) {
  const c = audio();
  if (!c) return;
  noise(c, crunch!, 0.9 * big, 0.55, 2400, 70);
  sweep(c, "square", 140, 30, 0.5 * big, 0.22);
  sweep(c, "triangle", 90, 25, 0.7 * big, 0.3);
}
