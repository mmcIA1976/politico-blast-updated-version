import { CITY_CAM } from "./Camera";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { PulpoSwarm } from "./PulpoSwarm";
import { Politico, type PoliticoRig } from "./Politico";
import { NARRATION, SCENE, blurAt, endScene, lids, morphAt, scene, smooth } from "./introScene";

const PZ = -5; // donde empieza el soldado
const POL = { x: -0.25, z: PZ + 5.1 };
const YAW = Math.PI; // de cara al soldado
const UP = new THREE.Vector3(0, 1, 0);
const lerp = THREE.MathUtils.lerp;

// La escena en 3D. Se monta ya con la portada delante, para que al empezar no haya tirones
export function IntroStage() {
  const phase = useArcadeGame((s) => s.phase);
  const level = useArcadeGame((s) => s.level);
  if (level !== 1) return null;
  if (scene.seen ? phase !== "cinema" : phase !== "menu") return null;
  return <Stage playing={phase === "cinema"} />;
}

function Stage({ playing }: { playing: boolean }) {
  const rig = useRef<PoliticoRig>(null);
  const { camera, gl } = useThree();
  const boom = useRef(new THREE.Vector3());
  const at = useRef({ eye: new THREE.Vector3(), look: new THREE.Vector3(), z: 0 });

  // Pase lo que pase (también si se salta), la cámara y la imagen quedan como las quiere el juego
  useEffect(() => {
    if (!playing) return;
    const cam = camera as THREE.PerspectiveCamera;
    cam.near = 1.4; // a ras de suelo, las gotas pegadas a la cámara se verían enormes
    return () => {
      gl.domElement.style.filter = "";
      scene.low = false;
      cam.fov = 60;
      cam.near = 0.1;
      cam.updateProjectionMatrix();
    };
  }, [playing, camera, gl]);

  useFrame((_, delta) => {
    if (!playing) {
      rig.current?.pose({ t: 0, morph: 0.5 });
      return;
    }
    const dt = Math.min(delta, 0.05);
    const t = (scene.t += dt);
    const a = at.current;
    if (t >= SCENE.end) {
      endScene();
      return;
    }

    // ---- El político ----
    const run = Math.max(0, t - SCENE.flee), turn = smooth(t, SCENE.flee, SCENE.flee + 0.45);
    a.z += Math.min(21, Math.max(0, run - 0.25) * 26) * dt;
    const g = rig.current?.body;
    if (g) {
      // Pequeño brinco al verte, y luego huye a saltos calle arriba
      const start = t > SCENE.flee - 0.5 && t < SCENE.flee ? Math.sin(((t - SCENE.flee + 0.5) / 0.5) * Math.PI) * 0.45 : 0;
      g.position.set(Math.sin(run * 5) * 0.5 * Math.min(1, run), start + Math.abs(Math.sin(run * 9)) * 0.45 * turn, a.z).applyAxisAngle(UP, -YAW);
      // Es un dibujo: siempre de frente a la cámara, también cuando esta sube
      const h = Math.max(0, a.eye.y - 2), far = Math.max(3, POL.z + a.z - a.eye.z);
      g.rotation.x = -Math.atan2(h, far) * 0.8;
      // Justo antes de reventar se hincha, y en su lugar quedan los que salen (PulpoSwarm)
      const swell = smooth(t, SCENE.burst - 0.35, SCENE.burst) * (0.3 + 0.07 * Math.sin(t * 60));
      g.scale.set(1 + swell, 1 + swell * 0.7, 1);
      g.visible = t < SCENE.burst;
      if (g.visible) boom.current.set(POL.x - g.position.x, 0, POL.z - g.position.z);
    }
    rig.current?.pose({ t: t + run * 1.5, morph: morphAt(t), flee: run });

    // ---- La cámara: los ojos del soldado, primero en el suelo, luego de pie y al final la del juego ----
    const up = smooth(t, SCENE.stand, SCENE.stand + 1.3), watch = smooth(t, SCENE.burst - 0.1, SCENE.burst + 1), rise = smooth(t, SCENE.rise, SCENE.end), high = Math.min(1, rise * 1.9);
    const breath = Math.sin(t * 1.7) * 0.025 * (1 - up);
    const hit = (from: number) => (t > from && t < from + 0.4 ? (1 - (t - from) / 0.4) * 0.05 : 0);
    const shake = Math.sin(t * 70) * (hit(9.25) + hit(10.95) + hit(SCENE.burst) * 2);
    a.eye.set(0.25 * (1 - rise), lerp(lerp(0.75, 1.95, up) + watch * 3.4 + breath + shake, CITY_CAM.y, 1 - (1 - rise) * (1 - high)), lerp(PZ + 0.1, PZ + CITY_CAM.z, rise));
    a.look.set(-0.2 * (1 - rise), lerp(lerp(1.35, 1.5, up) + 0.4 * smooth(t, 9.8, 10.9) * (1 - smooth(t, 11.5, 12.3)) + watch * 2.3, 0, rise), lerp(POL.z, PZ + 5, rise) + Math.sin(Math.min(1, rise * 1.15) * Math.PI) * 17 * (rise < 0.87 ? 1 : 0)); // mientras sube, lo sigue con la vista
    camera.position.copy(a.eye);
    camera.lookAt(a.look);
    camera.rotateZ((0.16 * (1 - smooth(t, 3.6, 6.4)) + Math.sin(t * 0.9) * 0.012) * (1 - up) + Math.sin(up * Math.PI) * -0.05);
    const cam = camera as THREE.PerspectiveCamera, fov = lerp(52, 60, Math.max(watch, rise));
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    scene.low = rise < 0.1;
    scene.soldier = !scene.low; // aparece cuando la cámara ya está por encima

    // Desenfoque del despertar: lo hace el navegador sobre la imagen y solo mientras dura
    const b = Math.round((blurAt(t) * window.innerHeight) / 1080), f = b > 0 ? `blur(${b}px)` : "";
    if (gl.domElement.style.filter !== f) gl.domElement.style.filter = f;
  });

  return (
    <>
    <group position={[POL.x, 0, POL.z]} rotation={[0, YAW, 0]}>
      <Politico ref={rig} />
    </group>
    {playing && <PulpoSwarm origin={boom} />}
    </>
  );
}

// Lo que va por encima: la portada que se apaga, los párpados y el narrador
const FADE = 900; // ms
const CSS = `
@keyframes scene-out { to { opacity: 0; } }
@keyframes scene-box { 0% { opacity: 0; transform: translateY(18px) rotate(-1.2deg) scale(0.94); } 100% { opacity: 1; transform: rotate(-1.2deg); } }
@keyframes scene-hint { 0%, 100% { opacity: 0; } 12%, 80% { opacity: 0.75; } }`;

export function IntroOverlay() {
  const on = useArcadeGame((s) => s.phase === "cinema" && s.level === 1);
  return on ? <Overlay /> : null;
}

function Overlay() {
  const eye = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let raf = 0, line = -1, shown = -1;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const t = scene.t, open = lids(t);
      if (eye.current) {
        const s = eye.current.style;
        s.visibility = open >= 1.69 ? "hidden" : "visible";
        s.background = open <= 0.01 ? "#000" : `radial-gradient(ellipse ${58 + open * 12}vw ${(open * 50).toFixed(2)}vh at 50% 49%, transparent 78%, #000 100%)`;
      }
      const n = NARRATION.findIndex((l) => t >= l.from && t < l.to);
      if (box.current && words.current) {
        if (n !== line) {
          line = n;
          shown = -1;
          box.current.style.display = n < 0 ? "none" : "block";
        }
        if (n >= 0) {
          // Se escribe letra a letra; el hueco de lo que falta ya está reservado
          const { from, text } = NARRATION[n], c = Math.min(text.length, Math.floor((t - from) * 32));
          if (c !== shown) {
            shown = c;
            words.current.textContent = text.slice(0, c);
            (words.current.nextSibling as HTMLElement).textContent = text.slice(c);
          }
        }
      }
    };
    raf = requestAnimationFrame(loop);
    // Cualquier tecla o clic la salta (menos el mismo que la ha puesto en marcha)
    const t0 = performance.now();
    const skip = () => performance.now() - t0 > 600 && endScene();
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || ["Shift", "Control", "Alt", "Meta"].includes(e.key) || /^F\d/.test(e.key)) return;
      if (e.code === "Escape") e.stopImmediatePropagation(); // que no ponga además la pausa
      skip();
    };
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", skip);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", skip);
    };
  }, []);

  return (
    <div className="intro-scene" style={{ position: "fixed", inset: 0, zIndex: 1000, overflow: "hidden", fontFamily: "'Inter', sans-serif", userSelect: "none" }}>
      <style>{CSS}</style>
      <div ref={eye} style={{ position: "absolute", inset: 0, background: "#000" }} />
      <img
        src="/textures/menu_hero.png"
        alt=""
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: window.innerWidth <= 1024 ? "contain" : "cover", objectPosition: "center top", animation: `scene-out ${FADE}ms ease-out forwards` }}
      />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: "8vh", display: "flex", justifyContent: "center", padding: "0 16px" }}>
        <div
          ref={box}
          style={{
            display: "none",
            maxWidth: 860,
            background: "#ffd400",
            border: "4px solid #140d12",
            boxShadow: "7px 7px 0 #140d12, 0 0 0 1px rgba(255,212,0,0.35)",
            padding: "12px 26px 14px",
            color: "#140d12",
            fontWeight: 900,
            fontSize: "clamp(18px, 2.7vw, 36px)",
            lineHeight: 1.2,
            textAlign: "center",
            animation: "scene-box 0.28s ease-out both",
          }}
        >
          <span ref={words} />
          <span style={{ opacity: 0 }} />
        </div>
      </div>
      <div style={{ position: "absolute", right: 18, bottom: 14, color: "#fff", fontSize: 13, fontWeight: 600, letterSpacing: 0.5, textShadow: "0 1px 3px #000", opacity: 0, animation: "scene-hint 5s 1.2s ease-in-out" }}>
        Pulsa para saltar
      </div>
    </div>
  );
}
