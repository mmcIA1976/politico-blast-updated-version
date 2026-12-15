import * as THREE from "three";

// Texturas pintadas al vuelo (sin archivos): césped, gravilla de paseo y agua.
// Todas se repiten sin costuras: lo que sale por un borde se pinta también por el contrario.
const SIZE = 512;
export const TILE = 6; // metros que cubre cada repetición

function seededRandom(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function canvas() {
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  return { c, g: c.getContext("2d")! };
}

// Dibuja también las copias desplazadas para que el patrón empalme en los bordes
function wrap(draw: (dx: number, dy: number) => void, x: number, y: number, r: number) {
  for (const dx of [0, -SIZE, SIZE]) for (const dy of [0, -SIZE, SIZE]) {
    if (dx && (x + dx < -r || x + dx > SIZE + r)) continue;
    if (dy && (y + dy < -r || y + dy > SIZE + r)) continue;
    draw(dx, dy);
  }
}

function shade(hex: string, k: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, hsl.s * (1 + k * 0.2)), Math.max(0, Math.min(1, hsl.l + k * 0.12)));
  return `#${c.getHexString()}`;
}

function finish(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const cache = new Map<string, THREE.Texture>();

export function grassTexture(lawn: string, lawnDark: string) {
  const key = "g" + lawn + lawnDark;
  if (cache.has(key)) return cache.get(key)!;
  const { c, g } = canvas();
  const rnd = seededRandom(11);
  g.fillStyle = lawn;
  g.fillRect(0, 0, SIZE, SIZE);
  // Franja del cortacésped (media baldosa más oscura)
  g.fillStyle = lawnDark;
  g.globalAlpha = 0.9;
  g.fillRect(0, SIZE / 2, SIZE, SIZE / 2);
  g.globalAlpha = 1;
  // Manchas suaves de color
  for (let i = 0; i < 260; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, r = 6 + rnd() * 22;
    g.fillStyle = shade(lawn, rnd() < 0.5 ? -1.2 : 1);
    g.globalAlpha = 0.2;
    wrap((dx, dy) => { g.beginPath(); g.arc(x + dx, y + dy, r, 0, Math.PI * 2); g.fill(); }, x, y, r);
  }
  // Briznas de hierba
  const blades = [shade(lawn, -2.2), shade(lawn, -1.2), shade(lawn, 0.8), shade(lawn, 1.8), "#b4e07a"];
  g.lineCap = "round";
  for (let i = 0; i < 6500; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE;
    const len = 7 + rnd() * 12, a = -Math.PI / 2 + (rnd() - 0.5) * 1.1;
    g.strokeStyle = blades[Math.floor(rnd() * blades.length)];
    g.lineWidth = 1.6 + rnd() * 2;
    g.globalAlpha = 0.65 + rnd() * 0.35;
    wrap((dx, dy) => { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * len, y + dy + Math.sin(a) * len); g.stroke(); }, x, y, len);
  }
  // Matas de trazo oscuro, estilo cómic
  g.strokeStyle = "#1f4a22";
  g.lineWidth = 1.6;
  for (let i = 0; i < 90; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE;
    g.globalAlpha = 0.55;
    wrap((dx, dy) => {
      g.beginPath();
      g.moveTo(x + dx - 4, y + dy - 7); g.lineTo(x + dx, y + dy); g.lineTo(x + dx + 4, y + dy - 8);
      g.moveTo(x + dx, y + dy); g.lineTo(x + dx + 1, y + dy - 10);
      g.stroke();
    }, x, y, 12);
  }
  // Tréboles y margaritas
  for (let i = 0; i < 40; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE;
    g.globalAlpha = 0.8;
    g.fillStyle = shade(lawn, -0.6);
    wrap((dx, dy) => { for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + dx + Math.cos(k * 2.1) * 3, y + dy + Math.sin(k * 2.1) * 3, 2.8, 0, Math.PI * 2); g.fill(); } }, x, y, 8);
  }
  for (let i = 0; i < 22; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE;
    g.globalAlpha = 1;
    wrap((dx, dy) => {
      g.fillStyle = "#ffffff";
      for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + dx + Math.cos(k) * 3, y + dy + Math.sin(k) * 3, 2, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = "#ffd400";
      g.beginPath(); g.arc(x + dx, y + dy, 2, 0, Math.PI * 2); g.fill();
    }, x, y, 8);
  }
  g.globalAlpha = 1;
  const t = finish(c);
  cache.set(key, t);
  return t;
}

export function gravelTexture(path: string) {
  const key = "p" + path;
  if (cache.has(key)) return cache.get(key)!;
  const { c, g } = canvas();
  const rnd = seededRandom(23);
  g.fillStyle = path;
  g.fillRect(0, 0, SIZE, SIZE);
  // Zonas pisadas y zonas sueltas
  for (let i = 0; i < 200; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, r = 10 + rnd() * 34;
    g.fillStyle = shade(path, rnd() < 0.55 ? -0.7 : 0.6);
    g.globalAlpha = 0.1;
    wrap((dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * 0.6, rnd() * 3, 0, Math.PI * 2); g.fill(); }, x, y, r);
  }
  // Grano fino
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = shade(path, (rnd() - 0.5) * 2.4);
    g.globalAlpha = 0.5;
    g.fillRect(rnd() * SIZE, rnd() * SIZE, 1.5, 1.5);
  }
  // Piedrecitas con sombra, contorno y brillo
  const stones = [shade(path, -1.2), shade(path, -0.6), shade(path, 0.8), "#b9b3a6", "#8f8a7c", "#d9cfb9"];
  for (let i = 0; i < 1100; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE;
    const rx = 1.6 + rnd() * 4.2, ry = rx * (0.6 + rnd() * 0.4), a = rnd() * Math.PI;
    const col = stones[Math.floor(rnd() * stones.length)];
    wrap((dx, dy) => {
      g.globalAlpha = 0.35;
      g.fillStyle = "#3a2e20";
      g.beginPath(); g.ellipse(x + dx + 1, y + dy + 1.4, rx, ry, a, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      g.fillStyle = col;
      g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, a, 0, Math.PI * 2); g.fill();
      if (rx > 3.6) { g.strokeStyle = "rgba(40,30,20,0.55)"; g.lineWidth = 0.9; g.stroke(); }
      g.globalAlpha = 0.6;
      g.fillStyle = "#ffffff";
      g.beginPath(); g.ellipse(x + dx - rx * 0.3, y + dy - ry * 0.35, rx * 0.3, ry * 0.25, a, 0, Math.PI * 2); g.fill();
    }, x, y, 8);
  }
  g.globalAlpha = 1;
  const t = finish(c);
  cache.set(key, t);
  return t;
}

export function waterTexture() {
  if (cache.has("w")) return cache.get("w")!;
  const { c, g } = canvas();
  const rnd = seededRandom(5);
  const grad = g.createLinearGradient(0, 0, 0, SIZE);
  grad.addColorStop(0, "#3f86c4");
  grad.addColorStop(0.5, "#3576b3");
  grad.addColorStop(1, "#3f86c4");
  g.fillStyle = grad;
  g.fillRect(0, 0, SIZE, SIZE);
  g.lineCap = "round";
  for (let i = 0; i < 160; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, w = 14 + rnd() * 40;
    g.strokeStyle = rnd() < 0.7 ? "#9fd3f5" : "#ffffff";
    g.globalAlpha = 0.35 + rnd() * 0.5;
    g.lineWidth = 1.5 + rnd() * 2.5;
    wrap((dx, dy) => {
      g.beginPath();
      g.moveTo(x + dx, y + dy);
      g.quadraticCurveTo(x + dx + w / 2, y + dy - 5, x + dx + w, y + dy);
      g.stroke();
    }, x, y, w + 6);
  }
  g.globalAlpha = 1;
  const t = finish(c);
  cache.set("w", t);
  return t;
}

// ---------- Calles: asfalto y aceras de losas ----------
export function asphaltTexture(road: string) {
  const key = "a" + road;
  if (cache.has(key)) return cache.get(key)!;
  const { c, g } = canvas();
  const rnd = seededRandom(31);
  g.fillStyle = road;
  g.fillRect(0, 0, SIZE, SIZE);
  // Manchas grandes de desgaste
  for (let i = 0; i < 120; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, r = 14 + rnd() * 40;
    g.fillStyle = shade(road, rnd() < 0.5 ? -0.6 : 0.5);
    g.globalAlpha = 0.12;
    wrap((dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * 0.7, rnd() * 3, 0, Math.PI * 2); g.fill(); }, x, y, r);
  }
  // Grano del asfalto
  for (let i = 0; i < 14000; i++) {
    g.fillStyle = rnd() < 0.5 ? shade(road, -1.4) : shade(road, 1.2);
    g.globalAlpha = 0.35 + rnd() * 0.4;
    const s = rnd() < 0.85 ? 1.2 : 2.2;
    g.fillRect(rnd() * SIZE, rnd() * SIZE, s, s);
  }
  // Parches de reasfaltado con borde
  for (let i = 0; i < 2; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, w = 50 + rnd() * 90, h = 30 + rnd() * 60;
    wrap((dx, dy) => {
      g.globalAlpha = 0.25;
      g.fillStyle = shade(road, -0.9);
      g.fillRect(x + dx, y + dy, w, h);
      g.globalAlpha = 0.3;
      g.strokeStyle = shade(road, -2);
      g.lineWidth = 2;
      g.strokeRect(x + dx, y + dy, w, h);
    }, x + w / 2, y + h / 2, Math.max(w, h));
  }
  // Grietas
  g.strokeStyle = "#1d1b24";
  g.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    let x = rnd() * SIZE, y = rnd() * SIZE;
    const pts: [number, number][] = [[x, y]];
    let a = rnd() * Math.PI * 2;
    for (let k = 0; k < 6; k++) {
      a += (rnd() - 0.5) * 1.2;
      x += Math.cos(a) * (8 + rnd() * 14);
      y += Math.sin(a) * (8 + rnd() * 14);
      pts.push([x, y]);
    }
    g.globalAlpha = 0.7;
    g.lineWidth = 1.4;
    wrap((dx, dy) => {
      g.beginPath();
      pts.forEach(([px, py], j) => (j ? g.lineTo(px + dx, py + dy) : g.moveTo(px + dx, py + dy)));
      g.stroke();
    }, pts[0][0], pts[0][1], 110);
  }
  // Manchas de aceite
  for (let i = 0; i < 5; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, r = 8 + rnd() * 16;
    g.globalAlpha = 0.28;
    g.fillStyle = "#15131a";
    wrap((dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * 0.6, rnd() * 3, 0, Math.PI * 2); g.fill(); }, x, y, r);
  }
  g.globalAlpha = 1;
  const t = finish(c);
  cache.set(key, t);
  return t;
}

export function slabTexture(base: string, moss = false) {
  const key = "s" + base + moss;
  if (cache.has(key)) return cache.get(key)!;
  const { c, g } = canvas();
  const rnd = seededRandom(47);
  const cols = 8, rows = 4;
  const w = SIZE / cols, h = SIZE / rows;
  // Losas en hilera, alternando el desplazamiento de cada fila
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? w / 2 : 0;
    for (let k = -1; k < cols; k++) {
      const x = k * w + off, y = r * h;
      g.globalAlpha = 1;
      g.fillStyle = shade(base, (rnd() - 0.5) * 1.1);
      g.fillRect(x, y, w, h);
      // Moteado del granito
      for (let i = 0; i < 260; i++) {
        g.fillStyle = rnd() < 0.5 ? shade(base, -1.5) : shade(base, 1.3);
        g.globalAlpha = 0.45;
        g.fillRect(x + rnd() * w, y + rnd() * h, 1.6, 1.6);
      }
      // Desgaste en el centro de la losa
      g.globalAlpha = 0.12;
      g.fillStyle = shade(base, 0.9);
      g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w * 0.35, h * 0.3, 0, 0, Math.PI * 2); g.fill();
      // Junta
      g.globalAlpha = 0.85;
      g.strokeStyle = shade(base, -2.4);
      g.lineWidth = 2.2;
      g.strokeRect(x + 1, y + 1, w - 2, h - 2);
      if (moss && rnd() < 0.45) {
        g.globalAlpha = 0.7;
        g.fillStyle = "#5f7a3a";
        for (let i = 0; i < 14; i++) g.fillRect(x + rnd() * w, y + (rnd() < 0.5 ? 0 : h - 3), 3, 3);
      }
    }
  }
  g.globalAlpha = 1;
  const t = finish(c);
  cache.set(key, t);
  return t;
}

// Panot de flor del Eixample: baldosas cuadradas grises con una flor de cuatro pétalos
export function panotTexture(base: string) {
  const key = "p" + base;
  if (cache.has(key)) return cache.get(key)!;
  const { c, g } = canvas();
  const rnd = seededRandom(83);
  const n = 4;
  const w = SIZE / n;
  for (let r = 0; r < n; r++) {
    for (let k = 0; k < n; k++) {
      const x = k * w, y = r * w;
      g.save();
      g.beginPath(); g.rect(x, y, w, w); g.clip();
      g.globalAlpha = 1;
      g.fillStyle = shade(base, (rnd() - 0.5) * 0.5);
      g.fillRect(x, y, w, w);
      // Moteado del hormigón
      for (let i = 0; i < 160; i++) {
        g.fillStyle = rnd() < 0.5 ? shade(base, -1.2) : shade(base, 1.1);
        g.globalAlpha = 0.35;
        g.fillRect(x + rnd() * w, y + rnd() * w, 1.6, 1.6);
      }
      // La flor: cuatro pétalos hacia las esquinas y un botón en el centro
      const cx = x + w / 2, cy = y + w / 2;
      g.globalAlpha = 0.9;
      g.fillStyle = shade(base, -0.9);
      for (let p = 0; p < 4; p++) {
        const a = Math.PI / 4 + (p * Math.PI) / 2;
        g.beginPath();
        g.ellipse(cx + Math.cos(a) * w * 0.2, cy + Math.sin(a) * w * 0.2, w * 0.17, w * 0.085, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = shade(base, 0.8);
      g.beginPath(); g.arc(cx, cy, w * 0.07, 0, Math.PI * 2); g.fill();
      // Cuartos de círculo en las esquinas (forman otra flor al juntarse las baldosas)
      g.fillStyle = shade(base, -0.6);
      for (const [ex, ey] of [[x, y], [x + w, y], [x, y + w], [x + w, y + w]]) {
        g.beginPath(); g.arc(ex, ey, w * 0.12, 0, Math.PI * 2); g.fill();
      }
      // Junta
      g.globalAlpha = 0.9;
      g.strokeStyle = shade(base, -2.2);
      g.lineWidth = 2.4;
      g.strokeRect(x + 1, y + 1, w - 2, w - 2);
      g.restore();
    }
  }
  g.globalAlpha = 1;
  const t = finish(c);
  cache.set(key, t);
  return t;
}

// Albero de Madrid: arena fina compactada, con manchas de pisada, granito menudo y alguna
// piedrecilla suelta; sin las piedras gordas de la gravilla.
export function alberoTexture(path: string) {
  const key = "a" + path;
  if (cache.has(key)) return cache.get(key)!;
  const { c, g } = canvas();
  const rnd = seededRandom(41);
  g.fillStyle = path;
  g.fillRect(0, 0, SIZE, SIZE);
  // Zonas más pisadas (oscuras y lisas) y arena suelta (más clara)
  for (let i = 0; i < 120; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, r = 30 + rnd() * 70;
    const dark = rnd() < 0.5;
    wrap((dx, dy) => {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      gr.addColorStop(0, dark ? "rgba(120,80,30,0.05)" : "rgba(255,245,215,0.06)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }, x, y, r);
  }
  // Grano fino de arena
  for (let i = 0; i < 30000; i++) {
    g.fillStyle = shade(path, (rnd() - 0.5) * 3);
    g.globalAlpha = 0.5 + rnd() * 0.4;
    const w = rnd() < 0.3 ? 2 : 1.2;
    g.fillRect(rnd() * SIZE, rnd() * SIZE, w, w);
  }
  // Granito menudo y alguna piedrecilla
  const bits = [shade(path, -1.0), shade(path, 0.9), "#c9c1b0", "#9a8f7c", "#efe6d0"];
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE;
    const rx = 1.0 + rnd() * (rnd() < 0.12 ? 2.4 : 1.3), ry = rx * (0.6 + rnd() * 0.4), a = rnd() * Math.PI;
    const col = bits[Math.floor(rnd() * bits.length)];
    wrap((dx, dy) => {
      g.globalAlpha = 0.35;
      g.fillStyle = "#5a4020";
      g.beginPath(); g.ellipse(x + dx + 0.6, y + dy + 0.8, rx, ry, a, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.9;
      g.fillStyle = col;
      g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, a, 0, Math.PI * 2); g.fill();
    }, x, y, 4);
  }
  // Huellas de pisadas sueltas
  for (let i = 0; i < 40; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, a = rnd() * Math.PI * 2;
    wrap((dx, dy) => {
      g.globalAlpha = 0.07;
      g.fillStyle = "#6b4a20";
      g.beginPath(); g.ellipse(x + dx, y + dy, 5, 11, a, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(x + dx + Math.cos(a) * 12, y + dy + Math.sin(a) * 12, 5, 11, a, 0, Math.PI * 2); g.fill();
    }, x, y, 20);
  }
  g.globalAlpha = 1;
  const t = finish(c);
  cache.set(key, t);
  return t;
}
