import { forwardRef } from "react";
import * as THREE from "three";
import { Builder, GEO, inkMat, mat, prep, type V3 } from "./toonBuild";
import { Molotov } from "./RideProps";

// Punkis: cinco personajes de cómic, articulados (cuerpo, cabeza, brazos y piernas). Cada parte
// va fundida en dos mallas y se comparte entre todos los punkis del mismo tipo.
export type PunkRefs = {
  root: THREE.Group | null; arm: THREE.Group | null; bottle: THREE.Group | null;
  body?: THREE.Group | null; head?: THREE.Group | null; armL?: THREE.Group | null; legL?: THREE.Group | null; legR?: THREE.Group | null;
};

const PG = {
  limb: prep(new THREE.CapsuleGeometry(1, 2.6, 3, 9)), // se escala a lo que haga falta
  torso: prep(new THREE.LatheGeometry([[0.001, 0], [0.24, 0.0], [0.27, 0.12], [0.31, 0.42], [0.3, 0.56], [0.2, 0.67], [0.001, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 12)),
  spike: prep(new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0)),
  skirt: prep(new THREE.CylinderGeometry(0.28, 0.42, 0.34, 12)),
  head: prep(new THREE.SphereGeometry(1, 14, 11)),
};

type Look = {
  skin: string; jacket: string; sleeve: string; shirt: string; pants: string; band?: string; boots: string; laces: string; wide?: number;
  hair: (b: Builder) => void; face: (b: Builder) => void; extra: (b: Builder) => void; tartan?: boolean; skirt?: string;
};
const DARK = "#1c181f";
const STUD = "#e3e6ee";

// Cresta: fila de púas de la frente a la nuca
const mohawk = (b: Builder, cols: string[], h: number, x = 0, tilt = 0) => {
  for (let i = 0; i < 6; i++) {
    const a = 1.05 - i * 0.44; // ángulo desde la frente (+z) hacia atrás
    b.add(PG.spike, cols[i % cols.length], [x, 0.22 * Math.cos(a), 0.24 * Math.sin(a)], [0.075, h * (1 - Math.abs(i - 2) * 0.09), 0.13], [a, 0, tilt], 0.03);
  }
};
const eyes = (b: Builder, skinBrow = DARK) => {
  for (const s of [-1, 1]) {
    b.add(GEO.ball, "#ffffff", [s * 0.1, 0.04, 0.235], [0.07, 0.075, 0.04], [0, 0, 0], 0.012);
    b.add(GEO.ball, DARK, [s * 0.09, 0.03, 0.272], [0.028, 0.034, 0.015], [0, 0, 0], 0);
    b.add(GEO.box, skinBrow, [s * 0.1, 0.135, 0.262], [0.15, 0.04, 0.04], [0, 0, s * 0.42], 0);
  }
};
// Boca abierta gritando, con dientes
const shout = (b: Builder) => {
  b.add(GEO.ball, "#5a1420", [0, -0.125, 0.225], [0.095, 0.07, 0.05], [0, 0, 0], 0.012);
  b.add(GEO.box, "#ffffff", [0, -0.09, 0.268], [0.12, 0.028, 0.02], [0, 0, 0], 0);
};
const piercings = (b: Builder) => {
  b.add(GEO.ball, STUD, [0, -0.045, 0.3], [0.022, 0.022, 0.022], [0, 0, 0], 0);
  for (const y of [-0.06, 0, 0.06]) b.add(GEO.ball, STUD, [0.275, y, 0.02], [0.026, 0.026, 0.026], [0, 0, 0], 0);
};
// Hileras de tachuelas en los hombros
const studs = (b: Builder) => {
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(PG.spike, STUD, [s * (0.2 + i * 0.07), 0.63 - i * 0.05, 0], [0.032, 0.13, 0.032], [0, 0, -s * (0.35 + i * 0.25)], 0.015);
};
// Cadena colgando del pantalón
const chain = (b: Builder) => {
  for (let i = 0; i < 6; i++) b.add(GEO.ball, STUD, [0.1 + i * 0.04, 0.0 - Math.sin((i / 5) * Math.PI) * 0.12, 0.26 - i * 0.02], [0.022, 0.022, 0.022], [0, 0, 0], 0.01);
};
const patch = (b: Builder, at: V3, color: string, s = 0.13, rot = 0) => b.add(GEO.box, color, at, [s, s, 0.03], [0, at[2] < 0 ? Math.PI : 0, rot], 0.012);

const LOOKS: Look[] = [
  {
    // Cresta rosa, chupa de cuero con parches y pantalón rojo de cuadros
    skin: "#f1c7a5", jacket: "#2b2732", sleeve: "#2b2732", shirt: "#f4f1e6", pants: "#c92f2b", band: "#1f1b22", boots: DARK, laces: "#ffd400", tartan: true,
    hair: (b) => mohawk(b, ["#ff2fa0", "#ff63bb"], 0.5),
    face: (b) => {
      // Gafas de sol
      for (const s of [-1, 1]) b.add(GEO.box, DARK, [s * 0.105, 0.05, 0.255], [0.17, 0.11, 0.05], [0, 0, s * 0.12], 0);
      b.add(GEO.box, "#7fe0ff", [-0.13, 0.075, 0.282], [0.05, 0.025, 0.01], [0, 0, 0.5], 0);
      b.add(GEO.box, DARK, [0, 0.06, 0.26], [0.1, 0.03, 0.04], [0, 0, 0], 0);
      shout(b);
      piercings(b);
    },
    extra: (b) => {
      studs(b);
      patch(b, [-0.17, 0.43, 0.27], "#ffd400", 0.12, 0.2);
      patch(b, [0, 0.36, -0.28], "#ff2fa0", 0.26, 0.1);
      chain(b);
    },
  },
  {
    // Púas verdes, pañuelo en la cara, chaleco vaquero y brazos al aire
    skin: "#c68b5e", jacket: "#3f6fb0", sleeve: "#c68b5e", shirt: "#1f1b22", pants: "#5b7fb8", band: "#8fb0dc", boots: "#7a3b22", laces: "#ffffff",
    hair: (b) => {
      const cols = ["#39e639", "#b6ff3a"];
      let k = 0;
      for (const [n, el] of [[6, 0.45], [5, 0.95]]) for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + el;
        if (Math.cos(a) > 0.75 && el < 0.6) continue; // despejado por delante
        const d = new THREE.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el));
        const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
        b.add(PG.spike, cols[k++ % 2], [d.x * 0.22, d.y * 0.22 + 0.02, d.z * 0.22], [0.075, 0.4, 0.075], [e.x, e.y, e.z], 0.025);
      }
      b.add(PG.spike, cols[0], [0, 0.22, 0], [0.08, 0.42, 0.08], [0, 0, 0], 0.025);
    },
    face: (b) => {
      eyes(b);
      b.add(PG.head, "#e02b20", [0, -0.09, 0.015], [0.285, 0.17, 0.29]);
      b.add(GEO.cone, "#e02b20", [0, -0.28, 0.2], [0.16, 0.24, 0.08], [Math.PI, 0, 0], 0.025);
      for (const [x, y] of [[-0.12, -0.08], [0.02, -0.14], [0.14, -0.07]]) b.add(GEO.ball, "#ffffff", [x, y, 0.275], [0.025, 0.025, 0.02], [0, 0, 0], 0);
    },
    extra: (b) => {
      patch(b, [0.17, 0.42, 0.27], "#ff6a1a", 0.12, -0.2);
      patch(b, [0, 0.36, -0.28], "#ffffff", 0.24);
      b.add(GEO.box, "#e02b20", [0, 0.36, -0.3], [0.2, 0.05, 0.03], [0, 0, 0.78], 0);
      chain(b);
    },
  },
  {
    // Media melena morada rapada por un lado, chupa roja y falda de cuadros
    skin: "#e0a77a", jacket: "#d6332c", sleeve: "#d6332c", shirt: "#1f1b22", pants: "#2b2732", band: "#4a4456", boots: DARK, laces: "#ff63bb", skirt: "#2f8c62",
    hair: (b) => {
      b.add(PG.head, "#4a2560", [0, 0.045, -0.03], [0.285, 0.29, 0.28]);
      b.add(PG.head, "#a03fe0", [0.09, 0.14, 0.0], [0.27, 0.2, 0.3], [0, 0, -0.35]);
      b.add(PG.head, "#a03fe0", [0.26, -0.08, 0.02], [0.11, 0.3, 0.2], [0, 0, 0.12]);
      b.add(PG.head, "#c97bff", [0.17, 0.17, 0.2], [0.13, 0.07, 0.1], [0, 0, -0.5], 0.02);
    },
    face: (b) => {
      eyes(b, "#4a2560");
      b.add(GEO.ball, "#e02b5a", [0, -0.13, 0.245], [0.075, 0.04, 0.03], [0, 0, 0], 0.012);
      b.add(GEO.box, "#ffffff", [0, -0.125, 0.272], [0.09, 0.022, 0.015], [0, 0, 0], 0);
      piercings(b);
    },
    extra: (b) => {
      studs(b);
      patch(b, [-0.16, 0.42, 0.27], "#ffffff", 0.11, 0.15);
      patch(b, [0, 0.36, -0.28], "#ffd400", 0.24, 0.78);
    },
  },
  {
    // Grandullón con máscara antigás y cresta azul corta
    skin: "#8d5a3b", jacket: "#4b4752", sleeve: "#8d5a3b", shirt: "#e9e4d6", pants: "#6f7a45", band: "#4d5630", boots: "#3a2a20", laces: "#ffd400", wide: 1.25,
    hair: (b) => mohawk(b, ["#2fb8ff", "#8adcff"], 0.27),
    face: (b) => {
      b.add(PG.head, "#33303a", [0, -0.04, 0.05], [0.27, 0.24, 0.27]);
      for (const s of [-1, 1]) {
        b.add(GEO.cyl, "#ffd23a", [s * 0.115, 0.05, 0.28], [0.085, 0.05, 0.085], [Math.PI / 2, 0, 0], 0.02);
        b.add(GEO.cyl, "#fff3b8", [s * 0.13, 0.075, 0.308], [0.03, 0.01, 0.03], [Math.PI / 2, 0, 0], 0);
        b.add(GEO.cyl, "#8c8f9a", [s * 0.15, -0.17, 0.26], [0.085, 0.13, 0.085], [Math.PI / 2, 0, s * -0.5], 0.025);
      }
      b.add(GEO.cyl, "#5a5663", [0, -0.12, 0.31], [0.06, 0.06, 0.06], [Math.PI / 2, 0, 0], 0.02);
    },
    extra: (b) => {
      studs(b);
      // Correa cruzada con cartuchos de espray
      b.add(GEO.box, "#7a4f2c", [0, 0.36, 0.27], [0.62, 0.09, 0.05], [0, 0, 0.7], 0.02);
      for (let i = 0; i < 3; i++) b.add(GEO.cyl, ["#ff4fa3", "#39e639", "#2fb8ff"][i], [-0.13 + i * 0.13, 0.25 + i * 0.11, 0.32], [0.04, 0.13, 0.04], [0, 0, 0], 0.015);
    },
  },
  {
    // Doble cresta naranja, barba y jersey a rayas bajo una parka verde
    skin: "#f1c7a5", jacket: "#5f7a3a", sleeve: "#5f7a3a", shirt: "#ffd400", pants: "#5a5570", band: "#8b85a5", boots: "#e02b20", laces: "#ffffff",
    hair: (b) => {
      mohawk(b, ["#ff6a1a", "#ffb21e"], 0.4, -0.11, 0.32);
      mohawk(b, ["#ffb21e", "#ff6a1a"], 0.4, 0.11, -0.32);
    },
    face: (b) => {
      eyes(b, "#c2491a");
      b.add(PG.head, "#e0591c", [0, -0.17, 0.06], [0.23, 0.17, 0.22]);
      b.add(PG.spike, "#e0591c", [0, -0.26, 0.16], [0.12, 0.24, 0.1], [Math.PI, 0, 0], 0.025);
      shout(b);
    },
    extra: (b) => {
      for (const y of [0.14, 0.3, 0.46]) b.add(GEO.box, DARK, [0, y, 0.262 + y * 0.03], [0.24, 0.065, 0.05], [0, 0, 0], 0);
      b.add(PG.torso, "#4d6430", [0, -0.2, -0.03], [1.12, 0.45, 0.95]);
      patch(b, [0.24, 0.45, 0.24], "#e02b20", 0.1);
    },
  },
];

type Geo = { solid: THREE.BufferGeometry; ink: THREE.BufferGeometry };
type Model = { torso: Geo; head: Geo; armL: Geo; armR: Geo; leg: Geo };
const cache = new Map<number, Model>();
function model(k: number): Model {
  const hit = cache.get(k);
  if (hit) return hit;
  const L = LOOKS[k];
  const part = (fn: (b: Builder) => void) => {
    const b = new Builder();
    b.kind = "none";
    fn(b);
    return b.merge();
  };
  const w = L.wide ?? 1;
  const torso = part((b) => {
    b.group([0, 0, 0], [0, 0, 0], () => {
      b.add(PG.torso, L.jacket, [0, 0, 0], [1.08, 1, 0.86]);
      // Camiseta que asoma por la chaqueta abierta, con solapas
      b.add(GEO.box, L.shirt, [0, 0.33, 0.225], [0.2, 0.56, 0.08], [-0.09, 0, 0], 0);
      for (const s of [-1, 1]) b.add(GEO.box, L.jacket, [s * 0.13, 0.52, 0.235], [0.1, 0.24, 0.06], [-0.1, 0, s * 0.4], 0.02);
      b.add(GEO.cyl, DARK, [0, 0.03, 0], [0.28, 0.08, 0.235], [0, 0, 0], 0.02);
      b.add(GEO.box, STUD, [0, 0.03, 0.24], [0.1, 0.08, 0.03], [0, 0, 0], 0.015);
      b.add(GEO.cyl, L.skin, [0, 0.7, 0.01], [0.09, 0.14, 0.09], [0, 0, 0], 0.02);
      // Collar de pinchos
      for (let i = 0; i < 6; i++) b.add(PG.spike, STUD, [Math.sin(i * 1.05) * 0.12, 0.7, Math.cos(i * 1.05) * 0.12], [0.022, 0.07, 0.022], [Math.PI / 2, 0, -i * 1.05], 0);
      if (L.skirt) {
        b.add(PG.skirt, L.skirt, [0, -0.13, 0]);
        for (let i = 0; i < 10; i++) b.add(GEO.box, i % 2 ? "#ffd400" : "#16402c", [Math.sin(i * 0.628) * 0.36, -0.13, Math.cos(i * 0.628) * 0.36], [0.05, 0.33, 0.03], [-0.38, i * 0.628, 0], 0);
      }
      L.extra(b);
    }, [w, 1, w]);
  });
  const head = part((b) => {
    b.add(PG.head, L.skin, [0, 0, 0], [0.275, 0.29, 0.275]);
    for (const s of [-1, 1]) b.add(GEO.ball, L.skin, [s * 0.275, -0.01, 0], [0.05, 0.075, 0.05], [0, 0, 0], 0.02);
    b.add(GEO.ball, L.skin, [0, -0.03, 0.285], [0.045, 0.05, 0.045], [0, 0, 0], 0.012);
    L.hair(b);
    L.face(b);
  });
  const arm = (s: 1 | -1) =>
    part((b) => {
      const bare = L.sleeve === L.skin;
      b.add(PG.limb, L.sleeve, [0, -0.25, 0], [0.095 * w, 0.125, 0.095 * w]);
      if (bare) {
        b.add(GEO.ball, L.jacket, [0, -0.02, 0], [0.13 * w, 0.12, 0.13 * w], [0, 0, 0], 0.025);
        b.add(GEO.cyl, "#2f6f9f", [0, -0.2, 0], [0.1 * w, 0.03, 0.1 * w], [0, 0, 0], 0); // tatuaje
      }
      b.add(GEO.cyl, DARK, [0, -0.46, 0], [0.105 * w, 0.09, 0.105 * w], [0, 0, 0], 0.02);
      for (let i = 0; i < 4; i++) b.add(PG.spike, STUD, [Math.sin(i * 1.57) * 0.1 * w, -0.46, Math.cos(i * 1.57) * 0.1 * w], [0.022, 0.07, 0.022], [Math.PI / 2, 0, -i * 1.57], 0);
      b.add(GEO.ball, L.skin, [0, -0.57, 0], [0.09, 0.095, 0.09]);
      if (s < 0) for (const x of [-0.04, 0.04]) b.add(GEO.cyl, L.skin, [x, -0.68, 0], [0.025, 0.14, 0.025], [0, 0, x * 5], 0.018); // dos dedos en alto
    });
  const leg = part((b) => {
    b.add(PG.limb, L.pants, [0, -0.25, 0], [0.115 * w, 0.13, 0.115 * w]);
    if (L.tartan) {
      for (const y of [-0.08, -0.22, -0.36]) b.add(GEO.cyl, L.band!, [0, y, 0], [0.12, 0.03, 0.12], [0, 0, 0], 0);
      for (let i = 0; i < 4; i++) b.add(GEO.box, i % 2 ? "#ffd400" : L.band!, [Math.sin(i * 1.57 + 0.78) * 0.113, -0.24, Math.cos(i * 1.57 + 0.78) * 0.113], [0.025, 0.42, 0.02], [0, i * 1.57 + 0.78, 0], 0);
    } else if (L.band) {
      // Rodilla rota / remiendo
      b.add(GEO.box, L.band, [0, -0.24, 0.105 * w], [0.13, 0.11, 0.03], [0, 0, 0.15], 0);
    }
    // Bota militar con cordones y suela
    b.add(GEO.cyl, L.boots, [0, -0.52, 0], [0.12, 0.2, 0.12]);
    b.add(PG.head, L.boots, [0, -0.62, 0.08], [0.12, 0.09, 0.19]);
    b.add(GEO.box, "#e9e4d6", [0, -0.69, 0.06], [0.23, 0.05, 0.38], [0, 0, 0], 0.02);
    for (const y of [-0.46, -0.53]) b.add(GEO.box, L.laces, [0, y, 0.12], [0.12, 0.025, 0.03], [0, 0, 0], 0);
  });
  const out = { torso, head, armL: arm(-1), armR: arm(1), leg };
  cache.set(k, out);
  return out;
}

function M({ g }: { g: Geo }) {
  return (
    <>
      <mesh geometry={g.solid} material={mat} castShadow />
      <mesh geometry={g.ink} material={inkMat} />
    </>
  );
}

export const Punk = forwardRef<PunkRefs, { variant: number }>(function Punk({ variant }, ref) {
  const r = ref as React.MutableRefObject<PunkRefs>;
  const k = ((variant % LOOKS.length) + LOOKS.length) % LOOKS.length;
  const m = model(k);
  const sh = 0.36 * (LOOKS[k].wide ?? 1);
  return (
    <group ref={(el) => r && (r.current.root = el)}>
      <group ref={(el) => r && (r.current.legL = el)} position={[-0.15, 0.72, 0]}>
        <M g={m.leg} />
      </group>
      <group ref={(el) => r && (r.current.legR = el)} position={[0.15, 0.72, 0]}>
        <M g={m.leg} />
      </group>
      <group ref={(el) => r && (r.current.body = el)} position={[0, 0.72, 0]}>
        <M g={m.torso} />
        <group ref={(el) => r && (r.current.head = el)} position={[0, 0.98, 0.03]} scale={1.12}>
          <M g={m.head} />
        </group>
        <group ref={(el) => r && (r.current.armL = el)} position={[-sh, 0.58, 0]} rotation={[0, 0, -0.25]}>
          <M g={m.armL} />
        </group>
        {/* Brazo derecho, el del cóctel */}
        <group ref={(el) => r && (r.current.arm = el)} position={[sh, 0.58, 0]}>
          <M g={m.armR} />
          <group ref={(el) => r && (r.current.bottle = el)} position={[0, -0.66, 0.02]}>
            <Molotov />
          </group>
        </group>
      </group>
    </group>
  );
});

// Poses: provocar (salta y agita los brazos), prender la mecha, lanzar (k de 0 a 1) y animar en grupo
export function posePunk(r: PunkRefs, mode: "taunt" | "light" | "throw" | "cheer", t: number, seed: number, k = 0) {
  if (!r.root || !r.arm) return;
  const T = t * (0.92 + (Math.abs(seed * 7) % 5) * 0.04) + seed * 1.7;
  const { body, head, armL, arm, legL, legR } = r;
  let y = 0;
  if (mode === "taunt" || mode === "cheer") {
    const hop = Math.abs(Math.sin(T * 5));
    y = mode === "taunt" ? hop * 0.28 : 0;
    // Alterna: puños arriba o un brazo en alto haciendo gestos
    const both = Math.sin(T * 0.9) > 0;
    arm.rotation.set(-2.5 + Math.sin(T * 10) * 0.45, 0, both ? 0.25 : 0.1);
    armL?.rotation.set(both ? -2.5 - Math.sin(T * 10) * 0.45 : -2.0 + Math.sin(T * 12) * 0.2, 0, both ? -0.25 : -0.5);
    body?.rotation.set(0.08 + hop * 0.1, Math.sin(T * 2.5) * 0.25, Math.sin(T * 5) * 0.08);
    head?.rotation.set(-0.35 + Math.sin(T * 10) * 0.16, Math.sin(T * 2.5) * 0.2, Math.sin(T * 5) * 0.12);
    legL?.rotation.set(-0.15 - hop * 0.7, 0, -0.12);
    legR?.rotation.set(0.1 + hop * 0.45, 0, 0.12);
  } else if (mode === "light") {
    // Botella delante del pecho y la otra mano prende la mecha
    arm.rotation.set(-1.25, 0, -0.35);
    armL?.rotation.set(-1.7 + Math.sin(T * 20) * 0.07, 0, 0.6);
    body?.rotation.set(0.18, 0, Math.sin(T * 4) * 0.04);
    head?.rotation.set(0.05, 0, Math.sin(T * 4) * 0.06);
    legL?.rotation.set(-0.12, 0, -0.18);
    legR?.rotation.set(0.12, 0, 0.18);
  } else {
    // Coge impulso hacia atrás y suelta el latigazo
    const back = Math.min(1, k / 0.55);
    const go = Math.max(0, (k - 0.55) / 0.45);
    arm.rotation.set(-1.25 - back * 2.3 + go * 2.6, 0, 0.15);
    armL?.rotation.set(-1.5 * back + go * 1.9, 0, -0.35);
    body?.rotation.set(-0.35 * back + go * 0.8, (-0.5 * back + go * 0.9), 0);
    head?.rotation.set(-0.15, 0, 0);
    legL?.rotation.set(-0.5 * back, 0, -0.1);
    legR?.rotation.set(0.45 * back, 0, 0.1);
    y = go * 0.12;
  }
  r.root.position.y = y;
}
