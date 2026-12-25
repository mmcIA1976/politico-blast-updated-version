import { grab } from "./grab";
import { lowCamera } from "./arrival";
import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";

// Vista baja de la llegada, respecto al personaje
const LOW_CAM = { y: 3.4, z: -7.5 };
const LOW_LOOK = { y: 3, z: 12 };

export function Camera() {
  const { camera } = useThree();
  const { phase, level } = useArcadeGame();
  
  const smoothCamPos = useRef(new THREE.Vector3(0, 16, -11));
  const smoothLookAt = useRef(new THREE.Vector3(0, 0, 0));
  const look = useRef(new THREE.Vector3());
  const initialized = useRef(false);
  
  useFrame((_, delta) => {
    if (phase !== "playing") return;
    
    const smoothDelta = Math.min(delta, 0.05);
    const smoothFactor = 1 - Math.pow(0.001, smoothDelta);
    
    const isBossLevel = level === 7 || level === 14;
    const cameraHeight = isBossLevel ? 22 : 16;
    const cameraOffset = isBossLevel ? -16 : -11;
    const maxLateralBound = isBossLevel ? 28 : 18;
    
    const clampedPlayerX = Math.max(-maxLateralBound, Math.min(maxLateralBound, playerWorldPosition.x));
    
    const targetCamX = clampedPlayerX;
    const targetCamY = cameraHeight;
    const targetCamZ = playerWorldPosition.z + cameraOffset;
    
    // Al empezar, o si el jugador cambia de sitio de golpe, la cámara va directa sin recorrer el camino
    if (!initialized.current || Math.abs(targetCamZ - smoothCamPos.current.z) > 30) {
      smoothCamPos.current.set(targetCamX, targetCamY, targetCamZ);
      smoothLookAt.current.set(clampedPlayerX, 0, playerWorldPosition.z + 5);
      initialized.current = true;
    }
    
    smoothCamPos.current.x += (targetCamX - smoothCamPos.current.x) * smoothFactor;
    smoothCamPos.current.y += (targetCamY - smoothCamPos.current.y) * smoothFactor * 0.5;
    smoothCamPos.current.z += (targetCamZ - smoothCamPos.current.z) * smoothFactor;
    
    const targetLookX = clampedPlayerX;
    const targetLookY = 0;
    const targetLookZ = playerWorldPosition.z + 5;
    
    smoothLookAt.current.x += (targetLookX - smoothLookAt.current.x) * smoothFactor;
    smoothLookAt.current.y += (targetLookY - smoothLookAt.current.y) * smoothFactor;
    smoothLookAt.current.z += (targetLookZ - smoothLookAt.current.z) * smoothFactor;
    
    // Llegada a la ciudad: se suma lo que falta para la vista baja y se va quitando
    const low = lowCamera();
    camera.position.copy(smoothCamPos.current);
    look.current.copy(smoothLookAt.current);
    if (low > 0) {
      camera.position.y += (LOW_CAM.y - 16) * low;
      camera.position.z += (LOW_CAM.z + 11) * low;
      look.current.y += LOW_LOOK.y * low;
      look.current.z += (LOW_LOOK.z - 5) * low;
    }
    // Agarrado por un pulpo: se acerca un poco
    if (grab.zoom > 0.002) {
      look.current.z -= 4.4 * grab.zoom;
      look.current.y += 1.6 * grab.zoom;
      camera.position.lerp(look.current, 0.36 * grab.zoom);
    }
    camera.lookAt(look.current);
  });
  
  return null;
}
