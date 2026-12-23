import { playerBump } from "./solidMap";
import { arrival } from "./arrival";
import { kinded } from "./surface";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { muzzleOffset, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { toonRamp } from "./comic";

// Soldado del "Toon Shooter Game Kit" de Quaternius (licencia CC0, quaternius.com)
const MODEL_URL = "/models/soldier.gltf";
const WEAPON = "AK";
const OTHER_WEAPONS = ["GrenadeLauncher", "Knife_1", "Knife_2", "Pistol", "Revolver", "Revolver_Small", "RocketLauncher", "ShortCannon", "Shotgun", "Shovel", "SMG", "Sniper", "Sniper_2"];
const HEIGHT = 1.9; // altura en el juego (la caja original medía 1,4 con la cabeza)

type Clip = "Idle" | "Idle_Shoot" | "Run_Gun" | "Run_Shoot";

// Señales de la minifase en vehículo: el soldado va sentado y dispara cuando cambia "shot"
export const rideFx = { shot: 0 };
const LEG_BONES = ["UpperLeg.L", "UpperLeg.R", "LowerLeg.L", "LowerLeg.R"];

export function Soldier({ riding = false, standing = false, noFlag = false }: { riding?: boolean; standing?: boolean; noFlag?: boolean } = {}) {
  const { scene, animations } = useGLTF(MODEL_URL);
  const holder = useRef<THREE.Group>(null);
  const lean = useRef<THREE.Group>(null);

  // Copia del modelo con sombreado de cómic y solo el fusil visible
  const { model, scale, offsetY } = useMemo(() => {
    const model = cloneSkinned(scene);
    model.traverse((o) => {
      if (OTHER_WEAPONS.includes(o.name)) o.visible = false;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        const old = mesh.material as THREE.MeshStandardMaterial;
        mesh.material = kinded(new THREE.MeshToonMaterial({ color: old.color.clone().multiplyScalar(1.35), gradientMap: toonRamp }), "none");
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const s = HEIGHT / (box.max.y - box.min.y);
    attachFlag(model, box.max.y, s);
    return { model, scale: s, offsetY: -0.5 - box.min.y * s };
  }, [scene]);

  const { actions } = useAnimations(animations, holder);
  const current = useRef<Clip | null>(null);
  const prev = useRef(new THREE.Vector2(playerWorldPosition.x, playerWorldPosition.z));
  const lastBullet = useRef<unknown>(null);
  const shootTimer = useRef(0);
  const tilt = useRef(0);
  const flash = useRef<THREE.Group>(null);
  const flashTime = useRef(0);
  const gun = useMemo(() => model.getObjectByName(WEAPON) ?? null, [model]);
  const gunBox = useMemo(() => new THREE.Box3(), []);
  const legs = useMemo(() => LEG_BONES.map((n) => model.getObjectByName(n) ?? null), [model]);
  const lastRideShot = useRef(rideFx.shot);
  const posed = useRef<([number, number] | null)[]>([null, null, null, null]);

  const play = (name: Clip) => {
    if (current.current === name) return;
    const next = actions[name];
    if (!next) return;
    next.reset().fadeIn(0.15).play();
    if (current.current) actions[current.current]?.fadeOut(0.15);
    current.current = name;
  };

  useEffect(() => {
    play("Idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actions]);

  useFrame((state, delta) => {
    // La bandera ondea un poco
    const cloth = model.getObjectByName("SpainFlagCloth");
    const pole = model.getObjectByName("SpainFlag");
    if (pole) pole.visible = !noFlag;
    if (cloth) cloth.rotation.y = Math.sin(state.clock.elapsedTime * 6) * 0.25;

    const dt = Math.min(delta, 0.05);
    if (riding) {
      if (rideFx.shot !== lastRideShot.current) {
        lastRideShot.current = rideFx.shot;
        shootTimer.current = 0.5;
        flashTime.current = 0.06;
      }
      shootTimer.current = Math.max(0, shootTimer.current - dt);
      play(shootTimer.current > 0 ? "Idle_Shoot" : "Idle");
      // Sentado en el sillín: muslos hacia delante y rodillas dobladas
      // (si la animación no tocó un hueso este fotograma, no se vuelve a sumar)
      const add = [
        [RIDE_POSE.thigh, RIDE_POSE.spread],
        [RIDE_POSE.thigh, -RIDE_POSE.spread],
        [RIDE_POSE.knee, 0],
        [RIDE_POSE.knee, 0],
      ];
      legs.forEach((b, i) => {
        if (!b || standing) return; // de pie en el patinete: sin postura de sentado
        const prev = posed.current[i];
        if (prev && Math.abs(b.rotation.x - prev[0]) < 1e-6 && Math.abs(b.rotation.z - prev[1]) < 1e-6) return;
        b.rotation.x += add[i][0];
        b.rotation.z += add[i][1];
        posed.current[i] = [b.rotation.x, b.rotation.z];
      });
      flashTime.current = Math.max(0, flashTime.current - dt);
      if (flash.current) {
        const on = flashTime.current > 0;
        flash.current.visible = on;
        if (on) {
          flash.current.position.set(0.25, 1.05, 1.25);
          flash.current.rotation.z = Math.random() * Math.PI;
          flash.current.scale.setScalar(0.8 + Math.random() * 0.6);
        }
      }
      return;
    }
    const dx = playerWorldPosition.x - prev.current.x;
    const dz = playerWorldPosition.z - prev.current.y;
    prev.current.set(playerWorldPosition.x, playerWorldPosition.z);
    const dist = Math.hypot(dx, dz);
    const moving = dist > 0.002 && dist < 2;

    // ¿Está disparando? (sale una bala nueva del jugador)
    const bullets = useArcadeGame.getState().bullets;
    const mine = bullets.filter((b) => b.fromPlayer);
    const newest = mine.length ? mine[mine.length - 1].id : null;
    if (newest !== null && newest !== lastBullet.current) {
      shootTimer.current = 0.6;
      flashTime.current = 0.06;
    }
    lastBullet.current = newest;
    shootTimer.current = Math.max(0, shootTimer.current - dt);
    const shooting = shootTimer.current > 0;

    play(moving ? (shooting ? "Run_Shoot" : "Run_Gun") : shooting ? "Idle_Shoot" : "Idle");

    // Al retroceder, la carrera se reproduce hacia atrás para que no "patine"
    const run = current.current && actions[current.current];
    if (run) run.timeScale = (moving && dz < -Math.abs(dx) * 0.5 ? -1 : 1) * (arrival.run ? 0.7 : 1.2); // zancada acorde a la nueva velocidad

    // Mira siempre al frente (las balas salen hacia delante); al ir de lado gira un poco
    const side = moving ? Math.sign(dx) * (Math.abs(dx) > Math.abs(dz) * 0.3 ? 1 : 0) : 0;
    tilt.current += (side * 0.35 - tilt.current) * Math.min(1, dt * 10);
    if (lean.current) {
      playerBump.twist *= Math.exp(-dt * 7);
      lean.current.rotation.y = tilt.current + playerBump.twist;
    }

    // Boca del fusil: el extremo más adelantado del arma
    if (gun) {
      gunBox.setFromObject(gun);
      if (!gunBox.isEmpty()) {
        const target = new THREE.Vector3(
          (gunBox.min.x + gunBox.max.x) / 2 - playerWorldPosition.x,
          (gunBox.min.y + gunBox.max.y) / 2 - playerWorldPosition.y,
          gunBox.max.z - playerWorldPosition.z,
        );
        muzzleOffset.lerp(target, Math.min(1, dt * 20));
      }
    }

    // Fogonazo
    flashTime.current = Math.max(0, flashTime.current - dt);
    if (flash.current) {
      const on = flashTime.current > 0;
      flash.current.visible = on;
      if (on) {
        flash.current.position.copy(muzzleOffset);
        flash.current.rotation.z = Math.random() * Math.PI;
        flash.current.scale.setScalar(0.8 + Math.random() * 0.6);
      }
    }
  });

  return (
    <>
      <group ref={lean}>
        <group ref={holder} position={[0, offsetY, 0]} scale={scale}>
          <primitive object={model} />
        </group>
      </group>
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
    </>
  );
}

export const RIDE_POSE = { thigh: -1.35, knee: 1.5, spread: 0.12 };

// Banderita de España en un mástil sujeto al casco. Va enganchada al hueso de la cabeza
// para que siga sus movimientos. Las medidas están en unidades del juego.
function attachFlag(model: THREE.Object3D, topY: number, gameScale: number) {
  let head: THREE.Object3D | undefined;
  model.traverse((o) => {
    if (!head && (o as THREE.Bone).isBone && o.name === "Head") head = o;
  });
  if (!head) return;
  model.updateMatrixWorld(true);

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

  // Colocación: sobre la parte alta del casco, un poco hacia atrás y a un lado
  const headPos = head.getWorldPosition(new THREE.Vector3());
  const base = new THREE.Vector3(headPos.x - 0.12 / gameScale, topY - 0.08 / gameScale, headPos.z - 0.08 / gameScale);
  head.worldToLocal(base);
  flag.position.copy(base);
  const headQuat = head.getWorldQuaternion(new THREE.Quaternion());
  flag.quaternion.copy(headQuat.invert());
  const headScale = head.getWorldScale(new THREE.Vector3());
  flag.scale.set(1 / (headScale.x * gameScale), 1 / (headScale.y * gameScale), 1 / (headScale.z * gameScale));
  flag.rotation.y += 0; // la tela queda de cara a la cámara, que mira desde detrás
  head.add(flag);
}

useGLTF.preload(MODEL_URL);
