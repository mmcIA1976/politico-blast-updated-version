import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { PIECES, SHEET, type Piece } from "./politicoSheet";

// Político inventado de la escena inicial. Es un muñeco de recortes: dibujos planos, en piezas, que se
// mueven doblando la malla de cada una, como en los dibujos animados. morph va de 0 a 1:
//  0-0,3    del susto levanta los brazos, le tiemblan y se le hinchan las piernas y suelta el maletín
//  0,3-0,7  revientan los pantalones y los tentáculos crecen y lo levantan
//  0,7-1    se le pone cara de malo y se hace más grande
// flee: segundos que lleva huyendo (se gira, se lleva el maletín y los billetes salen detrás)
export type PoliticoPose = { t: number; morph: number; flee?: number };
export type PoliticoRig = { pose: (p: PoliticoPose) => void; body: THREE.Object3D | null };

const TEX = "/textures/intro_politico.webp";
const S = 0.0036; // metros por píxel del dibujo
const step = (v: number, a: number, b: number) => THREE.MathUtils.smoothstep(v, a, b);
const lerp = THREE.MathUtils.lerp;
const pop = (v: number, a: number, len: number) => (v < a || v > a + len ? 0 : Math.sin(((v - a) / len) * Math.PI)); // golpe que sube y baja
type Move = (p: THREE.Vector2) => void;

class Card {
  mesh: THREE.Mesh;
  private base: Float32Array;
  constructor(name: Piece, material: THREE.Material, depth: THREE.Material, order: number, nx = 1, ny = 1) {
    const { r, b } = PIECES[name], g = new THREE.PlaneGeometry(1, 1, nx, ny);
    const P = g.attributes.position as THREE.BufferAttribute, U = g.attributes.uv as THREE.BufferAttribute;
    this.base = new Float32Array(P.count * 2);
    for (let i = 0; i < P.count; i++) {
      const u = U.getX(i), v = 1 - U.getY(i);
      this.base[i * 2] = b[0] + u * b[2];
      this.base[i * 2 + 1] = b[1] + v * b[3];
      U.setXY(i, (r[0] + u * r[2]) / SHEET.w, 1 - (r[1] + v * r[3]) / SHEET.h);
    }
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.renderOrder = order;
    this.mesh.position.z = (order - 20) * 0.004;
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = depth;
    this.mesh.frustumCulled = false;
  }
  draw(on: boolean, ...moves: Move[]) {
    this.mesh.visible = on;
    if (!on) return;
    const P = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) {
      tmp.set(this.base[i * 2], this.base[i * 2 + 1]);
      for (const m of moves) m(tmp);
      P.setXY(i, tmp.x * S, -tmp.y * S);
    }
    P.needsUpdate = true;
  }
}
const tmp = new THREE.Vector2();
const turn = (a: number, x: number, y: number): Move => {
  const c = Math.cos(a), s = Math.sin(a);
  return (p) => {
    const dx = p.x - x, dy = p.y - y;
    p.set(x + dx * c - dy * s, y + dx * s + dy * c);
  };
};
const size = (sx: number, sy: number, x = 0, y = 0): Move => (p) => void p.set(x + (p.x - x) * sx, y + (p.y - y) * sy);
const move = (x: number, y: number): Move => (p) => void p.set(p.x + x, p.y + y);
const HEADS = ["calma", "lado", "susto", "malo"] as const;

// ---------- Lo que lleva encima, en 3D de cómic como el resto del juego ----------
const toon = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: toonRamp });
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const M = { suit: toon("#34353c"), shirt: toon("#f4f1ea"), brief: toon("#7a4a2a"), brass: toon("#e9c25a"), bill: toon("#7fc48a") };
M.suit.side = M.shirt.side = THREE.DoubleSide;
const box = new THREE.BoxGeometry(1, 1, 1);
const rag = (() => {
  const s = new THREE.Shape();
  [[-0.5, 0.5], [0.5, 0.5], [0.42, 0.05], [0.5, -0.3], [0.22, -0.12], [0.1, -0.55], [-0.12, -0.15], [-0.34, -0.5], [-0.42, 0]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return new THREE.ShapeGeometry(s);
})();
const star = (() => {
  const s = new THREE.Shape(), n = 26;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = i % 2 ? 0.62 : 0.88 + ((i * 7) % 5) * 0.045;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0);
  }
  return new THREE.ShapeGeometry(s);
})();
type P3 = [number, number, number];
function Box({ mat, at = [0, 0, 0], rot = [0, 0, 0], scale, line = 0.03 }: { mat: THREE.Material; at?: P3; rot?: P3; scale: P3; line?: number }) {
  return (
    <group position={at} rotation={rot} scale={scale}>
      <mesh geometry={box} material={mat} castShadow />
      <mesh geometry={box} material={ink} scale={[1 + (2 * line) / scale[0], 1 + (2 * line) / scale[1], 1 + (2 * line) / scale[2]]} />
    </group>
  );
}
const RAGS = Array.from({ length: 16 }, (_, i) => {
  const up = i >= 9;
  // Hacia los lados, para que no le tapen la cara
  const a = (i % 2 ? 1 : -1) * (1.15 + ((i * 5) % 7) * 0.2);
  return { a, up, y: up ? 1.1 + (i % 4) * 0.2 : 0.45 + (i % 3) * 0.15, v: 1.6 + ((i * 7) % 5) * 0.35, s: (0.2 + ((i * 3) % 4) * 0.06) * 1.5, spin: 4 + (i % 5) };
});
const HAND = new THREE.Vector3((452 - 272) * S, (950 - 690) * S, 0.08); // la mano del maletín
const carry = new THREE.Vector3(1.05, 1.5, -0.12);

export const Politico = forwardRef<PoliticoRig>(function Politico(_, ref) {
  const g = useRef<Record<string, THREE.Object3D | null>>({});
  const set = (k: string) => (el: THREE.Object3D | null) => void (g.current[k] = el);
  const map = useTexture(TEX);
  const C = useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const depth = new THREE.MeshDepthMaterial({ map, alphaTest: 0.5, depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    const c = (n: Piece, order: number, nx = 1, ny = 1) => new Card(n, mat, depth, order, nx, ny);
    const cards = {
      zapatoI: c("zapatoI", 21), zapatoD: c("zapatoD", 21), piernaI: c("piernaI", 22, 6, 16), piernaD: c("piernaD", 22, 6, 16),
      brazoI: c("brazoI", 23, 6, 18), brazoD: c("brazoD", 23, 6, 18), torso: c("torso", 24, 8, 10),
      tentT: c("tentT", 22, 34, 14), tentD: c("tentD", 23, 34, 14), pecho: c("pecho", 24, 28, 12), espalda: c("espalda", 24, 34, 28),
      calma: c("calma", 26), lado: c("lado", 26), susto: c("susto", 26), malo: c("malo", 26),
    };
    const root = new THREE.Group();
    Object.values(cards).forEach((k) => root.add(k.mesh));
    return { ...cards, root, mat };
  }, [map]);

  useImperativeHandle(ref, () => ({
    get body() {
      return g.current.all; // él, sin los billetes, que se quedan en la calle
    },
    pose({ t, morph: k, flee = 0 }) {
      const o = g.current as Record<string, THREE.Object3D>;
      const octo = k >= 0.31, evil = k >= 0.77;
      const scared = step(k, 0.02, 0.06), shake = step(k, 0.02, 0.1) * (1 - step(k, 0.72, 0.8));
      const swell = step(k, 0.05, 0.3), grow = step(k, 0.31, 0.62), end = step(k, 0.74, 1);
      const jit = Math.sin(t * 47) * 5 * shake;

      // Vuelta para huir: se estrecha, cambia al dibujo de espaldas y se vuelve a abrir
      const spin = Math.min(1, flee / 0.4), back = spin > 0.5;
      const wide = Math.max(0.04, Math.abs(Math.cos(spin * Math.PI)));
      const hop = flee > 0.3 ? Math.sin(flee * 18) * 0.07 : 0;
      const punch = 1 + 0.16 * pop(k, 0.31, 0.12) + 0.13 * pop(k, 0.77, 0.14);
      const big = (1 + 0.22 * end) * punch;
      const all = [size(big * wide * (1 - hop), big * (1 + hop))];

      // ---- De persona ----
      const breath = Math.sin(t * 2.3) * 0.006;
      const crouch = 26 * swell; // las piernas se le abren y baja un poco
      const upper = [size(1 - breath, 1 + breath, 0, -275), turn(Math.sin(t * 6) * 0.03 * shake, 0, -275), move(jit, crouch)];
      for (const s of [-1, 1] as const) {
        const L = s < 0 ? "I" : "D";
        // Pierna: temblor y bultos que suben y bajan por dentro del pantalón
        C[`pierna${L}`].draw(!octo, (p) => {
          const h = step(p.y, -290, -60), cx = s * (62 + 6 * h), b = 1 + swell * (0.26 + 0.24 * Math.sin(p.y * 0.035 + t * 15 + s));
          p.x = cx + (p.x - cx) * b + s * 30 * swell * h + Math.sin(t * 41 + p.y * 0.02 + s) * 6 * shake;
          p.y += crouch * (1 - h);
        }, ...all);
        const u = Math.max(0, k - 0.31) * 6; // el zapato sale por los aires
        C[`zapato${L}`].draw(u < 3.2, size(1 + u * 0.35, 1 + u * 0.35, s * 85, -25), turn(s * u * 4, s * 85, -25), move(s * (30 * swell + u * 430), -(u * 900 - u * u * 330)), ...(octo ? [] : all));
        // Brazo: gira por el hombro y se dobla por el codo
        const up = step(k, 0.03, 0.12), sx = s * 128, sy = -592;
        const wave = Math.sin(t * 24 + s) * 0.09 * shake + Math.sin(t * 2.3) * 0.012;
        C[`brazo${L}`].draw(!octo, (p) => {
          const a = -s * (1.45 * up + wave) * step(p.y, -515, -395);
          if (a) turn(a, s * 178, -460)(p);
        }, turn(-s * (0.5 * up + wave * 0.6), sx, sy), ...upper, ...all);
      }
      C.torso.draw(!octo, ...upper, ...all);

      // ---- De pulpo ----
      // El cuerpo sube con los tentáculos estirados y luego se asienta
      const lift = lerp(lerp(40, 235, grow), 25, end) + Math.sin(t * 3.1) * 7;
      const spread = lerp(0.3, 1, grow) + 0.1 * pop(k, 0.5, 0.2), tall = (244 + lift) / 244;
      const amp = 0.5 + 0.5 * grow + (flee > 0 ? 0.9 : 0);
      const wag = (phase: number, a: number): Move => (p) => {
        // Una onda que va del cuerpo a las puntas
        const d = Math.min(1, Math.abs(p.x) / 440), w = t * 4.6 - d * 5.5 + phase + (p.x > 0 ? 0.7 : 0), f = d * d * a * amp;
        p.x += Math.cos(w) * 17 * f;
        p.y += Math.sin(w) * 24 * f - 0.12 * f * Math.max(0, -p.y - 100);
      };
      const tent = octo && !back;
      const stand = [size(spread, tall)];
      C.tentT.draw(tent, wag(1.7, 1.15), size(1 - 0.12 * (1 - grow), 1), ...stand, ...all);
      C.tentD.draw(tent, wag(0, 1), ...stand, ...all);
      const lean = Math.sin(t * 4) * 0.035 + jit * 0.004, body = [turn(lean, 0, -240), move(jit, -lift)];
      const arms: Move = (p) => {
        const s = Math.sign(p.x), w = step(Math.abs(p.x), 125, 250);
        if (w > 0) turn(-s * (Math.sin(t * 5 + s) * 0.13 + (evil ? 0.1 : 0) + Math.sin(t * 33) * 0.05 * shake) * w, s * 135, -440)(p);
      };
      C.pecho.draw(tent, arms, ...body, ...all);
      C.espalda.draw(octo && back, (p) => (p.y < -300 ? arms(p) : wag(0, 1.2)(p)), size(1, (244 + 25) / 244), ...all);

      // ---- La cabeza: cambia de dibujo con un golpe, como en los dibujos animados ----
      const side = Math.sin(t * 1.9); // mira a los lados
      const face = back ? null : evil ? "malo" : scared > 0.3 ? "susto" : Math.abs(side) > 0.55 && k <= 0 ? "lado" : "calma";
      const snap = 0.2 * pop(k, 0.03, 0.05) + 0.22 * pop(k, 0.77, 0.1), tremble = Math.sin(t * 53) * 0.02 * shake;
      const laugh = evil ? Math.abs(Math.sin(t * 11)) * 0.035 : 0;
      const neck = octo ? [move(0, -618), turn(lean * 1.6 + tremble, 0, -520), move(jit, -lift)] : [move(0, -778), turn(Math.sin(t * 1.3) * 0.025 + tremble, 0, -690), ...upper];
      for (const n of HEADS)
        C[n].draw(n === face, size((n === "lado" && side < 0 ? -1 : 1) * (1 - snap * 0.6 + laugh), 1 + snap - laugh, 0, 100), ...neck, ...all);

      // Fogonazo de cómic al reventar
      const f = Math.max(pop(k, 0.295, 0.05), 0.9 * pop(k, 0.755, 0.04));
      o.flash.visible = f > 0;
      o.flash.scale.setScalar(0.4 + f * 1.25);
      o.flash.position.y = k < 0.5 ? 0.85 : 1.9;
      o.flash.rotation.z = t * 2;

      // ---- Maletín: se le cae, se abre, y se lo lleva al huir ----
      const u = Math.max(0, k - 0.1) * 5, fall = Math.min(1, u * 1.6), grab = step(flee, 0, 0.35);
      o.caseHeld.visible = u <= 0;
      o.caseDrop.visible = u > 0;
      o.caseDrop.position.set(lerp(HAND.x, 1.45, fall), lerp(0.5, 0.17, fall * fall), 0.3);
      o.caseDrop.rotation.set(-0.2, 0.3, -0.35 * fall);
      o.lid.rotation.x = -1.9 * step(u, 0.6, 1.1) * (1 - step(flee, 0.05, 0.3));
      if (grab > 0) {
        o.caseDrop.position.lerp(carry, grab);
        o.caseDrop.rotation.set(-0.2 + grab * 0.2, 0.3 * (1 - grab), -0.35 + Math.sin(t * 7) * 0.25 * grab);
      }
      // Billetes que salen del maletín y acaban por el suelo
      for (let i = 0; i < 9; i++) {
        const el = o["bill" + i], q = (k - 0.27 - (i % 3) * 0.02) * 6, a = i * 2.2;
        el.visible = q > 0;
        if (q <= 0) continue;
        const d = 0.25 + Math.min(q, 2.4) * (0.35 + (i % 4) * 0.13), y = 0.3 + q * 1.5 - q * q * 0.62;
        el.position.set(1.4 + Math.sin(a) * d, Math.max(0.04, y), 0.35 + Math.cos(a) * d);
        if (flee > 0) {
          const w = Math.max(0, flee - 0.35 - (i % 4) * 0.12);
          el.position.z -= w * w * 7;
          el.position.x -= w * 0.7;
          el.position.y += Math.abs(Math.sin(w * 2.6 + i)) * Math.min(1.6, w * 2);
          el.rotation.set(w * 6, a + w * 3, w * 4);
          el.visible = w < 2.4;
          continue;
        }
        el.rotation.set(y > 0.04 ? Math.sin(q * 5 + i) * 0.8 : 0, a, y > 0.04 ? Math.sin(q * 4 + i) * 0.7 : 0);
      }
      // Jirones de tela volando
      RAGS.forEach((r, i) => {
        const el = o["rag" + i], q = (k - (r.up ? 0.76 : 0.3)) * 7;
        el.visible = q > 0 && q < 1.6;
        if (!el.visible) return;
        const d = 0.6 + q * r.v;
        el.position.set(Math.sin(r.a) * d, 0.3 + r.y + q * 1.5 - q * q * 1.15, 0.1 + Math.cos(r.a) * d);
        el.rotation.set(Math.sin(q * r.spin) * 0.7, Math.sin(q * 3 + i) * 0.8, q * 3 + i);
      });
    },
  }), [C]);

  return (
    <group>
      <group ref={set("all")}>
        <primitive object={C.root} />
        <group ref={set("caseHeld")} position={HAND}>
          <Box mat={M.brief} at={[0.02, -0.3, 0]} scale={[0.66, 0.46, 0.16]} />
          <Box mat={M.brass} at={[0.02, -0.17, 0.09]} scale={[0.09, 0.07, 0.03]} line={0.01} />
          <Box mat={M.brief} at={[0.02, -0.03, 0]} scale={[0.2, 0.05, 0.05]} line={0.016} />
        </group>
        <group ref={set("caseDrop")}>
          <Box mat={M.brief} scale={[0.66, 0.2, 0.46]} />
          {[-1, 0, 1].map((i) => <Box key={i} mat={M.bill} at={[i * 0.19, 0.12, 0]} rot={[0, i * 0.3, 0]} scale={[0.17, 0.09, 0.32]} line={0.012} />)}
          <group ref={set("lid")} position={[0, 0.1, -0.23]}><Box mat={M.brief} at={[0, 0.03, 0.23]} scale={[0.66, 0.07, 0.46]} /></group>
        </group>
        <group ref={set("flash")} position={[0, 0.85, 0.12]}>
          <mesh geometry={star} renderOrder={30} scale={1.1}><meshBasicMaterial color="#140d12" transparent depthWrite={false} /></mesh>
          <mesh geometry={star} renderOrder={31} position-z={0.01}><meshBasicMaterial color="#ffd400" transparent depthWrite={false} toneMapped={false} /></mesh>
          <mesh geometry={star} renderOrder={32} position-z={0.02} scale={0.66} rotation-z={0.2}><meshBasicMaterial color="#fff6d8" transparent depthWrite={false} toneMapped={false} /></mesh>
        </group>
      </group>
      {Array.from({ length: 9 }, (_, i) => (
        <group key={i} ref={set("bill" + i)}><Box mat={M.bill} scale={[0.34, 0.015, 0.17]} line={0.012} /></group>
      ))}
      {RAGS.map((r, i) => (
        <mesh key={i} ref={set("rag" + i)} geometry={rag} material={i % 5 === 4 ? M.shirt : M.suit} scale={r.s} />
      ))}
    </group>
  );
});
