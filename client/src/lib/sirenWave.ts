// Onda de la sirena de policía, generada por ordenador (sin archivos ni derechos de nadie).
// Devuelve un bucle perfecto: el número de ciclos es entero y el eco da la vuelta al final.
export type SirenKind = "wail" | "bitonal" | "yelp";

// Tono (Hz) en cada instante del bucle
const SIRENS: Record<SirenKind, { dur: number; f: (t: number) => number }> = {
  // Aullido largo que sube y baja, y luego cuatro ráfagas rápidas
  wail: {
    dur: 4.8,
    f: (t) => {
      const lo = 620, hi = 1420;
      if (t < 0.9) return lo + (hi - lo) * Math.sin((t / 0.9) * Math.PI * 0.5);
      if (t < 3.2) return hi - (hi - lo) * (0.5 - 0.5 * Math.cos(((t - 0.9) / 2.3) * Math.PI));
      const u = ((t - 3.2) % 0.4) / 0.4;
      return lo + (hi - lo) * (u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65);
    },
  },
  // Dos tonos alternos: "ni-no, ni-no"
  bitonal: { dur: 2, f: (t) => (Math.floor(t / 0.5) % 2 === 0 ? 610 : 455) },
  // Solo ráfagas rápidas
  yelp: {
    dur: 2.1,
    f: (t) => {
      const u = (t % 0.35) / 0.35;
      return 650 + 850 * (u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65);
    },
  },
};

export function sirenWave(kind: SirenKind, sr: number): Float32Array {
  const { dur, f } = SIRENS[kind];
  const n = Math.round(dur * sr);
  // Tono suavizado (6 ms) para que los cambios bruscos no chasqueen
  const freq = new Float32Array(n);
  let s = f(dur - 1e-4);
  const a = 1 - Math.exp(-1 / (0.006 * sr));
  for (let i = 0; i < n; i++) freq[i] = s += (f(i / sr) - s) * a;
  let cycles = 0;
  for (let i = 0; i < n; i++) cycles += freq[i] / sr;
  const fix = Math.round(cycles) / cycles;
  // Altavoz de bocina: armónicos con resonancia hacia 1,5 kHz y sin graves
  const horn = (h: number) => 1 / (1 + Math.pow(Math.log2(h / 1500) / 1.15, 2));
  const dry = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    ph += (freq[i] * fix) / sr;
    let v = 0;
    for (let k = 1; k <= 7; k++) {
      const hz = freq[i] * k;
      if (hz > 7500) break;
      v += (Math.sin(2 * Math.PI * k * ph) * horn(hz)) / Math.pow(k, 0.8);
    }
    dry[i] = Math.tanh(v * 1.3);
  }
  // Eco de calle: rebotes en las fachadas
  const taps: [number, number][] = [[0.043, 0.28], [0.097, 0.2], [0.171, 0.14], [0.262, 0.08]];
  const out = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    let v = dry[i];
    for (const [d, g] of taps) v += dry[(i - Math.round(d * sr) + n) % n] * g;
    out[i] = v;
    sum += v * v;
  }
  const k = 0.25 / Math.sqrt(sum / n);
  for (let i = 0; i < n; i++) out[i] *= k;
  return out;
}
