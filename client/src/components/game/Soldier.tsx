import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { muzzleOffset, playerDodge, playerFall, playerFly, playerGrab, playerSlip, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { playerBump } from "./solidMap";
import { kinded } from "./surface";
import { toonRamp } from "./comic";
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
      m.castShadow = true;
      m.frustumCulled = line.frustumCulled = false; // la caja de la piel no sigue a la postura
    }
    return { root, rig, flag: attachFlag(rig.B.head) };
  }, [scene, sheets]);
  const s = useRef({ x: playerWorldPosition.x, z: playerWorldPosition.z, vx: 0, vz: 0, bullet: null as unknown, ride: rideFx.shot, shooting: 0, flash: 0, wave: 0 });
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
    if (shot) (w.shooting = 0.6), (w.flash = 0.06), input.shots++;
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

    // La bandera ondea más cuanto más rápido va
    flag.pole.visible = !noFlag;
    const wind = foot ? Math.min(1, Math.hypot(input.vx, input.vz) / 10) : 1;
    w.wave += dt * (5 + wind * 11);
    flag.cloth.rotation.y = Math.sin(w.wave) * 0.22 + wind * 0.25;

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
        flash.current.position.copy(rig.muzzle);
        flash.current.rotation.z = Math.random() * Math.PI;
        flash.current.scale.setScalar((0.8 + Math.random() * 0.6) / SCALE);
      }
    }
  });

  return (
    <group ref={twist}>
      <group ref={body} position={[0, -0.5, 0]} scale={SCALE}>
        <primitive object={root} />
        <group ref={flash} visible={false}>
          <mesh rotation={[-Math.PI / 2.6, 0, 0]}>
            <circleGeometry args={[0.32, 6]} />
            <meshBasicMaterial color="#ffd23a" side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2.6, 0, 0.5]} position={[0, 0.01, 0]}>
            <circleGeometry args={[0.17, 6]} />
            <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
const tip = new THREE.Vector3();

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
