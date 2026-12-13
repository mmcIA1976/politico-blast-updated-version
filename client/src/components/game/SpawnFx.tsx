import { useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toonRamp } from "./comic";

// Entrada en escena de los enemigos.
//  - "drop": el pulpo cae del cielo; su sombra crece en el suelo y al tocarlo se aplasta,
//    rebota un poco y levanta un anillo de polvo.
//  - "dig": el cangrejo sale de debajo del suelo escarbando: tiembla de lado a lado,
//    salta tierra y queda un agujero que se va borrando.
// El grupo del enemigo está a y = 0.5 sobre el suelo.
const FALL = 0.6; // segundos de caída
const BOUNCE = 0.55; // aplastamiento y rebote
const DIG = 1.0; // segundos escarbando
const DROP_H = 16;
const GROUND = -0.48;

const shadowMat = new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.3, depthWrite: false });
const dustMat = new THREE.MeshBasicMaterial({ color: "#efe6d2", transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
const holeMat = new THREE.MeshBasicMaterial({ color: "#2e1f16", transparent: true, opacity: 0.85, depthWrite: false });
const moundMat = new THREE.MeshToonMaterial({ color: "#7a5236", gradientMap: toonRamp, transparent: true });
const dirtMats = ["#6b4430", "#8a5a32", "#5a3a24"].map((c) => new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp }));
const disc = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
const ring = new THREE.RingGeometry(0.75, 1, 28).rotateX(-Math.PI / 2);
const mound = new THREE.TorusGeometry(1.1, 0.28, 6, 18).rotateX(Math.PI / 2);
const clod = new THREE.IcosahedronGeometry(0.16, 0);
const puff = new THREE.IcosahedronGeometry(1, 1);

export function SpawnFx({ kind, spawnTime, children }: { kind: "drop" | "dig"; spawnTime: number; children: ReactNode }) {
  const body = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const dust = useRef<THREE.Group>(null);
  const hole = useRef<THREE.Group>(null);
  const clods = useRef<(THREE.Mesh | null)[]>([]);
  const seeds = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2 + Math.random() * 0.4, v: 3 + Math.random() * 2.5, up: 4 + Math.random() * 3, t0: Math.random() * 0.6 })), []);
  const puffs = useMemo(() => Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2), []);
  const done = useRef(false);
  // Materiales propios: dos enemigos pueden estar apareciendo a la vez
  const mats = useMemo(() => ({ dust: dustMat.clone(), hole: holeMat.clone(), mound: moundMat.clone() }), []);

  useFrame((state) => {
    const a = state.clock.elapsedTime - spawnTime;
    const g = body.current;
    if (!g) return;
    if (done.current && a > 3) return;

    if (kind === "drop") {
      if (a < FALL) {
        // Caída acelerada desde lo alto, un poco estirado por la velocidad
        const u = a / FALL;
        g.position.y = DROP_H * (1 - u * u);
        g.scale.set(0.9, 1.15, 0.9);
      } else if (a < FALL + BOUNCE) {
        // Aplastón al tocar el suelo y rebote corto
        const u = (a - FALL) / BOUNCE;
        const squash = Math.max(0, 1 - u * 3);
        const hop = u > 0.25 ? Math.sin(((u - 0.25) / 0.75) * Math.PI) * 0.9 : 0;
        g.position.y = hop;
        g.scale.set(1 + squash * 0.35, 1 - squash * 0.4, 1 + squash * 0.35);
      } else {
        g.position.y = 0;
        g.scale.set(1, 1, 1);
        done.current = true;
      }
      if (shadow.current) {
        const u = Math.min(1, a / FALL);
        shadow.current.visible = a < FALL + 0.1;
        shadow.current.scale.setScalar(0.4 + u * 1.1);
      }
      if (dust.current) {
        const u = (a - FALL) / 0.7;
        dust.current.visible = u > 0 && u < 1;
        if (dust.current.visible) {
          dust.current.scale.setScalar(1 + u * 2.4);
          mats.dust.opacity = 0.8 * (1 - u);
        }
      }
    } else {
      if (a < DIG) {
        // Sube desde debajo del suelo a tirones, sacudiéndose de lado como un cangrejo
        const u = a / DIG;
        const steps = Math.floor(u * 6) / 6;
        const ease = steps + (u - steps) * 0.4;
        g.position.y = -2.6 * (1 - ease);
        g.position.x = Math.sin(a * 38) * 0.18 * (1 - u);
        g.rotation.z = Math.sin(a * 30) * 0.18 * (1 - u);
      } else if (a < DIG + 0.35) {
        // Salta fuera del agujero
        const u = (a - DIG) / 0.35;
        g.position.y = Math.sin(u * Math.PI) * 0.7;
        g.position.x = 0;
        g.rotation.z = 0;
      } else {
        g.position.set(0, 0, 0);
        g.rotation.z = 0;
        done.current = true;
      }
      // Tierra que salta del agujero
      clods.current.forEach((c, i) => {
        if (!c) return;
        const s = seeds[i];
        const tt = (a - s.t0) % 0.6;
        const on = a < DIG + 0.2 && a > s.t0;
        c.visible = on;
        if (on) c.position.set(Math.cos(s.a) * s.v * tt * 0.6, GROUND + s.up * tt - 9 * tt * tt, Math.sin(s.a) * s.v * tt * 0.6);
      });
      if (hole.current) {
        const fade = a < DIG + 0.4 ? 1 : Math.max(0, 1 - (a - DIG - 0.4) / 1.4);
        hole.current.visible = fade > 0.01;
        mats.hole.opacity = 0.85 * fade;
        mats.mound.opacity = fade;
        hole.current.scale.setScalar(Math.min(1, a / 0.25));
      }
    }
  });

  return (
    <>
      <group ref={body} position={[0, kind === "drop" ? DROP_H : -2.6, 0]}>
        {children}
      </group>
      {kind === "drop" ? (
        <>
          <mesh ref={shadow} geometry={disc} material={shadowMat} position={[0, GROUND + 0.01, 0]} />
          <group ref={dust} position={[0, GROUND + 0.05, 0]} visible={false}>
            <mesh geometry={ring} material={mats.dust} />
            {puffs.map((p, i) => (
              <mesh key={i} geometry={puff} material={mats.dust} position={[Math.cos(p) * 0.9, 0.15, Math.sin(p) * 0.9]} scale={0.22} />
            ))}
          </group>
        </>
      ) : (
        <>
          <group ref={hole} position={[0, GROUND, 0]}>
            <mesh geometry={disc} material={mats.hole} position={[0, 0.02, 0]} scale={1.05} />
            <mesh geometry={mound} material={mats.mound} position={[0, 0.05, 0]} />
          </group>
          {seeds.map((_, i) => (
            <mesh key={i} ref={(el) => (clods.current[i] = el)} geometry={clod} material={dirtMats[i % 3]} visible={false} />
          ))}
        </>
      )}
    </>
  );
}
