// Ritmo estable. El navegador pide una imagen por cada refresco del monitor (60, 144, 165 veces por segundo); aquí se
// dibuja una de cada «paso» refrescos, siempre a intervalos iguales y sin bajar de 60 por el tope. Si el equipo no
// llega, se pasa a un ritmo menor pero regular en vez de ir a saltos; en los menús y la pausa, a 30.
const native = window.requestAnimationFrame.bind(window);
const jobs = new Map<number, FrameRequestCallback>();
let ids = 0, asked = false, seen = 0, last = 0, period = 16.67, step = 1, rest = false;
const gaps: number[] = [];
let sum = 0, n = 0, busy = 0, since = 0, patience = 8;

const usual = () => Math.max(1, Math.floor(1000 / period / 58));
const ask = () => {
  if (!asked) (asked = true), native(tick);
};
function tick(ts: number) {
  asked = false;
  const gap = ts - seen;
  seen = ts;
  if (gap > 2 && gap < 60) {
    gaps.push(gap);
    if (gaps.length >= 120) {
      gaps.sort((a, b) => a - b);
      // Los refrescos seguidos, sin contar los que llegan tarde. Solo se da por bueno un refresco más lento si se mide
      // descansando (menús): en plena partida puede ser el equipo, que no llega
      const g = Math.max(3.5, gaps[12]);
      if (rest || g < period) period = g;
      gaps.length = 0;
      step = Math.max(step, usual());
    }
  }
  const every = rest ? Math.max(step, Math.round(1000 / period / 30)) : step;
  if (ts - last < (every - 0.4) * period && ts >= last && !("__stub" in window)) return ask(); // __stub: pruebas paso a paso
  const passed = ts - last;
  last = ts;
  const now = Array.from(jobs.values()), t0 = performance.now();
  jobs.clear();
  for (const f of now) {
    try {
      f(ts);
    } catch (e) {
      reportError(e);
    }
  }
  if (jobs.size) ask();
  if (!rest && passed < 250) judge(passed, performance.now() - t0);
}
function judge(passed: number, work: number) {
  sum += passed;
  busy += work;
  n++;
  since += passed / 1000;
  if (sum < 2000) return;
  const mean = sum / n, job = busy / n, hz = 1000 / period;
  sum = busy = n = 0;
  if (mean > step * period * 1.12) {
    // No llega: ritmo menor si sigue siendo fluido, o si de hecho ya va así de lento
    const slower = (step + 1) * period;
    if ((hz / (step + 1) >= 45 || mean > slower * 0.95) && hz / (step + 1) >= 28) {
      step++;
      if (since < 5) patience = Math.min(90, patience * 2); // acababa de probar a subir y no ha podido
      since = 0;
    }
  } else if (step > usual() && since > patience && job < (step - 1) * period * 0.75) {
    step--;
    since = 0;
  }
}
window.requestAnimationFrame = (f) => {
  jobs.set(++ids, f);
  ask();
  return ids;
};
window.cancelAnimationFrame = (id) => void jobs.delete(id);

export const setRest = (v: boolean) => void (rest = v);
(window as unknown as { __pace?: () => unknown }).__pace = () => ({ hz: 1000 / period, step, rest, fps: 1000 / period / step }); // solo pruebas
