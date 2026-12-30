import { SFX_LEVEL } from "@/lib/retroSfx";
import { sfxGrenade, sfxPlayerHit } from "@/lib/retroSfx";
import { create } from "zustand";

interface SpeechRequest {
  id: number;
  text: string;
  lang?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
}

interface AudioState {
  backgroundMusic: HTMLAudioElement | null;
  backgroundMusic2: HTMLAudioElement | null;
  hitSound: HTMLAudioElement | null;
  successSound: HTMLAudioElement | null;
  bossMusic: HTMLAudioElement | null;
  explosionSound: HTMLAudioElement | null;
  isMuted: boolean;
  currentPhase: number;
  speechQueue: SpeechRequest[];
  
  // Setter functions
  setBackgroundMusic: (music: HTMLAudioElement) => void;
  setBackgroundMusic2: (music: HTMLAudioElement) => void;
  setHitSound: (sound: HTMLAudioElement) => void;
  setSuccessSound: (sound: HTMLAudioElement) => void;
  setExplosionSound: (sound: HTMLAudioElement) => void;
  setCurrentPhase: (phase: number) => void;
  stopBossMusic: () => void;
  enqueueSpeech: (request: Omit<SpeechRequest, "id">) => void;
  dequeueSpeech: () => SpeechRequest | undefined;
  clearSpeechQueue: () => void;
  
  // Control functions
  toggleMute: () => void;
  playHit: () => void;
  playSuccess: () => void;
  playPlayerDamage: () => void;
  playBossEntrance: () => void;
  playGrenadeExplosion: () => void;
  playDodge: () => void;
  playGrenadePickup: () => void;
  playPowerUpPickup: () => void;
  playBoothDestruction: () => void;
}

let speechCounter = 0;

export const useAudio = create<AudioState>((set, get) => ({
  backgroundMusic: null,
  backgroundMusic2: null,
  hitSound: null,
  successSound: null,
  bossMusic: null,
  explosionSound: null,
  isMuted: false,
  currentPhase: 1,
  speechQueue: [],
  
  setBackgroundMusic: (music) => set({ backgroundMusic: music }),
  setBackgroundMusic2: (music) => set({ backgroundMusic2: music }),
  setHitSound: (sound) => set({ hitSound: sound }),
  setSuccessSound: (sound) => set({ successSound: sound }),
  setExplosionSound: (sound) => set({ explosionSound: sound }),
  setCurrentPhase: (phase) => set({ currentPhase: phase }),
  
  stopBossMusic: () => {
    const { bossMusic } = get();
    if (bossMusic) {
      bossMusic.pause();
      bossMusic.currentTime = 0;
    }
  },
  
  enqueueSpeech: (request) => {
    const { isMuted } = get();
    if (isMuted) return;
    speechCounter += 1;
    set((state) => ({ speechQueue: [...state.speechQueue, { id: speechCounter, lang: "es-ES", ...request }] }));
  },
  
  dequeueSpeech: () => {
    const { speechQueue } = get();
    if (speechQueue.length === 0) return undefined;
    const [next, ...rest] = speechQueue;
    set({ speechQueue: rest });
    return next;
  },
  
  clearSpeechQueue: () => {
    set({ speechQueue: [] });
  },
  
  toggleMute: () => {
    const { isMuted } = get();
    const newMutedState = !isMuted;
    
    // Just update the muted state
    set({ isMuted: newMutedState });
    
    // Log the change
    console.log(`Sound ${newMutedState ? 'muted' : 'unmuted'}`);
  },
  
  playHit: () => {
    const { hitSound, isMuted } = get();
    if (hitSound) {
      // If sound is muted, don't play anything
      if (isMuted) {
        console.log("Hit sound skipped (muted)");
        return;
      }
      
      // Clone the sound to allow overlapping playback
      const soundClone = hitSound.cloneNode() as HTMLAudioElement;
      soundClone.volume = 0.58 * SFX_LEVEL;
      soundClone.play().catch(error => {
        console.log("Hit sound play prevented:", error);
      });
    }
  },
  
  playSuccess: () => {
    const { successSound, isMuted } = get();
    if (successSound) {
      if (isMuted) {
        console.log("Success sound skipped (muted)");
        return;
      }
      
      successSound.currentTime = 0;
      successSound.play().catch(error => {
        console.log("Success sound play prevented:", error);
      });
    }
  },
  
  playPlayerDamage: () => {
    if (get().isMuted) return;
    // Golpe grabado + zumbido de energía (antes era la explosión acelerada)
    sfxPlayerHit();
  },
  
  playBossEntrance: () => {
    const { isMuted, backgroundMusic, backgroundMusic2 } = get();
    if (isMuted) {
      console.log("Boss entrance skipped (muted)");
      return;
    }
    
    if (backgroundMusic) {
      backgroundMusic.pause();
    }
    if (backgroundMusic2) {
      backgroundMusic2.pause();
    }
    
    let bossAudio = get().bossMusic;
    if (!bossAudio) {
      bossAudio = new Audio("/sounds/chime_circuit.mp3");
      bossAudio.loop = true;
            set({ bossMusic: bossAudio });
    }
    bossAudio.currentTime = 0;
    bossAudio.volume = 0.5; // por encima del público y los efectos
    bossAudio.playbackRate = 1.08; // un poco más rápida y más aguda
    bossAudio.preservesPitch = false;
    bossAudio.play().catch(e => console.log("Boss music play prevented:", e));
  },
  
  // Antes era una voz sintetizada diciendo "¡¡BOOM!!" muy grave (sonaba a "pomm"):
  // ahora suena la explosión de verdad
  // Todas las explosiones (también las de las transiciones) usan la "Explosión seca 4"
  // elegida para las granadas
  playGrenadeExplosion: () => {
    if (get().isMuted) return;
    sfxGrenade();
  },
  
  // Voltereta: un "fiuu" de aire, ruido filtrado que barre de grave a agudo
  playDodge: () => {
    if (get().isMuted) return;
    try {
      const w = window as unknown as { __dodgeCtx?: AudioContext; webkitAudioContext?: typeof AudioContext };
      const ctx = (w.__dodgeCtx ??= new (window.AudioContext || w.webkitAudioContext!)());
      const len = Math.floor(ctx.sampleRate * 0.32);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 1.4;
      f.frequency.setValueAtTime(500, ctx.currentTime);
      f.frequency.exponentialRampToValueAtTime(2600, ctx.currentTime + 0.3);
      const g = ctx.createGain();
      g.gain.value = 0.35 * SFX_LEVEL;
      src.connect(f).connect(g).connect(ctx.destination);
      src.start();
    } catch {
      /* sin audio */
    }
  },

  playGrenadePickup: () => {
    const { isMuted, enqueueSpeech } = get();
    if (isMuted) return;
    enqueueSpeech({ text: "¡Granada!", rate: 1.3, pitch: 1.4, volume: 0.8 });
  },
  
  playPowerUpPickup: () => {
    const { successSound, isMuted } = get();
    if (isMuted) return;
    
    // Usar el sonido de éxito (campana) para power-up
    if (successSound) {
      const soundClone = successSound.cloneNode() as HTMLAudioElement;
      soundClone.volume = 0.8 * SFX_LEVEL;
      soundClone.playbackRate = 1.2; // Ligeramente más rápido
      soundClone.play().catch(error => {
        console.log("Power-up sound play prevented:", error);
      });
    }
  },
  
  playBoothDestruction: () => {
    const { explosionSound, isMuted } = get();
    if (isMuted) return;
    
    // Reproducir sonido de explosión real
    if (explosionSound) {
      const soundClone = explosionSound.cloneNode() as HTMLAudioElement;
      soundClone.volume = 0.8 * SFX_LEVEL;
      soundClone.play().catch(error => {
        console.log("Explosion sound play prevented:", error);
      });
      console.log("BOOTH DESTROYED - Playing explosion.mp3");
    }
  }
}));
