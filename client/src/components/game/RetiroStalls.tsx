import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Part, PersonFigure, newRig, poseRig, type Person } from "./CityLife";

// Puestos del Retiro: carrito de helados con sombrilla de gajos, barquillero con su barril
// rojo y la ruleta, vendedor de globos y un acordeonista sentado con el estuche abierto.
// Los vendedores son personas articuladas como los paseantes.
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  half: new THREE.CylinderGeometry(1, 1, 1, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2),
  wheel: new THREE.TorusGeometry(0.3, 0.035, 6, 18),
  spoke: new THREE.CylinderGeometry(0.012, 0.012, 0.6, 4),
  bar: new THREE.CylinderGeometry(0.03, 0.03, 1, 6),
  ball: new THREE.SphereGeometry(1, 14, 10),
  cone: new THREE.ConeGeometry(1, 1, 10),
  wedge: (i: number, n: number) => new THREE.ConeGeometry(1, 0.35, 4, 1, false, (i / n) * Math.PI * 2, (Math.PI * 2) / n),
  disc: new THREE.CylinderGeometry(1, 1, 1, 24),
  sector: (i: number, n: number) => new THREE.CylinderGeometry(1, 1, 1, 4, 1, false, (i / n) * Math.PI * 2, (Math.PI * 2) / n),
};
const WEDGES = Array.from({ length: 8 }, (_, i) => G.wedge(i, 8));
const SECTORS = Array.from({ length: 8 }, (_, i) => G.sector(i, 8));

const person = (o: Partial<Person>): Person => ({
  kind: "vendor", x: 0, z: 0, baseX: 0, dir: 1, speed: 1, jacket: "#ffffff", skin: "#e0a77a", trousers: "#3a3a48",
  hat: false, hair: "#2b1d14", umbrella: "#ffffff", phase: Math.random() * 6, state: "pause", t: 0, cheered: false, blend: 0, ...o,
});

function Vendor({ p, at, pose }: { p: Person; at: [number, number, number]; pose?: (r: ReturnType<typeof newRig>, t: number) => void }) {
  const rig = useMemo(() => newRig(), []);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    poseRig(rig, p, t);
    pose?.(rig, t);
  });
  return (
    <group position={at}>
      <PersonFigure p={p} rig={rig} />
    </group>
  );
}

function Wheel({ at }: { at: [number, number, number] }) {
  return (
    <group position={at} rotation={[0, Math.PI / 2, 0]}>
      <Part geo={G.wheel} color="#2a2a30" at={[0, 0, 0]} line={1.1} />
      {[0, 1, 2].map((k) => (
        <Part key={k} geo={G.spoke} color="#c9c2b0" at={[0, 0, 0]} rot={[0, 0, (k * Math.PI) / 3]} line={0} />
      ))}
    </group>
  );
}

export function IceCreamCart() {
  const vendor = useMemo(() => person({ jacket: "#f4f1ea", trousers: "#2d3e5c", hat: true, umbrella: "#ffffff" }), []);
  return (
    <group>
      {/* Carrito: caja con tapa redondeada, franjas, ruedas de radios y asa */}
      <Part geo={G.box} color="#f6efe0" at={[0, 0.75, 0.55]} scale={[1.5, 0.75, 0.8]} line={1.05} />
      {[-0.5, -0.17, 0.17, 0.5].map((x, i) => (
        <Part key={x} geo={G.box} color={i % 2 ? "#ffffff" : "#ff8fb1"} at={[x, 0.75, 0.96]} scale={[0.33, 0.7, 0.02]} line={0} />
      ))}
      <Part geo={G.half} color="#ffd3e0" at={[0, 1.13, 0.55]} scale={[0.75, 0.32, 0.4]} line={1.06} />
      <Part geo={G.box} color="#c4362f" at={[0, 0.42, 0.55]} scale={[1.55, 0.06, 0.85]} line={0} />
      <Wheel at={[-0.78, 0.32, 0.55]} />
      <Wheel at={[0.78, 0.32, 0.55]} />
      <Part geo={G.bar} color="#8a8a96" at={[0, 0.95, 0.1]} rot={[0, 0, Math.PI / 2]} scale={[1, 1.2, 1]} line={0} />
      {/* Cucuruchos de muestra y cartel */}
      {[-0.35, 0, 0.35].map((x, i) => (
        <group key={x} position={[x, 1.42, 0.75]}>
          <Part geo={G.cone} color="#d9a86c" at={[0, 0, 0]} rot={[Math.PI, 0, 0]} scale={[0.07, 0.18, 0.07]} line={1.2} />
          <Part geo={G.ball} color={["#fff1c9", "#ff9ec0", "#7a4a2a"][i]} at={[0, 0.12, 0]} scale={0.085} line={1.15} />
        </group>
      ))}
      {/* Sombrilla de gajos rojos y blancos */}
      <Part geo={G.bar} color="#e6e6e6" at={[0.55, 1.9, 0.55]} scale={[1, 2.2, 1]} line={0} />
      {WEDGES.map((g, i) => (
        <Part key={i} geo={g} color={i % 2 ? "#ffffff" : "#e8392f"} at={[0.55, 3.05, 0.55]} scale={[1.15, 1, 1.15]} line={1.03} />
      ))}
      <Vendor p={vendor} at={[-0.2, 0, -0.35]} />
    </group>
  );
}

export function Barquillero() {
  const vendor = useMemo(() => person({ jacket: "#26262e", trousers: "#2b2b2b", hat: true, umbrella: "#4a4a52", skin: "#c68b5e", hair: "#5a3a22" }), []);
  const wheel = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (wheel.current) wheel.current.rotation.y = s.clock.elapsedTime * 0.8;
  });
  return (
    <group>
      {/* Barquillera: barril rojo con aros dorados sobre patas, y ruleta encima */}
      {[-0.28, 0.28].map((x) => (
        <Part key={x} geo={G.bar} color="#3a2a20" at={[x, 0.35, 0.6]} scale={[1, 0.7, 1]} line={0} />
      ))}
      <Part geo={G.cyl} color="#c4362f" at={[0, 1.05, 0.6]} scale={[0.4, 0.95, 0.4]} line={1.06} />
      {[0.68, 1.05, 1.42].map((y) => (
        <Part key={y} geo={G.cyl} color="#e0b43a" at={[0, y, 0.6]} scale={[0.415, 0.06, 0.415]} line={0} />
      ))}
      <group ref={wheel} position={[0, 1.58, 0.6]}>
        {SECTORS.map((g, i) => (
          <Part key={i} geo={g} color={i % 2 ? "#f6efe0" : "#2d5c9e"} at={[0, 0, 0]} scale={[0.4, 0.05, 0.4]} line={0} />
        ))}
      </group>
      <Part geo={G.ball} color="#e0b43a" at={[0, 1.66, 0.6]} scale={0.05} line={0} />
      <Part geo={G.box} color="#1d1b22" at={[0.32, 1.7, 0.6]} rot={[0, 0, -0.4]} scale={[0.04, 0.22, 0.04]} line={0} />
      {/* Barquillos enrollados en el brazo */}
      {[0, 1, 2].map((k) => (
        <Part key={k} geo={G.bar} color="#e8c27a" at={[-0.25 + k * 0.08, 1.62, 0.95]} rot={[Math.PI / 2, 0, 0]} scale={[1.4, 0.32, 1.4]} line={1.2} />
      ))}
      <Vendor
        p={vendor}
        at={[0.05, 0, -0.1]}
        pose={(r) => {
          r.armR!.rotation.x = -0.9;
          r.foreR!.rotation.x = -0.6;
        }}
      />
      {/* Clavel rojo en la solapa */}
      <Part geo={G.ball} color="#e8392f" at={[0.17, 1.6, 0.13]} scale={0.045} line={0} />
    </group>
  );
}

const BALLOONS = ["#e8392f", "#ffd400", "#2d5c9e", "#3cb371", "#ff7ad9", "#ffffff", "#ff8a1a", "#7a2fb8", "#5fd0f0"];
export function BalloonSeller() {
  const vendor = useMemo(() => person({ jacket: "#e8392f", trousers: "#2d3e5c", hair: "#8a8a8a" }), []);
  const bunch = useRef<THREE.Group>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (bunch.current) {
      bunch.current.rotation.z = Math.sin(t * 1.3) * 0.06;
      bunch.current.rotation.x = Math.cos(t * 1.1) * 0.05;
    }
  });
  return (
    <group>
      <Vendor
        p={vendor}
        at={[0, 0, 0]}
        pose={(r) => {
          r.armR!.rotation.x = -1.2;
          r.foreR!.rotation.x = -0.9;
        }}
      />
      <group ref={bunch} position={[0.3, 1.55, 0.25]}>
        {BALLOONS.map((c, j) => {
          const a = j * 2.39996;
          const d = 0.2 + (j % 3) * 0.17;
          const top: [number, number, number] = [Math.cos(a) * d, 1.35 + (j % 4) * 0.22, Math.sin(a) * d];
          const len = Math.hypot(top[0], top[1], top[2]);
          return (
            <group key={j}>
              <Part geo={G.ball} color={c} at={top} scale={[0.2, 0.25, 0.2]} line={1.06} />
              <Part geo={G.cone} color={c} at={[top[0], top[1] - 0.26, top[2]]} scale={[0.04, 0.06, 0.04]} line={0} />
              <group rotation={[Math.atan2(top[2], top[1]), 0, -Math.atan2(top[0], top[1])]}>
                <Part geo={G.bar} color="#ffffff" at={[0, len / 2 - 0.15, 0]} scale={[0.15, len - 0.3, 0.15]} line={0} />
              </group>
            </group>
          );
        })}
      </group>
    </group>
  );
}

export function Accordionist() {
  const p = useMemo(() => person({ jacket: "#3d5a78", trousers: "#2b2b2b", hat: true, umbrella: "#26262e", hair: "#8a8a8a" }), []);
  const bellows = useRef<THREE.Group>(null);
  const seat = (r: ReturnType<typeof newRig>, t: number) => {
    const s = Math.sin(t * 2.4);
    r.root!.position.y = -0.42;
    r.thighL!.rotation.x = r.thighR!.rotation.x = -1.45;
    r.shinL!.rotation.x = r.shinR!.rotation.x = 1.45;
    r.armL!.rotation.x = -0.75;
    r.foreL!.rotation.x = -0.9;
    r.armR!.rotation.x = -0.75;
    r.foreR!.rotation.x = -0.9;
    r.armL!.rotation.z = -0.35 - s * 0.15; // abre y cierra el fuelle
    r.armR!.rotation.z = 0.35 + s * 0.15;
    r.torso!.rotation.z = s * 0.05;
    r.head!.rotation.z = Math.sin(t * 1.2) * 0.12;
    if (bellows.current) bellows.current.scale.x = 1 + s * 0.25;
  };
  return (
    <group>
      {/* Taburete plegable */}
      <Part geo={G.box} color="#6b4430" at={[0, 0.5, 0]} scale={[0.45, 0.06, 0.4]} line={1.1} />
      {[-1, 1].map((k) => (
        <Part key={k} geo={G.bar} color="#3a3a40" at={[k * 0.16, 0.25, 0]} rot={[k * 0.35, 0, 0]} scale={[1, 0.55, 1]} line={0} />
      ))}
      <Vendor p={p} at={[0, 0, -0.02]} pose={seat} />
      {/* Acordeón con fuelle de pliegues */}
      <group position={[0, 1.02, 0.42]}>
        <Part geo={G.box} color="#c4362f" at={[-0.3, 0, 0]} scale={[0.12, 0.42, 0.22]} line={1.08} />
        <Part geo={G.box} color="#c4362f" at={[0.3, 0, 0]} scale={[0.12, 0.42, 0.22]} line={1.08} />
        <Part geo={G.box} color="#f6efe0" at={[-0.37, 0.02, 0.05]} scale={[0.02, 0.32, 0.14]} line={0} />
        <group ref={bellows}>
          {[-0.18, -0.09, 0, 0.09, 0.18].map((x, i) => (
            <Part key={x} geo={G.box} color={i % 2 ? "#1d1b22" : "#f6efe0"} at={[x, 0, 0]} scale={[0.09, 0.38, 0.2]} line={0} />
          ))}
        </group>
      </group>
      {/* Estuche abierto con monedas */}
      <Part geo={G.box} color="#2b2b30" at={[0.2, 0.05, 0.95]} scale={[0.8, 0.1, 0.45]} line={1.08} />
      <Part geo={G.box} color="#8a2a3a" at={[0.2, 0.1, 0.95]} scale={[0.7, 0.02, 0.37]} line={0} />
      {[0, 1, 2, 3].map((k) => (
        <Part key={k} geo={G.disc} color="#e0b43a" at={[0.05 + k * 0.1, 0.12, 0.9 + (k % 2) * 0.1]} scale={[0.035, 0.01, 0.035]} line={0} />
      ))}
    </group>
  );
}
