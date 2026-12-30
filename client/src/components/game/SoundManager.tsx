import React, { useEffect, useRef } from "react";
import { useAudio } from "@/lib/stores/useAudio";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { rideInfo } from "./RideStage";
import { SCENE, scene } from "./introMoves";

// Fundidos de la música: al entrar y salir de las transiciones una canción baja mientras la
// otra sube, en vez de cortar en seco
type FadeEl = HTMLAudioElement & { __fade?: number; __base?: number };
const FADE_MS = 1500;
function fadeTo(el: FadeEl, to: number, after?: () => void, ms = FADE_MS) {
  if (el.__fade) clearInterval(el.__fade);
  const from = el.volume;
  const t0 = performance.now();
  el.__fade = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    // Al subir, sube rápido al principio; al bajar, aguanta y cae al final: así el hueco en
    // silencio entre canciones es mínimo
    const e = to > from ? Math.sqrt(k) : k * k;
    el.volume = Math.max(0, Math.min(1, from + (to - from) * e));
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
  fadeTo(el, base, undefined, 700); // entrada corta, justo después del GO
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
  const rawPhase = useArcadeGame((s) => s.phase), level = useArcadeGame((s) => s.level);
  const phase = rawPhase === "cinema" && level !== 1 ? "playing" : rawPhase; // en la escena de Valencia sigue la música del nivel
  const intro = useArcadeGame((s) => s.intro);
  const riding = useArcadeGame((s) => !!s.ride);
  const rideFrom = useArcadeGame((s) => s.ride?.from ?? 0);
  const launching = useArcadeGame((s) => !!s.launching);
  // "Spring-Loaded Bounce": portada del juego y transición del helicóptero (4)
  const bounceMusic = useRef<HTMLAudioElement | null>(null);
  if (!bounceMusic.current && typeof Audio !== "undefined") {
    bounceMusic.current = new Audio("/sounds/spring_loaded_bounce.mp3");
    bounceMusic.current.volume = 0.3; // más alta: con el helicóptero y el avión se oía floja
    bounceMusic.current.loop = true;
    withBase(bounceMusic.current);
  }
  // "16-Bit Chase": transición del avión (5). Mismo volumen percibido que tenía allí la anterior
  const planeMusic = useRef<HTMLAudioElement | null>(null);
  if (!planeMusic.current && typeof Audio !== "undefined") {
    planeMusic.current = new Audio("/sounds/16_bit_chase.mp3");
    planeMusic.current.volume = 0.257;
    planeMusic.current.loop = true;
    withBase(planeMusic.current);
  }
  // Música del resto de transiciones: "Salida de Emergencia" (mismo volumen percibido que el tema de los niveles)
  const rideMusic = useRef<HTMLAudioElement | null>(null);
  if (!rideMusic.current && typeof Audio !== "undefined") {
    rideMusic.current = new Audio("/sounds/salida_de_emergencia.mp3");
    rideMusic.current.volume = 0.2; // algo más alta que en los niveles, para que se oiga entre la acción
    rideMusic.current.loop = true;
    withBase(rideMusic.current);
  }
  // La canción de cada transición
  const songOf = (from: number) => (from === 5 ? planeMusic : from === 4 ? bounceMusic : rideMusic).current as FadeEl | null;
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
  
  // "GO!" con eco en el hueco entre canciones: al empezar la transición y al volver al nivel
  const goSfx = useRef<HTMLAudioElement | null>(null);
  if (!goSfx.current && typeof Audio !== "undefined") {
    goSfx.current = new Audio("/sounds/go.mp3");
    goSfx.current.volume = 0.55;
  }
  const prevRiding = useRef(riding);
  useEffect(() => {
    if (prevRiding.current === riding) return;
    prevRiding.current = riding;
    const go = goSfx.current;
    if (!go || isMuted || phase !== "playing") return;
    go.currentTime = 0;
    go.play().catch(() => {});
  }, [riding, isMuted, phase]);

  // Unos 3 s antes de acabar la transición su canción empieza a bajar (en 2,5 s), para que al
  // llegar al nivel ya casi no se oiga; si te estrellas justo al final, vuelve a subir
  const early = useRef(false);
  useEffect(() => {
    if (!riding) {
      early.current = false;
      return;
    }
    const id = window.setInterval(() => {
      const el = songOf(rideFrom);
      if (!el) return;
      const ending = rideInfo.phase === "go" && rideInfo.remain < 2.6;
      if (ending && !early.current) {
        early.current = true;
        fadeTo(el, 0, undefined, 2500); // acaba justo al llegar a la ciudad
      } else if (!ending && early.current && rideInfo.phase !== "done") {
        early.current = false;
        fadeIn(el);
      }
    }, 100);
    return () => clearInterval(id);
  }, [riding, rideFrom]);

  // Al subirte al vehículo (arranque, rampa y efecto de velocidad, unos 2,5 s) la música del
  // nivel ya va bajando, para que al empezar la transición esté apagada
  useEffect(() => {
    if (!launching) return;
    if (backgroundMusic) fadeTo(backgroundMusic as FadeEl, 0, () => backgroundMusic.pause(), 2500);
    if (backgroundMusic2) fadeTo(backgroundMusic2 as FadeEl, 0, () => backgroundMusic2.pause(), 2500);
  }, [launching, backgroundMusic, backgroundMusic2]);

  // Las del helicóptero y el avión empiezan siempre desde el principio de la canción
  useEffect(() => {
    const el = songOf(rideFrom);
    if (riding && (rideFrom === 4 || rideFrom === 5) && el) {
      el.pause();
      el.currentTime = 0;
      // En el helicóptero los obuses y explosiones de los tanques la tapan más: algo más alta
      if (rideFrom === 4) el.__base = 0.38;
    }
  }, [riding, rideFrom]);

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
    const bounce = bounceMusic.current as FadeEl | null;
    const ride = songOf(rideFrom);
    
    // Portada: suena "Spring-Loaded Bounce" (el navegador no deja sonar nada hasta el primer
    // clic o tecla, así que se reintenta en ese momento)
    if (phase === "menu" && intro) return; // en silencio hasta que se pulse la granada
    if (phase === "menu" && !isMuted) {
      backgroundMusic.pause();
      backgroundMusic2.pause();
      if (bossMusic) bossMusic.pause();
      rideMusic.current?.pause();
      planeMusic.current?.pause();
      if (bounce && bounce.paused) {
        if (bounce.__fade) clearInterval(bounce.__fade);
        bounce.volume = 0.3; // al volver a la portada tras una partida no queda a cero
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
    
    // Escena inicial: sigue la canción de la portada, más baja, y se va apagando hasta el nivel
    if (phase === "cinema") {
      if (!bounce || isMuted) return void bounce?.pause();
      if (bounce.paused) bounce.play().catch(() => {});
      if (bounce.__fade) clearInterval(bounce.__fade);
      bounce.__fade = window.setInterval(() => {
        const low = 1 - 0.4 * Math.min(1, scene.t / 2);
        const out = Math.max(0, Math.min(1, (SCENE.end - 0.2 - scene.t) / 5));
        bounce.volume = 0.3 * low * out;
      }, 50);
      return;
    }

    // En una transición suena su canción y se apaga la del nivel, con fundido cruzado
    if (riding && phase === "playing" && !isMuted) {
      fadeOut(backgroundMusic);
      fadeOut(backgroundMusic2);
      if (bossMusic) bossMusic.pause();
      for (const other of [rideMusic.current, bounce, planeMusic.current]) if (other !== ride) fadeOut(other);
      fadeIn(ride);
      return;
    }
    // Fuera de las transiciones, sus canciones se apagan poco a poco
    fadeOut(rideMusic.current);
    fadeOut(bounce);
    fadeOut(planeMusic.current);
    
    if (phase === "playing" && !isMuted) {
      if (isBossLevel) {
        backgroundMusic.pause();
        backgroundMusic2.pause();
        // Al volver de la pausa o quitar el silencio, la del jefe sigue por donde iba
        if (bossMusic && bossMusic.paused && bossMusic.currentTime > 0) bossMusic.play().catch(() => {});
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
        if (phase === "ended") bossMusic.currentTime = 0; // al continuar, vuelve a empezar con el jefe
      }
    }
  }, [phase, isMuted, backgroundMusic, backgroundMusic2, currentPhase, level, bossMusic, riding, rideFrom, intro]);
  
  return null;
}
