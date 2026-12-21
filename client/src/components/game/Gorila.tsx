import { forwardRef, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { Part } from "./CityLife";
import { PhotoHead } from "./PhotoHead";

// Gorila revisor (Barcelona): torso grande con la espalda plateada, brazos largos de nudillos,
// manos enormes, piernas cortas, chaleco naranja ferroviario (sin logos), gorra de revisor con
// silbato y la cara caricaturizada encima. Mira hacia -z (hacia el jugador, como el resto). Las articulaciones quedan expuestas
// para animarlo: andar con los nudillos, golpearse el pecho, lanzar y saltar.

const G = {
  ball: new THREE.SphereGeometry(1, 18, 14),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  cap: new THREE.CylinderGeometry(1, 1.05, 1, 18),
  capsule: new THREE.CapsuleGeometry(1, 1, 6, 12),
  banana: (() => {
    const pts = Array.from({ length: 9 }, (_, i) => {
      const a = -0.9 + (i / 8) * 1.8;
      return new THREE.Vector3(Math.sin(a) * 0.32, Math.cos(a) * 0.32 - 0.3, 0);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.065, 8);
  })(),
};

export const FUR = "#3a3430";
export const FUR_DARK = "#2a2522";
export const SILVER = "#8e8b86";
export const SKIN = "#4d413b";
export const VEST = "#ff7a1a";

export type GorilaRig = {
  root: THREE.Group | null;
  body: THREE.Group | null;
  armL: THREE.Group | null;
  armR: THREE.Group | null;
  foreL: THREE.Group | null;
  foreR: THREE.Group | null;
  legL: THREE.Group | null;
  legR: THREE.Group | null;
  head: THREE.Group | null;
  banana: THREE.Group | null;
};

function Arm({ side, armRef, foreRef, banana }: { side: 1 | -1; armRef: (g: THREE.Group | null) => void; foreRef: (g: THREE.Group | null) => void; banana?: (g: THREE.Group | null) => void }) {
  return (
    <group ref={armRef} position={[side * 0.78, 1.55, 0.05]}>
      {/* Hombro y brazo largo y grueso */}
      <Part geo={G.ball} color={FUR} at={[0, 0, 0]} scale={[0.34, 0.34, 0.34]} line={1.08} />
      <Part geo={G.capsule} color={FUR} at={[side * 0.08, -0.42, 0.02]} rot={[0, 0, side * 0.12]} scale={[0.22, 0.32, 0.22]} line={1.08} />
      <group ref={foreRef} position={[side * 0.13, -0.86, 0.04]}>
        <Part geo={G.ball} color={FUR} at={[0, 0, 0]} scale={[0.2, 0.2, 0.2]} line={1.08} />
        <Part geo={G.capsule} color={FUR} at={[0, -0.36, 0.02]} scale={[0.19, 0.3, 0.19]} line={1.08} />
        {/* Mano enorme con nudillos y pulgar */}
        <Part geo={G.ball} color={SKIN} at={[0, -0.78, 0.06]} scale={[0.27, 0.2, 0.3]} line={1.08} />
        {[-0.12, 0, 0.12].map((x) => (
          <Part key={x} geo={G.ball} color={SKIN} at={[x, -0.86, 0.24]} scale={[0.08, 0.07, 0.08]} line={1.1} />
        ))}
        <Part geo={G.ball} color={SKIN} at={[-side * 0.2, -0.74, 0.16]} scale={[0.08, 0.08, 0.11]} line={1.1} />
        {banana && (
          <group ref={banana} position={[0, -0.9, 0.2]} rotation={[0, 0, 0.6]}>
            <Part geo={G.banana} color="#ffd83a" at={[0, 0, 0]} line={1.12} />
          </group>
        )}
      </group>
    </group>
  );
}

export const GorilaModel = forwardRef<GorilaRig, { face: THREE.Texture; flash?: number }>(function GorilaModel({ face, flash = 0 }, ref) {
  const rig = useRef<GorilaRig>({ root: null, body: null, armL: null, armR: null, foreL: null, foreR: null, legL: null, legR: null, head: null, banana: null });
  useImperativeHandle(ref, () => rig.current, []);
  const set = (k: keyof GorilaRig) => (g: THREE.Group | null) => {
    rig.current[k] = g;
  };
  return (
    <group ref={set("root")}>
     <group rotation={[0, Math.PI, 0]}>
      {/* Piernas cortas y arqueadas */}
      {([-1, 1] as const).map((s) => (
        <group key={s} ref={set(s < 0 ? "legL" : "legR")} position={[s * 0.36, 0.72, -0.05]}>
          <Part geo={G.capsule} color={FUR} at={[s * 0.04, -0.3, 0]} rot={[0, 0, -s * 0.12]} scale={[0.22, 0.2, 0.22]} line={1.08} />
          <Part geo={G.ball} color={SKIN} at={[s * 0.06, -0.62, 0.12]} scale={[0.22, 0.1, 0.32]} line={1.08} />
        </group>
      ))}
      <group ref={set("body")} position={[0, 0, 0]}>
        {/* Torso grande inclinado hacia delante, barriga y espalda plateada */}
        <group position={[0, 1.25, 0]} rotation={[0.28, 0, 0]}>
          <Part geo={G.ball} color={FUR} at={[0, 0.1, 0]} scale={[0.8, 0.72, 0.62]} line={1.05} />
          {/* Lomo plateado: franja ancha por encima del chaleco, en la espalda */}
          <Part geo={G.ball} color={SILVER} at={[0, 0.42, -0.22]} scale={[0.62, 0.34, 0.42]} line={0} />
          {/* Chaleco ferroviario naranja con bandas reflectantes */}
          <Part geo={G.ball} color={VEST} at={[0, 0.06, 0.06]} scale={[0.83, 0.64, 0.6]} line={1.04} />
          {/* Pecho de piel asomando por el chaleco abierto */}
          <Part geo={G.box} color={SKIN} at={[0, 0.05, 0.6]} rot={[-0.15, 0, 0]} scale={[0.24, 0.62, 0.05]} line={0} />
          {[-0.12, 0.16].map((y) => (
            <Part key={y} geo={G.cyl} color="#e8ecef" at={[0, y, 0.06]} scale={[0.84, 0.06, 0.61]} line={0} />
          ))}
          {/* Placa de revisor en el chaleco */}
          <Part geo={G.box} color="#f2efe6" at={[0.34, 0.24, 0.5]} rot={[-0.2, 0.3, 0]} scale={[0.16, 0.11, 0.02]} line={1.1} />
        </group>
        {/* Cabeza: cresta del cráneo, cara caricaturizada y gorra de revisor con silbato */}
        <group ref={set("head")} position={[0, 2.32, 0.34]}>
          <Part geo={G.ball} color={FUR_DARK} at={[0, 0.05, -0.12]} scale={[0.5, 0.52, 0.48]} line={1.06} />
          {/* Cuello peludo que une la cabeza al torso */}
          <Part geo={G.ball} color={FUR} at={[0, -0.55, -0.18]} scale={[0.5, 0.35, 0.42]} line={1.05} />
          <group rotation={[0, Math.PI, 0]}>
            <PhotoHead texture={face} radius={0.78} position={[0, 0.1, -0.08]} emissive={flash > 0 ? "#ff3030" : "#000000"} emissiveIntensity={flash} />
          </group>
          <group position={[0, 0.78, -0.02]} rotation={[-0.12, 0, 0]}>
            <Part geo={G.cap} color="#1f2a44" at={[0, 0, 0]} scale={[0.5, 0.22, 0.5]} line={1.06} />
            <Part geo={G.cyl} color="#c9a43a" at={[0, -0.05, 0]} scale={[0.51, 0.05, 0.51]} line={0} />
            <Part geo={G.box} color="#141b2e" at={[0, -0.1, 0.42]} rot={[0.25, 0, 0]} scale={[0.6, 0.04, 0.34]} line={1.08} />
            <Part geo={G.box} color="#c9a43a" at={[0, 0.02, 0.5]} scale={[0.16, 0.12, 0.02]} line={0} />
          </group>
          {/* Silbato colgando del cuello */}
          <Part geo={G.cyl} color="#d9d9dc" at={[0.18, -0.62, 0.42]} rot={[Math.PI / 2, 0, 0]} scale={[0.05, 0.16, 0.05]} line={1.1} />
        </group>
        <Arm side={-1} armRef={set("armL")} foreRef={set("foreL")} />
        <Arm side={1} armRef={set("armR")} foreRef={set("foreR")} banana={set("banana")} />
      </group>
     </group>
    </group>
  );
});

// Poses: andar con los nudillos (t en segundos), golpearse el pecho (k 0-1), lanzar (k 0-1)
export function poseGorila(r: GorilaRig, mode: "walk" | "chest" | "throw" | "stomp" | "jump", t: number, k = 0) {
  if (!r.root || !r.armL || !r.armR || !r.foreL || !r.foreR || !r.legL || !r.legR || !r.body || !r.head) return;
  const s = Math.sin(t * 6);
  r.body.position.y = 0;
  r.body.rotation.set(0, 0, 0);
  r.head.rotation.set(0, 0, 0);
  r.legL.rotation.set(0, 0, 0);
  r.legR.rotation.set(0, 0, 0);
  if (mode === "walk") {
    // Brazos de apoyo alternos, cuerpo que se balancea
    r.armL.rotation.set(0.35 + s * 0.45, 0, 0.1);
    r.armR.rotation.set(0.35 - s * 0.45, 0, -0.1);
    r.foreL.rotation.set(-0.2, 0, 0);
    r.foreR.rotation.set(-0.2, 0, 0);
    r.legL.rotation.x = -s * 0.4;
    r.legR.rotation.x = s * 0.4;
    r.body.rotation.z = s * 0.06;
    r.body.position.y = Math.abs(s) * 0.06;
  } else if (mode === "chest") {
    // Se yergue y se golpea el pecho alternando los puños
    const b = Math.sin(t * 16);
    r.body.rotation.x = -0.25 * k;
    r.armL.rotation.set(-0.55 - (b > 0 ? b * 0.25 : 0), 0, 0.35);
    r.armR.rotation.set(-0.55 - (b < 0 ? -b * 0.25 : 0), 0, -0.35);
    r.foreL.rotation.set(-1.75, 0, 0.75);
    r.foreR.rotation.set(-1.75, 0, -0.75);
    r.head.rotation.x = -0.3 * k;
  } else if (mode === "throw") {
    // Brazo derecho atrás por encima de la cabeza y lanza hacia delante
    const a = k < 0.6 ? -2.8 * (k / 0.6) : -2.8 + ((k - 0.6) / 0.4) * 3.4;
    r.armR.rotation.set(a, 0, -0.2);
    r.foreR.rotation.set(k < 0.6 ? -0.8 : -0.2, 0, 0);
    r.armL.rotation.set(0.4, 0, 0.2);
    r.foreL.rotation.set(-0.3, 0, 0);
    r.body.rotation.x = k < 0.6 ? -0.15 : 0.25;
  } else if (mode === "jump") {
    // Salto de gorila: se agacha, se impulsa con los brazos, encoge las piernas en el aire
    // y cae con los brazos por delante para amortiguar. k = fase del salto (0..1).
    const crouch = k < 0.15 ? k / 0.15 : k > 0.85 ? (1 - k) / 0.15 : 0;
    const air = k >= 0.15 && k <= 0.85 ? Math.sin(((k - 0.15) / 0.7) * Math.PI) : 0;
    r.body.position.y = -crouch * 0.25;
    r.body.rotation.x = 0.35 * crouch - 0.2 * air;
    const arm = k < 0.15 ? 0.9 * crouch : k < 0.55 ? -1.9 * air : -0.6 - 1.3 * air;
    r.armL.rotation.set(arm, 0, 0.25 + air * 0.35);
    r.armR.rotation.set(arm, 0, -0.25 - air * 0.35);
    r.foreL.rotation.set(-0.3 - air * 0.5, 0, 0);
    r.foreR.rotation.set(-0.3 - air * 0.5, 0, 0);
    r.legL.rotation.x = -0.9 * air + 0.3 * crouch;
    r.legR.rotation.x = -0.9 * air + 0.3 * crouch;
    r.head.rotation.x = -0.15 * air;
  } else {
    // Salto con los dos brazos arriba y golpe al suelo
    const up = Math.sin(Math.min(1, k) * Math.PI);
    r.body.position.y = up * 1.2;
    r.armL.rotation.set(-2.6 + k * 2.6, 0, 0.3);
    r.armR.rotation.set(-2.6 + k * 2.6, 0, -0.3);
    r.foreL.rotation.set(-0.3, 0, 0);
    r.foreR.rotation.set(-0.3, 0, 0);
  }
}
