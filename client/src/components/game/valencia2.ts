import * as THREE from "three";
import type { Builder } from "./monuments";

// Monumentos de Valencia con detalle: Torres de Serranos, falla gigante y la Ciudad de las
// Artes y las Ciencias (Hemisfèric, Palau de les Arts, Museu de les Ciències y Umbracle).
type Rnd = () => number;
const ball = new THREE.SphereGeometry(1, 14, 10);
const lump = new THREE.DodecahedronGeometry(1, 0);
const cone = new THREE.ConeGeometry(1, 1, 10);
const cyl = (rt: number, rb: number, h: number, n = 16) => new THREE.CylinderGeometry(rt, rb, h, n);

// Pieza orientada de a hacia b
function limb(b: Builder, a: THREE.Vector3, c: THREE.Vector3, r: number, color: string, ink = 0.025) {
  const d = new THREE.Vector3().subVectors(c, a);
  const g = new THREE.CapsuleGeometry(r, Math.max(0.01, d.length() - r), 4, 8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  const m = a.clone().add(c).multiplyScalar(0.5);
  b.shape(g, [m.x, m.y, m.z], [1, 1, 1], color, ink);
}
// Arco apuntado (gótico) como forma plana extruida, abierto hacia -z
function pointedArch(w: number, h: number, depth: number) {
  // Dos arcos de radio r que se cruzan en la clave (arco apuntado)
  const hw = w / 2;
  const r = w * 0.85;
  const rise = Math.sqrt(r * r - (r - hw) * (r - hw));
  const hs = h - rise; // arranque
  const aTop = Math.atan2(rise, -(r - hw)); // ángulo de la clave desde el centro derecho
  const sh = new THREE.Shape();
  sh.moveTo(-hw, 0);
  sh.lineTo(hw, 0);
  sh.lineTo(hw, hs);
  sh.absarc(hw - r, hs, r, 0, aTop, false); // lado derecho hasta la clave
  sh.absarc(-hw + r, hs, r, Math.PI - aTop, Math.PI, false); // de la clave al lado izquierdo
  sh.lineTo(-hw, 0);
  return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 10 });
}
// ---------- Torres de Serranos ----------
// Dos torres poligonales (abiertas por detrás, como las reales) unidas por el cuerpo de la
// puerta con arco apuntado, la gran galería gótica con tracería, el escudo de la ciudad,
// matacanes corridos y almenas. Fachada hacia -z.
export function serranos2(b: Builder, x: number, z: number) {
  const stone = "#dcc79c";
  const stone2 = "#c9b386";
  const dark = "#33291f";
  const f = z - 3.2;
  const H = 16;
  // Torres: prisma de 5 caras con la punta hacia fuera
  const tower = new THREE.CylinderGeometry(3.4, 3.6, H, 5).rotateY(Math.PI / 10 + Math.PI);
  for (const s of [-1, 1]) {
    const tx = x + s * 5.8;
    b.shape(tower, [tx, H / 2, z - 0.6], [1, 1, 1], stone, 0.12);
    // Hiladas de sillares
    for (let y = 1.2; y < H - 1; y += 1.2) b.shape(new THREE.CylinderGeometry(3.42 - y * 0.0125, 3.44 - y * 0.0125, 0.06, 5).rotateY(Math.PI / 10 + Math.PI), [tx, y, z - 0.6], [1, 1, 1], stone2, 0);
    // Saeteras y ventanas
    for (const y of [4, 8, 12]) b.box([0.3, 1.4, 0.3], [tx, y, z - 4.0], dark, 0);
    for (const y of [6, 10]) b.box([0.3, 1.0, 0.3], [tx + s * 2.3, y, z - 2.6], dark, 0);
    // Matacanes: ménsulas bajo el adarve
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      b.box([0.3, 0.6, 0.3], [tx + Math.cos(a) * 3.55, H - 0.35, z - 0.6 + Math.sin(a) * 3.55], stone2, 0.02);
    }
    b.shape(new THREE.CylinderGeometry(3.85, 3.7, 0.5, 5).rotateY(Math.PI / 10 + Math.PI), [tx, H + 0.2, z - 0.6], [1, 1, 1], stone2, 0.06);
    for (let k = 0; k < 15; k++) {
      const a = (k / 15) * Math.PI * 2;
      b.box([0.55, 0.85, 0.55], [tx + Math.cos(a) * 3.55, H + 0.85, z - 0.6 + Math.sin(a) * 3.55], stone, 0.03);
    }
  }
  // Cuerpo central de la puerta
  b.box([5.4, 13, 5.2], [x, 6.5, z], stone, 0.12);
  for (let y = 1.2; y < 12.5; y += 1.2) b.box([5.42, 0.06, 0.04], [x, y, f - 0.42], stone2, 0);
  // Portada: arco apuntado con dovelas y el escudo encima
  b.shape(pointedArch(3.0, 5.2, 0.5), [x, 0, f - 0.45], [1, 1, 1], dark, 0);
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * (0.12 + (k / 8) * 0.76);
    b.box([0.42, 0.7, 0.5], [x + Math.cos(a) * 1.9, 3.6 + Math.sin(a) * 1.9, f - 0.5], stone2, 0.02);
  }
  b.box([4.4, 0.3, 0.6], [x, 6.4, f - 0.45], stone2, 0.03);
  // Escudo de Valencia: losange con las barras, corona y murciélago
  b.box([1.3, 1.6, 0.2], [x, 7.6, f - 0.55], "#ffcc00", 0.03);
  for (let i = -2; i <= 2; i++) b.box([0.14, 1.5, 0.22], [x + i * 0.26, 7.6, f - 0.56], "#d4101f", 0);
  b.box([1.4, 0.3, 0.24], [x, 8.6, f - 0.56], "#d6b75a", 0.02);
  b.shape(ball, [x, 9.05, f - 0.58], [0.3, 0.2, 0.15], "#3a3030", 0.02);
  // Galería gótica: tres huecos con tracería y doselete
  b.box([5.6, 2.8, 0.5], [x, 10.6, f - 0.38], "#e8d7b1", 0.05);
  for (const dx of [-1.6, 0, 1.6]) {
    b.shape(pointedArch(1.2, 2.2, 0.3), [x + dx, 9.4, f - 0.65], [1, 1, 1], dark, 0);
    b.box([0.08, 2.0, 0.3], [x + dx, 10.4, f - 0.7], "#e8d7b1", 0); // parteluz
    b.shape(new THREE.TorusGeometry(0.22, 0.04, 4, 10), [x + dx, 11.3, f - 0.72], [1, 1, 1], "#e8d7b1", 0); // rosetón
    b.shape(cone, [x + dx, 12.3, f - 0.55], [0.12, 0.7, 0.12], stone2, 0.02); // pináculo
  }
  // Adarve con matacanes y almenas
  for (let i = -2.4; i <= 2.4; i += 0.6) b.box([0.3, 0.5, 0.3], [x + i, 12.75, f - 0.25], stone2, 0.02);
  b.box([5.8, 0.4, 5.6], [x, 13.1, z], stone2, 0.05);
  for (let i = -2.5; i <= 2.5; i += 0.9) b.box([0.55, 0.85, 0.55], [x + i, 13.7, f - 0.1], stone, 0.03);
  // Bandera de Valencia (senyera coronada) en la torre izquierda
  const fx = x - 5.8;
  b.box([0.12, 3.0, 0.12], [fx, H + 2.6, z - 0.6], "#4a3b30", 0.03);
  b.box([1.9, 1.2, 0.05], [fx + 1.0, H + 3.4, z - 0.6], "#ffcc00", 0.03);
  for (let i = 0; i < 4; i++) b.box([1.35, 0.13, 0.06], [fx + 1.27, H + 2.98 + i * 0.27, z - 0.6], "#d4101f", 0);
  b.box([0.55, 1.2, 0.06], [fx + 0.32, H + 3.4, z - 0.6], "#2d5c9e", 0);
}

// ---------- Falla gigante ----------
// Una falla de verdad: peana de cartón piedra con molduras y ninots alrededor, y una figura
// central altísima: un murciélago ("rat penat") cocinero que remueve una paella, con alas
// membranosas, gorro, delantal y un cucharón. Más ninots pequeños y un cartel en la peana.
export function falla2(b: Builder, rnd: Rnd, x: number, z: number, s: number) {
  const purple = "#5a3a8a";
  const purple2 = "#3e2862";
  const belly = "#c9a6e8";
  // Valla de la falla
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    b.box([0.08, 0.7, 0.08], [x + Math.cos(a) * 4.6, 0.35, z + Math.sin(a) * 4.6], "#3a3a48", 0);
  }
  b.shape(new THREE.TorusGeometry(4.6, 0.04, 4, 36).rotateX(Math.PI / 2), [x, 0.65, z], [1, 1, 1], "#3a3a48", 0);
  // Peana escalonada con molduras de cartón piedra
  b.shape(cyl(3.8, 4.1, 0.9, 24), [x, 0.45, z], [1, 1, 1], "#2d5c9e", 0.05);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    b.shape(lump, [x + Math.cos(a) * 3.95, 0.9, z + Math.sin(a) * 3.95], [0.32, 0.22, 0.32], i % 2 ? "#ffd34d" : "#ffffff", 0.02);
  }
  b.shape(cyl(3.1, 3.5, 1.1, 24), [x, 1.45, z], [1, 1, 1], "#ffd34d", 0.05);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    b.box([0.5, 0.75, 0.06], [x + Math.cos(a) * 3.25, 1.45, z + Math.sin(a) * 3.25], i % 2 ? "#e8392f" : "#ffffff", 0);
  }
  // Cartel de la falla (sin texto real)
  b.box([0.12, 0.7, 2.4], [x - s * 3.4, 1.45, z], "#ffffff", 0.03);
  for (let k = -0.9; k <= 0.9; k += 0.3) b.box([0.04, 0.18, 0.16], [x - s * 3.47, 1.5, z + k], "#2d5c9e", 0);
  const by = 2.0;
  // Paella gigante con sus asas, arroz, gambas, judías y limón
  const px = x - s * 1.7;
  b.shape(cyl(2.0, 1.8, 0.35, 32), [px, by + 0.25, z], [1, 1, 1], "#2f2f38", 0.05);
  b.shape(cyl(1.88, 1.88, 0.1, 32), [px, by + 0.42, z], [1, 1, 1], "#f2b630", 0);
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 1.65;
    const k = i % 4;
    if (k === 0) b.shape(new THREE.TorusGeometry(0.14, 0.06, 4, 8, Math.PI * 1.4).rotateX(Math.PI / 2).rotateY(rnd() * 6), [px + Math.cos(a) * r, by + 0.5, z + Math.sin(a) * r], [1, 1, 1], "#ff7a5a", 0.01);
    else if (k === 1) b.box([0.4, 0.08, 0.1], [px + Math.cos(a) * r, by + 0.5, z + Math.sin(a) * r], "#3cb371", 0);
    else b.box([0.12, 0.06, 0.08], [px + Math.cos(a) * r, by + 0.49, z + Math.sin(a) * r], "#fff0c2", 0);
  }
  b.shape(cyl(0.3, 0.3, 0.06, 12), [px + 0.6, by + 0.52, z - 0.5], [1, 1, 1], "#f7e14a", 0.01);
  for (const d of [-1, 1]) b.box([0.5, 0.12, 0.3], [px, by + 0.32, z + d * 2.15], "#2f2f38", 0.03);
  // Fuego de leña bajo la paella
  for (let k = 0; k < 5; k++) b.shape(cone, [px + (rnd() - 0.5) * 2, by - 0.1, z + (rnd() - 0.5) * 2], [0.2, 0.5, 0.2], k % 2 ? "#ff8a1a" : "#ffd34d", 0);

  // Murciélago cocinero
  const bx = x + s * 0.7;
  const V = (dx: number, y: number, dz: number) => new THREE.Vector3(bx + s * dx, by + y, z + dz);
  // Piernas cortas y pies
  for (const d of [-1, 1]) {
    limb(b, V(0, 1.4, d * 0.6), V(-0.2, 0.3, d * 0.7), 0.32, purple2, 0.04);
    b.shape(ball, [bx - s * 0.5, by + 0.2, z + d * 0.75], [0.55, 0.22, 0.35], purple2, 0.03);
  }
  // Cuerpo, barriga y delantal blanco
  b.shape(ball, [bx, by + 3.0, z], [1.7, 2.1, 1.5], purple, 0.06);
  b.shape(ball, [bx - s * 0.75, by + 2.8, z], [0.8, 1.4, 1.1], belly, 0.03);
  b.shape(new THREE.BoxGeometry(0.1, 2.0, 1.6), [bx - s * 1.45, by + 2.3, z], [1, 1, 1], "#ffffff", 0.03);
  b.box([0.12, 0.6, 0.9], [bx - s * 1.5, by + 2.0, z], "#e8392f", 0); // bolsillo
  // Cabeza, hocico, colmillos y orejas grandes
  b.shape(ball, [bx, by + 5.5, z], [1.4, 1.3, 1.35], purple, 0.06);
  b.shape(ball, [bx - s * 1.1, by + 5.2, z], [0.55, 0.45, 0.6], belly, 0.03);
  b.shape(ball, [bx - s * 1.55, by + 5.35, z], [0.14, 0.12, 0.2], "#1e1b22", 0);
  b.box([0.1, 0.12, 0.8], [bx - s * 1.5, by + 4.95, z], "#8a2030", 0);
  for (const d of [-1, 1]) {
    b.shape(new THREE.ConeGeometry(0.1, 0.25, 4).rotateX(Math.PI), [bx - s * 1.48, by + 4.82, z + d * 0.25], [1, 1, 1], "#ffffff", 0);
    const ear = new THREE.ConeGeometry(0.6, 1.8, 4).rotateX(d * -0.35);
    b.shape(ear, [bx + s * 0.1, by + 6.9, z + d * 0.85], [1, 1, 0.5], purple, 0.04);
    b.shape(new THREE.ConeGeometry(0.35, 1.2, 4).rotateX(d * -0.35), [bx - s * 0.05, by + 6.8, z + d * 0.85], [1, 1, 0.3], "#e89ac0", 0);
    b.shape(ball, [bx - s * 1.05, by + 5.85, z + d * 0.5], [0.36, 0.44, 0.36], "#ffffff", 0.03);
    b.shape(ball, [bx - s * 1.33, by + 5.85, z + d * 0.46], [0.16, 0.22, 0.16], "#1e1b22", 0);
    b.shape(ball, [bx - s * 1.38, by + 5.95, z + d * 0.42], [0.05, 0.06, 0.05], "#ffffff", 0);
    b.shape(new THREE.BoxGeometry(0.1, 0.1, 0.6).rotateX(d * 0.3), [bx - s * 1.2, by + 6.4, z + d * 0.5], [1, 1, 1], purple2, 0); // cejas
  }
  // Alas membranosas abiertas: dedos óseos y tela entre ellos
  for (const d of [-1, 1]) {
    const shoulder = V(0.1, 4.0, d * 1.2);
    const elbow = V(0.4, 4.9, d * 2.6);
    limb(b, shoulder, elbow, 0.16, purple, 0.03);
    const tips = [V(0.6, 6.6, d * 4.6), V(0.7, 4.9, d * 5.3), V(0.6, 3.2, d * 4.9), V(0.4, 2.0, d * 3.8)];
    tips.forEach((t) => limb(b, elbow, t, 0.08, purple2, 0.02));
    // Membrana: triángulos entre dedos
    const pts = [shoulder, ...tips.slice().reverse().map((t) => t), elbow];
    for (let i = 0; i < tips.length - 1; i++) {
      const g = new THREE.BufferGeometry().setFromPoints([elbow, tips[i], tips[i + 1]]);
      g.computeVertexNormals();
      b.shape(g, [0, 0, 0], [1, 1, 1], i % 2 ? "#6b48a3" : "#4f3480", 0);
      const g2 = new THREE.BufferGeometry().setFromPoints([elbow, tips[i + 1], tips[i]]);
      g2.computeVertexNormals();
      b.shape(g2, [0, 0, 0], [1, 1, 1], i % 2 ? "#6b48a3" : "#4f3480", 0);
    }
    const g3 = new THREE.BufferGeometry().setFromPoints([shoulder, elbow, tips[3], shoulder, tips[3], elbow]);
    g3.computeVertexNormals();
    b.shape(g3, [0, 0, 0], [1, 1, 1], "#4f3480", 0);
    void pts;
  }
  // Gorro de cocinero
  b.shape(cyl(0.85, 0.8, 0.9), [bx, by + 7.0, z], [1, 1, 1], "#ffffff", 0.04);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    b.shape(ball, [bx + Math.cos(a) * 0.55, by + 7.75, z + Math.sin(a) * 0.55], [0.6, 0.5, 0.6], "#ffffff", 0.04);
  }
  b.shape(ball, [bx, by + 8.0, z], [0.7, 0.55, 0.7], "#ffffff", 0.04);
  // Brazo con el cucharón metido en la paella
  limb(b, V(-0.6, 3.6, 0.9), V(-1.6, 3.0, 1.0), 0.24, purple, 0.04);
  limb(b, V(-1.6, 3.0, 1.0), V(-2.4, 1.0, 0.5), 0.06, "#a86b3c", 0.02);
  b.shape(ball, [bx - s * 2.45, by + 0.75, z + 0.45], [0.35, 0.12, 0.3], "#a86b3c", 0.02);

  // Ninots pequeños en la peana: naranjas con cara, una barraca y una fallera de cartón
  for (const [dx, dz] of [[-2.4, -2.1], [-2.6, 2.0], [2.2, -2.5]] as const) {
    const ox = x + s * dx;
    const oz = z + dz;
    b.shape(ball, [ox, by + 0.55, oz], [0.6, 0.55, 0.6], "#ff8a1a", 0.05);
    b.shape(new THREE.ConeGeometry(0.18, 0.35, 4), [ox, by + 1.2, oz], [1, 1, 1], "#3cb371", 0.03);
    for (const d of [-1, 1]) b.shape(ball, [ox - s * 0.5, by + 0.7, oz + d * 0.2], [0.08, 0.11, 0.08], "#1e1b22", 0);
    b.box([0.06, 0.06, 0.3], [ox - s * 0.55, by + 0.42, oz], "#8a2030", 0);
  }
  // Barraca (casita valenciana de tejado muy inclinado)
  const bx2 = x + s * 2.4;
  const bz2 = z + 2.3;
  b.box([1.2, 0.8, 1.0], [bx2, by + 0.4, bz2], "#ffffff", 0.03);
  b.box([0.06, 0.5, 0.35], [bx2 - s * 0.62, by + 0.35, bz2], "#2d5c9e", 0);
  b.shape(new THREE.ConeGeometry(0.85, 1.2, 4).rotateY(Math.PI / 4), [bx2, by + 1.4, bz2], [1, 1, 0.8], "#c9a25b", 0.03);
}

// ---------- Ciudad de las Artes y las Ciencias ----------
const half = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
const halfLow = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
export function artes2(b: Builder, s: number, mid: number) {
  const white = "#f6f6f2";
  const water = "#3fa3df";
  // Láminas de agua con bordes blancos y fondo de trencadís azul claro
  b.box([34, 0.08, 28], [s * 33, 0.0, mid], water);
  for (const dz of [-14.1, 14.1]) b.box([34.6, 0.22, 0.5], [s * 33, 0.06, mid + dz], white, 0.03);
  b.box([0.5, 0.22, 28.6], [s * 16.1, 0.06, mid], white, 0.03);
  for (let k = 0; k < 40; k++) b.box([0.5, 0.02, 0.5], [s * (18 + (k % 8) * 3.8), 0.05, mid - 12 + Math.floor(k / 8) * 6], "#7fc8ef", 0);

  // L'Hemisfèric: el ojo. Párpado de costillas que se abre, cristal y la pupila (planetario)
  const hx = s * 22.5;
  const hz = mid - 7;
  b.shape(half, [hx, 0, hz], [5.6, 2.8, 3.4], "#2f5a8a", 0.05); // cristal
  // Párpado blanco de costillas que cubre la mitad trasera del ojo
  const lid = new THREE.SphereGeometry(1.03, 24, 10, s > 0 ? 0 : Math.PI, Math.PI, 0, Math.PI / 2);
  b.shape(lid, [hx, 0, hz], [5.6, 2.8, 3.4], white, 0.05);
  for (let i = -5; i <= 5; i++) {
    const a = (i / 5.5) * (Math.PI / 2);
    const rib = new THREE.TorusGeometry(1, 0.025, 4, 20, Math.PI).rotateY(Math.PI / 2 + a);
    b.shape(rib, [hx, 0, hz], [5.65, 2.85, 3.45], "#dfe6ea", 0);
  }
  b.shape(ball, [hx, 1.4, hz], [1.4, 1.4, 1.4], "#e8e6de", 0.04); // pupila
  b.shape(ball, [hx - s * 0.4, 1.6, hz - 0.7], [0.4, 0.4, 0.4], "#ffffff", 0);
  b.shape(halfLow, [hx, 0.05, hz], [5.4, 1.4, 3.2], "#9fd3f5", 0); // reflejo: el ojo completo

  // Palau de les Arts: casco blanco ondulado sobre el agua, cuerpo de trencadís blanco,
  // las dos conchas laterales y la gran "pluma" curva que vuela por encima
  const ax = s * 31;
  const az = mid + 6;
  b.shape(ball, [ax, 3.4, az], [3.2, 3.8, 6.2], "#e9eef2", 0.05);
  for (let i = 0; i < 26; i++) b.box([0.3, 0.3, 0.3], [ax + (Math.random() - 0.5) * 4.6, 1 + Math.random() * 5.5, az + (Math.random() - 0.5) * 8], "#d8e2ea", 0);
  for (const d of [-1, 1]) {
    const shell = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI, 0, Math.PI / 2).rotateY(d > 0 ? -Math.PI / 2 : Math.PI / 2);
    b.shape(shell, [ax + d * 0.6, 0, az], [3.6, 6.5, 7.5], white, 0.06);
  }
  // Pluma: banda curva desde la base hasta muy alto
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    pts.push(new THREE.Vector3(ax - s * 0.4, 1 + Math.sin(t * Math.PI * 0.95) * 9 + t * 1.5, az + 9 - t * 18));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  b.shape(new THREE.TubeGeometry(curve, 48, 0.7, 8, false), [0, 0, 0], [1, 1, 1], white, 0);
  b.shape(new THREE.CylinderGeometry(0.6, 0.9, 1.4, 10), [ax - s * 0.4, 0.7, az + 9], [1, 1, 1], white, 0.04);

  // Museu de les Ciències: esqueleto de ballena. Costillas blancas en V, cristalera y
  // remate dentado
  const mx = s * 41;
  b.box([5.8, 6.4, 24], [mx, 3.2, mid], "#a8d2ea", 0.05);
  for (let z = mid - 12; z <= mid + 12; z += 1.5) {
    limb(b, new THREE.Vector3(mx - s * 3.4, 0, z), new THREE.Vector3(mx - s * 2.6, 8.2, z), 0.22, white, 0.03);
    limb(b, new THREE.Vector3(mx - s * 2.6, 8.2, z), new THREE.Vector3(mx + s * 1.5, 7.2, z), 0.18, white, 0.03);
    b.box([0.4, 5.8, 0.4], [mx + s * 3.1, 2.9, z], white, 0.03);
    b.shape(cone, [mx + s * 3.1, 6.4, z], [0.25, 1.4, 0.25], white, 0.02);
  }
  b.box([6.6, 0.3, 24.6], [mx, 7.6, mid], "#eef6fa", 0.04);

  // L'Umbracle: pérgola de arcos blancos con plantas, junto al paseo
  const ux = s * 18.2;
  for (let z = mid + 1; z <= mid + 13; z += 1.4) {
    const arch = new THREE.TorusGeometry(1.6, 0.13, 6, 14, Math.PI);
    b.shape(arch, [ux, 2.6, z], [1, 1.2, 1], white, 0.02);
    b.box([0.3, 2.6, 0.3], [ux - 1.6, 1.3, z], white, 0.02);
    b.box([0.3, 2.6, 0.3], [ux + 1.6, 1.3, z], white, 0.02);
  }
  for (let z = mid + 2; z <= mid + 12; z += 2.6) b.shape(lump, [ux, 0.6, z], [0.7, 0.6, 0.7], "#3b7d3a", 0.03);
}
