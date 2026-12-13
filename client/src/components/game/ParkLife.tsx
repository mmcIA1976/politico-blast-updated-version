import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Billboard } from "@react-three/drei";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { G, JACKETS, Part, SKINS, m } from "./CityLife";
import { cityTheme, lakeZone, type CityTheme } from "./cityThemes";

// Vida y ambiente en los parques: paseantes, corredores, ciclistas y perros; puestos de
// helados, globos y títeres; barcas en el estanque; hojas que caen, mariposas y sombras de nubes.
const P = {
  wheel: new THREE.TorusGeometry(0.34, 0.05, 6, 16),
  bar: new THREE.CylinderGeometry(0.035, 0.035, 1, 6),
  box: new THREE.BoxGeometry(1, 1, 1),
  ball: new THREE.SphereGeometry(1, 12, 10),
  cone: new THREE.ConeGeometry(1, 1, 12),
  hull: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  leaf: new THREE.PlaneGeometry(0.22, 0.14),
  wing: new THREE.CircleGeometry(0.14, 8),
};

type Kind = "walker" | "jogger" | "cyclist" | "dog";
type Agent = { kind: Kind; x: number; z: number; dir: 1 | -1; speed: number; color: string; skin: string; phase: number; umbrella?: string };
const UMB = new THREE.SphereGeometry(0.75, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.4);

function Legs({ refs, i, color, y = 0.62 }: { refs: React.MutableRefObject<(THREE.Group | null)[][]>; i: number; color: string; y?: number }) {
  return (
    <>
      {[-0.11, 0.11].map((x, k) => (
        <group key={k} position={[x, y, 0]} ref={(el) => ((refs.current[i] ??= [])[k + 1] = el)}>
          <Part geo={G.leg} color={color} at={[0, 0, 0]} />
        </group>
      ))}
    </>
  );
}

function Figure({ a, refs, i }: { a: Agent; refs: React.MutableRefObject<(THREE.Group | null)[][]>; i: number }) {
  if (a.kind === "cyclist") {
    return (
      <group>
        {[-0.55, 0.55].map((z) => (
          <group key={z} position={[0, 0.36, z]} rotation={[0, Math.PI / 2, 0]}>
            <Part geo={P.wheel} color="#1d1b22" at={[0, 0, 0]} line={1.1} />
          </group>
        ))}
        <Part geo={P.bar} color={a.color} at={[0, 0.62, 0]} rot={[Math.PI / 2, 0, 0]} scale={[1, 1.1, 1]} line={1.3} />
        <Part geo={P.bar} color="#3a3a48" at={[0, 0.85, 0.5]} scale={[1, 0.6, 1]} line={1.3} />
        <Part geo={P.bar} color="#3a3a48" at={[0, 1.15, 0.5]} rot={[0, 0, Math.PI / 2]} scale={[1, 0.6, 1]} line={1.3} />
        <Part geo={G.body} color={a.color} at={[0, 1.25, -0.05]} rot={[0.5, 0, 0]} scale={0.9} />
        <Part geo={G.head} color={a.skin} at={[0, 1.75, 0.2]} />
        <Part geo={G.head} color="#ffd400" at={[0, 1.83, 0.18]} scale={[1.08, 0.6, 1.15]} />
      </group>
    );
  }
  if (a.kind === "dog") {
    return (
      <group>
        <Part geo={P.ball} color={a.color} at={[0, 0.45, 0]} scale={[0.22, 0.2, 0.42]} />
        <Part geo={P.ball} color={a.color} at={[0, 0.65, 0.42]} scale={[0.17, 0.16, 0.2]} />
        <Part geo={P.ball} color="#1d1b22" at={[0, 0.66, 0.6]} scale={0.05} line={0} />
        <Part geo={P.ball} color={a.color} at={[0.1, 0.78, 0.38]} scale={[0.05, 0.1, 0.05]} />
        <Part geo={P.ball} color={a.color} at={[-0.1, 0.78, 0.38]} scale={[0.05, 0.1, 0.05]} />
        <group ref={(el) => ((refs.current[i] ??= [])[3] = el)} position={[0, 0.55, -0.42]}>
          <Part geo={P.bar} color={a.color} at={[0, 0.12, -0.05]} rot={[-0.6, 0, 0]} scale={[1.2, 0.3, 1.2]} />
        </group>
        {[-0.28, 0.28].map((z, k) => (
          <group key={z} position={[0, 0.3, z]} ref={(el) => ((refs.current[i] ??= [])[k + 1] = el)}>
            <Part geo={P.bar} color={a.color} at={[0.1, -0.12, 0]} scale={[1.3, 0.28, 1.3]} />
            <Part geo={P.bar} color={a.color} at={[-0.1, -0.12, 0]} scale={[1.3, 0.28, 1.3]} />
          </group>
        ))}
      </group>
    );
  }
  const jog = a.kind === "jogger";
  return (
    <group>
      <Legs refs={refs} i={i} color={jog ? a.skin : "#3a3a48"} />
      {jog && [-0.11, 0.11].map((x) => <Part key={x} geo={P.box} color="#1d1b22" at={[x, 0.55, 0]} scale={[0.2, 0.22, 0.2]} line={0} />)}
      <Part geo={G.body} color={a.color} at={[0, 1.0, 0]} rot={[jog ? 0.2 : 0, 0, 0]} />
      <Part geo={G.head} color={a.skin} at={[0, 1.55, jog ? 0.08 : 0.02]} />
      <Part geo={G.head} color={jog ? "#ffffff" : ["#3a2e28", "#8a6a3a", "#c9c2b0"][Math.floor(a.phase) % 3]} at={[0, 1.62, jog ? 0.06 : -0.02]} scale={[1.02, 0.65, 1.02]} />
      {a.umbrella && !jog && (
        <group position={[0.15, 0, 0.05]}>
          <Part geo={P.bar} color="#2a2a30" at={[0, 1.55, 0]} scale={[1, 1.3, 1]} line={0} />
          <Part geo={UMB} color={a.umbrella} at={[0, 2.05, 0]} line={1.06} />
        </group>
      )}
    </group>
  );
}

function Stalls({ positions }: { positions: { kind: string; x: number; z: number }[] }) {
  const balloons = useRef<THREE.Group[]>([]);
  const puppets = useRef<THREE.Group[]>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    balloons.current.forEach((g, i) => g && (g.position.y = 3.1 + Math.sin(t * 1.7 + i) * 0.12));
    puppets.current.forEach((g, i) => g && (g.position.y = 1.75 + Math.abs(Math.sin(t * 4 + i * 1.5)) * 0.25));
  });
  let bi = 0;
  let pi = 0;
  return (
    <>
      {positions.map((p, k) => (
        <group key={k} position={[p.x, 0, p.z]} rotation={[0, p.x > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
          {p.kind === "icecream" && (
            <>
              <Part geo={P.box} color="#ffffff" at={[0, 0.6, 0]} scale={[1.5, 0.8, 0.8]} line={1.06} />
              <Part geo={P.box} color="#ff7ad9" at={[0, 0.6, 0.41]} scale={[1.5, 0.2, 0.02]} line={0} />
              {[-0.55, 0.55].map((x) => <group key={x} position={[x, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}><Part geo={P.wheel} color="#1d1b22" at={[0, 0, 0]} scale={0.6} line={1.1} /></group>)}
              <Part geo={P.bar} color="#888" at={[0, 1.6, 0]} scale={[1, 2, 1]} line={0} />
              <Part geo={P.cone} color="#ff4d6d" at={[0, 2.7, 0]} scale={[1.3, 0.5, 1.3]} line={1.05} />
              <Part geo={P.cone} color="#ffffff" at={[0, 2.72, 0]} scale={[0.7, 0.48, 0.7]} line={0} />
              <Part geo={P.ball} color="#ffe9a8" at={[0.4, 1.15, 0.2]} scale={0.14} />
              <Part geo={P.cone} color="#d9a86c" at={[0.4, 1.0, 0.2]} rot={[Math.PI, 0, 0]} scale={[0.12, 0.25, 0.12]} line={0} />
            </>
          )}
          {p.kind === "horchata" && (
            <>
              {/* Carrito de horchata y fartons con sombrilla */}
              <Part geo={P.box} color="#f4f1e6" at={[0, 0.6, 0]} scale={[1.6, 0.9, 0.85]} line={1.06} />
              <Part geo={P.box} color="#ff8a1a" at={[0, 0.6, 0.44]} scale={[1.6, 0.22, 0.02]} line={0} />
              {[-0.55, 0.55].map((x) => <group key={x} position={[x, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}><Part geo={P.wheel} color="#1d1b22" at={[0, 0, 0]} scale={0.6} line={1.1} /></group>)}
              {[-0.45, -0.15, 0.15, 0.45].map((x) => (
                <Part key={x} geo={P.bar} color="#fff6dc" at={[x, 1.2, 0.15]} scale={[2.2, 0.28, 2.2]} line={1.15} />
              ))}
              <Part geo={P.bar} color="#e8dcc4" at={[-0.6, 1.25, -0.15]} scale={[0.6, 0.2, 4]} rot={[0, 0, Math.PI / 2]} line={1.1} />
              <Part geo={P.bar} color="#888" at={[0, 1.8, -0.2]} scale={[1, 2.2, 1]} line={0} />
              <Part geo={P.cone} color="#2d5c9e" at={[0, 3.0, -0.2]} scale={[1.4, 0.5, 1.4]} line={1.05} />
              <Part geo={P.cone} color="#ffffff" at={[0, 3.02, -0.2]} scale={[0.7, 0.48, 0.7]} line={0} />
            </>
          )}
          {p.kind === "paella" && (
            <>
              {/* Paellero con una paella enorme sobre el fuego */}
              <Part geo={P.box} color="#3a3a48" at={[0, 0.35, 0]} scale={[1.6, 0.7, 1.6]} line={1.05} />
              <Part geo={P.bar} color="#3a3a48" at={[0, 0.78, 0]} scale={[14, 0.15, 14]} line={1.03} />
              <Part geo={P.bar} color="#f2b630" at={[0, 0.84, 0]} scale={[13, 0.06, 13]} line={0} />
              {[0, 1, 2, 3, 4, 5].map((k) => (
                <Part key={k} geo={P.box} color={k % 2 ? "#e8392f" : "#3cb371"} at={[Math.cos(k) * 0.4, 0.89, Math.sin(k) * 0.4]} scale={[0.25, 0.05, 0.08]} line={0} />
              ))}
              <Part geo={G.body} color="#f4f1e6" at={[0, 1.0, -1.0]} />
              <Part geo={G.head} color="#e0a77a" at={[0, 1.55, -1.0]} />
              <Part geo={P.bar} color="#ffffff" at={[0, 1.85, -1.0]} scale={[5, 0.35, 5]} line={1.08} />
            </>
          )}
          {p.kind === "pintxos" && (
            <>
              {/* Barra de pintxos con su toldo */}
              <Part geo={P.box} color="#6b4430" at={[0, 0.55, 0]} scale={[2.2, 1.1, 0.8]} line={1.05} />
              <Part geo={P.box} color="#f2efe0" at={[0, 1.13, 0]} scale={[2.3, 0.06, 0.9]} line={1.05} />
              {[-0.8, -0.45, -0.1, 0.25, 0.6, 0.9].map((x, j) => (
                <group key={x} position={[x, 1.22, 0.15]}>
                  <Part geo={P.box} color="#e8c48a" at={[0, 0, 0]} scale={[0.22, 0.08, 0.14]} line={0} />
                  <Part geo={P.ball} color={["#e8392f", "#3cb371", "#ffd34d", "#f2efe0", "#8a4a2a", "#ff8a1a"][j]} at={[0, 0.08, 0]} scale={[0.09, 0.06, 0.06]} line={0} />
                  <Part geo={P.bar} color="#c8955a" at={[0, 0.16, 0]} scale={[0.4, 0.2, 0.4]} line={0} />
                </group>
              ))}
              <Part geo={P.box} color="#2f7a55" at={[0, 2.5, 0]} scale={[2.6, 0.15, 1.3]} line={1.05} />
              {[-1.1, 1.1].map((x) => <Part key={x} geo={P.bar} color="#3a3a48" at={[x, 1.8, -0.3]} scale={[1, 1.5, 1]} line={0} />)}
              <Part geo={G.body} color="#ffffff" at={[0, 1.0, -0.8]} />
              <Part geo={G.head} color="#e0a77a" at={[0, 1.55, -0.8]} />
              <Part geo={G.head} color="#e8392f" at={[0, 1.64, -0.8]} scale={[1.1, 0.4, 1.1]} />
            </>
          )}
          {p.kind === "txikiteo" && (
            <>
              {/* Txikiteo: cuadrilla de pie alrededor de toneles, con sus vasos de vino */}
              {[-0.9, 0.9].map((x, j) => (
                <group key={x} position={[x, 0, 0]}>
                  <Part geo={P.bar} color="#8a5a32" at={[0, 0.5, 0]} scale={[12, 1, 12]} line={1.05} />
                  <Part geo={P.bar} color="#3a3a48" at={[0, 0.3, 0]} scale={[12.5, 0.08, 12.5]} line={0} />
                  <Part geo={P.bar} color="#3a3a48" at={[0, 0.75, 0]} scale={[12.5, 0.08, 12.5]} line={0} />
                  <Part geo={P.bar} color="#7a1f2a" at={[0.1, 1.08, 0.05]} scale={[1.5, 0.15, 1.5]} line={0} />
                  {[0, 1].map((k) => {
                    const a = (k ? 2.6 : 0.6) + j;
                    return (
                      <group key={k} position={[Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65]} rotation={[0, -a + Math.PI / 2, 0]}>
                        <Part geo={G.leg} color="#2c2c38" at={[-0.1, 0.62, 0]} />
                        <Part geo={G.leg} color="#2c2c38" at={[0.1, 0.62, 0]} />
                        <Part geo={G.body} color={["#2d5c9e", "#c4362f", "#3a8a5a", "#ffffff"][(j * 2 + k) % 4]} at={[0, 1.02, 0]} />
                        <Part geo={G.head} color={SKINS[(j + k) % SKINS.length]} at={[0, 1.55, 0.02]} />
                        <Part geo={G.head} color="#1e1b22" at={[0, 1.66, 0]} scale={[1.1, 0.35, 1.1]} />
                      </group>
                    );
                  })}
                </group>
              ))}
            </>
          )}
          {p.kind === "balloons" && (
            <>
              <Part geo={G.body} color="#e8392f" at={[0, 1.0, 0]} />
              <Part geo={G.head} color="#e0a77a" at={[0, 1.55, 0]} />
              <Part geo={G.head} color="#3a3a48" at={[0, 1.65, 0]} scale={[1.05, 0.55, 1.05]} />
              <group ref={(el) => el && (balloons.current[bi++] = el)} position={[0.3, 3.1, 0]}>
                {["#e8392f", "#ffd400", "#2d5c9e", "#3cb371", "#ff7ad9", "#ffffff"].map((c, j) => (
                  <group key={j}>
                    <Part geo={P.ball} color={c} at={[Math.cos(j * 1.1) * 0.35, Math.sin(j * 2.3) * 0.25 + (j % 2) * 0.25, Math.sin(j * 1.1) * 0.35]} scale={[0.24, 0.3, 0.24]} />
                    <Part geo={P.bar} color="#ffffff" at={[Math.cos(j * 1.1) * 0.17, -0.9, Math.sin(j * 1.1) * 0.17]} scale={[0.3, 1.5, 0.3]} line={0} />
                  </group>
                ))}
              </group>
            </>
          )}
          {p.kind === "puppets" && (
            <>
              <Part geo={P.box} color="#c4362f" at={[0, 0.9, 0]} scale={[2.2, 1.8, 0.6]} line={1.05} />
              <Part geo={P.box} color="#ffd400" at={[0, 2.2, 0]} scale={[2.3, 0.8, 0.62]} line={1.05} />
              <Part geo={P.box} color="#2d5c9e" at={[0, 2.75, 0]} scale={[2.4, 0.3, 0.7]} line={1.05} />
              <Part geo={P.box} color="#1d1b22" at={[0, 2.2, 0.32]} scale={[1.6, 0.6, 0.02]} line={0} />
              {[-0.4, 0.4].map((x, j) => (
                <group key={j} ref={(el) => el && (puppets.current[pi++] = el)} position={[x, 1.75, 0.2]}>
                  <Part geo={P.ball} color={j ? "#3cb371" : "#ff7ad9"} at={[0, 0, 0]} scale={[0.18, 0.22, 0.14]} />
                  <Part geo={P.ball} color="#f1c7a5" at={[0, 0.3, 0]} scale={0.15} />
                </group>
              ))}
            </>
          )}
        </group>
      ))}
    </>
  );
}

export function ParkLife() {
  const level = useArcadeGame((s) => s.level);
  const theme = cityTheme(level);
  if (!theme?.park) return null;
  return <Park theme={theme} level={level} />;
}

function Park({ theme, level }: { theme: CityTheme; level: number }) {
  const life = !!theme.park?.life;
  const lake = lakeZone(level);

  const agents = useMemo<Agent[]>(() => {
    if (!life) return [];
    const kinds: Kind[] = ["walker", "jogger", "walker", "cyclist", "walker", "dog", "jogger", "walker", "cyclist", "walker"];
    return kinds.map((kind, i) => {
      const side = i % 2 ? 1 : -1;
      const x = kind === "cyclist" ? side * 10.2 : kind === "jogger" ? side * 11 : side * (11.8 + (i % 2) * 0.4);
      return {
        kind,
        x,
        z: i * 7,
        dir: (i % 3 === 0 ? -1 : 1) as 1 | -1,
        speed: kind === "cyclist" ? 5.5 : kind === "jogger" ? 3.2 : kind === "dog" ? 1.3 : 1.1 + (i % 3) * 0.2,
        color: kind === "dog" ? ["#c9a25b", "#3a2e28", "#f2efe0"][i % 3] : JACKETS[(i * 3) % JACKETS.length],
        skin: SKINS[i % SKINS.length],
        phase: i * 1.7,
        umbrella: theme.txirimiri ? ["#2d5c9e", "#e8392f", "#1e1b22", "#3cb371", "#ffd34d"][i % 5] : undefined,
      };
    });
  }, [life]);
  const holders = useRef<(THREE.Group | null)[]>([]);
  const parts = useRef<(THREE.Group | null)[][]>([]);

  // Puestos fijos en el césped del lado derecho (el izquierdo tiene el estanque)
  const stallKinds = theme.park?.turia ? ["horchata", "paella", "balloons"] : theme.park?.ria ? ["pintxos", "txikiteo", "balloons"] : ["icecream", "balloons", "puppets"];
  const stallBase = useMemo(() => (life ? stallKinds.map((kind, i) => ({ kind, x: 15.2, z: 12 + i * 22 })) : []), [life]); // eslint-disable-line react-hooks/exhaustive-deps
  const stallState = useRef(stallBase.map((s) => ({ ...s })));
  const stallRefs = useRef<(THREE.Group | null)[]>([]);

  // Barcas de remo en el estanque
  const boats = useMemo(() => (lake ? [0, 1, 2].map((i) => ({ r: 3 + i * 2.2, speed: 0.25 + i * 0.08, phase: i * 2.1, color: ["#e8392f", "#2d5c9e", "#3cb371"][i] })) : []), [lake]);
  const boatRefs = useRef<(THREE.Group | null)[]>([]);
  const oarRefs = useRef<(THREE.Group | null)[]>([]);

  // Hojas que caen y mariposas
  // (en Fallas, confeti de colores por todo el paseo en vez de hojas)
  const fallas = !!theme.fallas;
  const leaves = useMemo(
    () =>
      Array.from({ length: fallas ? 90 : 50 }, (_, i) => ({
        x: fallas ? (Math.random() - 0.5) * 34 : (i % 2 ? 1 : -1) * (12 + Math.random() * 4),
        y: Math.random() * 5,
        z: Math.random() * 60 - 10,
        s: Math.random() * 6,
        c: fallas ? ["#e8392f", "#ffd34d", "#2d5c9e", "#3cb371", "#ff7ad9", "#ffffff", "#ff8a1a"][i % 7] : ["#e8a23d", "#d9644a", "#ffd34d", "#c8603a"][i % 4],
      })),
    [fallas],
  );
  const leafRefs = useRef<(THREE.Mesh | null)[]>([]);
  const flies = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (15 + Math.random() * 6), z: i * 8, c: ["#ffd400", "#ff7ad9", "#5fe0ff", "#ffffff"][i % 4], p: i })), []);
  const flyRefs = useRef<(THREE.Group | null)[]>([]);
  const wingRefs = useRef<(THREE.Mesh | null)[]>([]);

  // Sombras de nubes que cruzan el parque
  const shadowTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    for (let i = 0; i < 6; i++) {
      const x = 30 + Math.random() * 68, y = 30 + Math.random() * 68, r = 22 + Math.random() * 18;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, "rgba(0,0,0,0.5)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
    return new THREE.CanvasTexture(c);
  }, []);
  const clouds = useMemo(() => [0, 1, 2].map((i) => ({ x: -30 + i * 25, z: i * 25 })), []);
  const cloudRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const pz = playerWorldPosition.z;
    const wrap = (z: number, span = 70) => (z < pz - 16 ? z + span : z > pz + 54 ? z - span : z);

    agents.forEach((a, i) => {
      a.z = wrap(a.z + a.dir * a.speed * dt);
      const g = holders.current[i];
      if (g) g.position.set(a.x, 0, a.z);
      const p = parts.current[i];
      if (!p) return;
      const sw = Math.sin(t * a.speed * (a.kind === "dog" ? 9 : 5) + a.phase) * (a.kind === "jogger" ? 0.8 : 0.5);
      if (p[1]) p[1].rotation.x = sw;
      if (p[2]) p[2].rotation.x = -sw;
      if (p[3]) p[3].rotation.y = Math.sin(t * 14) * 0.6; // cola del perro
    });

    stallState.current.forEach((s, i) => {
      s.z = wrap(s.z, 66);
      // Lejos de la glorieta del monumento
      const g = stallRefs.current[i];
      if (g) g.position.z = s.z - stallBase[i].z;
    });

    if (lake) {
      boats.forEach((b, i) => {
        const a = t * b.speed + b.phase;
        const g = boatRefs.current[i];
        if (g) {
          g.position.set(lake.side * (25 + Math.cos(a) * b.r * 0.8), 0.05, lake.z + Math.sin(a) * b.r * 1.4);
          g.rotation.y = -a + (lake.side > 0 ? Math.PI : 0);
          g.rotation.z = Math.sin(t * 2 + i) * 0.04;
        }
        const o = oarRefs.current[i];
        if (o) o.rotation.x = Math.sin(t * 3 + i) * 0.6;
      });
    }

    leaves.forEach((l, i) => {
      l.y -= dt * 0.8;
      l.z = wrap(l.z);
      if (l.y < 0) {
        l.y = 4.5 + Math.random();
        l.z = pz + Math.random() * 60 - 10;
      }
      const mesh = leafRefs.current[i];
      if (mesh) {
        mesh.position.set(l.x + Math.sin(t * 1.5 + l.s) * 0.6, l.y, l.z);
        mesh.rotation.set(t * 2 + l.s, t * 1.3 + l.s, t + l.s);
      }
    });

    flies.forEach((f, i) => {
      f.z = wrap(f.z);
      const g = flyRefs.current[i];
      if (g) g.position.set(f.x + Math.sin(t * 0.9 + f.p) * 2, 0.8 + Math.sin(t * 2.3 + f.p) * 0.4, f.z + Math.cos(t * 0.7 + f.p) * 2);
      const w1 = wingRefs.current[i * 2];
      const w2 = wingRefs.current[i * 2 + 1];
      const flap = Math.sin(t * 22 + f.p) * 0.9;
      if (w1) w1.rotation.y = flap;
      if (w2) w2.rotation.y = -flap;
    });

    clouds.forEach((c, i) => {
      c.x += dt * 1.2;
      if (c.x > 40) c.x = -40;
      c.z = wrap(c.z, 75);
      const mesh = cloudRefs.current[i];
      if (mesh) mesh.position.set(c.x, 0.08, c.z);
    });
  });

  return (
    <>
      {agents.map((a, i) => (
        <group key={i} ref={(el) => (holders.current[i] = el)}>
          <group rotation={[0, a.dir > 0 ? 0 : Math.PI, 0]}>
            <Figure a={a} refs={parts} i={i} />
          </group>
        </group>
      ))}
      {stallBase.map((s, i) => (
        <group key={i} ref={(el) => (stallRefs.current[i] = el)}>
          <Stalls positions={[s]} />
        </group>
      ))}
      {boats.map((b, i) => (
        <group key={i} ref={(el) => (boatRefs.current[i] = el)}>
          <Part geo={P.hull} color={b.color} at={[0, 0.35, 0]} rot={[Math.PI, 0, 0]} scale={[0.75, 0.4, 1.6]} line={1.08} />
          <Part geo={P.box} color="#f2efe0" at={[0, 0.36, 0]} scale={[1.2, 0.06, 2.6]} line={0} />
          <Part geo={G.body} color={JACKETS[(i + 2) % JACKETS.length]} at={[0, 0.75, 0]} scale={0.8} />
          <Part geo={G.head} color={SKINS[i]} at={[0, 1.2, 0]} scale={0.9} />
          <group ref={(el) => (oarRefs.current[i] = el)} position={[0, 0.6, 0]}>
            <Part geo={P.bar} color="#8f6538" at={[0, 0, 0]} rot={[0, 0, Math.PI / 2]} scale={[1, 2.6, 1]} line={1.2} />
          </group>
        </group>
      ))}
      {leaves.map((l, i) => (
        <mesh key={i} ref={(el) => (leafRefs.current[i] = el)} geometry={P.leaf} material={m(l.c)} scale={fallas ? 0.7 : 1} />
      ))}
      {fallas && <Mascleta />}
      {theme.park?.ria && <RiaLife side={theme.park.ria} />}
      {theme.txirimiri && <Txirimiri />}
      {flies.map((f, i) => (
        <group key={i} ref={(el) => (flyRefs.current[i] = el)}>
          <mesh ref={(el) => (wingRefs.current[i * 2] = el)} geometry={P.wing} material={m(f.c)} position={[0.12, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} />
          <mesh ref={(el) => (wingRefs.current[i * 2 + 1] = el)} geometry={P.wing} material={m(f.c)} position={[-0.12, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} />
        </group>
      ))}
      {clouds.map((c, i) => (
        <mesh key={i} ref={(el) => (cloudRefs.current[i] = el)} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[34, 26]} />
          <meshBasicMaterial map={shadowTex} transparent depthWrite={false} color="#1a2030" opacity={0.32} />
        </mesh>
      ))}
    </>
  );
}

// ---------- Mascletà: estallidos con fogonazo y humo en el cielo, por delante del jugador ----------
const FLASH = new THREE.MeshBasicMaterial({ color: "#fff3b0", toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide });
const FLASH2 = new THREE.MeshBasicMaterial({ color: "#ff8a1a", toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide });
const SMOKE = Array.from({ length: 6 }, () => new THREE.MeshBasicMaterial({ color: "#e4e0e8", transparent: true, depthWrite: false }));
const STAR = (() => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = i % 2 ? 0.45 : 1;
    if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(sh);
})();
const PUFFS: [number, number, number, number][] = [[0, 0, 0, 1], [0.7, 0.3, 0.2, 0.75], [-0.6, 0.4, -0.3, 0.7], [0.1, 0.8, 0.4, 0.6]];
function Mascleta() {
  const N = 6;
  const shots = useRef(Array.from({ length: N }, () => ({ on: false, x: 0, y: 0, z: 0, t: 0 })));
  const timer = useRef(1);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const flashes = useRef<(THREE.Mesh | null)[]>([]);
  const smokes = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    timer.current -= dt;
    if (timer.current <= 0) {
      // Ráfaga de 2 o 3 petardos seguidos
      timer.current = 1.4 + Math.random() * 2.2;
      const n = 2 + Math.floor(Math.random() * 2);
      for (let k = 0; k < n; k++) {
        const s = shots.current.find((q) => !q.on);
        if (!s) break;
        Object.assign(s, { on: true, x: (Math.random() - 0.5) * 34, y: 6.5 + Math.random() * 3.5, z: playerWorldPosition.z + 10 + Math.random() * 18, t: -k * 0.18 });
      }
    }
    shots.current.forEach((s, i) => {
      const g = groups.current[i];
      if (!g) return;
      if (s.on) s.t += dt;
      const live = s.on && s.t >= 0;
      g.visible = live;
      if (s.t > 2.6) s.on = false;
      if (!live) return;
      g.position.set(s.x, s.y + s.t * 0.6, s.z);
      const f = flashes.current[i];
      if (f) {
        f.visible = s.t < 0.22;
        f.scale.setScalar(0.8 + s.t * 10);
        f.rotation.z = s.t * 3;
      }
      const sm = smokes.current[i];
      if (sm) {
        sm.scale.setScalar(0.8 + s.t * 1.3);
        SMOKE[i].opacity = Math.max(0, 0.75 * (1 - s.t / 2.6));
      }
    });
  });
  return (
    <>
      {shots.current.map((_, i) => (
        <group key={i} ref={(el) => (groups.current[i] = el)} visible={false}>
          <group ref={(el) => (smokes.current[i] = el as unknown as THREE.Mesh)}>
            {PUFFS.map(([x, y, z, r], k) => (
              <mesh key={k} geometry={P.ball} material={SMOKE[i]} position={[x, y, z]} scale={r} />
            ))}
          </group>
          <Billboard>
            <group ref={(el) => (flashes.current[i] = el as unknown as THREE.Mesh)}>
              <mesh geometry={STAR} material={FLASH2} scale={1.25} position={[0, 0, -0.01]} />
              <mesh geometry={STAR} material={FLASH} />
            </group>
          </Billboard>
        </group>
      ))}
    </>
  );
}

// ---------- Bilbao: gabarras y traineras por la ría, y gaviotas ----------
function RiaLife({ side }: { side: -1 | 1 }) {
  const boats = useMemo(
    () => [
      { kind: "gabarra", x: side * 30, z: 10, dir: 1, speed: 2.2 },
      { kind: "trainera", x: side * 22, z: 40, dir: -1, speed: 4.5 },
      { kind: "gabarra", x: side * 40, z: 60, dir: -1, speed: 1.8 },
    ],
    [side],
  );
  const refs = useRef<(THREE.Group | null)[]>([]);
  const oars = useRef<(THREE.Group | null)[]>([]);
  const gulls = useMemo(() => [0, 1, 2, 3].map((i) => ({ cx: side * (8 + i * 4), cz: 8 + i * 10, r: 5 + i, y: 9 + (i % 3), sp: 0.4 + i * 0.07, ph: i * 1.9 })), [side]);
  const gullRefs = useRef<(THREE.Group | null)[]>([]);
  const wingRefs = useRef<(THREE.Mesh | null)[][]>([]);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const pz = playerWorldPosition.z;
    boats.forEach((b, i) => {
      b.z += b.dir * b.speed * dt;
      if (b.z < pz - 25) b.z += 90;
      if (b.z > pz + 65) b.z -= 90;
      const g = refs.current[i];
      if (g) {
        g.position.set(b.x, -0.25 + Math.sin(t * 1.5 + i) * 0.05, b.z);
        g.rotation.set(0, b.dir > 0 ? 0 : Math.PI, Math.sin(t * 1.2 + i) * 0.03);
      }
    });
    oars.current.forEach((o, k) => o && (o.rotation.x = Math.sin(t * 6 + k * 0.1) * 0.5));
    gulls.forEach((g, i) => {
      const a = t * g.sp + g.ph;
      const gr = gullRefs.current[i];
      if (gr) {
        gr.position.set(g.cx + Math.cos(a) * g.r, g.y + Math.sin(a * 2) * 0.6, pz + g.cz + Math.sin(a) * g.r);
        gr.rotation.set(0, -a, Math.cos(a) * 0.3);
      }
      const flap = Math.sin(t * 9 + g.ph) > 0.2 ? Math.sin(t * 18 + g.ph) * 0.6 : 0.12;
      (wingRefs.current[i] || []).forEach((w, k) => w && (w.rotation.z = k ? -flap : flap));
    });
  });
  let oi = 0;
  return (
    <>
      {boats.map((b, i) => (
        <group key={i} ref={(el) => (refs.current[i] = el)}>
          {b.kind === "gabarra" ? (
            <>
              <Part geo={P.box} color="#c4362f" at={[0, 0.3, 0]} scale={[3.2, 0.8, 9]} line={1.03} />
              <Part geo={P.box} color="#1e1b22" at={[0, 0.72, 0]} scale={[3.25, 0.1, 9.05]} line={0} />
              <Part geo={P.box} color="#f2efe0" at={[0, 1.3, -2.6]} scale={[2.2, 1.2, 2.2]} line={1.05} />
              <Part geo={P.box} color="#2d5c9e" at={[0, 1.5, -1.48]} scale={[1.8, 0.4, 0.04]} line={0} />
              <Part geo={P.bar} color="#3a3a48" at={[0, 2.4, -2.6]} scale={[2, 1.2, 2]} line={0} />
            </>
          ) : (
            <>
              <Part geo={P.hull} color="#2d5c9e" at={[0, 0.3, 0]} rot={[Math.PI, 0, 0]} scale={[0.7, 0.35, 5.5]} line={1.05} />
              {Array.from({ length: 6 }, (_, k) => (
                <group key={k} position={[0, 0.3, -2.5 + k * 1.0]}>
                  <Part geo={G.body} color="#ffd34d" at={[0, 0.45, 0]} scale={0.7} />
                  <Part geo={G.head} color={SKINS[k % SKINS.length]} at={[0, 0.85, 0]} scale={0.75} />
                  <group ref={(el) => (oars.current[oi++] = el)} position={[0, 0.4, 0]}>
                    <Part geo={P.bar} color="#8f6538" at={[k % 2 ? 0.9 : -0.9, 0, 0]} rot={[0, 0, Math.PI / 2 + (k % 2 ? -0.25 : 0.25)]} scale={[1, 2.2, 1]} line={1.2} />
                  </group>
                </group>
              ))}
            </>
          )}
        </group>
      ))}
      {gulls.map((g, i) => (
        <group key={`g${i}`} ref={(el) => (gullRefs.current[i] = el)}>
          <group rotation={[0, Math.PI / 2, 0]}>
            <Part geo={P.ball} color="#ffffff" at={[0, 0, 0]} scale={[0.18, 0.16, 0.45]} />
            <Part geo={P.ball} color="#ffc23a" at={[0, -0.02, 0.47]} scale={[0.05, 0.04, 0.12]} line={0} />
            {[0, 1].map((k) => (
              <mesh key={k} ref={(el) => ((wingRefs.current[i] ??= [])[k] = el)} geometry={WING} material={m("#c9ccd6")} position={[k ? -0.12 : 0.12, 0.05, 0]} rotation={[0, k ? Math.PI : 0, 0]} />
            ))}
          </group>
        </group>
      ))}
    </>
  );
}
const WING = new THREE.BoxGeometry(0.9, 0.04, 0.26).translate(0.45, 0, 0);

// ---------- Txirimiri: lluvia fina que va y viene ----------
const DROPS = 600;
function Txirimiri() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#d8e6f2", transparent: true, opacity: 0.45, depthWrite: false }), []);
  const drops = useMemo(() => Array.from({ length: DROPS }, () => [Math.random() * 60 - 30, Math.random() * 16, Math.random() * 60 - 15]), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    // Ciclo de unos 30 s: llovizna unos 18 s y escampa el resto, con transición suave
    const cycle = (t % 30) / 30;
    const k = cycle < 0.55 ? Math.min(1, cycle / 0.08) : Math.max(0, 1 - (cycle - 0.55) / 0.08);
    mat.opacity = 0.45 * k;
    const r = mesh.current;
    if (!r) return;
    r.visible = k > 0.01;
    if (!r.visible) return;
    const cx = playerWorldPosition.x;
    const pz = playerWorldPosition.z;
    drops.forEach((d, i) => {
      d[1] -= dt * 13;
      if (d[1] < 0) {
        d[1] += 16;
        d[0] = Math.random() * 60 - 30;
        d[2] = Math.random() * 60 - 15;
      }
      dummy.position.set(cx + d[0], d[1], pz + d[2]);
      dummy.updateMatrix();
      r.setMatrixAt(i, dummy.matrix);
    });
    r.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined as any, undefined as any, DROPS]} material={mat} frustumCulled={false}>
      <boxGeometry args={[0.025, 0.5, 0.025]} />
    </instancedMesh>
  );
}
