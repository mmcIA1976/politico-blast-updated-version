import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { muzzleOffset, playerDodge, playerFall, playerFly, playerGrab, playerSlip, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { playerBump } from "./solidMap";
import { kinded, uFire } from "./surface";
import { toonRamp } from "./comic";
import { eject, puff } from "./SoldierFx";
import { pickLamps } from "./lampLights";
import { SOLDIER_TEX, soldierMaterial } from "./soldierSkin";
import { SCALE, makeSoldierRig, poseSoldier, type SoldierInput, type SoldierMode } from "./soldierPose";

// El soldado: modelo propio hecho en Blender sobre el esqueleto del "Toon Shooter Game Kit" de Quaternius
// (licencia CC0). Aquí se monta y se mira qué está haciendo; cómo se mueve está en soldierPose.ts
const MODEL_URL = "/models/soldado.glb";

// Señales de la minifase en vehículo: dispara cuando cambia "shot"
export const rideFx = { shot: 0 };

export function Soldier({ mode = "foot", noFlag = false }: { mode?: SoldierMode; noFlag?: boolean } = {}) {
  const { scene } = useGLTF(MODEL_URL), sheets = useTexture(SOLDIER_TEX);
  const twist = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), flash = useRef<THREE.Group>(null);
  const { root, rig, flag } = useMemo(() => {
    const model = cloneSkinned(scene), root = new THREE.Group();
    root.add(model);
    const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
    ink.onBeforeCompile = (s) => void (s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position + normal * .012;"));
    ink.customProgramCacheKey = () => "soldadoTinta";
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => void ((o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh)));
    const rig = makeSoldierRig(model);
    root.add(rig.gun);
    for (const m of meshes) {
      const skin = m as THREE.SkinnedMesh, skinnedMesh = skin.isSkinnedMesh, line = skinnedMesh ? new THREE.SkinnedMesh(m.geometry, ink) : new THREE.Mesh(m.geometry, ink);
      if (skin.isSkinnedMesh) (line as unknown as THREE.SkinnedMesh).bind(skin.skeleton, skin.bindMatrix), skin.parent!.add(line);
      else rig.gun.add(m, line);
      m.material = soldierMaterial(sheets.image, !skinnedMesh);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = line.frustumCulled = false; // la caja de la piel no sigue a la postura
    }
    return { root, rig, flag: attachFlag(rig.B.head) };
  }, [scene, sheets]);
  const s = useRef({ x: playerWorldPosition.x, z: playerWorldPosition.z, vx: 0, vz: 0, bullet: null as unknown, ride: rideFx.shot, shooting: 0, flash: 0, light: 0, wave: 0, lamps: true, step: 0 });
  useEffect(() => () => void (uFire.value.w = 0), []);
  const input = useMemo<SoldierInput>(() => ({ mode, vx: 0, vz: 0, aim: false, shots: 0, tuck: 0, flail: 0, bank: 0 }), [mode]);

  useFrame((state, delta) => {
    const w = s.current, dt = Math.min(delta, 0.05), foot = mode === "foot";
    // ¿Acaba de disparar?
    let shot = false;
    if (foot) {
      const list = useArcadeGame.getState().bullets;
      let newest: unknown = null;
      for (let i = list.length - 1; i >= 0; i--) if (list[i].fromPlayer) { newest = list[i].id; break; }
      shot = newest !== null && newest !== w.bullet;
      w.bullet = newest;
    } else if (rideFx.shot !== w.ride) (w.ride = rideFx.shot), (shot = true);
    if (shot) (w.shooting = 0.6), (w.flash = 0.055), (w.light = 1), input.shots++;
    w.shooting -= dt;
    w.flash -= dt;
    input.aim = w.shooting > 0;

    // Velocidad de verdad: lo que ha avanzado desde el fotograma anterior
    const dx = playerWorldPosition.x - w.x, dz = playerWorldPosition.z - w.z;
    (w.x = playerWorldPosition.x), (w.z = playerWorldPosition.z);
    const jump = Math.hypot(dx, dz) > 2;
    // Cuanto más grande se ve, más corta le sale la zancada en proporción
    const e0 = body.current?.matrixWorld.elements, size = e0 ? Math.hypot(e0[0], e0[1], e0[2]) / SCALE : 1, k = delta > 0.001 ? 1 / delta / Math.max(0.5, size) : 0;
    input.vx = foot && !jump ? dx * k : 0;
    input.vz = foot && !jump ? dz * k : 0;
    if (foot) {
      const lying = playerFly.on ? playerFly.low : 0;
      input.tuck = playerDodge.active ? 1 : 0;
      input.flail = playerFly.on ? 1 - lying * 0.9 : playerGrab.on || playerFall.on ? 1 : playerSlip.t > 0 ? 0.7 : 0;
      if (input.tuck || input.flail > 0.3) input.vx = input.vz = 0;
    } else if (body.current) {
      // Cuánto se ha tumbado el vehículo
      const e = body.current.matrixWorld.elements;
      input.bank = Math.atan2(e[1], Math.hypot(e[0], e[2]));
    }
    if (twist.current) {
      playerBump.twist *= Math.exp(-dt * 7);
      twist.current.rotation.y = foot ? playerBump.twist : 0;
    }
    poseSoldier(rig, input, delta);

    if (foot || w.lamps) pickLamps(useArcadeGame.getState().level, playerWorldPosition, foot), (w.lamps = foot);

    // La bandera ondea más cuanto más rápido va
    flag.pole.visible = !noFlag;
    const wind = foot ? Math.min(1, Math.hypot(input.vx, input.vz) / 10) : 1;
    w.wave += dt * (5 + wind * 11);
    flag.cloth.rotation.y = Math.sin(w.wave) * 0.22 + wind * 0.25;

    if (body.current && (foot || mode === "techo")) {
      const M = body.current.matrixWorld;
      body.current.updateWorldMatrix(true, false);
      if (shot) {
        // El casquillo sale por la ventana del fusil, a un lado
        tip.set(0.08, 0.15, 0.2).applyQuaternion(rig.gunQ).add(rig.gunP).applyMatrix4(M);
        side.set(1, 0, 0).applyQuaternion(rig.gunQ).transformDirection(M);
        eject(tip.x, tip.y, tip.z, side.x, side.z, input.vx, input.vz, size * SCALE * 1.25);
      }
      // Polvo en cada pisada cuando corre
      const step = Math.floor(rig.st.phase * 2), speed = Math.hypot(input.vx, input.vz);
      if (foot && step !== w.step && speed > 3.5 && !input.tuck) {
        tip.copy(rig.footP[step ? 0 : 1]).applyMatrix4(M);
        for (let i = 0; i < 3; i++) puff(tip.x + (Math.random() - 0.5) * 0.3, tip.z + (Math.random() - 0.5) * 0.3, -input.vx * 0.1 + (Math.random() - 0.5) * 1.6, -input.vz * 0.1 + (Math.random() - 0.5) * 1.6, 0.09 + Math.random() * 0.11, i * 0.02);
      }
      w.step = step;
    }

    // Boca del fusil: de ahí salen el fogonazo y las balas dibujadas
    if (!body.current) return;
    if (foot) {
      body.current.updateWorldMatrix(true, false);
      tip.copy(rig.muzzle).applyMatrix4(body.current.matrixWorld).sub(playerWorldPosition);
      muzzleOffset.lerp(tip, Math.min(1, dt * 30));
    }
    if (flash.current) {
      flash.current.visible = w.flash > 0;
      if (w.flash > 0) {
        // En la moto, el patinete y el helicóptero dispara el vehículo, por delante
        if (foot || mode === "techo") flash.current.position.copy(rig.muzzle), flash.current.quaternion.copy(rig.gunQ);
        else flash.current.position.set(0.3, 1.35, 1.75);
        flash.current.rotateZ(Math.random() * Math.PI * 2);
        const k = 0.8 + Math.random() * 0.45;
        flash.current.scale.set(k, k, k * (0.8 + Math.random() * 0.5));
      }
      // Alumbra alrededor y se apaga un poco después que la llama
      if (w.light > 0) {
        tip.set(0, 0, 0.35).applyQuaternion(flash.current.quaternion).add(flash.current.position).applyMatrix4(body.current.matrixWorld);
        uFire.value.set(tip.x, tip.y, tip.z, 5 * w.light);
        w.light = w.light < 0.06 ? 0 : w.light * Math.exp(-dt * 20);
        if (!w.light) uFire.value.w = 0;
      }
    }
  });

  return (
    <group ref={twist}>
      <group ref={body} position={[0, -0.5, 0]} scale={SCALE}>
        <primitive object={root} />
        <group ref={flash} visible={false}>
          <mesh geometry={flame()} material={flameMat} />
        </group>
      </group>
    </group>
  );
}
const tip = new THREE.Vector3(), side = new THREE.Vector3();

// La llama del fogonazo: una lengua de fuego hacia delante y una estrella alrededor de la bocacha, en tres capas
// (naranja, amarillo y blanco). Todo en una sola malla
const flameMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, fog: false, name: "fogonazo" });
let flameGeo: THREE.BufferGeometry | null = null;
function flame() {
  if (flameGeo) return flameGeo;
  const P: number[] = [], C: number[] = [], c = new THREE.Color();
  const tri = (...v: number[]) => (P.push(...v), [0, 1, 2].forEach(() => C.push(c.r, c.g, c.b)));
  const LAYERS: [string, number, number][] = [["#ff7a14", 1, 1], ["#ffc933", 0.74, 1.5], ["#fffbe0", 0.46, 2]];
  LAYERS.forEach(([color, k, glow], n) => {
    c.set(color).multiplyScalar(glow);
    // Lengua: tres hojas cruzadas con picos a los lados
    const side: [number, number][] = [[0.05, 0], [0.15, 0.12], [0.1, 0.2], [0.19, 0.36], [0.09, 0.42], [0.1, 0.6], [0, 0.92]];
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI, ca = Math.cos(a), sa = Math.sin(a), lift = n * 0.012;
      for (const s of [1, -1]) for (let i = 0; i + 1 < side.length; i++) {
        const [r0, z0] = side[i], [r1, z1] = side[i + 1], A = [ca * r0 * k * s, sa * r0 * k * s, z0 * k], B = [ca * r1 * k * s, sa * r1 * k * s, z1 * k];
        for (const o of n ? [lift, -lift] : [0]) {
          const ox = -sa * o, oy = ca * o;
          tri(ox, oy, z0 * k, A[0] + ox, A[1] + oy, A[2], B[0] + ox, B[1] + oy, B[2]);
          tri(ox, oy, z0 * k, B[0] + ox, B[1] + oy, B[2], ox, oy, z1 * k);
        }
      }
    }
    // Estrella de siete puntas desiguales, echada hacia delante como un cono abierto
    const N = 7, len = [0.36, 0.24, 0.32, 0.22, 0.38, 0.26, 0.3];
    for (let i = 0; i < N; i++) for (const o of n ? [1, -1] : [0]) {
      const a = (i / N) * Math.PI * 2, d = Math.PI / N, z = 0.04 - o * n * 0.012;
      tri(0, 0, z, Math.cos(a - d) * 0.1 * k, Math.sin(a - d) * 0.1 * k, z + 0.02, Math.cos(a) * len[i] * k, Math.sin(a) * len[i] * k, z + 0.1 * k);
      tri(0, 0, z, Math.cos(a) * len[i] * k, Math.sin(a) * len[i] * k, z + 0.1 * k, Math.cos(a + d) * 0.1 * k, Math.sin(a + d) * 0.1 * k, z + 0.02);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  return (flameGeo = g);
}

// Banderita de España en un mástil sujeto al casco. Va enganchada al hueso de la cabeza
// para que siga sus movimientos. Las medidas están en unidades del juego.
function attachFlag(head: THREE.Object3D) {
  const flag = new THREE.Group();
  flag.name = "SpainFlag";
  const mat = (color: string) => kinded(new THREE.MeshToonMaterial({ color, gradientMap: toonRamp }), "none");
  const ink = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
  const add = (parent: THREE.Object3D, size: [number, number, number], pos: [number, number, number], color: string) => {
    const g = new THREE.BoxGeometry(...size);
    const m = new THREE.Mesh(g, mat(color));
    m.position.set(...pos);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // Mástil
  add(flag, [0.04, 0.68, 0.04], [0, 0.34, 0], "#3a2a1c");
  add(flag, [0.08, 0.08, 0.08], [0, 0.68, 0], "#ffd34d");

  // Tela (gira sobre el mástil para ondear): rojo, amarillo doble, rojo
  const cloth = new THREE.Group();
  cloth.name = "SpainFlagCloth";
  cloth.position.set(0, 0.48, 0);
  const W = 0.48, H = 0.32, D = 0.02;
  const outline = new THREE.Mesh(new THREE.BoxGeometry(W + 0.03, H + 0.03, D + 0.01), ink);
  outline.position.set(W / 2, 0, 0);
  cloth.add(outline);
  add(cloth, [W, H / 4, D], [W / 2, (H * 3) / 8, 0], "#d4101f");
  add(cloth, [W, H / 2, D], [W / 2, 0, 0], "#ffc400");
  add(cloth, [W, H / 4, D], [W / 2, -(H * 3) / 8, 0], "#d4101f");
  flag.add(cloth);

  // Colocación: en lo alto del casco, un poco hacia atrás y a un lado. El hueso está en su postura de partida
  head.updateWorldMatrix(true, false);
  const inv = head.matrixWorld.clone().invert();
  flag.position.set(-0.13, 2.33, -0.1).applyMatrix4(inv);
  flag.quaternion.setFromRotationMatrix(inv);
  flag.scale.setScalar(1 / SCALE);
  head.add(flag);
  return { pole: flag, cloth };
}

useGLTF.preload(MODEL_URL);
useTexture.preload(SOLDIER_TEX);
