import React, { useEffect, useRef } from "react";
import { useAudio } from "@/lib/stores/useAudio";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

export function SoundManager() {
  const { setHitSound, setSuccessSound, setExplosionSound, setBackgroundMusic, setBackgroundMusic2, isMuted, backgroundMusic, backgroundMusic2, currentPhase, setCurrentPhase, bossMusic, stopBossMusic } = useAudio();
  const { phase, level } = useArcadeGame();
  const riding = useArcadeGame((s) => !!s.ride);
  // Música de las transiciones: "Salida de Emergencia" (mismo volumen percibido que el tema de los niveles)
  const rideMusic = useRef<HTMLAudioElement | null>(null);
  if (!rideMusic.current && typeof Audio !== "undefined") {
    rideMusic.current = new Audio("/sounds/salida_de_emergencia.mp3");
    rideMusic.current.volume = 0.65; // al nivel de los efectos (antes quedaba unos 9 dB por debajo)
    rideMusic.current.loop = true;
  }
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const playbackRateRef = useRef<number>(1.0);
  
  useEffect(() => {
    const hitAudio = new Audio("/sounds/hit.mp3");
    hitAudio.volume = 0.4;
    setHitSound(hitAudio);
    
    const successAudio = new Audio("/sounds/success.mp3");
    successAudio.volume = 0.4;
    setSuccessSound(successAudio);
    
    const explosionAudio = new Audio("/sounds/explosion.mp3");
    explosionAudio.volume = 0.6;
    setExplosionSound(explosionAudio);
    
    // Tema principal de los niveles 1-6: "Arcade Squelch"
    const bgMusic = new Audio("/sounds/arcade_squelch.mp3");
    bgMusic.volume = 0.64; // mismo volumen percibido que la música de las transiciones
    bgMusic.loop = true;
    setBackgroundMusic(bgMusic);
    
    const bgMusic2 = new Audio("/sounds/background.mp3");
    bgMusic2.volume = 0.56; // igualada (la canción es algo más fuerte de por sí)
    bgMusic2.loop = true;
    bgMusic2.playbackRate = 1.3;
    setBackgroundMusic2(bgMusic2);
  }, [setHitSound, setSuccessSound, setExplosionSound, setBackgroundMusic, setBackgroundMusic2]);
  
  // Cada transición nueva empieza la canción desde el principio
  useEffect(() => {
    if (riding && rideMusic.current) rideMusic.current.currentTime = 0;
  }, [riding]);

  useEffect(() => {
    const newPhase = level >= 8 ? 2 : 1;
    if (newPhase !== currentPhase) {
      setCurrentPhase(newPhase);
    }
  }, [level, currentPhase, setCurrentPhase]);
  
  useEffect(() => {
    if (!backgroundMusic || !backgroundMusic2) return;
    
    const isBossLevel = level === 7 || level === 14;
    const ride = rideMusic.current;
    
    // En una transición suena su canción y se calla la del nivel
    if (riding && phase === "playing" && !isMuted) {
      backgroundMusic.pause();
      backgroundMusic2.pause();
      if (bossMusic) bossMusic.pause();
      if (ride && ride.paused) {
        ride.play().catch((error) => console.log("Ride music play prevented:", error));
      }
      return;
    }
    if (ride && !ride.paused) ride.pause();
    
    if (phase === "playing" && !isMuted) {
      if (isBossLevel) {
        backgroundMusic.pause();
        backgroundMusic2.pause();
      } else {
        if (bossMusic) {
          bossMusic.pause();
          bossMusic.currentTime = 0;
        }
        if (currentPhase === 1) {
          backgroundMusic2.pause();
          backgroundMusic2.currentTime = 0;
          backgroundMusic.play().catch(error => {
            console.log("Background music play prevented:", error);
          });
        } else {
          backgroundMusic.pause();
          backgroundMusic.currentTime = 0;
          backgroundMusic2.play().catch(error => {
            console.log("Background music 2 play prevented:", error);
          });
        }
      }
    } else {
      backgroundMusic.pause();
      backgroundMusic2.pause();
      if (bossMusic) {
        bossMusic.pause();
      }
    }
  }, [phase, isMuted, backgroundMusic, backgroundMusic2, currentPhase, level, bossMusic, riding]);
  
  return null;
}
