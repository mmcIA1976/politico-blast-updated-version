import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import scoreFont from "@fontsource/inter/files/inter-latin-800-normal.woff?url";
import * as THREE from "three";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { useAudio } from "@/lib/stores/useAudio";
import { playerDodge, playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { vfx } from "./Vfx";
import { Part, PersonFigure, newRig, poseRig, type Person } from "./CityLife";
import { PhotoHead } from "./PhotoHead";

// Sevilla: el liberado sindical de la mariscada. Sentado a su mesa de caseta, con la
// servilleta al cuello y la bandeja de marisco, no se levanta ni para pelear: te lanza
// gambas y pinzas de bogavante en parábola. Al derribarlo vuelca la mesa y suelta un premio.

// ---- Marisco en vuelo (cola compartida con GameManager) ----
// Van como un disparo: en línea recta hacia donde estabas; si te cruzas en su camino, te dan
export type Marisco = { on: boolean; kind: 0 | 1; x: number; z: number; dx: number; dz: number; t: number; spin: number };
export const MARISCOS: Marisco[] = Array.from({ length: 12 }, () => ({ on: false, kind: 0, x: 0, z: 0, dx: 0, dz: -1, t: 0, spin: 0 }));
const SPEED = 11;
const HIT = 0.75; // distancia a la que te alcanza
export function throwMarisco(x: number, z: number, tx: number, tz: number) {
  const m = MARISCOS.find((q) => !q.on);
  if (!m) return;
  const d = Math.hypot(tx - x, tz - z) || 1;
  Object.assign(m, { on: true, kind: Math.random() < 0.55 ? 0 : 1, x, z, dx: (tx - x) / d, dz: (tz - z) / d, t: 0, spin: Math.random() * 6 });
}
// Mesas volcadas que quedan en la acera
export const MESAS_VOLCADAS: { x: number; z: number; rot: number }[] = [];

const G = {
  // Gamba: cuerpo curvado de segmentos, cola en abanico y antenas
  seg: new THREE.SphereGeometry(0.1, 10, 8).scale(1, 0.85, 1.2),
  tail: new THREE.ConeGeometry(0.11, 0.14, 6).rotateX(Math.PI / 2),
  antenna: new THREE.CylinderGeometry(0.006, 0.006, 0.4, 3),
  // Pinza de bogavante
  claw: new THREE.SphereGeometry(0.14, 10, 8).scale(0.8, 0.55, 1.4),
  finger: new THREE.ConeGeometry(0.05, 0.28, 6).rotateX(Math.PI / 2),
  ring: new THREE.RingGeometry(0.85, 1, 28).rotateX(-Math.PI / 2),
  // Mesa
  top: new THREE.CylinderGeometry(0.46, 0.46, 0.05, 20),
  cloth: new THREE.CylinderGeometry(0.49, 0.52, 0.3, 20, 1, true),
  leg: new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6),
  tray: new THREE.CylinderGeometry(0.32, 0.28, 0.05, 18),
  ice: new THREE.CylinderGeometry(0.29, 0.29, 0.03, 18),
  glass: new THREE.CylinderGeometry(0.05, 0.035, 0.16, 10),
  stem: new THREE.CylinderGeometry(0.008, 0.008, 0.08, 5),
  chairSeat: new THREE.BoxGeometry(0.46, 0.05, 0.44),
  chairBack: new THREE.BoxGeometry(0.46, 0.5, 0.05),
  chairLeg: new THREE.BoxGeometry(0.04, 0.46, 0.04),
  belly: new THREE.SphereGeometry(0.24, 12, 10),
  napkin: new THREE.ConeGeometry(0.16, 0.3, 3).rotateZ(Math.PI),
  cap: new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  visor: new THREE.BoxGeometry(0.22, 0.02, 0.14),
  pole: new THREE.CylinderGeometry(0.008, 0.008, 0.42, 4),
  flag: new THREE.BoxGeometry(0.26, 0.16, 0.005),
  lemon: new THREE.SphereGeometry(0.05, 8, 6).scale(1, 0.8, 1.3),
  nose: new THREE.SphereGeometry(0.05, 10, 8).scale(1, 0.85, 1.1),
  stache: new THREE.CapsuleGeometry(0.025, 0.12, 3, 8).rotateZ(Math.PI / 2),
  eye: new THREE.SphereGeometry(0.026, 8, 6),
  pupil: new THREE.SphereGeometry(0.013, 6, 5),
  brow: new THREE.BoxGeometry(0.07, 0.016, 0.02),
  cheek: new THREE.SphereGeometry(0.03, 8, 6),
  ear: new THREE.SphereGeometry(0.04, 8, 6).scale(0.5, 1, 0.8),
  mouth: new THREE.TorusGeometry(0.035, 0.008, 4, 10, Math.PI),
  beard: new THREE.SphereGeometry(0.14, 12, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5).scale(1.05, 0.9, 1.1),
  tuft: new THREE.SphereGeometry(0.05, 8, 6).scale(0.9, 1.2, 0.9),
  lens: new THREE.TorusGeometry(0.032, 0.006, 4, 14),
  shine: new THREE.SphereGeometry(0.025, 6, 5).scale(1.5, 0.5, 1),
};
const warnMat = new THREE.MeshBasicMaterial({ color: "#ff7a3a", transparent: true, opacity: 0.4, depthWrite: false });
const FACE_CROP = { cx: 0.5, cy: 0.5, half: 0.52 };
const iceMat = new THREE.MeshBasicMaterial({ color: "#dff3ff" });
const BEARD = ["#3a2a20", "#6a6a6a", "#1e1b1a", "#8a6a4a"];
const glassMat = new THREE.MeshBasicMaterial({ color: "#1a1418" });
const eyeWhite = new THREE.MeshBasicMaterial({ color: "#ffffff" });
const eyeDark = new THREE.MeshBasicMaterial({ color: "#1a1418" });
const cheekMat = new THREE.MeshBasicMaterial({ color: "#f08a7a", transparent: true, opacity: 0.6 });
const wineMat = new THREE.MeshToonMaterial({ color: "#f6e7a0", transparent: true, opacity: 0.85 });

function Gamba() {
  return (
    <group scale={1.25}>
      {[0, 1, 2, 3].map((k) => (
        <Part key={k} geo={G.seg} color={k % 2 ? "#ff6a3a" : "#ff8a52"} at={[0, Math.sin(k * 0.7) * 0.12, -k * 0.13]} scale={1 - k * 0.12} line={1.12} />
      ))}
      <Part geo={G.tail} color="#ff5a2a" at={[0, 0.18, -0.52]} rot={[-0.9, 0, 0]} scale={[1.3, 0.5, 1]} line={1.1} />
      {[-0.04, 0.04].map((x) => (
        <Part key={x} geo={G.antenna} color="#c43a1a" at={[x, 0.05, 0.25]} rot={[1.2, 0, x * 4]} line={0} />
      ))}
    </group>
  );
}
function Pinza() {
  return (
    <group scale={1.2}>
      <Part geo={G.claw} color="#d8342a" at={[0, 0, 0]} line={1.1} />
      <Part geo={G.finger} color="#e8492f" at={[0.05, 0, 0.27]} rot={[0, -0.2, 0]} line={1.1} />
      <Part geo={G.finger} color="#b8281f" at={[-0.05, 0, 0.24]} rot={[0, 0.35, 0]} scale={0.8} line={1.1} />
    </group>
  );
}

// Mesa de caseta con mantel de cuadros, bandeja de marisco y copa de rebujito
function Mesa({ volcada = false }: { volcada?: boolean }) {
  return (
    <group rotation={volcada ? [Math.PI / 2.2, 0, 0.3] : [0, 0, 0]} position={volcada ? [0, 0.62, 0] : [0, 0, 0]}>
      <Part geo={G.top} color="#f4f1ea" at={[0, 0.74, 0]} line={1.04} />
      <Part geo={G.cloth} color="#d8342a" at={[0, 0.6, 0]} line={0} />
      <Part geo={G.leg} color="#3a3a48" at={[0, 0.36, 0]} line={0} />
      {!volcada && (
        <>
          <Part geo={G.tray} color="#c9ccd4" at={[0.02, 0.79, 0.05]} scale={0.85} line={1.05} />
          <mesh geometry={G.ice} material={iceMat} position={[0.02, 0.815, 0.05]} scale={[0.85, 1, 0.85]} />
          {[0, 1, 2, 3, 4].map((k) => (
            <group key={k} position={[0.02 + Math.cos(k * 1.25) * 0.15, 0.84, 0.05 + Math.sin(k * 1.25) * 0.15]} rotation={[0, k * 1.25, Math.PI / 2]} scale={0.32}>
              <Gamba />
            </group>
          ))}
          <group position={[0.02, 0.85, 0.05]} rotation={[0, 0.6, 0]} scale={0.42}>
            <Pinza />
          </group>
          <Part geo={G.lemon} color="#ffd34d" at={[-0.2, 0.83, 0.18]} scale={0.8} line={1.1} />
          {/* Copa de rebujito */}
          <mesh geometry={G.glass} material={wineMat} position={[-0.3, 0.9, -0.1]} />
          <Part geo={G.stem} color="#e8eef5" at={[-0.3, 0.79, -0.1]} line={0} />
          {/* Banderín del sindicato */}
          <Part geo={G.pole} color="#3a3a48" at={[0.36, 1.25, -0.12]} scale={[1.6, 2.6, 1.6]} line={0} />
          <group position={[0.66, 1.62, -0.12]} rotation={[0, -0.35, 0]}>
            <Part geo={G.flag} color="#d8342a" at={[0, 0, 0]} scale={[2.4, 2.4, 2]} line={1.04} />
            <Text font={scoreFont} position={[0, 0, 0.012]} fontSize={0.12} color="#ffffff" anchorX="center" anchorY="middle" outlineWidth={0.008} outlineColor="#6a0f0a">
              CC.OO.H.
            </Text>
            <Text font={scoreFont} position={[0, 0, -0.012]} rotation={[0, Math.PI, 0]} fontSize={0.12} color="#ffffff" anchorX="center" anchorY="middle" outlineWidth={0.008} outlineColor="#6a0f0a">
              CC.OO.H.
            </Text>
          </group>
        </>
      )}
    </group>
  );
}
function Silla() {
  return (
    <group>
      <Part geo={G.chairSeat} color="#f4f1ea" at={[0, 0.46, 0]} line={1.08} />
      <Part geo={G.chairBack} color="#f4f1ea" at={[0, 0.72, -0.21]} line={1.06} />
      {[[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.19], [0.2, 0.19]].map(([x, z], k) => (
        <Part key={k} geo={G.chairLeg} color="#d9d4c4" at={[x, 0.23, z]} line={0} />
      ))}
    </group>
  );
}

// ---- Proyectiles y mesas volcadas ----
export function MariscoLayer() {
  const groups = useRef<(THREE.Group | null)[]>([]);
  const kinds = useRef<(THREE.Group | null)[][]>([]);
  const lastHit = useRef(-9);
  const wrecks = useRef<THREE.Group>(null);
  const shown = useRef(0);
  const { playPlayerDamage } = useAudio();
  const level = useArcadeGame((s) => s.level);
  // Al cambiar de nivel no quedan mesas de otra partida
  useMemo(() => {
    MESAS_VOLCADAS.length = 0;
    MARISCOS.forEach((m) => (m.on = false));
  }, [level]);
  const wreckRefs = useRef<(THREE.Group | null)[]>([]);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const st = useArcadeGame.getState();
    MARISCOS.forEach((m, i) => {
      const g = groups.current[i];
      if (!m.on) {
        if (g) g.visible = false;
        return;
      }
      const px = m.x;
      const pz = m.z;
      m.t += dt;
      m.x += m.dx * SPEED * dt;
      m.z += m.dz * SPEED * dt;
      m.spin += dt * 14;
      // Distancia del jugador al tramo recorrido en este fotograma
      const sx = m.x - px;
      const sz = m.z - pz;
      const L2 = sx * sx + sz * sz || 1;
      const k = Math.max(0, Math.min(1, ((playerWorldPosition.x - px) * sx + (playerWorldPosition.z - pz) * sz) / L2));
      const dist = Math.hypot(playerWorldPosition.x - (px + sx * k), playerWorldPosition.z - (pz + sz * k));
      if (st.phase === "playing" && !playerDodge.active && dist < HIT && t - lastHit.current > 0.6) {
        lastHit.current = t;
        playPlayerDamage();
        vfx("hitEnemy", m.x, 1, m.z, m.dx, m.dz, 1.3);
        vfx("hitPlayer", playerWorldPosition.x, 1, playerWorldPosition.z);
        if (!st.consumeArmorCharge()) st.loseLife();
        m.on = false;
        if (g) g.visible = false;
        return;
      }
      if (m.t > 3.5 || m.z < playerWorldPosition.z - 14) {
        m.on = false;
        if (g) g.visible = false;
        return;
      }
      if (g) {
        g.visible = true;
        // Sale de la mano (en alto) y baja enseguida a la altura del cuerpo
        g.position.set(m.x, 1.05 + Math.max(0, 0.7 - m.t * 2.5), m.z);
        g.rotation.set(m.spin, Math.atan2(m.dx, m.dz), 0);
        const ks = kinds.current[i];
        if (ks) {
          if (ks[0]) ks[0].visible = m.kind === 0;
          if (ks[1]) ks[1].visible = m.kind === 1;
        }
      }
    });
    // Mesas volcadas de los liberados derribados
    if (shown.current !== MESAS_VOLCADAS.length || wrecks.current) {
      shown.current = MESAS_VOLCADAS.length;
      wreckRefs.current.forEach((g, i) => {
        if (!g) return;
        const wk = MESAS_VOLCADAS[i];
        g.visible = !!wk;
        if (wk) {
          g.position.set(wk.x, 0, wk.z);
          g.rotation.y = wk.rot;
        }
      });
    }
  });
  return (
    <>
      {MARISCOS.map((_, i) => (
        <group key={i}>
          <group ref={(el) => (groups.current[i] = el)} visible={false}>
            <group ref={(el) => ((kinds.current[i] ??= [])[0] = el)} scale={2.3}>
              <Gamba />
            </group>
            <group ref={(el) => ((kinds.current[i] ??= [])[1] = el)} visible={false} scale={2.1}>
              <Pinza />
            </group>
          </group>
        </group>
      ))}
      <group ref={wrecks}>
        {Array.from({ length: 10 }, (_, i) => (
          <group key={i} ref={(el) => (wreckRefs.current[i] = el)} visible={false} scale={1.7}>
            <Mesa volcada />
            <group position={[0.3, 0, -0.9]} rotation={[Math.PI / 2, 0, 0.8]}>
              <Silla />
            </group>
            {[0, 1, 2, 3, 4].map((k) => (
              <group key={k} position={[Math.cos(k * 1.7) * 0.9, 0.05, 0.4 + Math.sin(k * 1.7) * 0.7]} rotation={[0, k, Math.PI / 2]} scale={0.5}>
                <Gamba />
              </group>
            ))}
          </group>
        ))}
      </group>
    </>
  );
}

// ---- El liberado ----
export function LiberadoEnemy({ id, face, health }: { id: string; face: THREE.Texture; health?: number }) {
  const v = id.charCodeAt(id.length - 1) % 4;
  const rig = useMemo(() => newRig(), []);
  const held = useRef<THREE.Group>(null);
  const p = useMemo<Person>(
    () => ({
      kind: "vendor", x: 0, z: 0, baseX: 0, dir: 1, speed: 0, jacket: "#d8342a", skin: ["#f1c7a3", "#e0a77a", "#c68b5e", "#d9a07a"][v], trousers: "#2d3e5c",
      hat: false, hair: ["#f1c7a3", "#e0a77a", "#c68b5e", "#d9a07a"][v], umbrella: "#fff", phase: v * 1.3, state: "pause", t: 99, cheered: false, blend: 0,
    }),
    [v],
  );
  useFrame((s) => {
    const e = useArcadeGame.getState().enemies.find((q) => q.id === id);
    if (!e || !rig.root) return;
    const now = s.clock.getElapsedTime();
    poseRig(rig, p, now);
    // Sentado: muslos en horizontal y rodillas dobladas
    rig.root.position.y = -0.4;
    rig.thighL!.rotation.x = rig.thighR!.rotation.x = -1.5;
    rig.shinL!.rotation.x = rig.shinR!.rotation.x = 1.45;
    rig.torso!.rotation.x = -0.08;
    const wind = e.shootTimer < 0.6 ? 1 - e.shootTimer / 0.6 : 0;
    const since = e.lastShotTime !== undefined ? now - e.lastShotTime : 9;
    const thrown = since < 0.3 ? 1 - since / 0.3 : 0;
    if (wind > 0 || thrown > 0) {
      // Coge marisco de la bandeja y lo lanza por encima del hombro
      rig.armR!.rotation.x = THREE.MathUtils.lerp(-0.9, -2.9, wind) + thrown * 2.5;
      rig.foreR!.rotation.x = THREE.MathUtils.lerp(-0.8, -1.1, wind) + thrown;
      rig.torso!.rotation.y = 0.3 * wind - 0.35 * thrown;
      rig.torso!.rotation.x = -0.15 * wind;
    } else {
      // Pelando gambas tranquilamente y bebiendo de vez en cuando
      const k = Math.sin(now * 2.2 + v);
      rig.armR!.rotation.x = -1.0 + k * 0.15;
      rig.foreR!.rotation.x = -0.9 - k * 0.2;
      rig.armL!.rotation.x = -0.9 - Math.max(0, Math.sin(now * 0.7 + v)) * 0.9;
      rig.foreL!.rotation.x = -1.1 - Math.max(0, Math.sin(now * 0.7 + v)) * 0.6;
      rig.head!.rotation.x = 0.15 + k * 0.05;
    }
    if (held.current) held.current.visible = wind > 0.05;
    // La cabeza del muñeco se oculta: lleva el cabezón con la caricatura
    rig.head!.visible = false;
  });
  return (
    <group scale={1.7}>
      {/* La silla detrás y la mesa delante */}
      <group position={[0, 0, -0.08]}>
        <Silla />
      </group>
      <group position={[0, 0, 0.62]}>
        <Mesa />
      </group>
      <PersonFigure
        p={p}
        rig={rig}
        extra={{
          torso: (
            <>
              {/* Barriga de buen comer y servilleta al cuello */}
              <Part geo={G.belly} color="#f4f1ea" at={[0, 0.2, 0.08]} scale={[1, 0.9, 0.85]} line={1.06} />
              <Part geo={G.napkin} color="#ffffff" at={[0, 0.42, 0.24]} scale={[1, 1, 0.3]} line={1.08} />
              {/* Cabezón con la caricatura (mira al jugador) */}
              <group position={[0, 0.98, 0.02]} rotation={[0, Math.PI, 0]}>
                <PhotoHead texture={face} radius={0.34} position={[0, 0, 0]} health={health} crop={FACE_CROP} />
              </group>
              {/* Chaleco rojo del sindicato con el logo */}
              <group position={[0, 0.48, 0.205]}>
                <Text font={scoreFont} fontSize={0.06} color="#ffffff" anchorX="center" anchorY="middle" outlineWidth={0.005} outlineColor="#6a0f0a">
                  CC.OO.H.
                </Text>
              </group>
              <group position={[0, 0.36, -0.21]} rotation={[0, Math.PI, 0]}>
                <Text font={scoreFont} fontSize={0.07} color="#ffffff" anchorX="center" anchorY="middle" outlineWidth={0.005} outlineColor="#6a0f0a">
                  LIBERADO
                </Text>
              </group>
            </>
          ),
          handR: (
            <group ref={held} visible={false} scale={0.7}>
              <Gamba />
            </group>
          ),
        }}
      />
    </group>
  );
}
