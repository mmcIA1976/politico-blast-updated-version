import { kinded } from "./surface";
import type React from "react";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useNoReflect } from "./noReflect";
import { FeriaLife } from "./FeriaLife";
import { Pigeons } from "./Pigeons";
import { nearTerrace, UMB_R, UMB_Y, umbrellaSpots, walkX } from "./Terraces";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { inSideStreet } from "./CityLevel1";
import { hitOf, solidSlots, stepBike, type Bike, type LaneWalker } from "./push";
import { clearance, stepWalkers, type Stroller } from "./walkers";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { toonRamp } from "./comic";
import { cityTheme } from "./cityThemes";
import { scene } from "./introScene";

// Vida en las calles de Santiago: peregrinos que caminan por las aceras, palomas que
// picotean (y salen volando si te acercas) y el orballo, la lluvia fina gallega.
export const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const mats = new Map<string, THREE.MeshToonMaterial>();
export const m = (c: string) => {
  if (!mats.has(c)) mats.set(c, kinded(new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp }), "none"));
  return mats.get(c)!;
};
export const G = {
  body: new THREE.CapsuleGeometry(0.24, 0.45, 4, 10),
  leg: new THREE.CapsuleGeometry(0.09, 0.4, 3, 6).translate(0, -0.25, 0),
  head: new THREE.SphereGeometry(0.2, 12, 10),
  pack: new THREE.BoxGeometry(0.42, 0.5, 0.26),
  brim: new THREE.CylinderGeometry(0.32, 0.32, 0.04, 14),
  crown: new THREE.CylinderGeometry(0.16, 0.19, 0.16, 12),
  staff: new THREE.CylinderGeometry(0.03, 0.03, 1.7, 6),
  gourd: new THREE.SphereGeometry(0.08, 8, 6),
  shell: new THREE.CircleGeometry(0.12, 10, 0, Math.PI),
  pigeon: new THREE.SphereGeometry(1, 10, 8),
};

export const JACKETS = ["#e8392f", "#2d5c9e", "#3cb371", "#ffb020", "#7a2fb8", "#ff7ad9", "#2a9d8f"];
export const SKINS = ["#f1c7a5", "#e0a77a", "#c68b5e", "#8d5a3b"];

export function Part({ geo, color, at, rot, scale = 1, line = 1.15 }: { geo: THREE.BufferGeometry; color: string; at: [number, number, number]; rot?: [number, number, number]; scale?: number | [number, number, number]; line?: number }) {
  const s: [number, number, number] = typeof scale === "number" ? [scale, scale, scale] : scale;
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={m(color)} scale={s} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={s.map((v) => v * line) as [number, number, number]} />}
    </group>
  );
}

type Walker = { x: number; z: number; dir: 1 | -1; speed: number; jacket: string; skin: string; hat: boolean; phase: number };

// ---------- Peatones de Santiago articulados ----------
// Cuerpo de proporciones adultas con caderas, rodillas, hombros, codos y cabeza, para que
// anden con zancada de verdad, se paren, celebren o salgan corriendo.
export type Kind = "pilgrim" | "umbrella" | "local" | "jogger" | "dogwalker" | "cyclist" | "rower" | "vendor" | "tourist";
export type Person = {
  x: number; z: number; baseX: number; dir: 1 | -1; speed: number; jacket: string; skin: string; trousers: string; hat: boolean; hair: string;
  kind: Kind; umbrella: string; phase: number; state: "walk" | "pause" | "cheer" | "flee"; t: number; cheered: boolean; blend: number;
  yaw?: number; step?: number; run?: number; nav?: Stroller["nav"]; // los que esquivan (walkers.ts)
  push?: LaneWalker["push"]; // los de carril fijo (push.ts)
};
export type Rig = {
  root: THREE.Group | null; hips: THREE.Group | null; torso: THREE.Group | null; head: THREE.Group | null;
  thighL: THREE.Group | null; thighR: THREE.Group | null; shinL: THREE.Group | null; shinR: THREE.Group | null;
  armL: THREE.Group | null; armR: THREE.Group | null; foreL: THREE.Group | null; foreR: THREE.Group | null; prop: THREE.Group | null; phone: THREE.Group | null;
};
const PG = {
  thigh: new THREE.CapsuleGeometry(0.085, 0.34, 3, 8).translate(0, -0.22, 0),
  shin: new THREE.CapsuleGeometry(0.07, 0.34, 3, 8).translate(0, -0.22, 0),
  shoe: new THREE.BoxGeometry(0.13, 0.08, 0.26),
  chest: new THREE.CapsuleGeometry(0.2, 0.34, 4, 10),
  upper: new THREE.CapsuleGeometry(0.065, 0.22, 3, 8).translate(0, -0.16, 0),
  fore: new THREE.CapsuleGeometry(0.055, 0.2, 3, 8).translate(0, -0.14, 0),
  hand: new THREE.SphereGeometry(0.06, 8, 6),
  neck: new THREE.CylinderGeometry(0.06, 0.07, 0.12, 8),
  head: new THREE.SphereGeometry(0.15, 12, 10).scale(1, 1.12, 1.05),
  hair: new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.12, 1.08),
  phone: new THREE.BoxGeometry(0.08, 0.14, 0.015),
  pole: new THREE.CylinderGeometry(0.012, 0.012, 0.95, 6),
  canopy: new THREE.ConeGeometry(0.62, 0.26, 12, 1, true),
};
export const newRig = (): Rig => ({ root: null, hips: null, torso: null, head: null, thighL: null, thighR: null, shinL: null, shinR: null, armL: null, armR: null, foreL: null, foreR: null, prop: null, phone: null });
export const TROUSERS = ["#3a3a48", "#2d3e5c", "#5a4a3a", "#2b2b2b", "#4c5a48"];
export const HAIR = ["#2b1d14", "#5a3a22", "#8a8a8a", "#1a1a1a", "#b9863f"];
const UMBRELLAS = ["#2d5c9e", "#c4362f", "#2f7a55", "#3a3a48", "#ffd34d"];

export type PersonExtras = { torso?: React.ReactNode; head?: React.ReactNode; handR?: React.ReactNode; handL?: React.ReactNode };
export function PersonFigure({ p, rig, extra }: { p: Person; rig: Rig; extra?: PersonExtras }) {
  const set = <K extends keyof Rig>(k: K) => (el: THREE.Group | null) => {
    rig[k] = el;
  };
  const leg = (side: -1 | 1) => (
    <group ref={set(side < 0 ? "thighL" : "thighR")} position={[side * 0.1, 0, 0]}>
      <Part geo={PG.thigh} color={p.trousers} at={[0, 0, 0]} line={1.12} />
      <group ref={set(side < 0 ? "shinL" : "shinR")} position={[0, -0.44, 0]}>
        <Part geo={PG.shin} color={p.kind === "jogger" ? p.skin : p.trousers} at={[0, 0, 0]} line={1.12} />
        <Part geo={PG.shoe} color={p.kind === "jogger" || p.kind === "cyclist" ? "#f2f2f2" : "#231b17"} at={[0, -0.44, 0.05]} line={1.1} />
      </group>
    </group>
  );
  const arm = (side: -1 | 1) => (
    <group ref={set(side < 0 ? "armL" : "armR")} position={[side * 0.27, 0.46, 0]} rotation={[0, 0, side * 0.08]}>
      <Part geo={PG.upper} color={p.jacket} at={[0, 0, 0]} line={1.14} />
      <group ref={set(side < 0 ? "foreL" : "foreR")} position={[0, -0.3, 0]}>
        <Part geo={PG.fore} color={p.jacket} at={[0, 0, 0]} line={1.14} />
        <Part geo={PG.hand} color={p.skin} at={[0, -0.27, 0]} line={1.15} />
        {side > 0 && extra?.handR && <group position={[0, -0.27, 0]}>{extra.handR}</group>}
        {side < 0 && extra?.handL && <group position={[0, -0.27, 0]}>{extra.handL}</group>}
        {side > 0 && (
          // Lo que lleva en la mano derecha; se mantiene vertical aunque el brazo se mueva
          <group ref={set("prop")} position={[0, -0.27, 0.02]}>
            {p.kind === "pilgrim" && (
              <>
                <Part geo={G.staff} color="#8f6538" at={[0, 0.12, 0]} line={1.3} />
                <Part geo={G.gourd} color="#e2b56a" at={[0.06, 0.62, 0]} />
              </>
            )}
            {p.kind === "dogwalker" && <Part geo={PG.pole} color="#c4362f" at={[0.14, -0.12, 0.5]} rot={[1.25, 0, -0.35]} scale={[1.2, 1.15, 1.2]} line={1.4} />}
            {p.kind === "umbrella" && (
              <>
                <Part geo={PG.pole} color="#2a2a33" at={[0, 0.47, -0.12]} line={1.6} />
                <Part geo={PG.canopy} color={p.umbrella} at={[0, 0.98, -0.12]} line={1.05} />
              </>
            )}
          </group>
        )}
        {side < 0 && p.kind === "local" && (
          <group ref={set("phone")} position={[0.02, -0.3, 0.05]} visible={false}>
            <Part geo={PG.phone} color="#1d1f26" at={[0, 0, 0]} line={1.2} />
          </group>
        )}
      </group>
    </group>
  );
  const holder = useRef<THREE.Group>(null);
  useNoReflect(holder);
  return (
    <group ref={holder}>
    <group ref={set("root")}>
      <group ref={set("hips")} position={[0, 0.93, 0]}>
        {leg(-1)}
        {leg(1)}
        <group ref={set("torso")} position={[0, 0.02, 0]}>
          <Part geo={PG.chest} color={p.jacket} at={[0, 0.3, 0]} line={1.1} />
          {extra?.torso}
          {p.kind === "pilgrim" && (
            <>
              <Part geo={G.pack} color="#6b4430" at={[0, 0.36, -0.27]} scale={[0.95, 1, 0.9]} line={1.1} />
              <mesh geometry={G.shell} material={m("#ffd34d")} position={[0, 0.46, -0.4]} rotation={[0, Math.PI, 0]} />
            </>
          )}
          {arm(-1)}
          {arm(1)}
          <Part geo={PG.neck} color={p.skin} at={[0, 0.6, 0]} line={0} />
          <group ref={set("head")} position={[0, 0.66, 0.01]}>
            <Part geo={PG.head} color={p.skin} at={[0, 0.13, 0]} line={1.1} />
            {extra?.head}
            {p.hat && p.kind !== "pilgrim" ? (
              <>
                <Part geo={PG.hair} color={p.umbrella} at={[0, 0.17, -0.01]} line={1.06} />
                <Part geo={PG.shoe} color={p.umbrella} at={[0, 0.2, 0.16]} scale={[1.6, 0.4, 0.9]} line={1.08} />
              </>
            ) : p.hat ? (
              <>
                <Part geo={G.brim} color="#c9a25b" at={[0, 0.27, 0]} scale={[0.85, 1, 0.85]} line={1.08} />
                <Part geo={G.crown} color="#c9a25b" at={[0, 0.34, 0]} scale={0.85} />
              </>
            ) : (
              <Part geo={PG.hair} color={p.hair} at={[0, 0.15, -0.01]} line={1.06} />
            )}
          </group>
        </group>
      </group>
    </group>
    </group>
  );
}

// Coloca el cuerpo según el estado: andar, quieto, celebrar o correr
export function poseRig(r: Rig, p: Person, t: number) {
  if (!r.root || !r.hips || !r.torso || !r.head) return;
  if (p.kind === "cyclist" || p.kind === "rower") return poseSeated(r, p, t);
  const run = p.state === "flee" || (p.kind === "jogger" && p.state === "walk");
  const moving = p.state === "walk" || run;
  const freq = p.kind === "jogger" && p.state === "walk" ? 9 : run ? 11 : p.speed * 5.2;
  const ph = (p.step ?? t * freq) + p.phase;
  const k = p.run ?? (run ? 1 : 0); // 0 anda, 1 corre
  const mix = (a: number, b: number) => a + (b - a) * k;
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  const amp = moving ? mix(0.48, 0.85) * p.blend : 0;
  const lift = (v: number) => Math.max(0, v);
  // Piernas: muslo adelante/atrás y la rodilla se dobla al recoger el pie
  r.thighL!.rotation.x = -s * amp;
  r.thighR!.rotation.x = s * amp;
  r.shinL!.rotation.x = moving ? (0.1 + lift(Math.sin(ph - 1.3)) * mix(0.75, 1.5)) * p.blend : 0.02;
  r.shinR!.rotation.x = moving ? (0.1 + lift(Math.sin(ph + Math.PI - 1.3)) * mix(0.75, 1.5)) * p.blend : 0.02;
  // Rebote y balanceo de caderas y tronco (el tronco gira al revés que las caderas)
  r.root.position.y = moving ? Math.abs(c) * mix(0.035, 0.09) * p.blend : 0;
  r.hips.rotation.y = s * mix(0.1, 0.18) * p.blend;
  r.torso.rotation.y = -s * mix(0.16, 0.3) * p.blend;
  r.torso.rotation.x = moving ? mix(0.05, 0.28) : 0;
  r.torso.rotation.z = moving ? c * 0.03 : 0;
  r.torso.scale.y = moving ? 1 : 1 + Math.sin(t * 2.1 + p.phase) * 0.012; // respira
  r.head.rotation.x = -0.25 * k;
  r.head.rotation.y = -r.torso.rotation.y * 0.8;
  // Brazos: contrarios a las piernas; el derecho depende de lo que lleve
  const armAmp = moving ? mix(0.4, 0.95) * p.blend : 0;
  r.armL!.rotation.x = s * armAmp;
  r.foreL!.rotation.x = run ? -1.35 : -0.25 - lift(-s) * 0.25 * armAmp;
  let rx = -s * armAmp;
  let fx = run ? -1.35 : -0.25 - lift(s) * 0.25 * armAmp;
  if (p.kind === "pilgrim" && !run) {
    rx = -s * armAmp * 0.4 - 0.15; // el bordón acompaña el paso
    fx = -0.9;
  }
  if (p.kind === "umbrella" && !run) {
    rx = -0.2; // paraguas cogido junto al pecho
    fx = -1.55;
  }
  if (r.phone) r.phone.visible = false;
  if (p.state === "pause") {
    // Quieto: mira alrededor; el vecino sin paraguas mira el móvil
    r.head.rotation.y = Math.sin(t * 0.7 + p.phase) * 0.6;
    if (p.kind === "local") {
      r.armL!.rotation.x = -0.35;
      r.foreL!.rotation.x = -1.45;
      r.head.rotation.x = 0.35;
      r.head.rotation.y = 0;
      if (r.phone) r.phone.visible = true;
    }
  }
  if (p.state === "cheer") {
    // Peregrino que llega a la catedral: brazos arriba, bordón en alto y saltitos
    const w = Math.sin(t * 9) * 0.25;
    r.armL!.rotation.x = -2.7 + w;
    r.foreL!.rotation.x = -0.2;
    rx = -2.7 - w;
    fx = -0.2;
    r.root.position.y = Math.abs(Math.sin(t * 7)) * 0.14;
    r.head.rotation.x = -0.3;
  }
  r.armR!.rotation.x = rx;
  r.foreR!.rotation.x = fx;
  // El bordón y el paraguas siguen verticales
  if (r.prop) r.prop.rotation.x = -(rx + fx) - r.torso.rotation.x;
  poseHit(r, p);
}

// Empujón del soldado: se va de lado con los brazos abiertos, da unos pasitos para no caerse y se rehace
function poseHit(r: Rig, p: Person) {
  const h = hitOf(p);
  const root = r.root!;
  if (!h || h.t > 1.1) {
    root.rotation.x = root.rotation.z = 0;
    r.armL!.rotation.z = -0.08;
    r.armR!.rotation.z = 0.08;
    return;
  }
  const yaw = p.yaw ?? 0, c = Math.cos(yaw), s = Math.sin(yaw), n = Math.hypot(h.x, h.z) || 1;
  const lx = (h.x * c - h.z * s) / n, lz = (h.x * s + h.z * c) / n; // hacia dónde, visto desde su cuerpo
  const up = Math.min(1, h.t / 0.07), k = up * Math.exp(-h.t * 2.6);
  const sway = k * (0.55 + 0.45 * Math.cos(h.t * 8.5));
  root.rotation.z = -lx * 0.5 * sway;
  root.rotation.x = lz * 0.4 * sway;
  root.position.y = Math.max(0, Math.sin(h.t * 13)) * 0.09 * k;
  const st = Math.sin(h.t * 19) * k;
  r.thighL!.rotation.x = st * 0.8;
  r.thighR!.rotation.x = -st * 0.8;
  r.shinL!.rotation.x = 0.15 + Math.max(0, -st) * 0.9;
  r.shinR!.rotation.x = 0.15 + Math.max(0, st) * 0.9;
  r.armL!.rotation.z = -0.08 - 1.25 * k;
  r.armL!.rotation.x *= 1 - k;
  r.foreL!.rotation.x = -0.3 - 0.5 * k;
  if (!r.prop) {
    r.armR!.rotation.z = 0.08 + 1.25 * k;
    r.armR!.rotation.x *= 1 - k;
  }
  r.head!.rotation.z = lx * 0.35 * sway;
  if (r.phone && h.t < 0.9) r.phone.visible = false;
}

const RAIN = 520;
const SPLASHES = 70;

export function CityLife() {
  const level = useArcadeGame((s) => s.level);
  const theme = cityTheme(level);
  if (theme?.life === "barcelona") return <BarcelonaLife />;
  if (theme?.life === "sevilla")
    return (
      <>
        <SevillaLife />
        <FeriaLife />
      </>
    );
  if (!theme?.camino) return null;
  return <SantiagoLife />;
}

// ---------- Barcelona: turistas, ciclistas, estatua humana y gaviotas ----------
const TSHIRTS = ["#ff6a8a", "#ffd34d", "#4fc3f7", "#ffffff", "#7ed957", "#ff8a1a", "#c06ad8"];
const BG = {
  cam: new THREE.BoxGeometry(0.22, 0.15, 0.12),
  lens: new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10).rotateX(Math.PI / 2),
  map: new THREE.BoxGeometry(0.5, 0.36, 0.02),
  cap: new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  visor: new THREE.BoxGeometry(0.28, 0.03, 0.2),
  wheel: new THREE.TorusGeometry(0.33, 0.05, 6, 18).rotateY(Math.PI / 2),
  bar: new THREE.BoxGeometry(0.06, 0.06, 1),
  box: new THREE.BoxGeometry(1, 1, 1),
  wing: new THREE.BoxGeometry(0.9, 0.04, 0.26).translate(0.45, 0, 0),
};

type Tourist = Walker & { gear: "camera" | "map"; cap: string };

function TouristFig({ w, refs, i }: { w: Tourist; refs: React.MutableRefObject<(THREE.Group | null)[][]>; i: number }) {
  return (
    <group ref={(el) => ((refs.current[i] ??= [])[0] = el)} rotation={[0, w.dir > 0 ? 0 : Math.PI, 0]}>
      <group ref={(el) => ((refs.current[i] ??= [])[1] = el)} position={[-0.11, 0.62, 0]}>
        <Part geo={G.leg} color={w.skin} at={[0, 0, 0]} />
      </group>
      <group ref={(el) => ((refs.current[i] ??= [])[2] = el)} position={[0.11, 0.62, 0]}>
        <Part geo={G.leg} color={w.skin} at={[0, 0, 0]} />
      </group>
      {/* Bermudas y camiseta */}
      <Part geo={BG.box} color="#3d6fa8" at={[0, 0.68, 0]} scale={[0.46, 0.22, 0.3]} line={1.08} />
      <Part geo={G.body} color={w.jacket} at={[0, 1.02, 0]} />
      <Part geo={G.head} color={w.skin} at={[0, 1.55, 0.02]} />
      <mesh geometry={BG.cap} material={m(w.cap)} position={[0, 1.6, 0.02]} />
      <mesh geometry={BG.visor} material={m(w.cap)} position={[0, 1.61, 0.2]} />
      {w.gear === "camera" ? (
        <group position={[0, 1.12, 0.26]}>
          <mesh geometry={BG.cam} material={m("#1e1b22")} />
          <mesh geometry={BG.lens} material={m("#4a4e63")} position={[0, 0, 0.1]} />
        </group>
      ) : (
        <group position={[0, 1.15, 0.34]} rotation={[-0.5, 0, 0]}>
          <mesh geometry={BG.map} material={m("#f4f1e6")} />
          <mesh geometry={BG.map} material={m("#7ed0f0")} scale={[0.45, 0.6, 1.2]} position={[0.08, 0.02, 0.005]} />
        </group>
      )}
    </group>
  );
}

function Cyclist({ color }: { color: string }) {
  return (
    <group>
      <group position={[0, 0.38, -0.5]}>
        <mesh geometry={BG.wheel} material={m("#1e1b22")} />
      </group>
      <group position={[0, 0.38, 0.55]}>
        <mesh geometry={BG.wheel} material={m("#1e1b22")} />
      </group>
      <Part geo={BG.bar} color="#e8392f" at={[0, 0.62, 0.02]} rot={[0.3, 0, 0]} scale={[1, 1, 1.05]} line={1.3} />
      <Part geo={BG.bar} color="#f4f1e6" at={[0, 0.92, 0.45]} rot={[0, 0, Math.PI / 2]} scale={[1, 1, 0.55]} line={1.3} />
      <Part geo={G.body} color={color} at={[0, 1.25, 0.05]} rot={[0.5, 0, 0]} scale={0.9} />
      <Part geo={G.leg} color="#2c2c38" at={[-0.12, 0.9, -0.05]} rot={[0.9, 0, 0]} scale={0.9} />
      <Part geo={G.leg} color="#2c2c38" at={[0.12, 0.9, -0.05]} rot={[-0.2, 0, 0]} scale={0.9} />
      <Part geo={G.head} color={SKINS[1]} at={[0, 1.72, 0.32]} />
      <mesh geometry={BG.cap} material={m("#ffd34d")} position={[0, 1.78, 0.32]} scale={1.15} />
    </group>
  );
}

// Bici urbana (Bicing) para los ciclistas articulados del carril bici
const CBG = {
  wheel: new THREE.TorusGeometry(0.34, 0.05, 6, 16),
  bar: new THREE.CylinderGeometry(0.035, 0.035, 1, 6),
  box: new THREE.BoxGeometry(1, 1, 1),
};
function CityBike({ color, wheels }: { color: string; wheels: (el: THREE.Group | null, k: number) => void }) {
  return (
    <group>
      {[-0.55, 0.55].map((z, k) => (
        <group key={z} position={[0, 0.36, z]}>
          <group ref={(el) => wheels(el, k)}>
            <group rotation={[0, Math.PI / 2, 0]}>
              <Part geo={CBG.wheel} color="#1d1b22" at={[0, 0, 0]} line={1.1} />
              <Part geo={CBG.bar} color="#9a9aa6" at={[0, 0, 0]} scale={[0.4, 0.62, 0.4]} line={0} />
              <Part geo={CBG.bar} color="#9a9aa6" at={[0, 0, 0]} rot={[0, 0, Math.PI / 2]} scale={[0.4, 0.62, 0.4]} line={0} />
            </group>
          </group>
        </group>
      ))}
      <Part geo={CBG.bar} color={color} at={[0, 0.6, 0]} rot={[Math.PI / 2, 0, 0]} scale={[1, 1.05, 1]} line={1.3} />
      <Part geo={CBG.bar} color={color} at={[0, 0.5, -0.32]} rot={[0.5, 0, 0]} scale={[1, 0.5, 1]} line={1.3} />
      <Part geo={CBG.bar} color="#3a3a48" at={[0, 0.82, 0.5]} rot={[-0.25, 0, 0]} scale={[1, 0.62, 1]} line={1.3} />
      <Part geo={CBG.bar} color="#3a3a48" at={[0, 1.12, 0.56]} rot={[0, 0, Math.PI / 2]} scale={[1, 0.6, 1]} line={1.3} />
      <Part geo={CBG.box} color="#1d1b22" at={[0, 0.88, -0.24]} scale={[0.18, 0.06, 0.32]} line={1.1} />
      <Part geo={CBG.box} color="#e8392f" at={[0, 0.85, 0.72]} scale={[0.36, 0.22, 0.28]} line={1.08} />
    </group>
  );
}

type BikeAt = Bike & { x: number; color: string };
function BarcelonaLife() {
  // Turistas con cámara, mochila y gorra, vecinos que miran el móvil y gente que pasea.
  // Se paran a hacer fotos, y echan a correr si hay tiros cerca.
  const walkers = useMemo<Person[]>(() => {
    const out: Person[] = [];
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1;
      const baseX = side * (15.4 + (i % 3) * 0.9);
      const kind: Kind = i % 3 === 2 ? "local" : "tourist";
      out.push({
        x: baseX, baseX, z: i * 6, dir: i % 3 === 0 ? -1 : 1, speed: 0.95 + (i % 4) * 0.18,
        jacket: kind === "tourist" ? TSHIRTS[i % TSHIRTS.length] : JACKETS[i % JACKETS.length], skin: SKINS[(i + 1) % SKINS.length],
        trousers: kind === "tourist" ? ["#d9c9a0", "#3a3a48", "#2d3e5c", "#8a7f6a"][i % 4] : TROUSERS[i % TROUSERS.length],
        hat: kind === "tourist" && i % 2 === 0, hair: HAIR[i % HAIR.length], kind, umbrella: ["#e8392f", "#2d5c9e", "#ffffff", "#ffd34d"][i % 4],
        phase: i * 1.3, state: "walk", t: 5 + (i % 5) * 2.4, cheered: false, blend: 1,
      });
    }
    return out;
  }, []);
  const rigs = useMemo<Rig[]>(() => walkers.map(() => newRig()), [walkers]);
  const env = useRef({ x: 0, z: 0, vx: 0, vz: 0, r: 0.55 });
  const fixed = useMemo(() => [{ x: 17.2, z: 40, vx: 0, vz: 0, r: 0.78 }], []);
  const holders = useRef<(THREE.Group | null)[]>([]);
  const cams = useRef<(THREE.Group | null)[]>([]);

  // Ciclistas por el carril bici pintado de verde, cada uno en su sentido
  const bikes = useMemo(() => [0, 1, 2, 3].map((i): BikeAt => ({ x: i % 2 ? 9.6 : -9.6, z: i * 18, dir: i % 2 ? -1 : 1, speed: 4.5 + i * 0.4, color: TSHIRTS[(i * 2) % TSHIRTS.length] })), []);
  const bikeRefs = useRef<(THREE.Group | null)[]>([]);
  const riders = useMemo<Person[]>(
    () =>
      bikes.map((c, i) => ({
        kind: "cyclist", x: 0, z: 0, baseX: 0, dir: 1, speed: c.speed, jacket: c.color, skin: SKINS[(i + 2) % SKINS.length], trousers: TROUSERS[i % TROUSERS.length],
        hat: i % 2 === 0, hair: HAIR[(i + 1) % HAIR.length], umbrella: "#ffd400", phase: i * 1.7, state: "walk", t: 0, cheered: false, blend: 1,
      })),
    [bikes],
  );
  const riderRigs = useMemo(() => riders.map(() => newRig()), [riders]);
  const bikeWheels = useRef<(THREE.Group | null)[][]>([]);

  // Estatua humana dorada: saluda con una reverencia cuando pasas cerca
  const statue = useRef({ x: 17.2, z: 40 });
  const statueSolid = useMemo(() => solidSlots("estatua", [[1.1, 1.1]]), []);
  useEffect(() => statueSolid.mount(), [statueSolid]);
  const statueRef = useRef<THREE.Group>(null);
  const statueBody = useRef<THREE.Group>(null);

  // Gaviotas planeando sobre la calle
  const gulls = useMemo(() => [0, 1, 2, 3, 4].map((i) => ({ cx: (i % 2 ? 1 : -1) * (4 + i * 2), cz: 10 + i * 9, r: 5 + i, y: 10 + (i % 3), sp: 0.35 + i * 0.07, ph: i * 1.9 })), []);
  const gullRefs = useRef<(THREE.Group | null)[]>([]);
  const wingRefs = useRef<(THREE.Group | null)[][]>([]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const pz = playerWorldPosition.z;
    const t = state.clock.elapsedTime;

    const game = useArcadeGame.getState();
    const threat = (x: number, z: number) => {
      for (const b of game.bullets) if (Math.abs(b.position.x - x) < 6 && Math.abs(b.position.z - z) < 6) return b.position.z;
      for (const g of game.grenades) if (g.exploding && Math.hypot(g.position.x - x, g.position.z - z) < 10) return g.position.z;
      return null;
    };
    // El jugador, los enemigos que pisan la acera y la estatua humana también se esquivan
    const me = env.current;
    const p = playerWorldPosition;
    if (dt > 0) {
      me.vx = THREE.MathUtils.clamp((p.x - me.x) / dt, -9, 9);
      me.vz = THREE.MathUtils.clamp((p.z - me.z) / dt, -9, 9);
    }
    me.x = p.x;
    me.z = p.z;
    const others = game.enemies.filter((e) => Math.abs(e.position.x) > 11.5 && e.position.y < 2.2).map((e) => ({ x: e.position.x, z: e.position.z, vx: 0, vz: 0, r: 0.6 }));
    fixed[0].x = statue.current.x;
    fixed[0].z = statue.current.z;
    if (dt > 0) stepWalkers(walkers, dt, { pz, player: me, others, fixed, threat, shove: true });
    walkers.forEach((w, i) => {
      const g = holders.current[i];
      if (g) {
        g.position.set(w.x, 0, w.z);
        g.rotation.y = w.yaw ?? 0;
      }
      poseRig(rigs[i], w, t);
      const r = rigs[i];
      const photo = w.kind === "tourist" && w.state === "pause" && !hitOf(w);
      if (photo && r.armR && r.armL && r.foreR && r.foreL && r.head) {
        // Cámara a la cara con las dos manos
        r.armR.rotation.x = -1.25;
        r.foreR.rotation.x = -1.55;
        r.armL.rotation.x = -1.25;
        r.foreL.rotation.x = -1.55;
        r.armR.rotation.z = 0.25;
        r.armL.rotation.z = -0.25;
        r.head.rotation.x = w.nav?.goal?.visit && Math.abs(w.nav.goal.x) < 16.6 ? -0.18 : 0;
      }
      const cam = cams.current[i];
      if (cam) cam.visible = w.kind === "tourist";
    });

    bikes.forEach((c, i) => {
      stepBike(c, c.x, dt);
      if (c.z < pz - 18) c.z += 76;
      if (c.z > pz + 58) c.z -= 76;
      const g = bikeRefs.current[i];
      if (g) {
        g.position.set(c.x + (c.off ?? 0), 0, c.z);
        // Al abrirse o dar el bandazo se inclina hacia ese lado
        g.rotation.set(0, c.dir > 0 ? 0 : Math.PI, Math.sin(t * 3 + i) * 0.04 + (c.lean ?? 0) * c.dir);
      }
      poseRig(riderRigs[i], riders[i], t);
      (bikeWheels.current[i] || []).forEach((wh) => wh && (wh.rotation.x -= dt * c.speed * 3));
    });

    const st = statue.current;
    // Se recoloca más adelante solo si queda acera antes de la barricada, y con intentos contados
    // (nunca en la boca de una calle lateral ni pegada a una terraza o un quiosco)
    const bad = (z: number) => inSideStreet(3, z, 2.5) || clearance(st.x, z) < 1.9;
    if (st.z < pz - 16 || bad(st.z)) {
      let z = st.z < pz - 16 ? st.z + 75 : st.z;
      for (let n = 0; n < 15 && bad(z); n++) z += 3;
      if (!bad(z)) st.z = z;
    }
    statueSolid.set(0, st.x, st.z);
    if (statueRef.current) statueRef.current.position.set(st.x, 0, st.z);
    if (statueBody.current) {
      const near = Math.hypot(playerWorldPosition.x - st.x, pz - st.z) < 6;
      const target = near ? 0.6 : 0;
      statueBody.current.rotation.x += (target - statueBody.current.rotation.x) * Math.min(1, dt * 4);
    }

    gulls.forEach((g, i) => {
      const a = t * g.sp + g.ph;
      const gr = gullRefs.current[i];
      if (gr) {
        gr.position.set(g.cx + Math.cos(a) * g.r, g.y + Math.sin(a * 2) * 0.6, pz + g.cz + Math.sin(a) * g.r);
        gr.rotation.set(0, -a, Math.cos(a) * 0.3);
      }
      const flap = Math.sin(t * 9 + g.ph) > 0.2 ? Math.sin(t * 18 + g.ph) * 0.6 : 0.12;
      (wingRefs.current[i] || []).forEach((w, k) => w && (w.rotation.z = k ? -flap : flap));
    });
  });

  return (
    <>
      {walkers.map((w, i) => (
        <group key={i} ref={(el) => (holders.current[i] = el)}>
          <PersonFigure
            p={w}
            rig={rigs[i]}
            extra={
              w.kind === "tourist"
                ? {
                    // Mochila a la espalda y cámara de fotos colgando de la mano
                    torso: <Part geo={BG.box} color={["#2d5c9e", "#3a3a48", "#c4362f"][i % 3]} at={[0, 0.3, -0.24]} scale={[0.3, 0.36, 0.16]} line={1.08} />,
                    handR: (
                      <group ref={(el) => (cams.current[i] = el)} position={[-0.05, -0.02, 0.06]}>
                        <Part geo={BG.cam} color="#1e1b22" at={[0, 0, 0]} line={1.1} />
                        <Part geo={BG.lens} color="#3a3a48" at={[0, 0, 0.1]} line={0} />
                      </group>
                    ),
                  }
                : undefined
            }
          />
        </group>
      ))}
      {bikes.map((c, i) => (
        <group key={i} ref={(el) => (bikeRefs.current[i] = el)}>
          <CityBike color={c.color} wheels={(el, k) => ((bikeWheels.current[i] ??= [])[k] = el)} />
          <group position={[0, 0.02, -0.22]}>
            <PersonFigure p={riders[i]} rig={riderRigs[i]} />
          </group>
        </group>
      ))}
      <group ref={statueRef}>
        <Part geo={BG.box} color="#8a7f6a" at={[0, 0.4, 0]} scale={[1.1, 0.8, 1.1]} line={1.06} />
        <group position={[0, 0.8, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <group ref={statueBody}>
            <Part geo={G.leg} color="#d9b04a" at={[-0.11, 0.62, 0]} />
            <Part geo={G.leg} color="#d9b04a" at={[0.11, 0.62, 0]} />
            <Part geo={G.body} color="#e6bf55" at={[0, 1.02, 0]} />
            <Part geo={G.head} color="#e6bf55" at={[0, 1.55, 0.02]} />
            <Part geo={G.brim} color="#d9b04a" at={[0, 1.7, 0.02]} line={1.08} />
            <Part geo={G.crown} color="#d9b04a" at={[0, 1.82, 0.02]} />
          </group>
        </group>
        {/* Sombrero en el suelo con monedas */}
        <Part geo={G.brim} color="#3a3a48" at={[-0.9, 0.03, 0.6]} line={1.08} />
        <mesh geometry={G.gourd} material={m("#ffd34d")} position={[-0.9, 0.08, 0.6]} scale={[0.6, 0.25, 0.6]} />
      </group>
      {gulls.map((g, i) => (
        <group key={i} ref={(el) => (gullRefs.current[i] = el)}>
          <group rotation={[0, Math.PI / 2, 0]}>
            <Part geo={G.pigeon} color="#ffffff" at={[0, 0, 0]} scale={[0.18, 0.16, 0.45]} line={1.2} />
            <mesh geometry={G.pigeon} material={m("#ffc23a")} position={[0, -0.02, 0.47]} scale={[0.05, 0.04, 0.12]} />
            {[0, 1].map((k) => (
              <group key={k} ref={(el) => ((wingRefs.current[i] ??= [])[k] = el)} position={[k ? -0.12 : 0.12, 0.05, 0]} rotation={[0, k ? Math.PI : 0, 0]}>
                <mesh geometry={BG.wing} material={m("#c9ccd6")} />
                <mesh geometry={BG.wing} material={ink} scale={[1.05, 1.8, 1.2]} />
              </group>
            ))}
          </group>
        </group>
      ))}
    </>
  );
}

// Sentados: ciclista pedaleando (con el cuerpo echado hacia el manillar) y remero en su barca
function poseSeated(r: Rig, p: Person, t: number) {
  const ride = p.kind === "cyclist";
  const ph = t * (ride ? 7 : 2.3) + p.phase;
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  r.root!.position.y = 0;
  r.hips!.rotation.y = 0;
  r.torso!.rotation.y = 0;
  r.torso!.rotation.z = 0;
  r.head!.rotation.y = 0;
  if (r.phone) r.phone.visible = false;
  if (ride) {
    r.thighL!.rotation.x = -1.15 + s * 0.42;
    r.thighR!.rotation.x = -1.15 - s * 0.42;
    r.shinL!.rotation.x = 1.25 + c * 0.42;
    r.shinR!.rotation.x = 1.25 - c * 0.42;
    r.torso!.rotation.x = 0.55;
    r.head!.rotation.x = -0.5;
    for (const [a, f] of [[r.armL, r.foreL], [r.armR, r.foreR]]) {
      a!.rotation.x = -1.05;
      f!.rotation.x = -0.15;
    }
    return;
  }
  // Remo: tira con los brazos y se echa atrás; al recuperar, encoge las rodillas
  const pull = (s + 1) / 2;
  r.thighL!.rotation.x = r.thighR!.rotation.x = -1.45 + (1 - pull) * 0.35;
  r.shinL!.rotation.x = r.shinR!.rotation.x = 0.15 + (1 - pull) * 0.7;
  r.torso!.rotation.x = 0.35 - pull * 0.6;
  r.head!.rotation.x = -r.torso!.rotation.x * 0.6;
  for (const [a, f] of [[r.armL, r.foreL], [r.armR, r.foreR]]) {
    a!.rotation.x = -1.35 + pull * 0.75;
    f!.rotation.x = -0.15 - pull * 1.2;
  }
}

function SantiagoLife() {
  // Peregrinos, vecinos con paraguas y paseantes por las dos aceras, en los dos sentidos.
  // Se paran a ratos, los peregrinos celebran al llegar a la catedral y todos echan a correr
  // si hay tiros o explosiones cerca.
  const walkers = useMemo<Person[]>(() => {
    const out: Person[] = [];
    for (let i = 0; i < 11; i++) {
      const side = i % 2 ? 1 : -1;
      const baseX = side * (15.5 + (i % 3) * 0.9);
      const kind: Kind = i % 3 === 0 ? "pilgrim" : i % 3 === 1 ? "umbrella" : "local";
      out.push({
        x: baseX, baseX, z: i === 3 ? -3 : i * 6.4, dir: i % 4 === 0 ? -1 : 1, speed: 1.15 + (i % 4) * 0.18,
        jacket: JACKETS[i % JACKETS.length], skin: SKINS[i % SKINS.length], trousers: TROUSERS[i % TROUSERS.length],
        hat: kind === "pilgrim" && i % 2 === 0, hair: HAIR[i % HAIR.length], kind, umbrella: UMBRELLAS[i % UMBRELLAS.length],
        phase: i * 1.3, state: "walk", t: 5 + (i % 5) * 2.6, cheered: false, blend: 1,
      });
    }
    return out;
  }, []);
  const rigs = useMemo<Rig[]>(() => walkers.map(() => ({ root: null, hips: null, torso: null, head: null, thighL: null, thighR: null, shinL: null, shinR: null, armL: null, armR: null, foreL: null, foreR: null, prop: null, phone: null })), [walkers]);
  const holders = useRef<(THREE.Group | null)[]>([]);
  const env = useRef({ x: 0, z: 0, vx: 0, vz: 0, r: 0.55 });

  // Orballo: gotas finas alrededor de la cámara
  const rain = useRef<THREE.InstancedMesh>(null);
  const drops = useMemo(() => Array.from({ length: RAIN }, () => [Math.random() * 60 - 30, Math.random() * 16, Math.random() * 60 - 15]), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  // Salpicaduras donde caen las gotas
  const splash = useRef<THREE.InstancedMesh>(null);
  const splashes = useMemo(() => Array.from({ length: SPLASHES }, () => ({ x: 0, y: 0.04, z: 0, age: 9 })), []);
  const nextSplash = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const pz = playerWorldPosition.z;
    const t = state.clock.elapsedTime;

    // ¿Tiros o explosiones cerca? (balas de todos y granadas estallando)
    const game = useArcadeGame.getState();
    const threat = (x: number, z: number) => {
      for (const b of game.bullets) if (Math.abs(b.position.x - x) < 6 && Math.abs(b.position.z - z) < 6) return b.position.z;
      for (const g of game.grenades) if (g.exploding && Math.hypot(g.position.x - x, g.position.z - z) < 10) return g.position.z;
      return null;
    };
    // El jugador y los enemigos que pisan la acera también se esquivan
    const me = env.current;
    const p = playerWorldPosition;
    if (dt > 0) {
      me.vx = THREE.MathUtils.clamp((p.x - me.x) / dt, -9, 9);
      me.vz = THREE.MathUtils.clamp((p.z - me.z) / dt, -9, 9);
    }
    me.x = p.x;
    me.z = p.z;
    const others = game.enemies.filter((e) => Math.abs(e.position.x) > 11.5 && e.position.y < 2.2).map((e) => ({ x: e.position.x, z: e.position.z, vx: 0, vz: 0, r: 0.6 }));
    if (dt > 0) stepWalkers(walkers, dt, { pz, player: me, others, threat, shove: true });
    walkers.forEach((w, i) => {
      const g = holders.current[i];
      if (g) {
        g.position.set(w.x, 0, w.z);
        g.rotation.y = w.yaw ?? 0;
      }
      poseRig(rigs[i], w, t);
      // Delante de la catedral mira hacia arriba, a las torres
      if (w.nav?.goal?.visit && w.state === "pause" && rigs[i].head) rigs[i].head!.rotation.x = -0.4;
    });

    const r = rain.current;
    if (r) {
      const cx = playerWorldPosition.x;
      dummy.rotation.set(0.12, 0, 0.18); // el viento inclina el orballo
      drops.forEach((d, i) => {
        d[1] -= dt * 16;
        d[0] -= dt * 2.6;
        d[2] -= dt * 1.8;
        // Las sombrillas de las terrazas paran la lluvia: salpica en la tela y debajo no llueve
        let roof = false;
        if (d[1] < UMB_Y + 0.35)
          for (const u of umbrellaSpots) {
            const ux = cx + d[0] - u.x, uz = pz + d[2] - u.z;
            if (ux * ux + uz * uz < UMB_R * UMB_R) {
              roof = true;
              break;
            }
          }
        if (d[1] < 0 || roof) {
          // Al tocar el suelo deja una salpicadura (solo las que caen cerca de la cámara)
          if (Math.abs(d[2] - 6) < 22 && (roof ? d[1] > UMB_Y - 0.4 : i % 4 === 0)) {
            const sp = splashes[nextSplash.current++ % SPLASHES];
            sp.x = cx + d[0];
            sp.y = roof ? UMB_Y + 0.28 : 0.04;
            sp.z = pz + d[2];
            sp.age = 0;
          }
          d[1] += 16;
          d[0] = Math.random() * 60 - 26;
          d[2] = Math.random() * 60 - 13;
        }
        dummy.position.set(cx + d[0], d[1], pz + d[2]);
        dummy.updateMatrix();
        r.setMatrixAt(i, dummy.matrix);
      });
      r.instanceMatrix.needsUpdate = true;
      dummy.rotation.set(0, 0, 0);
    }
    const sp = splash.current;
    if (sp) {
      splashes.forEach((s, i) => {
        s.age += dt;
        const u = s.age / 0.28;
        dummy.position.set(s.x, s.y, s.z);
        const w = u < 1 ? 0.05 + u * 0.32 : 0.0001, h = u < 1 ? 0.6 * (1 - u) + 0.1 : 0.0001;
        // En la escena inicial la cámara está a ras de suelo: más pequeñas, o parecen vasos
        dummy.scale.set(scene.low ? w * 0.4 : w, scene.low ? h * 0.15 : h, scene.low ? w * 0.4 : w);
        dummy.updateMatrix();
        sp.setMatrixAt(i, dummy.matrix);
      });
      sp.instanceMatrix.needsUpdate = true;
      dummy.scale.set(1, 1, 1);
    }
  });

  return (
    <>
      {walkers.map((w, i) => (
        <group key={i} ref={(el) => (holders.current[i] = el)}>
          <PersonFigure p={w} rig={rigs[i]} />
        </group>
      ))}
      <Pigeons people={walkers} />
      <instancedMesh ref={rain} args={[undefined as any, undefined as any, RAIN]} frustumCulled={false}>
        <boxGeometry args={[0.02, 0.7, 0.02]} />
        <meshBasicMaterial color="#dce8f4" transparent opacity={0.26} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={splash} args={[undefined as any, undefined as any, SPLASHES]} frustumCulled={false}>
        <cylinderGeometry args={[1, 0.6, 1, 8, 1, true]} />
        <meshBasicMaterial color="#e6f0fa" transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
      </instancedMesh>
    </>
  );
}


// ---------- Sevilla: paseantes, una vendedora de claveles y un guitarrista flamenco ----------
const SG = {
  dress: new THREE.ConeGeometry(0.42, 1.1, 14),
  basket: new THREE.CylinderGeometry(0.3, 0.22, 0.25, 12),
  guitarBody: new THREE.SphereGeometry(1, 14, 10),
  neck: new THREE.BoxGeometry(0.07, 0.06, 0.75),
  chair: new THREE.BoxGeometry(0.5, 0.08, 0.5),
  fan: new THREE.CircleGeometry(0.22, 12, 0, Math.PI),
};

function SevillaLife() {
  const walkers = useMemo<Tourist[]>(() => {
    const out: Tourist[] = [];
    // Los paseantes de Feria (FeriaLife) sustituyen a los de antes
    for (let i = 0; i < 0; i++) {
      const side = i % 2 ? 1 : -1;
      out.push({
        x: side * (15.4 + (i % 3) * 0.9),
        z: i * 7.5,
        dir: i % 3 === 0 ? -1 : 1,
        speed: 0.8 + (i % 4) * 0.2,
        jacket: ["#ffffff", "#f2c14e", "#e8392f", "#3a8a5a", "#ff7ad9", "#2d5c9e"][i % 6],
        skin: SKINS[i % SKINS.length],
        hat: false,
        phase: i * 1.3,
        gear: i % 2 ? "camera" : "map",
        cap: ["#f4f1e6", "#e9b949", "#ffffff"][i % 3],
      });
    }
    return out;
  }, []);
  const parts = useRef<(THREE.Group | null)[][]>([]);
  const holders = useRef<(THREE.Group | null)[]>([]);
  const seller = useRef({ x: 17.0, z: 30 });
  const sellerRef = useRef<THREE.Group>(null);
  const sellerArm = useRef<THREE.Group>(null);
  const guitar = useRef({ x: -17.0, z: 60 });
  const solids = useMemo(() => solidSlots("feria-fijos", [[0.9, 0.9], [1.0, 0.9]]), []);
  useEffect(() => solids.mount(), [solids]);
  const guitarRef = useRef<THREE.Group>(null);
  const strum = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const pz = playerWorldPosition.z;
    const t = state.clock.elapsedTime;
    walkers.forEach((w, i) => {
      w.z += w.dir * w.speed * dt;
      if (w.z < pz - 16) w.z += 70;
      if (w.z > pz + 54) w.z -= 70;
      const g = holders.current[i];
      if (g) g.position.set(w.x, 0, w.z);
      const p = parts.current[i];
      if (p) {
        const sw = Math.sin(t * w.speed * 5 + w.phase) * 0.5;
        if (p[1]) p[1].rotation.x = sw;
        if (p[2]) p[2].rotation.x = -sw;
      }
    });
    for (const [st, ref] of [[seller.current, sellerRef], [guitar.current, guitarRef]] as const) {
      if (st.z < pz - 16) st.z += 80;
      for (let n = 0; n < 15 && nearTerrace(st.x, st.z, 3.5); n++) st.z += 5;
      ref.current?.position.set(st.x, 0, st.z);
      solids.set(st === seller.current ? 0 : 1, st.x, st.z);
    }
    // La vendedora ofrece un clavel cuando pasas cerca; el guitarrista rasguea sin parar
    if (sellerArm.current) {
      const near = Math.hypot(playerWorldPosition.x - seller.current.x, pz - seller.current.z) < 7;
      sellerArm.current.rotation.x += ((near ? -1.4 : -0.3) - sellerArm.current.rotation.x) * Math.min(1, dt * 5);
    }
    if (strum.current) strum.current.rotation.x = -0.6 + Math.sin(t * 14) * 0.25;
  });

  return (
    <>
      {walkers.map((w, i) => (
        <group key={i} ref={(el) => (holders.current[i] = el)}>
          <TouristFig w={w} refs={parts} i={i} />
        </group>
      ))}
      {/* Vendedora de claveles, mirando a la calle */}
      <group ref={sellerRef}>
        <group rotation={[0, -Math.PI / 2, 0]}>
          <Part geo={SG.dress} color="#2d5c9e" at={[0, 0.55, 0]} />
          <Part geo={G.body} color="#2d5c9e" at={[0, 1.15, 0]} scale={[0.85, 0.7, 0.85]} />
          <Part geo={G.head} color={SKINS[1]} at={[0, 1.6, 0.02]} />
          <Part geo={G.head} color="#1e1b22" at={[0, 1.68, -0.05]} scale={[1.05, 0.8, 1.05]} />
          <Part geo={G.pigeon} color="#e8392f" at={[0.12, 1.82, 0.05]} scale={0.07} line={0} />
          <group position={[-0.3, 1.0, 0.15]}>
            <Part geo={SG.basket} color="#c8955a" at={[0, 0, 0]} />
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <Part key={k} geo={G.pigeon} color={k % 2 ? "#e8392f" : "#ffffff"} at={[Math.cos(k) * 0.18, 0.16, Math.sin(k) * 0.18]} scale={0.08} line={0} />
            ))}
          </group>
          <group ref={sellerArm} position={[0.28, 1.3, 0]}>
            <Part geo={G.leg} color="#2d5c9e" at={[0, 0, 0]} scale={0.8} />
            <Part geo={G.pigeon} color="#e8392f" at={[0, -0.55, 0.05]} scale={0.09} line={0} />
          </group>
        </group>
      </group>
      {/* Guitarrista flamenco sentado en su silla, junto a la fachada */}
      <group ref={guitarRef}>
        <group rotation={[0, Math.PI / 2, 0]}>
          <Part geo={SG.chair} color="#c8955a" at={[0, 0.5, 0]} />
          {[-0.2, 0.2].map((x) => [-0.2, 0.2].map((z) => <Part key={`${x}${z}`} geo={G.staff} color="#8f6538" at={[x, 0.25, z]} scale={[1, 0.3, 1]} line={0} />))}
          <Part geo={G.leg} color="#1e1b22" at={[-0.11, 0.62, 0.22]} rot={[Math.PI / 2, 0, 0]} />
          <Part geo={G.leg} color="#1e1b22" at={[0.11, 0.62, 0.22]} rot={[Math.PI / 2, 0, 0]} />
          <Part geo={G.body} color="#ffffff" at={[0, 1.02, -0.05]} />
          <Part geo={G.head} color={SKINS[2]} at={[0, 1.52, -0.03]} />
          <Part geo={G.head} color="#1e1b22" at={[0, 1.6, -0.08]} scale={[1.02, 0.7, 1.02]} />
          {/* Guitarra */}
          <group position={[0.05, 1.0, 0.3]} rotation={[0, 0, -0.5]}>
            <Part geo={SG.guitarBody} color="#c8752a" at={[0, 0, 0]} scale={[0.26, 0.34, 0.1]} />
            <mesh geometry={SG.guitarBody} material={m("#1e1b22")} position={[0, 0.05, 0.08]} scale={0.07} />
            <Part geo={SG.neck} color="#5a3a22" at={[0.42, 0, 0]} rot={[0, Math.PI / 2, 0]} />
          </group>
          <group ref={strum} position={[0.25, 1.25, 0.15]}>
            <Part geo={G.leg} color="#ffffff" at={[0, 0, 0]} scale={0.75} />
          </group>
        </group>
      </group>
    </>
  );
}
