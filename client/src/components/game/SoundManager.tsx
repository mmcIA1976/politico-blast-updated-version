import React, { useEffect, useRef } from "react";
import { useAudio } from "@/lib/stores/useAudio";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";

// Fundidos de la música: al entrar y salir de las transiciones una canción baja mientras la
// otra sube, en vez de cortar en seco
type FadeEl = HTMLAudioElement & { __fade?: number; __base?: number };
const FADE_MS = 1500;
function fadeTo(el: FadeEl, to: number, after?: () => void) {
  if (el.__fade) clearInterval(el.__fade);
  const from = el.volume;
  const t0 = performance.now();
  el.__fade = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / FADE_MS);
    el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k >= 1) {
      clearInterval(el.__fade);
      el.__fade = undefined;
      after?.();
    }
  }, 30);
}
function fadeIn(el: FadeEl | null | undefined) {
  if (!el) return;
  const base = el.__base ?? el.volume;
  if (el.paused) {
    el.volume = 0;
    el.play().catch((error) => console.log("Music play prevented:", error));
  }
  fadeTo(el, base);
}
function fadeOut(el: FadeEl | null | undefined) {
  if (!el || el.paused) return;
  fadeTo(el, 0, () => el.pause());
}
const withBase = <T extends HTMLAudioElement>(el: T): T => {
  (el as FadeEl).__base = el.volume;
  return el;
};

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
    withBase(bounceMusic.current);
  }
  // Música de las transiciones: "Salida de Emergencia" (mismo volumen percibido que el tema de los niveles)
  const rideMusic = useRef<HTMLAudioElement | null>(null);
  if (!rideMusic.current && typeof Audio !== "undefined") {
    rideMusic.current = new Audio("/sounds/salida_de_emergencia.mp3");
    rideMusic.current.volume = 0.2; // algo más alta que en los niveles, para que se oiga entre la acción
    rideMusic.current.loop = true;
    withBase(rideMusic.current);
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
    setBackgroundMusic(withBase(bgMusic));
    
    const bgMusic2 = new Audio("/sounds/background.mp3");
    bgMusic2.volume = 0.275;
    bgMusic2.loop = true;
    bgMusic2.playbackRate = 1.3;
    setBackgroundMusic2(withBase(bgMusic2));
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
    
    // En una transición suena su canción y se apaga la del nivel, con fundido cruzado
    if (riding && phase === "playing" && !isMuted) {
      fadeOut(backgroundMusic);
      fadeOut(backgroundMusic2);
      if (bossMusic) bossMusic.pause();
      fadeOut(other);
      fadeIn(ride);
      return;
    }
    // Fuera de las transiciones, sus canciones se apagan poco a poco
    fadeOut(rideMusic.current);
    fadeOut(bounce);
    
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
          fadeIn(backgroundMusic);
        } else {
          backgroundMusic.pause();
          backgroundMusic.currentTime = 0;
          fadeIn(backgroundMusic2);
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
