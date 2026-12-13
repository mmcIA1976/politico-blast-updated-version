import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { toonRamp } from "./comic";

// Soldado del "Toon Shooter Game Kit" de Quaternius (licencia CC0, quaternius.com)
const MODEL_URL = "/models/soldier.gltf";
const WEAPON = "AK";
const OTHER_WEAPONS = ["GrenadeLauncher", "Knife_1", "Knife_2", "Pistol", "Revolver", "Revolver_Small", "RocketLauncher", "ShortCannon", "Shotgun", "Shovel", "SMG", "Sniper", "Sniper_2"];
const HEIGHT = 1.9; // altura en el juego (la caja original medía 1,4 con la cabeza)

type Clip = "Idle" | "Idle_Shoot" | "Run_Gun" | "Run_Shoot";

export function Soldier() {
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
        mesh.material = new THREE.MeshToonMaterial({ color: old.color.clone().multiplyScalar(1.35), gradientMap: toonRamp });
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const s = HEIGHT / (box.max.y - box.min.y);
    return { model, scale: s, offsetY: -0.5 - box.min.y * s };
  }, [scene]);

  const { actions } = useAnimations(animations, holder);
  const current = useRef<Clip | null>(null);
  const prev = useRef(new THREE.Vector2(playerWorldPosition.x, playerWorldPosition.z));
  const lastBullet = useRef<unknown>(null);
  const shootTimer = useRef(0);
  const tilt = useRef(0);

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

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const dx = playerWorldPosition.x - prev.current.x;
    const dz = playerWorldPosition.z - prev.current.y;
    prev.current.set(playerWorldPosition.x, playerWorldPosition.z);
    const dist = Math.hypot(dx, dz);
    const moving = dist > 0.002 && dist < 2;

    // ¿Está disparando? (sale una bala nueva del jugador)
    const bullets = useArcadeGame.getState().bullets;
    const mine = bullets.filter((b) => b.fromPlayer);
    const newest = mine.length ? mine[mine.length - 1].id : null;
    if (newest !== null && newest !== lastBullet.current) shootTimer.current = 0.6;
    lastBullet.current = newest;
    shootTimer.current = Math.max(0, shootTimer.current - dt);
    const shooting = shootTimer.current > 0;

    play(moving ? (shooting ? "Run_Shoot" : "Run_Gun") : shooting ? "Idle_Shoot" : "Idle");

    // Al retroceder, la carrera se reproduce hacia atrás para que no "patine"
    const run = current.current && actions[current.current];
    if (run) run.timeScale = moving && dz < -Math.abs(dx) * 0.5 ? -1 : 1;

    // Mira siempre al frente (las balas salen hacia delante); al ir de lado gira un poco
    const side = moving ? Math.sign(dx) * (Math.abs(dx) > Math.abs(dz) * 0.3 ? 1 : 0) : 0;
    tilt.current += (side * 0.35 - tilt.current) * Math.min(1, dt * 10);
    if (lean.current) lean.current.rotation.y = tilt.current;
  });

  return (
    <group ref={lean}>
      <group ref={holder} position={[0, offsetY, 0]} scale={scale}>
        <primitive object={model} />
      </group>
    </group>
  );
}

useGLTF.preload(MODEL_URL);
