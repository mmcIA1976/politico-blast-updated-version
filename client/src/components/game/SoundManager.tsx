import React, { useEffect, useRef } from "react";
import { useAudio } from "@/lib/stores/useAudio";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

export function SoundManager() {
  const { setHitSound, setSuccessSound, setExplosionSound, setBackgroundMusic, setBackgroundMusic2, isMuted, backgroundMusic, backgroundMusic2, currentPhase, setCurrentPhase, bossMusic, stopBossMusic } = useAudio();
  const { phase, level } = useArcadeGame();
  const riding = useArcadeGame((s) => !!s.ride);
  const rideFrom = useArcadeGame((s) => s.ride?.from ?? 0);
  // "Spring-Loaded Bounce": portada del juego y transiciones del helicóptero (4) y del avión (5)
  const bounceMusic = useRef<HTMLAudioElement | null>(null);
  if (!bounceMusic.current && typeof Audio !== "undefined") {
    bounceMusic.current = new Audio("/sounds/spring_loaded_bounce.mp3");
    bounceMusic.current.volume = 0.2; // como la otra canción de las transiciones
    bounceMusic.current.loop = true;
  }
  // Música de las transiciones: "Salida de Emergencia" (mismo volumen percibido que el tema de los niveles)
  const rideMusic = useRef<HTMLAudioElement | null>(null);
  if (!rideMusic.current && typeof Audio !== "undefined") {
    rideMusic.current = new Audio("/sounds/salida_de_emergencia.mp3");
    rideMusic.current.volume = 0.2; // algo más alta que en los niveles, para que se oiga entre la acción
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
    bgMusic.volume = 0.154; // el volumen con el que el autor estaba contento
    bgMusic.loop = true;
    setBackgroundMusic(bgMusic);
    
    const bgMusic2 = new Audio("/sounds/background.mp3");
    bgMusic2.volume = 0.275;
    bgMusic2.loop = true;
    bgMusic2.playbackRate = 1.3;
    setBackgroundMusic2(bgMusic2);
  }, [setHitSound, setSuccessSound, setExplosionSound, setBackgroundMusic, setBackgroundMusic2]);
  
  // La canción de las transiciones no vuelve a empezar: cada transición sigue donde se quedó
  // la anterior, igual que la música de los niveles

  useEffect(() => {
    const newPhase = level >= 8 ? 2 : 1;
    if (newPhase !== currentPhase) {
      setCurrentPhase(newPhase);
    }
  }, [level, currentPhase, setCurrentPhase]);
  
  useEffect(() => {
    if (!backgroundMusic || !backgroundMusic2) return;
    
    const isBossLevel = level === 7 || level === 14;
    const bounce = bounceMusic.current;
    const useBounce = riding && (rideFrom === 4 || rideFrom === 5);
    const ride = useBounce ? bounce : rideMusic.current;
    const other = useBounce ? rideMusic.current : bounce;
    
    // Portada: suena "Spring-Loaded Bounce" (el navegador no deja sonar nada hasta el primer
    // clic o tecla, así que se reintenta en ese momento)
    if (phase === "menu" && !isMuted) {
      backgroundMusic.pause();
      backgroundMusic2.pause();
      if (bossMusic) bossMusic.pause();
      rideMusic.current?.pause();
      if (bounce && bounce.paused) {
        const go = () => bounce.play().catch(() => {});
        bounce.play().catch(() => {
          const once = () => {
            go();
            window.removeEventListener("pointerdown", once);
            window.removeEventListener("keydown", once);
          };
          window.addEventListener("pointerdown", once);
          window.addEventListener("keydown", once);
        });
      }
      return;
    }
    
    // En una transición suena su canción y se calla la del nivel
    if (riding && phase === "playing" && !isMuted) {
      backgroundMusic.pause();
      backgroundMusic2.pause();
      if (bossMusic) bossMusic.pause();
      if (other && !other.paused) other.pause();
      if (ride && ride.paused) {
        ride.play().catch((error) => console.log("Ride music play prevented:", error));
      }
      return;
    }
    if (rideMusic.current && !rideMusic.current.paused) rideMusic.current.pause();
    if (bounce && !bounce.paused) bounce.pause();
    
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
  }, [phase, isMuted, backgroundMusic, backgroundMusic2, currentPhase, level, bossMusic, riding, rideFrom]);
  
  return null;
}
