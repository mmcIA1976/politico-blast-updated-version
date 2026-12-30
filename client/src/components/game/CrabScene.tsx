import { CITY_CAM } from "./Camera";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { arrival } from "./arrival";
import { toonRamp } from "./comic";
import { build } from "./crabMorph";
import { COPIES, CRAB_END, GONE, copies, crab, endCrabScene, SOUNDS, puffs, rags, shakeAt, startCrabScene } from "./crabPlan";
import { sfxScene } from "@/lib/retroSfx";
import { smooth } from "./introMoves";
import { entryZ, inEntry } from "./rideConfig";

const FILES = ["/models/politico_entero.glb", "/models/politico_roto.glb", "/models/cangrejo_piezas.glb", "/models/cangrejo_copia.glb"];
const S = 2.3, AHEAD = 14; // tamaño en el juego y a qué distancia del soldado sale
const { lerp } = THREE.MathUtils;
const zero = new THREE.Matrix4().makeScale(0, 0, 0);
const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, "YXZ"), scl = new THREE.Vector3(), col = new THREE.Color();

// Todo lo de la escena se construye una sola vez
let made: ReturnType<typeof make> | null = null;
function make(g: any[]) {
  const morph = build(g[0], g[1], g[2]), group = new THREE.Group(), uT = { value: 0 };
  group.add(morph.root);
  // Las copias: una sola malla ligera repetida; las patas y las pinzas se agitan en la tarjeta gráfica
  const ph = new THREE.InstancedBufferAttribute(new Float32Array(copies.map((c) => c.ph)), 1);
  const move = (m: THREE.Material, ink: number) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = uT;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float ph; uniform float uT;").replace("#include <begin_vertex>", `vec3 transformed = position + normal * ${ink.toFixed(4)};
        { float ax = abs(position.x), g = uT * 24. + ph + sign(position.x) * 1.57 + floor(position.z * 3.5 + .5) * 2.1;
          float leg = smoothstep(.36, .75, ax) * (1. - smoothstep(.5, .62, position.y)), arm = smoothstep(.45, .9, ax) * smoothstep(.62, .8, position.y);
          transformed.y += leg * max(0., sin(g)) * .16 + arm * sin(uT * 13. + ph + position.x * 2.) * .09; transformed.z += leg * cos(g) * .13; }`);
    };
    m.customProgramCacheKey = () => `copia${ink}`;
    return m;
  };
  const crowd: THREE.InstancedMesh[] = [];
  g[3].scene.traverse((o: any) => {
    if (!o.isMesh) return;
    o.geometry.setAttribute("ph", ph);
    for (const mat of [move(new THREE.MeshToonMaterial({ map: o.material.map, gradientMap: toonRamp, emissive: "#ffffff", emissiveMap: o.material.map, emissiveIntensity: 0.16 }), 0), move(new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }), 0.012)]) {
      const i = new THREE.InstancedMesh(o.geometry, mat, COPIES);
      i.castShadow = mat.type === "MeshToonMaterial";
      crowd.push(i);
    }
  });
  const smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshToonMaterial({ color: "#fff3dc", gradientMap: toonRamp }), puffs.length);
  const smokeInk = new THREE.InstancedMesh(smoke.geometry, new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }), puffs.length);
  const cloth = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 3), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), rags.length);
  rags.forEach((r, i) => cloth.setColorAt(i, col.set(r.white ? "#f2efe6" : "#33343c")));
  for (const m of [...crowd, smoke, smokeInk, cloth]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  }
  return { group, morph, crowd, smoke, smokeInk, cloth, uT };
}

function place(s: NonNullable<typeof made>, t: number) {
  s.uT.value = t;
  const out = t >= copies[COPIES - 1].at;
  s.morph.root.visible = !out;
  if (!out) s.morph.pose(t);
  // Copias: salto en arco desde dentro del cuerpo, bote y carrera de lado, como los cangrejos
  copies.forEach((c, i) => {
    const q = t - c.at;
    let m = zero;
    if (q > 0 && t < GONE) {
      const f = Math.min(1, q / c.fly), run = Math.max(0, q - c.fly - 0.18), land = q > c.fly && run <= 0 ? Math.sin(((q - c.fly) / 0.18) * Math.PI) : 0;
      const d = run * c.speed * Math.min(1, run * 2.2), hop = run > 0 ? Math.abs(Math.sin(run * 11 + c.ph)) * 0.1 : 0;
      const grow = c.last ? 1 : Math.min(1, 0.25 + q / 0.4), y0 = c.last ? 0 : 0.5;
      pos.set((c.x * f) / S + Math.sin(Math.min(1, run)) * (c.drift / S), y0 * (1 - f) + (c.high / S) * 4 * f * (1 - f) + hop, (c.z * f + d * c.dir) / S);
      pos.x = Math.max(-12.5 / S, Math.min(12.5 / S, pos.x));
      const turned = smooth(q, c.fly - 0.1, c.fly + 0.3);
      eul.set(c.spin * f * Math.PI * 2, c.side * 1.35 * turned + (c.last ? 0 : Math.atan2(c.x, c.z) * (1 - turned)), run > 0 ? Math.sin(run * 22) * 0.07 : 0);
      const fade = 1 - smooth(t, GONE - 0.5, GONE), k = c.size * grow * fade;
      scl.set(k * (1 + land * 0.25), k * (1 - land * 0.35), k * (1 + land * 0.25));
      m = m4.compose(pos, quat.setFromEuler(eul), scl);
    }
    for (const x of s.crowd) x.setMatrixAt(i, m);
  });
  for (const x of s.crowd) x.instanceMatrix.needsUpdate = true;
  puffs.forEach((p, i) => {
    const q = t - p.t, k = q > 0 && q < 0.62 ? Math.min(1, q / 0.08) * (1 - (q / 0.62) ** 3) ** 0.6 * 0.17 * p.size : 0, d = 1 - Math.exp(-q * 5);
    if (k > 0) m4.compose(pos.set(p.x + p.vx * d, Math.max(0.05, p.y + p.vy * d + q * 0.18), p.z + p.vz * d), quat.identity(), scl.setScalar(k));
    s.smoke.setMatrixAt(i, k > 0 ? m4 : zero);
    if (k > 0) m4.scale(scl.setScalar(1 + 0.014 / k));
    s.smokeInk.setMatrixAt(i, k > 0 ? m4 : zero);
  });
  rags.forEach((r, i) => {
    const q = t - r.t, on = q > 0 && q < 1.7, d = 1 - Math.exp(-q * 3.2);
    if (on) m4.compose(pos.set(r.x + r.vx * d * 1.3 + Math.sin(q * 7 + r.r) * 0.04, Math.max(0.02, r.y + (r.vy + 0.9) * d - q * q * 0.55), r.z + r.vz * d * 1.3), quat.setFromEuler(eul.set(r.r + q * r.spin, q * r.spin * 0.7, r.r)), scl.set(0.075 * r.size, 0.05 * r.size, 1).multiplyScalar(1 - smooth(q, 1.3, 1.7)));
    s.cloth.setMatrixAt(i, on ? m4 : zero);
  });
  s.smoke.instanceMatrix.needsUpdate = s.smokeInk.instanceMatrix.needsUpdate = s.cloth.instanceMatrix.needsUpdate = true;
}

// Se monta al entrar en Valencia, todavía bajo el cartel del nivel, para que no haya tirón al empezar
export function CrabStage() {
  const level = useArcadeGame((s) => s.level);
  const phase = useArcadeGame((s) => s.phase);
  if (level !== 4 || phase === "menu" || (crab.seen && !crab.on && (crab.skipped || crab.t >= GONE))) return null;
  return <Stage />;
}

function Stage() {
  const g = useGLTF(FILES) as any[];
  const s = useMemo(() => (made ??= make(g)), [g]);
  const root = useRef<THREE.Group>(null);
  const cinema = useArcadeGame((st) => st.phase === "cinema");
  const { camera } = useThree();
  const from = useRef({ eye: new THREE.Vector3(), quat: new THREE.Quaternion(), x: 0, z: 0, base: new THREE.Vector3(), look: new THREE.Vector3(), ready: 0 });
  // Si se salta, la lente vuelve a la del juego
  useEffect(() => {
    if (!cinema) return;
    const cam = camera as THREE.PerspectiveCamera;
    return () => {
      cam.fov = 60;
      cam.updateProjectionMatrix();
    };
  }, [cinema, camera]);

  useFrame((_, delta) => {
    const st = useArcadeGame.getState(), a = from.current, g = root.current;
    if (!g) return;
    if (!crab.seen) {
      // A la espera: bajo tierra y con todo a la vista, para que quede ya compilado
      a.ready++;
      if (a.ready < 8) {
        place(s, a.ready % 2 ? 3 : 8.2);
        g.position.set(0, -14, playerWorldPosition.z + 8);
      } else {
        // Mientras el soldado entra trotando, él ya viene andando calle abajo
        place(s, Math.min(0, arrival.t - 2.5));
        g.position.set(0, 0, entryZ(4) + 9 + AHEAD);
      }
      if (a.ready > 8 && st.phase === "playing" && !st.isLevelTransitioning && arrival.t >= 2.5 && inEntry(4, playerWorldPosition.z)) {
        startCrabScene();
        a.eye.copy(camera.position);
        a.quat.copy(camera.quaternion);
        a.x = playerWorldPosition.x;
        a.z = playerWorldPosition.z;
        g.position.z = Math.max(g.position.z, a.z + 10);
      }
      return;
    }
    if (st.phase !== "cinema" && st.phase !== "playing") return;
    g.visible = !crab.skipped && crab.t < GONE;
    if (!g.visible) return;
    const was = crab.t, t = (crab.t += Math.min(delta, 0.05));
    for (const [at, ...sound] of SOUNDS) if (at > was && at <= t) sfxScene(...sound);
    place(s, t);
    if (st.phase !== "cinema") return;
    if (t >= CRAB_END) return endCrabScene();

    // ---- La cámara ---- (en metros del político: x a su izquierda, z hacia el soldado)
    const near = smooth(t, 1.7, 2.6) * (1 - smooth(t, 4.0, 4.6)), face = smooth(t, 5.8, 6.2) * (1 - smooth(t, 6.7, 7.2)), wide = smooth(t, 6.9, 7.8), rise = smooth(t, 8.9, CRAB_END);
    const mid = 1 - near;
    const lx = 0.9 * mid + 0.45 * near - face * 0.5 - wide * 0.3, ly = lerp(lerp(1.35, 1.5, near), 2.3, wide) - face * 0.25, lz = 4.6 - near * 1.9 - face * 1.7 + wide * 1.3;
    const ty = 0.95 + near * 0.3 - smooth(t, 4.0, 4.7) * 0.25 + face * 0.15 + wide * (0.2 + 0.55 * smooth(t, 7.6, 8.2));
    pos.set(-lx * S, ly * S, g.position.z - lz * S);
    a.look.set(0, ty * S, g.position.z);
    // Al final sube a la vista del juego
    pos.lerp(a.base.set(a.x, CITY_CAM.y, a.z + CITY_CAM.z), rise);
    a.look.lerp(a.base.set(a.x, 0, a.z + 5), rise);
    pos.y += shakeAt(t) * (1 - rise * 0.6);
    camera.position.copy(pos);
    camera.lookAt(a.look);
    const start = smooth(t, 0, 1.1);
    if (start < 1) {
      camera.position.lerpVectors(a.eye, pos, start);
      quat.copy(camera.quaternion);
      camera.quaternion.slerpQuaternions(a.quat, quat, start);
    }
    const cam = camera as THREE.PerspectiveCamera, fov = lerp(lerp(60, 36, start), 60, Math.max(rise, wide * 0.55));
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  });

  return (
    <group ref={root} position={[0, -14, 0]} rotation={[0, Math.PI, 0]} scale={S}>
      <primitive object={s.group} dispose={null} />
    </group>
  );
}
useGLTF.preload(FILES);

// Se salta con cualquier tecla o clic
export function CrabOverlay() {
  const on = useArcadeGame((s) => s.phase === "cinema" && s.level === 4);
  useEffect(() => {
    if (!on) return;
    const t0 = performance.now(), skip = () => performance.now() - t0 > 600 && endCrabScene(true);
    // Lo que ya venía pulsado al llegar no cuenta: solo una tecla nueva
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || ["Shift", "Control", "Alt", "Meta"].includes(e.key) || /^F\d/.test(e.key)) return;
      if (e.code === "Escape") e.stopImmediatePropagation();
      skip();
    };
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", skip);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", skip);
    };
  }, [on]);
  if (!on) return null;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, fontFamily: "'Inter', sans-serif", userSelect: "none" }}>
      <style>{"@keyframes crab-hint { 0%, 100% { opacity: 0; } 12%, 80% { opacity: 0.75; } }"}</style>
      <div style={{ position: "absolute", right: 18, bottom: 14, color: "#fff", fontSize: 13, fontWeight: 600, letterSpacing: 0.5, textShadow: "0 1px 3px #000", opacity: 0, animation: "crab-hint 5s 1s ease-in-out" }}>Pulsa para saltar</div>
    </div>
  );
}
