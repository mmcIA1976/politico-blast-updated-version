import type * as THREE from "three";

// Mapa de choques del jugador. Sale de lo que está dibujado en cada tramo de calle: todo lo que
// ocupa la altura del cuerpo frena, y nada más. Se calcula una vez por tramo, al montar la ciudad;
// luego cada consulta es leer cuatro casillas.
const CELL = 0.2, X0 = -21, NX = 210;
const PAD = 1.2; // se sale un poco del tramo para que cuente lo que hay justo en la junta
const LOW = 0.35, HIGH = 1.5; // altura del cuerpo: ni bordillos ni balcones
export const BODY_R = 0.33;

export type SolidGrid = Float32Array; // distancia con signo hasta lo sólido, por casillas
let seg = 30, nz = 0;
let gridOf: ((k: number) => SolidGrid | undefined) | null = null;
let mapLevel = 0;

// Distancia al cuadrado hasta la casilla marcada más cercana (Felzenszwalb), en casillas
function edt(mark: Uint8Array, want: number) {
  const n = Math.max(NX, nz), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const d = new Float64Array(NX * nz);
  for (let i = 0; i < d.length; i++) d[i] = mark[i] === want ? 0 : 1e6;
  const line = (start: number, step: number, len: number) => {
    for (let q = 0; q < len; q++) f[q] = d[start + q * step];
    let k = 0;
    v[0] = 0;
    z[0] = -1e9;
    z[1] = 1e9;
    for (let q = 1; q < len; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      }
      v[++k] = q;
      z[k] = s;
      z[k + 1] = 1e9;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++;
      d[start + q * step] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  };
  for (let x = 0; x < NX; x++) line(x, NX, nz);
  for (let y = 0; y < nz; y++) line(y * NX, 1, NX);
  return d;
}

// extra: zonas [x0, x1, z0, z1] por las que no se pasa aunque no tengan altura (agua)
export function makeSolidGrid(geo: THREE.BufferGeometry, segLength: number, extra: number[][] = []): SolidGrid {
  seg = segLength;
  nz = Math.round((seg + PAD * 2) / CELL);
  const mark = new Uint8Array(NX * nz);
  const P = geo.attributes.position, I = geo.index, count = I ? I.count : P.count;
  const p = P.array as Float32Array;
  for (let t = 0; t < count; t += 3) {
    const a = (I ? I.getX(t) : t) * 3, b = (I ? I.getX(t + 1) : t + 1) * 3, c = (I ? I.getX(t + 2) : t + 2) * 3;
    const ya = p[a + 1], yb = p[b + 1], yc = p[c + 1];
    if ((ya < LOW && yb < LOW && yc < LOW) || (ya > HIGH && yb > HIGH && yc > HIGH)) continue;
    const ax = p[a], az = p[a + 2], bx = p[b], bz = p[b + 2], cx = p[c], cz = p[c + 2];
    if (Math.min(ax, bx, cx) > 21 || Math.max(ax, bx, cx) < -21) continue;
    const size = Math.max(Math.hypot(ax - bx, ya - yb, az - bz), Math.hypot(cx - bx, yc - yb, cz - bz), Math.hypot(ax - cx, ya - yc, az - cz));
    const m = Math.min(260, Math.ceil(size / (CELL * 0.7)));
    for (let u = 0; u <= m; u++)
      for (let v = 0; v <= m - u; v++) {
        const w = m - u - v, y = m ? (ya * u + yb * v + yc * w) / m : ya;
        if (y < LOW || y > HIGH) continue;
        const ix = Math.floor(((m ? (ax * u + bx * v + cx * w) / m : ax) - X0) / CELL);
        const iz = Math.floor(((m ? (az * u + bz * v + cz * w) / m : az) + PAD) / CELL);
        if (ix >= 0 && ix < NX && iz >= 0 && iz < nz) mark[iz * NX + ix] = 1;
      }
  }
  for (const [x0, x1, z0, z1] of extra)
    for (let iz = 0; iz < nz; iz++)
      for (let ix = 0; ix < NX; ix++) {
        const x = X0 + (ix + 0.5) * CELL, z = (iz + 0.5) * CELL - PAD;
        if (x > x0 && x < x1 && z > z0 && z < z1) mark[iz * NX + ix] = 1;
      }
  // Por dónde cabe el cuerpo viniendo de la calzada (se entra por los dos extremos del tramo:
  // así el jardín de una glorieta, cerrado por su seto, no cuenta como sitio al que llegar). Lo demás (dentro de los edificios, rendijas)
  // cuenta como macizo: así no hay sitio donde quedarse encajado
  const r2 = (BODY_R / CELL) ** 2;
  const d = edt(mark, 1);
  const reach = new Uint8Array(NX * nz);
  const stack: number[] = [];
  for (let iz = 0; iz < nz; iz++)
    for (let ix = 0; ix < NX; ix++)
      if (Math.abs(X0 + (ix + 0.5) * CELL) < 9 && (iz < 8 || iz >= nz - 8) && d[iz * NX + ix] >= r2) {
        reach[iz * NX + ix] = 1;
        stack.push(iz * NX + ix);
      }
  while (stack.length) {
    const n = stack.pop()!, ix = n % NX;
    for (const m of [ix > 0 ? n - 1 : -1, ix < NX - 1 ? n + 1 : -1, n - NX, n + NX])
      if (m >= 0 && m < reach.length && !reach[m] && d[m] >= r2) {
        reach[m] = 1;
        stack.push(m);
      }
  }
  const free = edt(reach, 1);
  const solid = new Uint8Array(NX * nz);
  for (let i = 0; i < solid.length; i++) solid[i] = free[i] > r2 ? 1 : 0;
  for (let i = 0; i < solid.length; i++) if (mark[i] && free[i] > r2 * 0.6) solid[i] = 1;
  const out = edt(solid, 1), inn = edt(solid, 0);
  const g = new Float32Array(NX * nz);
  for (let i = 0; i < g.length; i++) g[i] = Math.min(4, (solid[i] ? 0.5 - Math.sqrt(inn[i]) : Math.sqrt(out[i]) - 0.5) * CELL);
  return g;
}

export function setSolidMap(level: number, f: (k: number) => SolidGrid | undefined) {
  mapLevel = level;
  gridOf = f;
}
export const hasSolidMap = (level: number) => mapLevel === level && !!gridOf;

function sample(k: number, x: number, z: number) {
  const g = gridOf!(k);
  if (!g) return 4;
  const fx = Math.min(NX - 1.001, Math.max(0, (x - X0) / CELL - 0.5)), fz = (z - k * seg + PAD) / CELL - 0.5;
  if (fz < 0 || fz > nz - 1.001) return 4;
  const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, n = iz * NX + ix;
  return (g[n] * (1 - u) + g[n + 1] * u) * (1 - v) + (g[n + NX] * (1 - u) + g[n + NX + 1] * u) * v;
}

export type Disc = { x: number; z: number; r: number };
type Box = { position: { x: number; z: number }; size: { x: number; z: number } };

// Distancia desde un punto hasta lo primero que frena (negativa si está dentro)
export function gapAt(x: number, z: number, boxes: Box[], discs: Disc[]) {
  const k = Math.floor(z / seg), lz = z - k * seg;
  let d = sample(k, x, z);
  if (lz < PAD) d = Math.min(d, sample(k - 1, x, z));
  else if (lz > seg - PAD) d = Math.min(d, sample(k + 1, x, z));
  for (const b of boxes) {
    const dx = Math.abs(x - b.position.x) - b.size.x / 2, dz = Math.abs(z - b.position.z) - b.size.z / 2;
    d = Math.min(d, dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz));
  }
  for (const c of discs) d = Math.min(d, Math.hypot(x - c.x, z - c.z) - c.r);
  return d;
}

const near: Box[] = [];
// Mueve al personaje (dx, dz) deslizándose por lo que toque. Cambia pos
export const slideMove = (pos: { x: number; z: number }, dx: number, dz: number, obstacles: Box[], discs: Disc[]) => moveBody(pos, dx, dz, obstacles, discs, BODY_R, 11);

// Puestos, corrillos y estatuas, que se recolocan por el camino
export const movingSolids = new Map<string, Box[]>();
function gather(x: number, z: number, reach: number, obstacles: Box[]) {
  near.length = 0;
  // La plaza del monumento va en el mapa con su forma de verdad: su caja grande no cuenta
  for (const o of obstacles) if (o.size.x < 10 && Math.abs(o.position.z - z) < reach && Math.abs(o.position.x - x) < reach) {
    // Entre un coche aparcado y el bordillo no se pasa: ahí solo se quedaría encajado
    const kerb = o.size.z === 4.4 && Math.abs(o.position.x) > 11 ? 0.6 : 0;
    near.push(kerb ? { position: { x: o.position.x + (Math.sign(o.position.x) * kerb) / 2, z: o.position.z }, size: { x: o.size.x + kerb, z: o.size.z } } : o);
  }
  movingSolids.forEach((list) => {
    for (const o of list) if (Math.abs(o.position.z - z) < reach && Math.abs(o.position.x - x) < reach) near.push(o);
  });
}
// Hueco libre en un punto cualquiera
export function gapHere(x: number, z: number, obstacles: Box[]) {
  gather(x, z, 4, obstacles);
  return gapAt(x, z, near, NONE);
}
const NONE: Disc[] = [];
let bodyR = BODY_R;
// Lo mismo para cualquiera: r es lo que ocupa y detour cuántos pasos de 15 cm da para rodear algo
export function moveBody(pos: { x: number; z: number }, dx: number, dz: number, obstacles: Box[], discs: Disc[], r: number, detour: number) {
  const len = Math.hypot(dx, dz);
  if (!len) return;
  bodyR = r;
  gather(pos.x, pos.z, 5 + len, obstacles);
  const steps = Math.ceil(len / 0.15), sx = dx / steps, sz = dz / steps, fx = dx / len, fz = dz / len;
  for (let s = 0; s < steps; s++) {
    const ox = pos.x, oz = pos.z, was = gapAt(ox, oz, near, discs);
    pos.x += sx;
    pos.z += sz;
    if (!settle(pos, discs) && gapAt(pos.x, pos.z, near, discs) < was) {
      pos.x = ox;
      pos.z = oz;
    }
    // Si algo le aparece encima, sale poco a poco y no de golpe
    const mx = pos.x - ox, mz = pos.z - oz, m = Math.hypot(mx, mz), top = len / steps + 0.12;
    if (m > top) {
      pos.x = ox + (mx / m) * top;
      pos.z = oz + (mz / m) * top;
    }
    // Parado contra algo pequeño (un poste, un árbol, el hueco entre dos bolardos): lo rodea por
    // el lado más corto. Contra una pared o de frente a un coche no hay rodeo corto: se para
    if (detour && (pos.x - ox) * fx + (pos.z - oz) * fz < 0.35 * (len / steps)) {
      const a = around(ox, oz, fx, fz, 1, discs, detour), b = around(ox, oz, fx, fz, -1, discs, detour);
      const best = a.n <= b.n ? a : b;
      if (best.n < 99) {
        const q = Math.min(1, ((len / steps) * 0.9) / 0.15);
        pos.x = ox + (best.x - ox) * q;
        pos.z = oz + (best.z - oz) * q;
        settle(pos, discs);
      }
    }
  }
}

// Sigue el borde hacia un lado, a pasos de 15 cm y como mucho metro y medio, hasta poder seguir
// hacia (fx, fz). Devuelve cuántos pasos cuesta y adónde lleva el primero
const probe = { x: 0, z: 0 };
function around(x: number, z: number, fx: number, fz: number, side: number, discs: Disc[], detour: number) {
  probe.x = x;
  probe.z = z;
  let x1 = x, z1 = z;
  for (let n = 0; n < detour; n++) {
    const px = probe.x, pz = probe.z;
    probe.x += fx * 0.15;
    probe.z += fz * 0.15;
    if (!settle(probe, discs) || (probe.x - px) * fx + (probe.z - pz) * fz < 0.07) {
      // Por delante no: un paso pegado al borde
      const e = 0.08;
      let gx = gapAt(px + e, pz, near, discs) - gapAt(px - e, pz, near, discs), gz = gapAt(px, pz + e, near, discs) - gapAt(px, pz - e, near, discs);
      const g = Math.hypot(gx, gz);
      if (g < 1e-4) break;
      gx /= g;
      gz /= g;
      probe.x = px + gz * side * 0.15;
      probe.z = pz - gx * side * 0.15;
      if (!settle(probe, discs) || Math.hypot(probe.x - px, probe.z - pz) < 0.05) break;
    }
    if (n === 0) {
      x1 = probe.x;
      z1 = probe.z;
    }
    if ((probe.x - x) * fx + (probe.z - z) * fz > 0.3) return { n, x: x1, z: z1 };
  }
  return { n: 99, x, z };
}
// Saca al personaje de lo que esté pisando. Devuelve si ha quedado libre
function settle(pos: { x: number; z: number }, discs: Disc[]) {
  for (let n = 0; n < 4; n++) {
    const d = gapAt(pos.x, pos.z, near, discs);
    if (d >= bodyR - 0.005) return true;
    const e = 0.08;
    const gx = gapAt(pos.x + e, pos.z, near, discs) - gapAt(pos.x - e, pos.z, near, discs);
    const gz = gapAt(pos.x, pos.z + e, near, discs) - gapAt(pos.x, pos.z - e, near, discs);
    const g = Math.hypot(gx, gz);
    if (g < 1e-4) return false;
    const m = Math.min(0.3, bodyR - d);
    pos.x += (gx / g) * m;
    pos.z += (gz / g) * m;
  }
  return gapAt(pos.x, pos.z, near, discs) >= bodyR - 0.12;
}

// ---------- Contacto con la gente ----------
// slow: el soldado pierde ritmo un instante; twist: gira el hombro hacia donde empuja;
// jammed: los que no se pueden apartar (contra una pared) le frenan a él
export const playerBump = { slow: 0, twist: 0, jammed: [] as Disc[] };

// El soldado, con su velocidad de verdad (lo actualiza Player)
export const playerBody = { x: 0, z: 0, vx: 0, vz: 0 };
export function trackPlayer(x: number, z: number, dt: number) {
  const p = playerBody, lim = (v: number) => Math.max(-12, Math.min(12, v));
  if (dt > 0) {
    p.vx = lim((x - p.x) / dt);
    p.vz = lim((z - p.z) / dt);
  }
  p.x = x;
  p.z = z;
}
