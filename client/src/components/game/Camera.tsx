import { cityTheme } from "./cityThemes";
import { useGoal } from "./reveal";
import { jefa } from "./jefa";
import { plaza as shaking } from "./plaza";
import { grab } from "./grab";
import { lowCamera } from "./arrival";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";

// Vista baja de la llegada, respecto al personaje
const LOW_CAM = { y: 3.4, z: -7.5 };
const LOW_LOOK = { y: 3, z: 12 };

// Más temblor cuando la jefa ruge o se estrella
// Vista normal de las ciudades: unos 35 grados de inclinación (antes, 45, casi desde arriba)
export const CITY_CAM = { y: 13, z: -13.5, look: 5 };
export const PLAZA_CAM = { y: 12.5, z: -14.5, look: 11 };

export function Camera() {
  const { camera } = useThree();
  const phase = useArcadeGame((s) => s.phase), level = useArcadeGame((s) => s.level), riding = useArcadeGame((s) => !!s.ride || s.launching);
  
  const smoothCamPos = useRef(new THREE.Vector3(0, CITY_CAM.y, CITY_CAM.z));
  const smoothLookAt = useRef(new THREE.Vector3(0, 0, 0));
  const look = useRef(new THREE.Vector3());
  const initialized = useRef(false);
  const wide = useRef(0);
  
  // En las ciudades no se dibuja lo que la niebla ya tapa por completo: con la cámara más baja se ve mucho más lejos
  const theme = level <= 6 ? cityTheme(level) : null, goal = useGoal();
  // (al acercarse a la meta hay que verla desde lejos: entonces no se recorta)
  const reach = theme && !riding && !goal ? theme.fog[1] + 4 : 500;
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.far = phase === "playing" || phase === "paused" ? reach : 500;
    cam.updateProjectionMatrix();
    return () => {
      cam.far = 500;
      cam.updateProjectionMatrix();
    };
  }, [camera, phase, reach]);

  useFrame((_, delta) => {
    if (phase !== "playing") return;
    
    const smoothDelta = Math.min(delta, 0.05);
    const smoothFactor = 1 - Math.pow(0.001, smoothDelta);
    
    const isBossLevel = level === 7 || level === 14;
    const plaza = level === 7; // en la plaza la cámara va más baja, para que se vean las gradas
    const cameraHeight = plaza ? PLAZA_CAM.y : isBossLevel ? 22 : CITY_CAM.y;
    const cameraOffset = plaza ? PLAZA_CAM.z : isBossLevel ? -16 : CITY_CAM.z;
    const ahead = plaza ? PLAZA_CAM.look : CITY_CAM.look;
    // Si la jefa se queda detrás de ti, la cámara se aleja para que la sigas viendo
    const behind = plaza && jefa.id ? Math.max(0, Math.min(24, playerWorldPosition.z - jefa.z + 4)) : 0;
    wide.current += (behind - wide.current) * (1 - Math.exp(-smoothDelta * 4));
    const maxLateralBound = isBossLevel ? 28 : 18;
    
    const clampedPlayerX = Math.max(-maxLateralBound, Math.min(maxLateralBound, playerWorldPosition.x));
    
    const targetCamX = clampedPlayerX;
    const targetCamY = cameraHeight + wide.current * 0.45;
    const targetCamZ = playerWorldPosition.z + cameraOffset - wide.current * 0.85;
    
    // Al empezar, o si el jugador cambia de sitio de golpe, la cámara va directa sin recorrer el camino
    if (!initialized.current || Math.abs(targetCamZ - smoothCamPos.current.z) > 30) {
      smoothCamPos.current.set(targetCamX, targetCamY, targetCamZ);
      smoothLookAt.current.set(clampedPlayerX, 0, playerWorldPosition.z + ahead);
      initialized.current = true;
    }
    
    smoothCamPos.current.x += (targetCamX - smoothCamPos.current.x) * smoothFactor;
    smoothCamPos.current.y += (targetCamY - smoothCamPos.current.y) * smoothFactor * 0.5;
    smoothCamPos.current.z += (targetCamZ - smoothCamPos.current.z) * smoothFactor;
    
    const targetLookX = clampedPlayerX;
    const targetLookY = 0;
    const targetLookZ = playerWorldPosition.z + ahead - wide.current * 0.9;
    
    smoothLookAt.current.x += (targetLookX - smoothLookAt.current.x) * smoothFactor;
    smoothLookAt.current.y += (targetLookY - smoothLookAt.current.y) * smoothFactor;
    smoothLookAt.current.z += (targetLookZ - smoothLookAt.current.z) * smoothFactor;
    
    // Llegada a la ciudad: se suma lo que falta para la vista baja y se va quitando
    const low = lowCamera();
    camera.position.copy(smoothCamPos.current);
    look.current.copy(smoothLookAt.current);
    if (low > 0) {
      camera.position.y += (LOW_CAM.y - CITY_CAM.y) * low;
      camera.position.z += (LOW_CAM.z - CITY_CAM.z) * low;
      look.current.y += LOW_LOOK.y * low;
      look.current.z += (LOW_LOOK.z - 5) * low;
    }
    // Agarrado por un pulpo: se acerca un poco
    if (grab.zoom > 0.002) {
      look.current.z -= 4.4 * grab.zoom;
      look.current.y += 1.6 * grab.zoom;
      camera.position.lerp(look.current, 0.36 * grab.zoom);
    }
    if (plaza && shaking.shake > 0.02) {
      const t = performance.now() / 1000, k = shaking.shake * 0.35;
      camera.position.x += Math.sin(t * 61) * k;
      camera.position.y += Math.sin(t * 73) * k;
    }
    camera.lookAt(look.current);
  });
  
  return null;
}
