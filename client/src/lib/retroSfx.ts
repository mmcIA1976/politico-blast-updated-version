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
    master.gain.value = 1.5;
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
  wet.gain.value = 0.22;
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

// Disparo del jugador: bláster moderno con chasquido de ataque, cuerpo de sierra filtrada en
// estéreo que cae de tono, golpe grave y cola de aire con reverberación
export function sfxPlayerShot(style: "default" | "triple" | "power" | "rapid" = "default") {
  const c = audio();
  if (!c) return;
  const j = jitter(0.04);
  band(c, white!, 5000, 3000, 0.8, 0.012, 0.35, false); // chasquido
  if (style === "power") {
    laser(c, 700 * j, 90, 5200, 300, 0.32, 0.2, 9);
    thump(c, 120, 35, 0.22, 0.55);
    band(c, white!, 1800, 300, 1.2, 0.35, 0.18);
    return;
  }
  const dur = style === "rapid" ? 0.09 : 0.14;
  laser(c, (style === "rapid" ? 1300 : 1050) * j, 240, 7000, 700, dur, 0.13, 8);
  thump(c, 160, 48, 0.08, 0.32);
  band(c, white!, 2600, 900, 1.5, dur * 1.3, 0.08);
}

// Disparo enemigo: pulso de plasma con modulación FM (timbre metálico) que cae, filtrado
// para que quede por debajo de tus disparos
let lastEnemy = -1;
export function sfxEnemyShot() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  if (t - lastEnemy < 0.07) return;
  lastEnemy = t;
  const j = jitter(0.06);
  const car = c.createOscillator();
  car.type = "sine";
  car.frequency.setValueAtTime(420 * j, t);
  car.frequency.exponentialRampToValueAtTime(95 * j, t + 0.26);
  const mod = c.createOscillator();
  mod.frequency.setValueAtTime(630 * j, t);
  mod.frequency.exponentialRampToValueAtTime(140 * j, t + 0.26);
  const idx = c.createGain();
  idx.gain.setValueAtTime(900, t);
  idx.gain.exponentialRampToValueAtTime(20, t + 0.26);
  mod.connect(idx).connect(car.frequency);
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 2600;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.16, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  car.connect(f).connect(g);
  g.connect(master!);
  g.connect(bus(c));
  car.start(t);
  mod.start(t);
  car.stop(t + 0.3);
  mod.stop(t + 0.3);
  band(c, white!, 900, 300, 1, 0.2, 0.05);
}

// Acierto en un enemigo: impacto seco con un "ping" metálico resonante y golpe grave
let lastHit = -1;
export function sfxEnemyHit() {
  const c = audio();
  if (!c) return;
  if (c.currentTime - lastHit < 0.04) return;
  lastHit = c.currentTime;
  const j = jitter(0.08);
  band(c, white!, 3200, 1200, 0.9, 0.06, 0.4, false);
  band(c, white!, 1900 * j, 1700 * j, 14, 0.16, 0.5);
  thump(c, 140, 45, 0.1, 0.4);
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
