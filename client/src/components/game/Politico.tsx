import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { kinded } from "./surface";

// Político inventado de la escena inicial. morph va de 0 (señor con traje) a 1 (pulpo):
//  0-0,3  le tiemblan las piernas, se le hinchan y suelta el maletín
//  0,3-0,7  revientan los pantalones y cada pierna se abre en cuatro tentáculos que lo levantan
//  0,7-1  salta la chaqueta y queda el cuerpo de pulpo, con la corbata puesta
// Mira hacia +z
// flee: segundos que lleva huyendo (se lleva el maletín y los billetes salen detrás, con el rebufo)
export type PoliticoPose = { t: number; morph: number; look?: number; flee?: number };
export type PoliticoRig = { pose: (p: PoliticoPose) => void; body: THREE.Object3D | null };

const toon = (color: string, skin = false) => {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: toonRamp });
  return skin ? kinded(m, "skin") : m;
};
const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const flat = (c: string) => new THREE.MeshBasicMaterial({ color: c });
const C = { suit: "#3a4878", shirt: "#f4f1ea", tie: "#f0b429", hair: "#8b8791", shoe: "#1f1a1c", red: "#ef4444", brief: "#7a4a2a", brass: "#e9c25a", bill: "#7fc48a" };
const M = {
  suit: toon(C.suit), suitDark: toon("#2f3a63"), shirt: toon(C.shirt), tie: toon(C.tie), tieDot: toon("#b3421f"), hair: toon(C.hair), shoe: toon(C.shoe), brief: toon(C.brief), brass: toon(C.brass), bill: toon(C.bill),
  white: flat("#ffffff"), black: flat("#17101a"), mouth: flat("#5a1420"), teeth: flat("#fff8ea"), lens: new THREE.MeshBasicMaterial({ color: "#dff1ff", transparent: true, opacity: 0.22, depthWrite: false }),
};
M.suit.side = THREE.DoubleSide;
M.shirt.side = THREE.DoubleSide;
const lathe = (pts: [number, number][], n = 22) => new THREE.LatheGeometry([...pts].reverse().map(([x, y]) => new THREE.Vector2(x, y)), n);
const G = {
  ball: new THREE.SphereGeometry(1, 26, 18),
  half: new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
  // Tripa de político: chaqueta de los hombros al faldón
  jacket: lathe([[0.02, 1.02], [0.26, 0.98], [0.42, 0.86], [0.5, 0.66], [0.6, 0.38], [0.63, 0.14], [0.6, -0.06], [0.52, -0.16]]),
  thigh: new THREE.CapsuleGeometry(0.19, 0.4, 4, 14).translate(0, -0.26, 0),
  shin: new THREE.CapsuleGeometry(0.155, 0.34, 4, 14).translate(0, -0.22, 0),
  shoe: new THREE.SphereGeometry(1, 16, 10),
  arm: new THREE.CapsuleGeometry(0.135, 0.36, 4, 12).translate(0, -0.22, 0),
  fore: new THREE.CapsuleGeometry(0.115, 0.3, 4, 12).translate(0, -0.18, 0),
  cuff: new THREE.CylinderGeometry(0.125, 0.125, 0.09, 14),
  box: new THREE.BoxGeometry(1, 1, 1),
  torus: new THREE.TorusGeometry(1, 0.1, 8, 26),
  drop: new THREE.ConeGeometry(1, 1, 4),
};
// Jirón de tela con el borde roto
const rag = (() => {
  const s = new THREE.Shape();
  [[-0.5, 0.5], [0.5, 0.5], [0.42, 0.05], [0.5, -0.3], [0.22, -0.12], [0.1, -0.55], [-0.12, -0.15], [-0.34, -0.5], [-0.42, 0]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return new THREE.ShapeGeometry(s);
})();
// Pernera rota: un tubo corto con el bajo en picos
const hem = (() => {
  const n = 14, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, r = 0.25;
    pos.push(Math.cos(a) * 0.22, 0.05, Math.sin(a) * 0.22, Math.cos(a) * r, i % 2 ? -0.42 : -0.2, Math.sin(a) * r);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
})();

// ---------- Tentáculos: tubos que se recalculan en cada fotograma ----------
const TENT = 8, RINGS = 30, SIDES = 9;
class Tentacle {
  geo = new THREE.BufferGeometry();
  ink = new THREE.BufferGeometry();
  cups = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), toon("#ffc3b0", true), 9);
  low = 0;
  constructor(public a: number, public k: number) {
    const idx: number[] = [], n = (RINGS + 1) * SIDES;
    for (let i = 0; i < RINGS; i++)
      for (let j = 0; j < SIDES; j++) {
        const p = i * SIDES + j, q = i * SIDES + ((j + 1) % SIDES);
        idx.push(p, q, p + SIDES, q, q + SIDES, p + SIDES);
      }
    for (const g of [this.geo, this.ink]) {
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setIndex(idx);
    }
    const c = new Float32Array(n * 3), red = new THREE.Color(C.red), tip = new THREE.Color(C.red).lerp(new THREE.Color("#ffd2c2"), 0.5), v = new THREE.Color();
    for (let i = 0; i <= RINGS; i++) {
      v.copy(red).lerp(tip, THREE.MathUtils.smoothstep(i / RINGS, 0.45, 0.8));
      for (let j = 0; j < SIDES; j++) c.set([v.r, v.g, v.b], (i * SIDES + j) * 3);
    }
    this.geo.setAttribute("color", new THREE.BufferAttribute(c, 3));
    this.cups.frustumCulled = false;
  }
  // grow 0-1; y es la altura de la que sale; devuelve lo más bajo que llega
  update(t: number, grow: number, ox: number, end: number) {
    const L = 1.0 + 1.6 * grow, ds = L / RINGS, w = t * 3.4 + this.k * 1.3;
    const dx = Math.sin(this.a), dz = Math.cos(this.a);
    const px: number[] = [], py: number[] = [], pz: number[] = [];
    // De caer en vertical a tumbarse por el suelo, y la punta enroscada (más cuanto menos ha crecido)
    let r = 0.12, h = 0, low = 0;
    const curl = 3.6 + 1.2 * (1 - grow) + Math.sin(w) * 0.7, flat = 0.3 + 0.12 * grow - 0.27 * end;
    for (let i = 0; i <= RINGS; i++) {
      const s = i / RINGS;
      const th = -1.35 + 1.4 * THREE.MathUtils.smoothstep(s, 0.02, flat * 2) + curl * Math.max(0, s - 0.58) ** 1.35 * 2.1;
      const sw = Math.sin(w * 0.8 - s * 5) * 0.2 * s * grow;
      px.push(ox + dx * r + dz * sw);
      pz.push(dz * r - dx * sw);
      py.push(h);
      low = Math.min(low, h);
      r += Math.cos(th) * ds;
      h += Math.sin(th) * ds;
    }
    this.low = low;
    const P = this.geo.attributes.position as THREE.BufferAttribute, Q = this.ink.attributes.position as THREE.BufferAttribute;
    const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), side = new THREE.Vector3(dz, 0, -dx), m = new THREE.Matrix4();
    let cup = 0;
    for (let i = 0; i <= RINGS; i++) {
      const s = i / RINGS, i0 = Math.max(0, i - 1), i1 = Math.min(RINGS, i + 1);
      T.set(px[i1] - px[i0], py[i1] - py[i0], pz[i1] - pz[i0]).normalize();
      B.crossVectors(T, side).normalize();
      N.crossVectors(B, T).normalize();
      const rad = (0.06 + 0.15 * grow) * (1 - 0.74 * s) * (i === RINGS ? 0.15 : 1);
      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
        const nx = N.x * c + B.x * d, ny = N.y * c + B.y * d, nz = N.z * c + B.z * d, v = i * SIDES + j;
        P.setXYZ(v, px[i] + nx * rad, py[i] + ny * rad, pz[i] + nz * rad);
        Q.setXYZ(v, px[i] + nx * (rad + 0.026), py[i] + ny * (rad + 0.026), pz[i] + nz * (rad + 0.026));
      }
      // Ventosas por la cara de abajo, visibles en la punta enroscada
      if (i >= 11 && i % 2 === 1 && cup < 9) {
        const q = rad * 0.42, sgn = B.y > 0 && s < 0.6 ? -1 : 1;
        m.makeScale(q, q, q).setPosition(px[i] + B.x * rad * 0.86 * sgn, py[i] + B.y * rad * 0.86 * sgn, pz[i] + B.z * rad * 0.86 * sgn);
        this.cups.setMatrixAt(cup++, m);
      }
    }
    this.cups.count = cup;
    this.cups.instanceMatrix.needsUpdate = true;
    P.needsUpdate = Q.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

type P3 = [number, number, number];
function Part({ geo, mat, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], line = 0.03 }: { geo: THREE.BufferGeometry; mat: THREE.Material; at?: P3; rot?: P3; scale?: P3 | number; line?: number }) {
  const s = (typeof scale === "number" ? [scale, scale, scale] : scale) as P3;
  const k = useMemo(() => {
    geo.computeBoundingBox();
    const b = geo.boundingBox!.getSize(new THREE.Vector3());
    return [1 + (2 * line) / (b.x * s[0]), 1 + (2 * line) / (b.y * s[1]), 1 + (2 * line) / (b.z * s[2] || 1)] as P3;
  }, [geo, line, s[0], s[1], s[2]]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group position={at} rotation={rot} scale={s}>
      <mesh geometry={geo} material={mat} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={k} />}
    </group>
  );
}
const carry = new THREE.Vector3(1.15, 1.25, -0.25);
const step = (v: number, a: number, b: number) => THREE.MathUtils.smoothstep(v, a, b);
const RAGS = Array.from({ length: 14 }, (_, i) => {
  const up = i >= 6;
  // Hacia los lados y hacia atrás, para que no le tapen la cara
  const a = (i % 2 ? 1 : -1) * (1.15 + ((i * 5) % 7) * 0.2);
  return { a, up, y: up ? 1.1 + (i % 4) * 0.2 : 0.5 + (i % 3) * 0.15, v: 1.6 + ((i * 7) % 5) * 0.35, s: 0.2 + ((i * 3) % 4) * 0.06, spin: 4 + (i % 5) };
});

export const Politico = forwardRef<PoliticoRig>(function Politico(_, ref) {
  const g = useRef<Record<string, THREE.Object3D | null>>({});
  const set = (k: string) => (el: THREE.Object3D | null) => void (g.current[k] = el);
  const skin = useMemo(() => toon("#eab08e", true), []);

  const tents = useMemo(() => Array.from({ length: TENT }, (_, i) => new Tentacle((i / TENT) * Math.PI * 2 + Math.PI / TENT, i)), []);
  const tentMat = useMemo(() => {
    const m = kinded(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), "skin");
    return m;
  }, []);
  const redMat = useMemo(() => toon(C.red, true), []);

  useImperativeHandle(ref, () => ({
    get body() {
      return g.current.all; // él, sin los billetes, que se quedan en la calle
    },
    pose({ t, morph: k, look = 0, flee = 0 }) {
      const o = g.current as Record<string, THREE.Object3D>;
      const shake = step(k, 0.02, 0.12) * (1 - step(k, 0.82, 0.95));
      const swell = step(k, 0.06, 0.3), burst = step(k, 0.3, 0.34), grow = step(k, 0.3, 0.72), pop = step(k, 0.72, 0.78), end = step(k, 0.74, 1);
      const jit = Math.sin(t * 47) * 0.025 * shake;

      // Tentáculos: primero se mide hasta dónde bajan para que él quede apoyado encima
      let low = 0;
      tents.forEach((q) => {
        const side = Math.sign(Math.sin(q.a)) * 0.17 * (1 - end);
        q.update(t, Math.max(0.02, grow), side, end);
        low = Math.min(low, q.low);
      });
      const legsH = 0.98 - 0.1 * swell;
      const hip = burst < 1 ? legsH : Math.max(0.55, -low + 0.12);
      o.tents.visible = burst > 0;
      o.tents.position.y = hip;
      o.body.position.set(jit, hip, 0);
      o.body.rotation.z = Math.sin(t * 5) * 0.05 * shake;
      o.body.rotation.x = 0.28 * swell * (1 - grow) - 0.08 * grow * (1 - end);

      // Piernas: tiemblan, se hinchan y a la de tres, revientan
      for (const s of ["L", "R"]) {
        const sg = s === "L" ? -1 : 1, leg = o["leg" + s];
        leg.visible = burst < 1;
        leg.rotation.set(-0.32 * swell + Math.sin(t * 39 + sg) * 0.05 * shake, 0, sg * (0.05 + 0.16 * swell));
        o["shin" + s].rotation.x = 0.6 * swell;
        const b = 1 + swell * (0.42 + Math.sin(t * 17 + sg * 2) * 0.08);
        o["thighM" + s].scale.set(b, 1, b);
        o["shinM" + s].scale.set(1 + swell * (0.62 + Math.sin(t * 21 + sg) * 0.1), 1, 1 + swell * 0.62);
        const hemm = o["hem" + s];
        hemm.visible = burst > 0 && end < 0.6;
        // Zapatos por los aires
        const sh = o["shoe" + s], u = Math.max(0, k - 0.31) * 6;
        sh.visible = u > 0 && u < 3.2;
        sh.position.set(sg * (0.35 + u * 1.3), Math.max(0.1, 0.2 + u * 2.5 - u * u * 1.1), 0.3 + u * 0.55);
        sh.rotation.set(u * 5, u * 3, sg * u * 4);
      }
      // Chaqueta: salta en jirones y queda el cuerpo de pulpo
      o.jacket.visible = pop < 1;
      o.jacket.scale.set(1 + 0.28 * step(k, 0.55, 0.74), 1, 1 + 0.28 * step(k, 0.55, 0.74));
      o.armL.visible = o.armR.visible = pop < 1;
      o.mantle.visible = pop > 0;
      const br = Math.sin(t * 2.4) * 0.03;
      o.mantle.scale.set(0.74 * (0.85 + 0.15 * end) - br, 0.6 + br, 0.74 * (0.85 + 0.15 * end) - br);
      const out = step(k, 0.1, 0.24);
      o.armL.rotation.set(-0.2 - 0.5 * out, 0, -0.16 - 1.15 * out + Math.sin(t * 23) * 0.08 * shake);
      o.armR.rotation.set(-0.12 - 0.5 * out, 0, 0.14 + 1.15 * out + Math.sin(t * 25) * 0.08 * shake);
      o.foreL.rotation.x = -0.25 - 0.9 * out;
      o.foreR.rotation.x = -0.12 - 0.9 * out;
      // Maletín: se le cae y se abre
      const u = Math.max(0, k - 0.12) * 5;
      o.caseHeld.visible = u <= 0;
      o.caseDrop.visible = u > 0;
      const fall = Math.min(1, u * 1.6);
      o.caseDrop.position.set(0.98 + fall * 0.42, 0.62 - 0.45 * fall * fall, 0.35);
      o.caseDrop.rotation.set(-0.2, 0.3, -0.35 * fall);
      o.lid.rotation.x = -1.9 * step(u, 0.6, 1.1) * (1 - step(flee, 0.05, 0.35));
      const grab = step(flee, 0, 0.45); // lo agarra antes de salir corriendo
      if (grab > 0) {
        o.caseDrop.position.lerp(carry, grab);
        o.caseDrop.rotation.set(-0.2 + grab * 0.5, 0.3 + grab * 1.2, -0.35 + Math.sin(t * 7) * 0.25 * grab);
      }

      // Cabeza: crece y se hunde en el cuerpo. La cara va de tranquilo a pasmado y a malo
      const scared = step(k, 0.05, 0.16) * (1 - step(k, 0.62, 0.8)), evil = step(k, 0.74, 0.92);
      o.head.position.set(0, THREE.MathUtils.lerp(1.42, 1.0, end), 0.03);
      o.head.scale.setScalar(1 + 0.26 * end);
      o.head.rotation.set(-0.12 * scared + 0.1 * evil, look * 0.7 + jit * 3, Math.sin(t * 9) * 0.05 * shake);
      skin.color.set("#f2b795").lerp(new THREE.Color("#e0564a"), 0.45 * step(k, 0.1, 0.3) * (1 - evil) + 0.62 * evil);
      skin.emissive.copy(skin.color).multiplyScalar(0.22);
      const eye = 1 + 0.42 * scared;
      for (const s of ["L", "R"]) {
        const sg = s === "L" ? -1 : 1;
        o["eye" + s].scale.set(0.125 * eye, 0.145 * eye * (1 - 0.12 * evil), 0.07);
        o["pup" + s].scale.setScalar(0.052 * (1 - 0.35 * scared + 0.15 * evil));
        o["pup" + s].position.set(sg * 0.17 + look * 0.05 - sg * 0.02 * evil, 0.09 - 0.02 * evil, 0.575);
        o["brow" + s].position.y = 0.3 + 0.1 * scared - 0.06 * evil;
        o["brow" + s].rotation.z = sg * (-0.12 - 0.33 * scared + 0.62 * evil);
      }
      o.smile.visible = scared < 0.4 && evil < 0.4;
      o.scream.visible = scared >= 0.4 && evil < 0.4;
      o.scream.scale.set(0.12, 0.17 + Math.sin(t * 30) * 0.015, 0.05);
      o.grin.visible = evil >= 0.4;
      o.strands.visible = scared < 0.3;
      o.spikes.visible = scared >= 0.3;
      o.glasses.rotation.z = 0.22 * scared + 0.12 * evil;
      o.glasses.position.y = 0.09 - 0.03 * scared;
      o.tie.rotation.x = -0.5 * scared * (0.6 + 0.4 * Math.sin(t * 12));
      o.tie.position.y = THREE.MathUtils.lerp(0.9, 0.5, end);
      o.tie.position.z = THREE.MathUtils.lerp(0.33, 0.62, end);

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
        const el = o["rag" + i], q = (k - (r.up ? 0.73 : 0.3)) * 7;
        el.visible = q > 0 && q < 1.7;
        if (!el.visible) return;
        const d = 0.6 + q * r.v;
        el.position.set(Math.sin(r.a) * d, hip * 0.4 + r.y + q * 1.5 - q * q * 1.15, Math.cos(r.a) * d);
        el.rotation.set(Math.sin(q * r.spin) * 0.7, Math.sin(q * 3 + i) * 0.8, q * 3 + i);
      });
    },
  }), [skin, tents]);

  const eyeAt = (sg: number): P3 => [sg * 0.17, 0.1, 0.5];
  return (
    <group>
      <group ref={set("all")}>
      <group ref={set("tents")}>
        {tents.map((q, i) => (
          <group key={i}>
            <mesh geometry={q.geo} material={tentMat} castShadow frustumCulled={false} />
            <mesh geometry={q.ink} material={ink} frustumCulled={false} />
            <primitive object={q.cups} />
          </group>
        ))}
      </group>
      <group ref={set("body")}>
        {(["L", "R"] as const).map((s) => {
          const sg = s === "L" ? -1 : 1;
          return (
            <group key={s}>
              <group ref={set("leg" + s)} position={[sg * 0.24, 0, 0]}>
                <group ref={set("thighM" + s)}><Part geo={G.thigh} mat={M.suitDark} /></group>
                <group ref={set("shin" + s)} position={[0, -0.46, 0]}>
                  <group ref={set("shinM" + s)}><Part geo={G.shin} mat={M.suitDark} /></group>
                  <Part geo={G.shoe} mat={M.shoe} at={[0, -0.44, 0.08]} scale={[0.15, 0.1, 0.25]} />
                </group>
              </group>
              <group ref={set("hem" + s)} position={[sg * 0.22, -0.1, 0]} rotation={[0, 0, sg * 0.18]}>
                <mesh geometry={hem} material={M.suit} scale={1.15} />
              </group>
            </group>
          );
        })}
        <group ref={set("mantle")} position={[0, 0.14, 0]}><Part geo={G.ball} mat={redMat} /></group>
        <group ref={set("jacket")}>
          <Part geo={G.jacket} mat={M.suit} scale={[1, 1, 0.86]} />
          {/* Pechera, solapas y botón */}
          <Part geo={G.ball} mat={M.shirt} at={[0, 0.62, 0.2]} scale={[0.23, 0.42, 0.27]} line={0} />
          {[-1, 1].map((s) => (
            <group key={s}>
              <Part geo={G.box} mat={M.suitDark} at={[s * 0.2, 0.62, 0.42]} rot={[-0.22, s * 0.35, s * -0.32]} scale={[0.13, 0.52, 0.04]} line={0.014} />
              <Part geo={G.box} mat={M.shirt} at={[s * 0.12, 0.97, 0.27]} rot={[-0.5, 0, s * 0.6]} scale={[0.19, 0.1, 0.05]} line={0.014} />
            </group>
          ))}
          <Part geo={G.ball} mat={M.brass} at={[0, 0.2, 0.555]} scale={0.035} line={0.012} />
          <Part geo={G.ball} mat={M.brass} at={[-0.27, 0.72, 0.43]} scale={[0.045, 0.045, 0.02]} line={0.012} />
        </group>
        <group ref={set("tie")}>
          <Part geo={G.ball} mat={M.tie} at={[0, 0, 0.06]} scale={[0.065, 0.06, 0.05]} line={0.016} />
          <Part geo={G.drop} mat={M.tie} at={[0, -0.3, 0.12]} rot={[-0.22, Math.PI / 4, 0]} scale={[0.1, 0.5, 0.1]} line={0.016} />
        </group>
        {(["L", "R"] as const).map((s) => {
          const sg = s === "L" ? -1 : 1;
          return (
            <group key={s} ref={set("arm" + s)} position={[sg * 0.46, 0.84, 0]}>
              <Part geo={G.arm} mat={M.suit} />
              <group ref={set("fore" + s)} position={[0, -0.46, 0]}>
                <Part geo={G.fore} mat={M.suit} />
                <Part geo={G.cuff} mat={M.shirt} at={[0, -0.38, 0]} line={0.014} />
                <Part geo={G.ball} mat={skin} at={[0, -0.5, 0.01]} scale={[0.12, 0.13, 0.12]} line={0.022} />
                {[-1, 0, 1].map((f) => <Part key={f} geo={G.ball} mat={skin} at={[f * 0.06, -0.62, 0.02]} scale={[0.036, 0.075, 0.04]} line={0.014} />)}
                {sg > 0 && (
                  <group ref={set("caseHeld")} position={[0, -0.84, 0.05]} rotation={[0.35, 0, 0]}>
                    <Part geo={G.box} mat={M.brief} scale={[0.2, 0.46, 0.66]} />
                    <Part geo={G.box} mat={M.brass} at={[0, 0.16, 0.34]} scale={[0.1, 0.08, 0.03]} line={0.01} />
                  </group>
                )}
              </group>
            </group>
          );
        })}
        <group ref={set("head")}>
          <Part geo={G.ball} mat={skin} at={[0, 0.02, 0]} scale={[0.54, 0.56, 0.52]} />
          {/* Papada y carrillos */}
          <Part geo={G.ball} mat={skin} at={[0, -0.33, 0.1]} scale={[0.4, 0.25, 0.38]} />
          {[-1, 1].map((s) => (
            <group key={s}>
              <Part geo={G.ball} mat={skin} at={[s * 0.55, 0.02, 0]} scale={[0.09, 0.16, 0.12]} line={0.024} />
              <Part geo={G.ball} mat={M.hair} at={[s * 0.47, 0.13, -0.1]} scale={[0.13, 0.25, 0.3]} line={0.026} />
            </group>
          ))}
          <Part geo={G.ball} mat={M.hair} at={[0, 0.02, -0.3]} scale={[0.46, 0.36, 0.28]} line={0.026} />
          {/* Cuatro pelos cruzados por la calva */}
          <group ref={set("strands")} position={[0, 0.38, -0.12]}>
            {[0, 1, 2, 3].map((i) => (
              <Part key={i} geo={G.torus} mat={M.hair} at={[0.02, -0.19, 0.02 + i * 0.085]} scale={[0.43 - i * 0.012, 0.42 - i * 0.022, 0.32]} line={0.01} />
            ))}
          </group>
          {/* Del susto se le ponen de punta */}
          <group ref={set("spikes")} position={[0, 0.5, 0]}>
            {[-1.5, -0.5, 0.5, 1.5].map((i) => <Part key={i} geo={G.drop} mat={M.hair} at={[i * 0.11, 0.17 - Math.abs(i) * 0.03, 0]} rot={[0, 0, -i * 0.22]} scale={[0.035, 0.34, 0.035]} line={0.014} />)}
          </group>
          {(["L", "R"] as const).map((s) => {
            const sg = s === "L" ? -1 : 1;
            return (
              <group key={s}>
                <mesh ref={set("eye" + s)} geometry={G.ball} material={M.white} position={eyeAt(sg)} />
                <mesh ref={set("pup" + s)} geometry={G.ball} material={M.black} />
                <group ref={set("brow" + s)} position={[sg * 0.18, 0.3, 0.5]}><Part geo={G.ball} mat={M.hair} scale={[0.15, 0.045, 0.05]} line={0.014} /></group>
              </group>
            );
          })}
          <group ref={set("glasses")} position={[0, 0.09, 0]}>
            {[-1, 1].map((s) => (
              <group key={s} position={[s * 0.19, 0, 0.585]}>
                <mesh geometry={G.torus} material={M.black} scale={[0.165, 0.165, 0.12]} />
              </group>
            ))}
            <mesh geometry={G.box} material={M.black} position={[0, 0.02, 0.6]} scale={[0.07, 0.025, 0.025]} />
          </group>
          <Part geo={G.ball} mat={skin} at={[0, -0.06, 0.58]} scale={[0.115, 0.1, 0.12]} line={0.022} />
          {/* Bigote */}
          {[-1, 1].map((s) => <Part key={s} geo={G.ball} mat={M.hair} at={[s * 0.115, -0.185, 0.52]} rot={[0, 0, s * -0.3]} scale={[0.155, 0.06, 0.075]} line={0.018} />)}
          <group ref={set("smile")} position={[0, -0.285, 0.475]}><Part geo={G.ball} mat={M.teeth} scale={[0.13, 0.04, 0.03]} line={0.018} /></group>
          <group position={[0, -0.33, 0.47]}><mesh ref={set("scream")} geometry={G.ball} material={M.mouth} /></group>
          <group ref={set("grin")} position={[0, -0.32, 0.46]}>
            <Part geo={G.ball} mat={M.mouth} scale={[0.25, 0.11, 0.05]} line={0.018} />
            {[-2, -1, 0, 1, 2].map((i) => <mesh key={i} geometry={G.drop} material={M.teeth} position={[i * 0.085, 0.045 - Math.abs(i) * 0.008, 0.045]} rotation={[Math.PI, 0.78, 0]} scale={[0.04, 0.08, 0.03]} />)}
          </group>
        </group>
      </group>
      {(["L", "R"] as const).map((s) => (
        <group key={s} ref={set("shoe" + s)}><Part geo={G.shoe} mat={M.shoe} scale={[0.15, 0.1, 0.25]} /></group>
      ))}
      <group ref={set("caseDrop")}>
        <Part geo={G.box} mat={M.brief} scale={[0.66, 0.2, 0.46]} />
        {[-1, 0, 1].map((i) => <Part key={i} geo={G.box} mat={M.bill} at={[i * 0.19, 0.12, 0]} rot={[0, i * 0.3, 0]} scale={[0.17, 0.09, 0.32]} line={0.012} />)}
        <group ref={set("lid")} position={[0, 0.1, -0.23]}><Part geo={G.box} mat={M.brief} at={[0, 0.03, 0.23]} scale={[0.66, 0.07, 0.46]} /></group>
      </group>
      </group>
      {Array.from({ length: 9 }, (_, i) => (
        <group key={i} ref={set("bill" + i)}><Part geo={G.box} mat={M.bill} scale={[0.34, 0.015, 0.17]} line={0.012} /></group>
      ))}
      {RAGS.map((r, i) => (
        <mesh key={i} ref={set("rag" + i)} geometry={rag} material={i % 5 === 4 ? M.shirt : M.suit} scale={r.s * 1.5} />
      ))}
    </group>
  );
});
