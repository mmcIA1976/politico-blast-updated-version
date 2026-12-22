import { kinded } from "./surface";
import { forwardRef } from "react";
import * as THREE from "three";
import { ink, tm } from "./RideProps";

// Transición en avión (Sevilla → Bilbao): caza de hélice clásico visto desde arriba, al estilo
// de los matamarcianos de aviones de los 80. Mira hacia +z; la hélice se expone para girarla.

function P({ geo, color, at, scale = [1, 1, 1], rot, line = 0.04 }: { geo: THREE.BufferGeometry; color: string; at: [number, number, number]; scale?: [number, number, number]; rot?: [number, number, number]; line?: number }) {
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={tm(color)} scale={scale} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={scale.map((v) => v + line) as [number, number, number]} />}
    </group>
  );
}
// Pieza con su tamaño ya en la geometría: contorno como copia algo mayor
function E({ geo, color, mat, at = [0, 0, 0], k = 1.04 }: { geo: THREE.BufferGeometry; color?: string; mat?: THREE.Material; at?: [number, number, number]; k?: number }) {
  return (
    <group position={at}>
      <mesh geometry={geo} material={mat ?? tm(color!)} castShadow />
      <mesh geometry={geo} material={ink} scale={[k, k, k]} />
    </group>
  );
}

// Alas y planos de cola: piezas finas a dos caras (las mitades izquierdas son espejos y
// quedarían del revés), con un borde oscuro en vez de la silueta de tinta
const dbl = new Map<string, THREE.Material>();
function W({ geo, color, at }: { geo: THREE.BufferGeometry; color: string; at: [number, number, number] }) {
  let m = dbl.get(color);
  if (!m) {
    m = kinded(new THREE.MeshToonMaterial({ color, side: THREE.DoubleSide }), "car");
    dbl.set(color, m);
  }
  return (
    <group position={at}>
      <mesh geometry={geo} material={m} castShadow />
      <lineSegments geometry={edgesOf(geo)} material={edgeMat} />
    </group>
  );
}
const edgeMat = new THREE.LineBasicMaterial({ color: "#1a1418" });
const edgeCache = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
const edgesOf = (g: THREE.BufferGeometry) => {
  let e = edgeCache.get(g);
  if (!e) {
    e = new THREE.EdgesGeometry(g, 35);
    edgeCache.set(g, e);
  }
  return e;
};

// Fuselaje: perfil de revolución a lo largo de z (morro en +z)
const fuselage = (() => {
  const pts = [
    [0.0, -2.35], [0.12, -2.3], [0.2, -1.8], [0.3, -0.9], [0.4, 0.0], [0.44, 0.7], [0.44, 1.2], [0.4, 1.6], [0.36, 1.85], [0.0, 1.9],
  ].map(([r, z]) => new THREE.Vector2(r, z));
  const g = new THREE.LatheGeometry(pts, 18);
  g.rotateX(Math.PI / 2); // eje y del torno -> eje z
  g.scale(1, 0.92, 1);
  return g;
})();
// Planta de un ala (x hacia la punta, z hacia delante) con la punta redondeada
function wingGeo(span: number, root: number, tip: number, thick: number, sweep = 0) {
  const sh = new THREE.Shape();
  sh.moveTo(0, root * 0.4);
  sh.lineTo(span - tip * 0.5, tip * 0.45 - sweep);
  sh.quadraticCurveTo(span + tip * 0.15, 0 - sweep, span - tip * 0.5, -tip * 0.55 - sweep);
  sh.lineTo(0, -root * 0.6);
  sh.lineTo(0, root * 0.4);
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.4, bevelSize: thick * 0.4, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -thick / 2);
  g.rotateX(Math.PI / 2); // la planta queda en el plano xz, el grosor en y
  return g;
}
const wingR = wingGeo(2.9, 1.5, 0.85, 0.1);
const wingL = wingR.clone().scale(-1, 1, 1);
const tailR = wingGeo(1.05, 0.7, 0.42, 0.06);
const tailL = tailR.clone().scale(-1, 1, 1);
const fin = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.lineTo(0.75, 0);
  sh.quadraticCurveTo(0.1, 0.95, -0.15, 0.9);
  sh.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -0.035);
  g.rotateY(-Math.PI / 2); // la aleta en el plano yz, mirando hacia atrás
  return g;
})();
const G = {
  ball: new THREE.SphereGeometry(1, 16, 12),
  cylZ: new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2),
  cone: new THREE.ConeGeometry(1, 1, 14).rotateX(Math.PI / 2),
  box: new THREE.BoxGeometry(1, 1, 1),
  blade: new THREE.BoxGeometry(0.14, 1, 0.04).translate(0, 0.5, 0),
};
const canopy = kinded(new THREE.MeshToonMaterial({ color: "#8fd0f0", transparent: true, opacity: 0.7 }), "car");
const propDisc = new THREE.MeshBasicMaterial({ color: "#cfcfcf", transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });

export const Fighter = forwardRef<THREE.Group, { color?: string }>(function Fighter({ color = "#6f8248" }, propRef) {
  const dark = "#4a5a30";
  const metal = "#3a3d40";
  return (
    <group>
      {/* Fuselaje, alas, estabilizadores y deriva */}
      <E geo={fuselage} color={color} k={1.05} />
      <W geo={wingR} color={color} at={[0.3, -0.12, 0.25]} />
      <W geo={wingL} color={color} at={[-0.3, -0.12, 0.25]} />
      <W geo={tailR} color={color} at={[0.12, 0.05, -1.95]} />
      <W geo={tailL} color={color} at={[-0.12, 0.05, -1.95]} />
      <W geo={fin} color={color} at={[0, 0.2, -1.55]} />
      {/* Paneles más oscuros, alerones y franjas amarillas en las puntas */}
      <P geo={G.box} color={dark} at={[0, 0.41, 0.7]} scale={[0.32, 0.02, 1.1]} line={0} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <P geo={G.box} color={dark} at={[s * 2.0, 0.0, -0.38]} scale={[1.2, 0.03, 0.22]} line={0} />
          <P geo={G.box} color="#e8c23a" at={[s * 2.95, 0.0, 0.18]} rot={[0, s * 0.25, 0]} scale={[0.3, 0.035, 0.75]} line={0} />
          {/* Ametralladoras en el borde de ataque */}
          {[1.1, 1.4].map((x) => (
            <P key={x} geo={G.cylZ} color={metal} at={[s * x, -0.05, 0.95]} scale={[0.035, 0.035, 0.45]} line={0.02} />
          ))}
          {/* Tubos de escape a los lados del morro */}
          {[0.9, 1.1, 1.3].map((z) => (
            <P key={z} geo={G.box} color="#2a2a2a" at={[s * 0.38, 0.12, z]} scale={[0.08, 0.07, 0.12]} line={0} />
          ))}
          {/* Tren replegado: tapas */}
          <P geo={G.box} color={dark} at={[s * 0.85, -0.2, 0.35]} scale={[0.45, 0.02, 0.5]} line={0} />
        </group>
      ))}
      {/* Cabina de burbuja con el piloto */}
      <mesh geometry={G.ball} material={canopy} position={[0, 0.42, -0.1]} scale={[0.27, 0.3, 0.62]} />
      <P geo={G.ball} color="#6a5232" at={[0, 0.45, -0.05]} scale={[0.15, 0.16, 0.16]} line={0.03} />
      <P geo={G.box} color={dark} at={[0, 0.66, -0.1]} scale={[0.04, 0.04, 1.1]} line={0} />
      {/* Número blanco en el fuselaje (sin banderas) */}
      {[-1, 1].map((s) => (
        <P key={s} geo={G.box} color="#e8e4d2" at={[s * 0.33, 0.1, -1.0]} scale={[0.02, 0.18, 0.5]} line={0} />
      ))}
      {/* Morro: buje y hélice de tres palas */}
      <P geo={G.cone} color="#c4362f" at={[0, 0, 2.05]} scale={[0.22, 0.22, 0.42]} line={0.03} />
      <group ref={propRef} position={[0, 0, 2.0]}>
        {[0, 1, 2].map((k) => (
          <P key={k} geo={G.blade} color="#2a2a2a" at={[0, 0, 0]} rot={[0, 0, (k / 3) * Math.PI * 2]} scale={[1, 0.95, 1]} line={0.02} />
        ))}
        <mesh rotation={[0, 0, 0]} material={propDisc}>
          <circleGeometry args={[1.0, 28]} />
        </mesh>
      </group>
    </group>
  );
});

// Bombardero enemigo de cuatro motores: grande, lento y gris, con morro acristalado y doble deriva
const bFuse = fuselage.clone().scale(1.35, 1.25, 1.75);
const bWingR = wingGeo(5.6, 2.1, 1.0, 0.16);
const bWingL = bWingR.clone().scale(-1, 1, 1);
const bTailR = wingGeo(1.7, 1.0, 0.6, 0.08);
const bTailL = bTailR.clone().scale(-1, 1, 1);
export function Bomber({ color = "#59616b" }: { color?: string }) {
  const dark = "#3e444b";
  return (
    <group>
      <E geo={bFuse} color={color} k={1.04} />
      <W geo={bWingR} color={color} at={[0.45, -0.1, 0.4]} />
      <W geo={bWingL} color={color} at={[-0.45, -0.1, 0.4]} />
      <W geo={bTailR} color={color} at={[0.2, 0.1, -3.6]} />
      <W geo={bTailL} color={color} at={[-0.2, 0.1, -3.6]} />
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* Doble deriva en las puntas del estabilizador */}
          <W geo={fin} color={color} at={[s * 1.75, 0.15, -3.35]} />
          {/* Dos motores por ala con su hélice */}
          {[1.6, 3.3].map((x) => (
            <group key={x} position={[s * x, -0.05, 1.0]}>
              <P geo={G.cylZ} color={dark} at={[0, 0, 0]} scale={[0.32, 0.32, 1.5]} line={0.03} />
              <P geo={G.cone} color="#2a2a2a" at={[0, 0, 0.9]} scale={[0.18, 0.18, 0.3]} line={0.02} />
              <mesh position={[0, 0, 1.0]} material={propDisc}>
                <circleGeometry args={[0.75, 22]} />
              </mesh>
            </group>
          ))}
          {/* Franja oscura en el ala */}
          <P geo={G.box} color={dark} at={[s * 3.2, 0.02, -0.25]} scale={[2.6, 0.03, 0.25]} line={0} />
        </group>
      ))}
      {/* Morro acristalado y torreta dorsal */}
      <mesh geometry={G.ball} material={canopy} position={[0, 0.1, 3.0]} scale={[0.45, 0.42, 0.6]} />
      <mesh geometry={G.ball} material={canopy} position={[0, 0.55, 1.2]} scale={[0.3, 0.25, 0.4]} />
      <P geo={G.box} color={dark} at={[0, 0.56, -0.6]} scale={[0.4, 0.03, 2.4]} line={0} />
    </group>
  );
}

// Caja de misiles lanzada en paracaídas: se recoge volando por encima
const chute = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const kitGlow = new THREE.MeshBasicMaterial({ color: "#ffe14a", transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false });
export function MissileKit() {
  // Vista desde arriba: caja abierta con tres misiles grandes bien visibles encima; el
  // paracaídas va por detrás (hacia la parte de arriba de la pantalla) para no taparlos
  return (
    <group>
      {/* Halo amarillo para verla bien */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.7, 0]} material={kitGlow}>
        <ringGeometry args={[2.0, 2.7, 32]} />
      </mesh>
      {/* Caja de madera oscura con bordes */}
      <P geo={G.box} color="#4a5a2e" at={[0, -0.2, 0]} scale={[2.6, 0.6, 2.2]} />
      <P geo={G.box} color="#e8c23a" at={[0, 0.11, 1.05]} scale={[2.62, 0.04, 0.12]} line={0} />
      <P geo={G.box} color="#e8c23a" at={[0, 0.11, -1.05]} scale={[2.62, 0.04, 0.12]} line={0} />
      {/* Tres misiles militares: cuerpo gris verdoso, ojiva oscura, franja amarilla de
          explosivo, aletas cruciformes y tobera negra */}
      {[-0.8, 0, 0.8].map((x) => (
        <group key={x} position={[x, 0.42, -0.1]}>
          <P geo={G.cylZ} color="#7c8466" at={[0, 0, 0]} scale={[0.24, 0.24, 1.9]} line={0.03} />
          <P geo={G.cone} color="#3a3d40" at={[0, 0, 1.17]} scale={[0.24, 0.24, 0.45]} line={0.03} />
          <P geo={G.cylZ} color="#e8c23a" at={[0, 0, 0.62]} scale={[0.25, 0.25, 0.1]} line={0} />
          <P geo={G.cylZ} color="#1e1e1e" at={[0, 0, -1.0]} scale={[0.17, 0.17, 0.14]} line={0.02} />
          <P geo={G.box} color="#4b5040" at={[0, 0, -0.72]} scale={[0.62, 0.04, 0.32]} line={0.02} />
          <P geo={G.box} color="#4b5040" at={[0, 0, -0.72]} scale={[0.04, 0.62, 0.32]} line={0.02} />
          <P geo={G.box} color="#4b5040" at={[0, 0, 0.3]} scale={[0.42, 0.03, 0.18]} line={0.02} />
        </group>
      ))}
      {/* Paracaídas plegado detrás, con sus cuerdas */}
      <group position={[0, 0.6, -2.4]} rotation={[-1.1, 0, 0]}>
        <P geo={chute} color="#e8392f" at={[0, 0, 0]} scale={[1.3, 0.5, 0.9]} line={0.03} />
      </group>
      {[-1, 1].map((a) => (
        <P key={a} geo={G.box} color="#2a2a2a" at={[a * 0.7, 0.35, -1.6]} rot={[1.2, 0, 0]} scale={[0.04, 1.1, 0.04]} line={0} />
      ))}
    </group>
  );
}

// Tanque pesado para la vista desde arriba (cañón hacia -z): orugas con eslabones, casco con
// manchas de camuflaje, rejillas del motor, torreta ancha con escotillas, ametralladora y antena
const cylY = new THREE.CylinderGeometry(1, 1, 1, 18);
export const HeavyTank = forwardRef<THREE.Group, { burnt?: boolean }>(function HeavyTank({ burnt = false }, turret) {
  const c = burnt ? "#2a2624" : "#6f7442";
  const d = burnt ? "#1c1a19" : "#4d5230";
  const cam = burnt ? "#221f1d" : "#8a7f4e";
  const tr = burnt ? "#151414" : "#262628";
  const met = burnt ? "#1a1a1a" : "#3c3d3f";
  return (
    <group scale={1.3}>
      {/* Orugas con eslabones y guardabarros */}
      {[-1.05, 1.05].map((x) => (
        <group key={x}>
          <P geo={G.box} color={tr} at={[x, 0.35, 0]} scale={[0.55, 0.62, 3.6]} line={0.04} />
          {Array.from({ length: 14 }, (_, i) => (
            <P key={i} geo={G.box} color="#3d3d40" at={[x, 0.67, -1.68 + i * 0.26]} scale={[0.56, 0.03, 0.08]} line={0} />
          ))}
          <P geo={G.box} color={d} at={[x * 1.02, 0.72, 0]} scale={[0.62, 0.05, 3.2]} line={0.03} />
        </group>
      ))}
      {/* Casco: placa delantera inclinada y cubierta trasera del motor con rejillas */}
      <P geo={G.box} color={c} at={[0, 0.85, 0.15]} scale={[1.6, 0.5, 2.9]} line={0.05} />
      <P geo={G.box} color={c} at={[0, 0.78, -1.45]} rot={[0.55, 0, 0]} scale={[1.58, 0.35, 0.55]} line={0.04} />
      {[0.95, 1.15, 1.35].map((z) => (
        <P key={z} geo={G.box} color={met} at={[0, 1.11, z]} scale={[1.1, 0.02, 0.1]} line={0} />
      ))}
      {[-0.45, 0.45].map((x) => (
        <P key={x} geo={cylY} color={met} at={[x, 1.0, 1.62]} rot={[Math.PI / 2, 0, 0]} scale={[0.09, 0.25, 0.09]} line={0.02} />
      ))}
      {/* Manchas de camuflaje */}
      <P geo={G.box} color={cam} at={[0.45, 1.105, -0.6]} scale={[0.55, 0.01, 0.7]} line={0} />
      <P geo={G.box} color={cam} at={[-0.5, 1.105, 0.5]} scale={[0.45, 0.01, 0.5]} line={0} />
      {/* Eslabones de repuesto en la parte delantera y caja de herramientas */}
      {[-0.35, 0, 0.35].map((x) => (
        <P key={x} geo={G.box} color={tr} at={[x, 0.98, -1.55]} rot={[0.55, 0, 0]} scale={[0.26, 0.05, 0.22]} line={0.015} />
      ))}
      <P geo={G.box} color={d} at={[0.6, 1.13, 0.6]} scale={[0.3, 0.12, 0.6]} line={0.02} />
      {/* Torreta */}
      <group ref={turret} position={[0, 1.15, 0.05]}>
        <P geo={cylY} color={c} at={[0, 0.22, 0]} scale={[0.82, 0.42, 0.95]} line={0.05} />
        <P geo={G.box} color={d} at={[0, 0.2, 0.85]} scale={[1.05, 0.32, 0.55]} line={0.03} />
        <P geo={G.box} color={cam} at={[-0.3, 0.435, 0.15]} scale={[0.4, 0.01, 0.45]} line={0} />
        {/* Mantelete, cañón largo con evacuador y freno de boca */}
        <P geo={G.box} color={d} at={[0, 0.22, -0.85]} scale={[0.55, 0.32, 0.3]} line={0.03} />
        <P geo={G.cylZ} color={d} at={[0, 0.22, -2.1]} scale={[0.12, 0.12, 2.4]} line={0.03} />
        <P geo={G.cylZ} color={d} at={[0, 0.22, -1.75]} scale={[0.17, 0.17, 0.35]} line={0.02} />
        <P geo={G.box} color={met} at={[0, 0.22, -3.35]} scale={[0.36, 0.2, 0.28]} line={0.02} />
        {/* Cúpula del jefe con escotilla abierta, ametralladora y escotilla del artillero */}
        <P geo={cylY} color={d} at={[0.35, 0.5, 0.25]} scale={[0.24, 0.14, 0.24]} line={0.03} />
        <P geo={cylY} color={c} at={[0.35, 0.62, 0.52]} rot={[1.2, 0, 0]} scale={[0.22, 0.04, 0.22]} line={0.02} />
        <P geo={G.cylZ} color={met} at={[0.35, 0.62, -0.1]} scale={[0.04, 0.04, 0.6]} line={0.015} />
        <P geo={cylY} color={d} at={[-0.35, 0.46, 0.1]} scale={[0.2, 0.05, 0.2]} line={0.02} />
        {/* Lanzagranadas de humo y antena */}
        {[-1, 1].map((s) => (
          <P key={s} geo={G.cylZ} color={met} at={[s * 0.7, 0.35, -0.45]} rot={[0, s * 0.5, 0]} scale={[0.07, 0.07, 0.22]} line={0.01} />
        ))}
        <P geo={cylY} color="#1a1a1a" at={[-0.55, 0.9, 0.75]} rot={[0.35, 0, 0]} scale={[0.015, 1.1, 0.015]} line={0} />
      </group>
    </group>
  );
});
