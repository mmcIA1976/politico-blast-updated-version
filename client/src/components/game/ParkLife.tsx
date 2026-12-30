import { recycle } from "./reveal";
import { placeLane, solidSlots, stepBike, stepLane, type Bike as BikeStep } from "./push";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Billboard } from "@react-three/drei";
import { Gabarra, Trainera } from "./Boats";
import { BilbaoLife } from "./BilbaoLife";
import { playerWorldPosition } from "@/lib/stores/playerPositionRef";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { G, HAIR, JACKETS, Part, PersonFigure, SKINS, TROUSERS, m, newRig, poseRig, type Kind as PKind, type Person, type Rig } from "./CityLife";
import { levelStart } from "./rideConfig";
import { AT } from "./TuriaBridges";
import { Accordionist, BalloonSeller, Barquillero, IceCreamCart } from "./RetiroStalls";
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


// Bicicleta de paseo: ruedas con radios, cuadro, sillín y manillar
function Bike({ color, wheels }: { color: string; wheels: (el: THREE.Group | null, k: number) => void }) {
  return (
    <group>
      {[-0.55, 0.55].map((z, k) => (
        <group key={z} position={[0, 0.36, z]}>
          <group ref={(el) => wheels(el, k)}>
            <group rotation={[0, Math.PI / 2, 0]}>
              <Part geo={P.wheel} color="#1d1b22" at={[0, 0, 0]} line={1.1} />
              <Part geo={P.bar} color="#9a9aa6" at={[0, 0, 0]} scale={[0.4, 0.62, 0.4]} line={0} />
              <Part geo={P.bar} color="#9a9aa6" at={[0, 0, 0]} rot={[0, 0, Math.PI / 2]} scale={[0.4, 0.62, 0.4]} line={0} />
            </group>
          </group>
        </group>
      ))}
      <Part geo={P.bar} color={color} at={[0, 0.6, 0]} rot={[Math.PI / 2, 0, 0]} scale={[1, 1.05, 1]} line={1.3} />
      <Part geo={P.bar} color={color} at={[0, 0.5, -0.32]} rot={[0.5, 0, 0]} scale={[1, 0.5, 1]} line={1.3} />
      <Part geo={P.bar} color="#3a3a48" at={[0, 0.82, 0.5]} rot={[-0.25, 0, 0]} scale={[1, 0.62, 1]} line={1.3} />
      <Part geo={P.bar} color="#3a3a48" at={[0, 1.12, 0.56]} rot={[0, 0, Math.PI / 2]} scale={[1, 0.6, 1]} line={1.3} />
      <Part geo={P.box} color="#1d1b22" at={[0, 0.88, -0.24]} scale={[0.18, 0.06, 0.32]} line={1.1} />
    </group>
  );
}

// Perro con patas, cola y cabeza que baja a olisquear
function Dog({ color, refs, i }: { color: string; refs: React.MutableRefObject<(THREE.Group | null)[][]>; i: number }) {
  return (
    <group>
      <Part geo={P.ball} color={color} at={[0, 0.45, 0]} scale={[0.2, 0.19, 0.4]} />
      <group ref={(el) => ((refs.current[i] ??= [])[4] = el)} position={[0, 0.55, 0.32]}>
        <Part geo={P.ball} color={color} at={[0, 0.1, 0.1]} scale={[0.16, 0.15, 0.19]} />
        <Part geo={P.ball} color={color} at={[0, 0.06, 0.27]} scale={[0.08, 0.07, 0.1]} />
        <Part geo={P.ball} color="#1d1b22" at={[0, 0.08, 0.36]} scale={0.04} line={0} />
        <Part geo={P.ball} color={color} at={[0.1, 0.22, 0.05]} scale={[0.05, 0.1, 0.05]} />
        <Part geo={P.ball} color={color} at={[-0.1, 0.22, 0.05]} scale={[0.05, 0.1, 0.05]} />
        <Part geo={P.box} color="#c4362f" at={[0, -0.02, 0.02]} scale={[0.22, 0.05, 0.2]} line={0} />
      </group>
      <group ref={(el) => ((refs.current[i] ??= [])[3] = el)} position={[0, 0.55, -0.38]}>
        <Part geo={P.bar} color={color} at={[0, 0.12, -0.05]} rot={[-0.6, 0, 0]} scale={[1.1, 0.3, 1.1]} />
      </group>
      {[-0.26, 0.26].map((z, k) => (
        <group key={z} position={[0, 0.32, z]} ref={(el) => ((refs.current[i] ??= [])[k + 1] = el)}>
          <Part geo={P.bar} color={color} at={[0.1, -0.13, 0]} scale={[1.2, 0.3, 1.2]} />
          <Part geo={P.bar} color={color} at={[-0.1, -0.13, 0]} scale={[1.2, 0.3, 1.2]} />
        </group>
      ))}
    </group>
  );
}

function Stalls({ positions, retiro = false }: { positions: { kind: string; x: number; z: number }[]; retiro?: boolean }) {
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
          {p.kind === "icecream" && retiro && <IceCreamCart />}
          {p.kind === "barquillero" && <Barquillero />}
          {p.kind === "accordion" && <Accordionist />}
          {p.kind === "balloons" && retiro && <BalloonSeller />}
          {p.kind === "icecream" && !retiro && (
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
          {p.kind === "balloons" && !retiro && (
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

const DOG = { x: 0.55, z: 1.25 }; // el perro, respecto a su dueño
// Lo que ocupa cada puesto en el suelo: desplazamiento en x, ancho y largo
const STALL_BOX: Record<string, [number, number, number]> = {
  icecream: [0, 1, 1.7], barquillero: [0, 0.9, 0.9], balloons: [0, 0.8, 0.8], accordion: [0, 1.1, 1.1],
  horchata: [0, 1, 1.8], paella: [0.3, 2.2, 1.7], pintxos: [0.3, 1.5, 2.3],
};

function Park({ theme, level }: { theme: CityTheme; level: number }) {
  const life = !!theme.park?.life;
  const lake = lakeZone(level);

  // Paseantes articulados (como los de Santiago): gente que pasea y se para a mirar el móvil,
  // corredores, ciclistas y quien saca al perro. Todos echan a correr si hay tiros cerca.
  const agents = useMemo<(Person & { dog?: string })[]>(() => {
    if (!life) return [];
    const kinds: PKind[] = ["local", "jogger", "dogwalker", "cyclist", "local", "local", "jogger", "dogwalker", "cyclist", "local", "local", "jogger", "local", "cyclist", "dogwalker"];
    return kinds.map((kind, i) => {
      const side = i % 2 ? 1 : -1;
      const baseX = kind === "cyclist" ? side * 9.6 : kind === "jogger" ? side * 10.8 : side * (11.6 + (i % 3) * 0.3);
      const wet = !!theme.txirimiri && kind === "local";
      return {
        kind: wet ? "umbrella" : kind,
        x: baseX,
        baseX,
        z: i * 6,
        dir: (i % 3 === 0 ? -1 : 1) as 1 | -1,
        speed: kind === "cyclist" ? 5.5 : kind === "jogger" ? 3.4 : 1.05 + (i % 3) * 0.18,
        jacket: kind === "jogger" ? ["#ff4d6d", "#4fc3f7", "#ffd34d", "#7ed957"][i % 4] : JACKETS[(i * 3) % JACKETS.length],
        skin: SKINS[i % SKINS.length],
        trousers: kind === "jogger" ? "#26262e" : TROUSERS[i % TROUSERS.length],
        hat: kind === "jogger" ? i % 2 === 0 : kind === "cyclist",
        hair: HAIR[i % HAIR.length],
        umbrella: kind === "cyclist" ? "#ffd400" : ["#2d5c9e", "#e8392f", "#1e1b22", "#3cb371", "#ffffff"][i % 5],
        phase: i * 1.7,
        state: "walk" as const,
        t: 4 + (i % 5) * 1.7,
        cheered: false,
        blend: 1,
        dog: kind === "dogwalker" ? ["#c9a25b", "#3a2e28", "#f2efe0"][i % 3] : undefined,
      };
    });
  }, [life]); // eslint-disable-line react-hooks/exhaustive-deps
  const rigs = useMemo<Rig[]>(() => agents.map(() => newRig()), [agents]);
  const bikes = useMemo<BikeStep[]>(() => [], [agents]); // eslint-disable-line react-hooks/exhaustive-deps
  const turn = useRef<(THREE.Group | null)[]>([]);
  const wheelRefs = useRef<(THREE.Group | null)[][]>([]);
  const holders = useRef<(THREE.Group | null)[]>([]);
  const parts = useRef<(THREE.Group | null)[][]>([]);

  // Puestos fijos en el césped del lado derecho (el izquierdo tiene el estanque)
  const stallKinds = theme.park?.turia ? ["horchata", "paella", "balloons"] : theme.park?.ria ? ["pintxos", "balloons"] : theme.park?.retiro ? ["icecream", "barquillero", "balloons", "accordion"] : ["icecream", "balloons"];
  const stallBase = useMemo(() => (life ? stallKinds.map((kind, i) => ({ kind, x: 15.2, z: stallKinds.length > 3 ? 6 + i * 22 : 12 + i * 29 })) : []), [life]); // eslint-disable-line react-hooks/exhaustive-deps
  const landmarkMids = useMemo(
    () => (theme.landmarks ?? []).filter((l) => l.side === 1).map((l) => Math.floor((levelStart(level) + l.at) / 30) * 30 + 15),
    [theme, level],
  );
  const stallState = useRef(stallBase.map((s) => ({ ...s })));
  const stallRefs = useRef<(THREE.Group | null)[]>([]);
  const stallSolid = useMemo(() => solidSlots("puestos", stallBase.map((s) => [STALL_BOX[s.kind][1], STALL_BOX[s.kind][2]])), [stallBase]);
  useEffect(() => stallSolid.mount(), [stallSolid]);

  // Barcas de remo en el estanque
  const boats = useMemo(() => (lake ? [0, 1, 2].map((i) => ({ r: 0, speed: 0.11, phase: i * 2.1, color: ["#e8392f", "#2d5c9e", "#3cb371"][i] })) : []), [lake]);
  const boatRefs = useRef<(THREE.Group | null)[]>([]);
  const oarRefs = useRef<(THREE.Group | null)[][]>([]);
  const rowers = useMemo<Person[]>(
    () =>
      boats.map((b, i) => ({
        kind: "rower", x: 0, z: 0, baseX: 0, dir: 1, speed: 1, jacket: JACKETS[(i + 2) % JACKETS.length], skin: SKINS[(i + 1) % SKINS.length],
        trousers: TROUSERS[(i + 2) % TROUSERS.length], hat: false, hair: HAIR[(i + 1) % HAIR.length], umbrella: "#fff", phase: b.phase,
        state: "walk", t: 0, cheered: false, blend: 1,
      })),
    [boats],
  );
  const rowerRigs = useMemo(() => rowers.map(() => newRig()), [rowers]);

  // Hojas que caen y mariposas
  // (en Fallas, confeti de colores por todo el paseo en vez de hojas)
  const fallas = !!theme.fallas;
  const leaves = useMemo(
    () =>
      Array.from({ length: fallas ? 90 : 50 }, (_, i) => ({
        // (con ría a un lado, solo sobre el césped del otro: nada flotando sobre el agua)
        x: fallas ? (Math.random() - 0.5) * 34 : theme.park?.ria ? -theme.park.ria * (13.5 + Math.random() * 7) : (i % 2 ? 1 : -1) * (12 + Math.random() * 4),
        y: Math.random() * 5,
        z: Math.random() * 60 - 10,
        s: Math.random() * 6,
        c: fallas ? ["#e8392f", "#ffd34d", "#2d5c9e", "#3cb371", "#ff7ad9", "#ffffff", "#ff8a1a"][i % 7] : ["#e8a23d", "#d9644a", "#ffd34d", "#c8603a"][i % 4],
      })),
    [fallas, theme],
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
    const wrap = (z: number, span = 70) => (z < pz - 16 ? z + span : z > pz + 54 ? z - span : z); // hojas y mariposas: solo cerca

    const game = useArcadeGame.getState();
    const threat = (x: number, z: number) => {
      for (const b of game.bullets) if (Math.abs(b.position.x - x) < 6 && Math.abs(b.position.z - z) < 6) return b.position.z;
      for (const g of game.grenades) if (g.exploding && Math.hypot(g.position.x - x, g.position.z - z) < 10) return g.position.z;
      return null;
    };
    agents.forEach((a, i) => {
      a.t -= dt;
      const ride = a.kind === "cyclist";
      let v = 0;
      if (!ride && a.state !== "flee") {
        const tz = threat(a.x, a.z);
        if (tz !== null) {
          a.state = "flee";
          a.t = 2.8;
          a.dir = a.z >= tz ? 1 : -1;
        }
      }
      if (a.state === "walk") {
        v = a.dir * a.speed;
        if (!ride && a.kind !== "jogger" && a.t <= 0) {
          a.state = "pause";
          a.t = 1.8 + Math.random() * 2.6;
        }
      } else if (a.state === "flee") {
        v = a.dir * 4.8;
        if (a.t <= 0) {
          a.state = "walk";
          a.t = 6 + Math.random() * 6;
        }
      } else if (a.t <= 0) {
        a.state = "walk";
        a.t = 5 + Math.random() * 8;
      }
      const target = a.state === "pause" ? 0 : 1;
      a.blend += (target - a.blend) * Math.min(1, dt * 6);
      if (ride) {
        const b = (bikes[i] ??= { z: a.z, dir: a.dir, speed: a.speed });
        stepBike(b, a.baseX, dt);
        b.z = a.z = recycle(b.z, pz);
        a.x = a.baseX + (b.off ?? 0);
        a.yaw = a.dir > 0 ? 0 : Math.PI;
      } else {
        // Va por su carril rodeando bancos y puestos; si el soldado lo empuja, se rehace y sigue
        if (stepLane(a, a.baseX, v, dt, a.dog ? DOG : undefined) && a.state !== "flee" && a.kind !== "jogger") {
          a.state = "pause";
          a.t = Math.max(a.t, 0.2);
        }
        const nz = recycle(a.z, pz);
        if (nz !== a.z) placeLane(a, nz);
      }
      const g = holders.current[i];
      if (g) g.position.set(a.x, 0, a.z);
      const tg = turn.current[i];
      if (tg) tg.rotation.set(0, a.yaw ?? 0, (bikes[i]?.lean ?? 0) * a.dir);
      poseRig(rigs[i], a, t);
      const p = parts.current[i];
      if (p) {
        // Perro: patas al paso del dueño; quieto, olisquea y menea la cola
        const moving = a.state !== "pause";
        const sw = moving ? Math.sin(t * (a.state === "flee" ? 16 : 9) + a.phase) * 0.6 : 0;
        if (p[1]) p[1].rotation.x = sw;
        if (p[2]) p[2].rotation.x = -sw;
        if (p[3]) p[3].rotation.y = Math.sin(t * (moving ? 10 : 16)) * 0.6;
        if (p[4]) p[4].rotation.x = moving ? 0 : 0.35 + Math.sin(t * 5) * 0.1;
      }
      // Ruedas de la bici
      const w = wheelRefs.current[i];
      if (w) for (const k of w) if (k) k.rotation.x -= dt * a.speed * 3;
    });

    stallState.current.forEach((s, i) => {
      s.z = recycle(s.z, pz, 88);
      // No delante de los edificios singulares de su lado (Palacio de Cristal, Ángel Caído...)
      const g = stallRefs.current[i];
      if (g) {
        g.position.z = s.z - stallBase[i].z;
        g.visible = !landmarkMids.some((mz) => Math.abs(s.z - mz) < 13) && !(theme.park?.turia && AT.some((at) => Math.abs(s.z - levelStart(level) - at) < 5)); // ni dentro de la pila de un puente
        const [ox] = STALL_BOX[s.kind];
        stallSolid.set(i, s.x + ox, g.visible ? s.z : -999);
      }
    });

    if (lake) {
      boats.forEach((b, i) => {
        const a = t * b.speed + b.phase;
        const g = boatRefs.current[i];
        if (g) {
          // Vuelta al estanque por fuera del monumento, siempre de proa
          const rx = 11;
          const rz = 13.4;
          g.position.set(lake.side * 27 + Math.cos(a) * rx, 0.05, lake.z + Math.sin(a) * rz);
          g.rotation.y = Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz);
          g.rotation.z = Math.sin(t * 2 + i) * 0.04;
        }
        poseRig(rowerRigs[i], rowers[i], t);
        // Remos al compás del remero: hunden la pala al tirar y la sacan al recuperar
        const ph = t * 2.3 + b.phase;
        const pull = (Math.sin(ph) + 1) / 2;
        (oarRefs.current[i] || []).forEach((o, k) => {
          if (!o) return;
          const sd = k ? 1 : -1;
          o.rotation.y = sd * (pull - 0.5) * 1.0;
          o.rotation.z = sd * (Math.cos(ph) > 0 ? -0.05 : 0.22);
        });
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
          <group ref={(el) => (turn.current[i] = el)}>
            {a.kind === "cyclist" ? (
              <>
                <Bike color={a.jacket} wheels={(el, k) => ((wheelRefs.current[i] ??= [])[k] = el)} />
                <group position={[0, 0.02, -0.22]}>
                  <PersonFigure p={a} rig={rigs[i]} />
                </group>
              </>
            ) : (
              <PersonFigure p={a} rig={rigs[i]} />
            )}
            {a.dog && (
              <group position={[0.55, 0, 1.25]}>
                <Dog color={a.dog} refs={parts} i={i} />
              </group>
            )}
          </group>
        </group>
      ))}
      {stallBase.map((s, i) => (
        <group key={i} ref={(el) => (stallRefs.current[i] = el)}>
          <Stalls positions={[s]} retiro={!!theme.park?.retiro} />
        </group>
      ))}
      {boats.map((b, i) => (
        <group key={i} ref={(el) => (boatRefs.current[i] = el)}>
          <Part geo={P.hull} color={b.color} at={[0, 0.35, 0]} rot={[Math.PI, 0, 0]} scale={[0.75, 0.4, 1.6]} line={1.08} />
          <Part geo={P.box} color="#f2efe0" at={[0, 0.36, 0]} scale={[1.2, 0.06, 2.6]} line={0} />
          <Part geo={P.box} color="#8f6538" at={[0, 0.42, 0.25]} scale={[1.25, 0.08, 0.4]} line={1.1} />
          <group position={[0, -0.5, 0.25]} rotation={[0, Math.PI, 0]}>
            <PersonFigure p={rowers[i]} rig={rowerRigs[i]} />
          </group>
          {[-1, 1].map((sd, k) => (
            <group key={k} ref={(el) => ((oarRefs.current[i] ??= [])[k] = el)} position={[sd * 0.72, 0.55, -0.1]}>
              <Part geo={P.bar} color="#8f6538" at={[sd * 0.9, -0.12, 0]} rot={[0, 0, Math.PI / 2 + sd * 0.2]} scale={[0.9, 2.1, 0.9]} line={1.2} />
              <Part geo={P.box} color="#8f6538" at={[sd * 1.85, -0.32, 0]} scale={[0.5, 0.04, 0.22]} line={1.1} />
            </group>
          ))}
        </group>
      ))}
      {leaves.map((l, i) => (
        <mesh key={i} ref={(el) => (leafRefs.current[i] = el)} geometry={P.leaf} material={m(l.c)} scale={fallas ? 0.7 : 1} />
      ))}
      {fallas && <Mascleta />}
      {theme.park?.ria && <RiaLife side={theme.park.ria} />}
      {theme.txirimiri && <Txirimiri />}
      {theme.style === "bilbao" && <BilbaoLife />}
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
      { kind: "gabarra", x: side * 33, z: 10, dir: 1, speed: 2.2 },
      { kind: "trainera", x: side * 22, z: 40, dir: -1, speed: 4.5 },
      { kind: "gabarra", x: side * 43, z: 60, dir: -1, speed: 1.8 },
    ],
    [side],
  );
  const refs = useRef<(THREE.Group | null)[]>([]);
  const oarSets = useMemo(() => boats.map(() => ({ current: [] as (THREE.Group | null)[] })), [boats]);
  const gulls = useMemo(() => [0, 1, 2, 3].map((i) => ({ cx: side * (8 + i * 4), cz: 8 + i * 10, r: 5 + i, y: 9 + (i % 3), sp: 0.4 + i * 0.07, ph: i * 1.9 })), [side]);
  const gullRefs = useRef<(THREE.Group | null)[]>([]);
  const wingRefs = useRef<(THREE.Mesh | null)[][]>([]);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const pz = playerWorldPosition.z;
    boats.forEach((b, i) => {
      b.z += b.dir * b.speed * dt;
      if (b.z < pz - 22) b.z += 104;
      if (b.z > pz + 82) b.z -= 104;
      const g = refs.current[i];
      if (g) {
        g.position.set(b.x, -0.3 + Math.sin(t * 1.5 + i) * 0.05, b.z);
        g.rotation.set(0, b.dir > 0 ? 0 : Math.PI, Math.sin(t * 1.2 + i) * 0.03);
      }
    });
    // Paladas acompasadas: los remos barren hacia popa y vuelven
    oarSets.forEach((set) => set.current.forEach((o, k) => o && (o.rotation.y = (k % 2 ? 0 : Math.PI) + (k % 2 ? 1 : -1) * Math.sin(t * 4) * 0.45)));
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
  return (
    <>
      {boats.map((b, i) => (
        <group key={i} ref={(el) => (refs.current[i] = el)}>
          {b.kind === "gabarra" ? <Gabarra /> : <Trainera ref={oarSets[i]} />}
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
const DROPS = 320;
function Txirimiri() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#d8e6f2", transparent: true, opacity: 0.45, depthWrite: false }), []);
  const drops = useMemo(() => Array.from({ length: DROPS }, () => [Math.random() * 60 - 30, Math.random() * 16, Math.random() * 60 - 15]), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    // Txirimiri constante, con ráfagas algo más intensas de vez en cuando
    const gust = Math.max(0, Math.sin(t * 0.21) * Math.sin(t * 0.13 + 1));
    const k = 0.85 + gust * 0.25;
    mat.opacity = 0.2 * k; // fina y sutil
    const r = mesh.current;
    if (!r) return;
    r.visible = k > 0.01;
    if (!r.visible) return;
    const cx = playerWorldPosition.x;
    const pz = playerWorldPosition.z;
    drops.forEach((d, i) => {
      d[1] -= dt * 14;
      d[0] += dt * (2.5 + gust * 1.5); // el viento la inclina
      if (d[1] < 0) {
        d[1] += 16;
        d[0] = Math.random() * 60 - 34;
        d[2] = Math.random() * 60 - 15;
      }
      dummy.position.set(cx + d[0], d[1], pz + d[2]);
      dummy.rotation.z = -0.17 - gust * 0.06;
      dummy.updateMatrix();
      r.setMatrixAt(i, dummy.matrix);
    });
    r.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined as any, undefined as any, DROPS]} material={mat} frustumCulled={false}>
      <boxGeometry args={[0.014, 0.45, 0.014]} />
    </instancedMesh>
  );
}
