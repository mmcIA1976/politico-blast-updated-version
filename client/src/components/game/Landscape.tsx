import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { Builder, prep, type V3 } from "./toonBuild";
import { ground } from "./surface";
import { GAP_END, GAP_START, HELI_MOUNTAIN_SPAN, RIDES, type RideEvent } from "./rideConfig";

// Paisaje de las transiciones, distinto en cada ruta: campos de cultivo, arboledas, ganado y
// edificios. Todo va por copias (instancias) de unos pocos modelos y solo se envía a la tarjeta
// gráfica lo que cabe en pantalla, así que da igual lo largo que sea el recorrido.
const uT = { value: 0 };
const swayPatch = (m: THREE.Material) => {
  const base = m.onBeforeCompile;
  m.userData.sway = true;
  m.onBeforeCompile = function (this: THREE.Material, s, r) {
    base.call(m, s, r);
    s.uniforms.uT = uT;
    s.vertexShader = "uniform float uT;\n" + s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float sw = sin(uT * 1.6 + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.45) + 0.4 * sin(uT * 3.1 + instanceMatrix[3].z);
        transformed.x += sw * 0.012 * position.y * position.y;
      #endif`,
    );
  };
  return m;
};
const solidMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
solidMat.userData.grain = true;
const inkMat = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide });
const solidSway = swayPatch(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }));
solidSway.userData.grain = true;
const inkSway = swayPatch(new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }));

const G = {
  blob: prep(new THREE.IcosahedronGeometry(1, 1)),
  rock: prep(new THREE.IcosahedronGeometry(1, 0)),
  trunk: prep(new THREE.CylinderGeometry(0.7, 1, 1, 6).translate(0, 0.5, 0)),
  cyl: prep(new THREE.CylinderGeometry(1, 1, 1, 9).translate(0, 0.5, 0)),
  taper: prep(new THREE.CylinderGeometry(0.72, 1, 1, 10).translate(0, 0.5, 0)),
  cone: prep(new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0)),
  roof: prep(new THREE.ConeGeometry(0.7072, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0)),
  gable: prep(
    (() => {
      const s = new THREE.Shape();
      s.moveTo(-0.5, 0);
      s.lineTo(0.5, 0);
      s.lineTo(0, 1);
      s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    })(),
  ),
  box: prep(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)),
  disc: prep(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2)),
  blade: prep(new THREE.ConeGeometry(1, 1, 3).translate(0, 0.5, 0)),
};
G.roof.userData.roof = G.gable.userData.roof = true;
for (const k of ["blob", "rock", "cone", "blade"] as const) G[k].userData.round = true;
type Geo = { solid: THREE.BufferGeometry; ink: THREE.BufferGeometry };
const cache = new Map<string, Geo>();
const model = (key: string, fn: (b: Builder) => void): Geo => {
  let g = cache.get(key);
  if (!g) {
    const b = new Builder();
    b.leaves = true;
    fn(b);
    g = b.merge();
    cache.set(key, g);
  }
  return g;
};
// Sombra pintada en el suelo: mucho más barata que una de verdad
const SHADE = "#3f6a30";
const shade = (b: Builder, r: number, x = 0.35, z = 0.25, c = SHADE) => b.add(G.disc, c, [x * r, 0.03, z * r], [r * 1.15, 1, r * 0.85], [0, 0, 0], 0);

// ---------- Plantas, ganado y piezas pequeñas ----------
const MODELS: Record<string, { sway?: boolean; build: (b: Builder) => void }> = {
  oak: {
    sway: true,
    build: (b) => {
      shade(b, 1.7);
      b.add(G.trunk, "#6e4a30", [0, 0, 0], [0.24, 1.5, 0.24]);
      b.add(G.blob, "#3f7d3a", [0, 2.15, 0], [1.5, 1.05, 1.45]);
      b.add(G.blob, "#4f9446", [-0.5, 2.75, -0.35], [1.0, 0.75, 0.95], [0, 1, 0]);
      b.add(G.blob, "#68ab52", [0.45, 2.85, -0.1], [0.8, 0.6, 0.8], [0, 2, 0]);
    },
  },
  pine: {
    // Pino piñonero: tronco largo y copa de paraguas
    sway: true,
    build: (b) => {
      shade(b, 1.6);
      b.add(G.trunk, "#8a5636", [0, 0, 0], [0.2, 2.7, 0.2], [0, 0, 0.06]);
      b.add(G.trunk, "#8a5636", [-0.1, 1.7, 0], [0.11, 1.2, 0.11], [0, 0, 0.7], 0.03);
      b.add(G.blob, "#2f6f3c", [-0.15, 2.95, 0], [1.75, 0.55, 1.6]);
      b.add(G.blob, "#4a9147", [-0.35, 3.3, -0.15], [1.2, 0.4, 1.1], [0, 1, 0]);
    },
  },
  fir: {
    sway: true,
    build: (b) => {
      shade(b, 1.3);
      b.add(G.trunk, "#5f4230", [0, 0, 0], [0.18, 0.9, 0.18]);
      b.add(G.cone, "#2c6645", [0, 0.6, 0], [1.35, 1.6, 1.35]);
      b.add(G.cone, "#357a50", [0, 1.5, 0], [1.05, 1.45, 1.05], [0, 0.4, 0]);
      b.add(G.cone, "#48925f", [0, 2.35, 0], [0.72, 1.35, 0.72], [0, 0.8, 0]);
    },
  },
  poplar: {
    sway: true,
    build: (b) => {
      shade(b, 0.9, 0.9);
      b.add(G.trunk, "#b3a88c", [0, 0, 0], [0.15, 1.2, 0.15]);
      b.add(G.blob, "#7fae3e", [0, 2.7, 0], [0.72, 2.0, 0.72]);
      b.add(G.blob, "#a3c653", [-0.18, 3.5, -0.2], [0.45, 1.05, 0.45], [0, 1, 0], 0.02);
    },
  },
  cypress: {
    sway: true,
    build: (b) => {
      shade(b, 0.75, 1);
      b.add(G.trunk, "#5f4230", [0, 0, 0], [0.13, 0.5, 0.13]);
      b.add(G.blob, "#27573a", [0, 1.7, 0], [0.55, 1.5, 0.55]);
      b.add(G.cone, "#2f6b45", [0, 1.9, 0], [0.46, 2.2, 0.46]);
    },
  },
  eucalyptus: {
    sway: true,
    build: (b) => {
      shade(b, 1.3, 0.7);
      b.add(G.trunk, "#cdbfa5", [0, 0, 0], [0.17, 2.6, 0.17], [0, 0, -0.05]);
      b.add(G.blob, "#5d8f6b", [0.1, 3.0, 0], [0.95, 0.9, 0.95]);
      b.add(G.blob, "#79ab7e", [-0.5, 3.7, -0.1], [0.75, 0.75, 0.75], [0, 1, 0]);
      b.add(G.blob, "#8dbb88", [0.45, 4.1, 0], [0.62, 0.65, 0.62], [0, 2, 0]);
    },
  },
  olive: {
    sway: true,
    build: (b) => {
      shade(b, 1.15, 0.25, 0.2, "#5f6a35");
      b.add(G.trunk, "#7d6a52", [-0.1, 0, 0], [0.22, 0.95, 0.2], [0, 0, 0.3]);
      b.add(G.trunk, "#7d6a52", [0.12, 0, 0], [0.18, 0.95, 0.17], [0, 0, -0.35]);
      b.add(G.blob, "#7d9560", [-0.35, 1.35, 0], [0.85, 0.62, 0.85]);
      b.add(G.blob, "#9aaf78", [0.42, 1.5, -0.1], [0.72, 0.56, 0.72], [0, 1, 0]);
    },
  },
  orange: {
    sway: true,
    build: (b) => {
      shade(b, 1.05, 0.25);
      b.add(G.trunk, "#6e4a30", [0, 0, 0], [0.14, 0.7, 0.14]);
      b.add(G.blob, "#2f7d3a", [0, 1.35, 0], [1.02, 0.92, 1.02]);
      b.add(G.blob, "#4a9a45", [-0.2, 1.85, -0.2], [0.65, 0.42, 0.65], [0, 1, 0], 0);
      for (const [a, y] of [[-1.6, 1.3], [-0.9, 1.65], [-2.3, 1.7], [-1.3, 2.05], [-0.2, 1.4], [-2.9, 1.35], [-1.9, 0.95]]) b.add(G.rock, "#ff8a1e", [Math.cos(a) * 0.98 * Math.cos((y - 1.35) * 0.9), y, Math.sin(a) * 0.98 * Math.cos((y - 1.35) * 0.9)], [0.13, 0.13, 0.13], [0, 0, 0], 0);
    },
  },
  palm: {
    sway: true,
    build: (b) => {
      shade(b, 1.2, 0.8);
      b.add(G.trunk, "#a07b4f", [0, 0, 0], [0.22, 3.4, 0.22], [0, 0, 0.05]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.group([-0.16, 3.4, 0], [0, a, 0], () => {
          b.add(G.blade, i % 2 ? "#3f8f45" : "#5cab4c", [0, 0.1, 0], [0.26, 1.15, 0.07], [1.15, 0, 0], 0.03);
          b.add(G.blade, i % 2 ? "#3f8f45" : "#5cab4c", [0, 0.55, 1.0], [0.24, 1.1, 0.06], [2.1, 0, 0], 0.03);
        });
      }
      b.add(G.rock, "#e08a2a", [-0.16, 3.25, -0.2], [0.24, 0.26, 0.2], [0, 0, 0], 0.03);
    },
  },
  bush: {
    sway: true,
    build: (b) => {
      b.add(G.blob, "#4f8f42", [0, 0.3, 0], [0.62, 0.45, 0.55]);
      b.add(G.rock, "#74b055", [-0.2, 0.55, -0.15], [0.35, 0.26, 0.32], [0, 1, 0], 0.03);
    },
  },
  oleander: {
    // Adelfa de mediana
    sway: true,
    build: (b) => {
      b.add(G.blob, "#3f7d45", [0, 0.45, 0], [0.7, 0.6, 0.65]);
      for (let i = 0; i < 6; i++) b.add(G.rock, i % 2 ? "#ff7fb0" : "#ffb3d0", [Math.cos(i * 1.05) * 0.5, 0.65 + (i % 3) * 0.16, Math.sin(i * 1.05) * 0.45], [0.13, 0.11, 0.13], [0, 0, 0], 0);
    },
  },
  tuft: {
    sway: true,
    build: (b) => {
      for (let i = 0; i < 5; i++) b.add(G.blade, i % 2 ? "#4f8f3a" : "#8cc455", [(i - 2) * 0.1, 0, (i % 2) * 0.12], [0.06, 0.45 + (i % 3) * 0.14, 0.06], [0, i, (2 - i) * 0.16], 0);
    },
  },
  poppy: {
    sway: true,
    build: (b) => {
      for (let i = 0; i < 5; i++) {
        const x = Math.cos(i * 1.3) * 0.32, z = Math.sin(i * 1.3) * 0.32, h = 0.35 + (i % 3) * 0.1;
        b.add(G.blade, "#4f8f3a", [x, 0, z], [0.035, h, 0.035], [0, 0, 0], 0);
        b.add(G.rock, "#ee2f24", [x, h, z], [0.12, 0.07, 0.12], [0, i, 0], 0);
      }
    },
  },
  daisy: {
    sway: true,
    build: (b) => {
      for (let i = 0; i < 5; i++) {
        const x = Math.cos(i * 1.3) * 0.34, z = Math.sin(i * 1.3) * 0.34, h = 0.28 + (i % 3) * 0.08;
        b.add(G.rock, "#ffffff", [x, h, z], [0.12, 0.04, 0.12], [0, i, 0], 0);
        b.add(G.rock, "#ffd23a", [x, h + 0.04, z], [0.05, 0.03, 0.05], [0, 0, 0], 0);
      }
    },
  },
  rock: {
    build: (b) => {
      b.add(G.rock, "#a39d92", [0, 0.18, 0], [0.55, 0.38, 0.45], [0.2, 0.6, 0]);
      b.add(G.rock, "#8a847b", [0.45, 0.1, 0.2], [0.28, 0.22, 0.26], [0, 1.4, 0.3]);
    },
  },
  bale: {
    build: (b) => {
      shade(b, 0.9, 0.3, 0.2, "#8f7a2e");
      b.group([0, 0.62, 0], [0, 0, Math.PI / 2], () => {
        b.add(G.cyl, "#e8c35a", [0, -0.55, 0], [0.62, 1.1, 0.62]);
        for (const y of [-0.3, 0.02, 0.32]) b.add(G.cyl, "#c49a35", [0, y, 0], [0.635, 0.05, 0.635], [0, 0, 0], 0);
      });
    },
  },
  wall: {
    // Muro de piedra seca (4 m)
    build: (b) => {
      const c = ["#a8a196", "#8f887e", "#bab3a6"];
      for (let i = 0; i < 6; i++) b.add(G.rock, c[i % 3], [0, 0.22, -1.7 + i * 0.68], [0.28, 0.3 + (i % 2) * 0.05, 0.42], [0, i, 0], 0.035);
      for (let i = 0; i < 5; i++) b.add(G.rock, c[(i + 1) % 3], [0, 0.58, -1.35 + i * 0.68], [0.24, 0.2, 0.38], [0, i * 2, 0], 0.035);
    },
  },
  fence: {
    // Valla de madera de dehesa (4 m)
    build: (b) => {
      for (const z of [-1.9, 0]) b.add(G.box, "#8a6440", [0, 0, z], [0.15, 1.15, 0.15], [0, 0, 0.03], 0.03);
      for (const y of [0.4, 0.8]) b.add(G.box, "#a87c50", [0, y, 0], [0.07, 0.12, 4], [0, 0, 0], 0.025);
    },
  },
  cow: { build: (b) => cattle(b, "#f4efe4", "#2b2430", "#f0a8a0", 0.25) },
  cowBrown: { build: (b) => cattle(b, "#b9713c", "#8f5228", "#f0c8a8", 0.25) },
  bull: { build: (b) => cattle(b, "#2b2430", "#3a313f", "#4a3f4e", 0.45) },
  sheep: {
    build: (b) => {
      shade(b, 0.6, 0.2);
      b.add(G.blob, "#f6f0e2", [0, 0.62, 0], [0.42, 0.4, 0.62]);
      b.add(G.rock, "#2f2a33", [0, 0.6, 0.66], [0.17, 0.24, 0.2], [0.5, 0, 0], 0.03);
      b.add(G.rock, "#f6f0e2", [0, 0.86, 0.5], [0.2, 0.14, 0.2], [0, 0, 0], 0.02);
      for (const x of [-0.18, 0.18]) for (const z of [-0.32, 0.32]) b.add(G.box, "#2f2a33", [x, 0, z], [0.09, 0.34, 0.09], [0, 0, 0], 0.02);
    },
  },
  hill: {
    build: (b) => {
      b.add(G.blob, "#7aa85a", [0, -0.35, 0], [1.4, 1, 1], [0, 0, 0], 0);
      b.add(G.blob, "#8cb866", [0.7, -0.42, 0.3], [0.9, 0.8, 0.8], [0, 1, 0], 0);
    },
  },
};
function cattle(b: Builder, coat: string, spots: string, nose: string, horn: number) {
  shade(b, 1.0, 0.2);
  b.add(G.blob, coat, [0, 1.0, 0], [0.48, 0.5, 0.95]);
  b.add(G.blob, spots, [0.12, 1.2, -0.25], [0.42, 0.36, 0.42], [0, 1, 0], 0);
  if (horn > 0.3) b.add(G.blob, coat, [0, 1.28, 0.42], [0.42, 0.42, 0.45], [0, 0, 0], 0.03); // morrillo
  // Pastando
  b.add(G.box, coat, [0, 0.72, 0.85], [0.3, 0.55, 0.32], [0.9, 0, 0]);
  b.add(G.box, coat, [0, 0.4, 1.22], [0.3, 0.36, 0.42], [0.35, 0, 0]);
  b.add(G.box, nose, [0, 0.3, 1.38], [0.24, 0.16, 0.2], [0.35, 0, 0], 0.02);
  for (const s of [-1, 1]) {
    b.add(G.blade, "#f2ead6", [s * 0.17, 0.74, 1.18], [0.07, horn + 0.12, 0.07], [0.25, 0, -s * 0.95], 0.02);
    for (const z of [-0.6, 0.5]) b.add(G.box, coat, [s * 0.26, 0, z], [0.17, 0.72, 0.18], [0, 0, 0], 0.03);
  }
  b.add(G.box, spots, [0, 0.5, -0.98], [0.06, 0.75, 0.06], [-0.12, 0, 0], 0.02);
}

// ---------- Edificios y grandes piezas ----------
const windows = (b: Builder, w: number, d: number, ys: number[], n: number, c = "#4a6a7d") => {
  for (const y of ys) for (let i = 0; i < n; i++) b.add(G.box, c, [(i - (n - 1) / 2) * (w / n), y, -d / 2 - 0.02], [0.42, 0.55, 0.06], [0, 0, 0], 0.03);
};
const LANDMARKS: Record<string, (b: Builder) => void> = {
  farm: (b) => {
    // Casa de piedra con chimenea y cobertizo
    shade(b, 4, 0.2);
    b.add(G.box, "#cfc5b0", [0, 0, 0], [5.2, 2.7, 3.8]);
    b.add(G.gable, "#c0562f", [0, 2.7, 0], [5.9, 1.5, 4.3]);
    b.add(G.box, "#a89c88", [1.6, 3.2, 0.6], [0.6, 1.3, 0.6]);
    b.add(G.box, "#7a4a2a", [0, 0, -1.92], [0.95, 1.7, 0.08], [0, 0, 0], 0.03);
    windows(b, 6.2, 3.8, [1.3], 2);
    b.add(G.box, "#b5aa95", [-4.2, 0, 0.5], [3, 1.7, 2.8]);
    b.add(G.box, "#a34a2a", [-4.2, 1.75, 0.5], [3.4, 0.18, 3.2], [0, 0, 0.12]);
  },
  horreo: (b) => {
    // Hórreo gallego sobre pilares
    shade(b, 2.6, 0.2);
    for (const x of [-1.5, 0, 1.5]) for (const z of [-0.55, 0.55]) {
      b.add(G.taper, "#a9a59c", [x, 0, z], [0.2, 1.1, 0.2]);
      b.add(G.cyl, "#8f8b82", [x, 1.1, z], [0.42, 0.12, 0.42], [0, 0, 0], 0.03);
    }
    b.add(G.box, "#b5b0a5", [0, 1.22, 0], [4.2, 0.2, 1.8]);
    b.add(G.box, "#a3683c", [0, 1.42, 0], [3.9, 1.25, 1.5]);
    for (let i = 0; i < 9; i++) b.add(G.box, "#6e4224", [-1.75 + i * 0.44, 1.46, -0.77], [0.08, 1.15, 0.04], [0, 0, 0], 0);
    b.group([0, 2.67, 0], [0, Math.PI / 2, 0], () => b.add(G.gable, "#b8522d", [0, 0, 0], [2.2, 0.85, 4.5]));
    b.add(G.box, "#cfcabf", [-2.15, 3.45, 0], [0.12, 0.6, 0.12], [0, 0, 0], 0.03);
    b.add(G.box, "#cfcabf", [-2.15, 3.72, 0], [0.12, 0.12, 0.42], [0, 0, 0], 0.03);
  },
  masia: (b) => {
    // Masía de dos plantas con porche de arcos
    shade(b, 4.6, 0.2);
    b.add(G.box, "#ecd9ad", [0, 0, 0], [6, 4.2, 4.6]);
    b.add(G.gable, "#c65f34", [0, 4.2, 0], [6.8, 1.3, 5.2]);
    windows(b, 6, 4.6, [2.7], 3, "#3f6f5a");
    b.add(G.cyl, "#6e4224", [0, 0, -2.25], [0.7, 2.0, 0.12], [0, 0, 0], 0.03);
    for (const x of [-1.9, 1.9]) b.add(G.box, "#3f6f5a", [x, 0.9, -2.32], [0.7, 1.0, 0.06], [0, 0, 0], 0.03);
    b.add(G.box, "#f4ecd6", [4.4, 0, 0.4], [2.8, 2.2, 3.4]);
    b.add(G.box, "#c65f34", [4.4, 2.25, 0.4], [3.2, 0.18, 3.8], [0, 0, -0.13]);
    b.add(G.box, "#b98a4a", [-4.3, 0, -1.4], [1.4, 0.8, 1.0]);
  },
  barraca: (b) => {
    // Barraca de la huerta: blanca, con tejado de paja muy empinado
    shade(b, 3, 0.2);
    b.add(G.box, "#fbf7ec", [0, 0, 0], [3.4, 1.5, 5]);
    b.add(G.gable, "#c79a4a", [0, 1.35, 0], [4.3, 3.2, 5.4]);
    b.add(G.gable, "#fbf7ec", [0, 1.45, -2.62], [2.9, 2.3, 0.3], [0, 0, 0], 0.02);
    b.add(G.box, "#2f6f9f", [0, 0, -2.6], [0.9, 1.6, 0.12], [0, 0, 0], 0.03);
    b.add(G.box, "#2f6f9f", [0, 2.2, -2.8], [0.5, 0.5, 0.06], [0, 0, 0], 0.03);
    b.add(G.box, "#6e4224", [0, 4.4, -2.6], [0.1, 0.8, 0.1], [0, 0, 0], 0.03);
    b.add(G.box, "#6e4224", [0, 4.8, -2.6], [0.5, 0.1, 0.1], [0, 0, 0], 0.03);
  },
  caserio: (b) => {
    // Caserío vasco: entramado de madera rojo
    shade(b, 4.4, 0.2);
    b.add(G.box, "#f7f2e4", [0, 0, 0], [6.4, 3.4, 4.6]);
    b.add(G.box, "#b3ab9c", [0, 0, 0], [6.5, 1.3, 4.7]);
    b.add(G.gable, "#a8482a", [0, 3.4, 0], [7.8, 1.7, 5.4]);
    b.add(G.gable, "#f7f2e4", [0, 3.42, -2.62], [5.6, 1.15, 0.2], [0, 0, 0], 0);
    for (let i = 0; i < 6; i++) b.add(G.box, "#8f2f22", [-2.6 + i * 1.04, 1.4, -2.34], [0.16, 2, 0.08], [0, 0, 0], 0);
    for (const y of [1.4, 2.4, 3.3]) b.add(G.box, "#8f2f22", [0, y, -2.35], [6.3, 0.16, 0.08], [0, 0, 0], 0);
    b.add(G.box, "#4a2f22", [0, 0, -2.38], [1.4, 1.25, 0.08], [0, 0, 0], 0.02);
  },
  village: (b) => {
    // Pueblo blanco con su iglesia
    shade(b, 7, 0.15);
    const c = ["#fffaf0", "#f7eeda", "#fdf4e2"];
    [[-4.5, 0, 2.6, 2.6, 2.6], [-2, 1.4, 2.4, 3.2, 2.6], [1.0, -0.6, 2.6, 2.4, 2.4], [3.8, 0.8, 2.8, 2.9, 2.8], [-3.6, 3.3, 2.6, 2.8, 2.4], [0.8, 3.6, 2.8, 3.1, 2.6], [5.6, 3.4, 2.4, 2.5, 2.4]].forEach(([x, z, w, h, d], i) => {
      b.add(G.box, c[i % 3], [x, 0, z], [w, h, d]);
      b.add(i % 2 ? G.gable : G.roof, i % 3 ? "#c8643a" : "#b5532d", [x, h, z], [w * 1.12, 0.8, d * 1.12]);
      b.add(G.box, "#6e4a30", [x - 0.4, 0, z - d / 2 - 0.02], [0.55, 1.2, 0.06], [0, 0, 0], 0.02);
      b.add(G.box, "#4a6a7d", [x + 0.55, h * 0.55, z - d / 2 - 0.02], [0.42, 0.5, 0.06], [0, 0, 0], 0.02);
    });
    b.add(G.box, "#f3e2b8", [-0.6, 0, 6.2], [3, 3.8, 3.4]);
    b.add(G.gable, "#b5532d", [-0.6, 3.8, 6.2], [3.4, 1.2, 3.8]);
    b.add(G.box, "#f3e2b8", [-2.7, 0, 5.4], [1.5, 6.2, 1.5]);
    b.add(G.box, "#4a3a40", [-2.7, 4.7, 4.62], [0.6, 0.9, 0.06], [0, 0, 0], 0.02);
    b.add(G.roof, "#c8643a", [-2.7, 6.2, 5.4], [1.9, 1.3, 1.9]);
  },
  castle: (b) => {
    // Castillo en su cerro
    b.add(G.blob, "#a89a5e", [0, -1.2, 0], [9, 3.6, 7], [0, 0.4, 0]);
    b.add(G.blob, "#8f8450", [3.5, -1.6, -2], [6, 3, 5], [0, 1, 0], 0);
    for (const [x, z] of [[4, -3.8], [-5, -3.4], [0.5, -5]]) b.add(G.rock, "#9a9284", [x, 0.6, z], [1, 0.8, 0.8], [x, z, 0]);
    b.group([0, 2.1, 0], [0, 0.25, 0], () => {
      b.add(G.box, "#d3bd8c", [0, 0, 0], [6, 2.4, 4.4]);
      for (let i = 0; i < 7; i++) b.add(G.box, "#d3bd8c", [-2.7 + i * 0.9, 2.4, -2.1], [0.5, 0.45, 0.3], [0, 0, 0], 0.03);
      for (const x of [-3, 3]) for (const z of [-2.2, 2.2]) {
        b.add(G.taper, "#c4ab77", [x, 0, z], [1.05, 3.6, 1.05]);
        b.add(G.cyl, "#d9c594", [x, 3.5, z], [0.95, 0.6, 0.95]);
      }
      b.add(G.box, "#c4ab77", [0.6, 0, 0.6], [2, 5.4, 2]);
      b.add(G.box, "#d9c594", [0.6, 5.4, 0.6], [2.4, 0.5, 2.4]);
      b.add(G.box, "#4a3426", [0, 0, -2.25], [1.2, 1.6, 0.1], [0, 0, 0], 0.03);
      b.add(G.box, "#6a6472", [0.6, 5.9, 0.6], [0.09, 1.9, 0.09], [0, 0, 0], 0.02);
      b.add(G.box, "#e02b20", [1.2, 6.9, 0.6], [1.2, 0.75, 0.05], [0, 0, 0], 0.03);
    });
  },
  windmill: (b) => {
    // Molino manchego (las aspas van aparte)
    shade(b, 2.4, 0.4);
    b.add(G.cyl, "#fbf7ec", [0, 0, 0], [1.75, 4.2, 1.75]);
    b.add(G.cyl, "#2f6fb0", [0, 0, 0], [1.79, 0.6, 1.79], [0, 0, 0], 0);
    b.add(G.cone, "#4a4552", [0, 4.2, 0], [2.05, 1.7, 2.05]);
    b.add(G.box, "#6e4224", [0, 0, -1.72], [0.85, 1.6, 0.16], [0, 0, 0], 0.03);
    b.add(G.box, "#4a3a40", [-0.7, 2.6, -1.58], [0.4, 0.45, 0.1], [0, 0.4, 0], 0.02);
    b.add(G.box, "#6e4224", [0, 4.25, -1.9], [0.22, 0.22, 1.4], [0, 0, 0], 0.03);
  },
  turbine: (b) => {
    shade(b, 1.2, 1.6);
    b.add(G.taper, "#f7f8fa", [0, 0, 0], [0.42, 11, 0.42]);
    b.add(G.box, "#e6e9ee", [0, 10.8, 0.3], [0.75, 0.75, 1.9]);
    b.add(G.cyl, "#c9ccd6", [0, 0, 0], [0.8, 0.25, 0.8]);
  },
  station: (b) => {
    // Gasolinera de carretera
    shade(b, 5, 0.15);
    b.add(G.box, "#8b8794", [0, 0, 0], [11, 0.06, 8], [0, 0, 0], 0);
    b.add(G.box, "#f4f1e6", [2.8, 0, 2], [4.6, 2.5, 3]);
    b.add(G.box, "#5fb0cc", [2.8, 0.7, 0.48], [3.8, 1.3, 0.06], [0, 0, 0], 0.03);
    b.add(G.box, "#e02b20", [2.8, 2.5, 2], [4.9, 0.4, 3.3]);
    b.add(G.box, "#e02b20", [-2.2, 3.1, -1], [5.4, 0.5, 3.8]);
    b.add(G.box, "#ffffff", [-2.2, 3.22, -2.93], [5.4, 0.2, 0.05], [0, 0, 0], 0);
    for (const x of [-4.2, -0.2]) b.add(G.box, "#f4f1e6", [x, 0, -1], [0.28, 3.1, 0.28]);
    for (const x of [-3, -1.4]) {
      b.add(G.box, "#ffd23a", [x, 0.05, -1], [0.65, 1.35, 0.5]);
      b.add(G.box, "#2b2732", [x, 0.8, -1.27], [0.42, 0.35, 0.05], [0, 0, 0], 0);
    }
    b.add(G.box, "#6a6472", [5.2, 0, -3], [0.2, 4, 0.2]);
    b.add(G.box, "#ffd23a", [5.2, 3.4, -3], [1.6, 1.5, 0.25]);
    b.add(G.cyl, "#e02b20", [5.2, 3.85, -3.14], [0.36, 0.5, 0.05], [0, 0, 0], 0);
  },
  billboard: (b) => {
    // Andamio de la silueta gigante (el dibujo va aparte)
    shade(b, 3.6, 0.3);
    for (const x of [-1.8, 0, 1.8]) {
      b.add(G.box, "#5a5663", [x, 0, 0.5], [0.2, 6.2, 0.2], [0, 0, 0], 0.03);
      b.add(G.box, "#5a5663", [x, 0, 2.7], [0.16, 6, 0.16], [-0.42, 0, 0], 0.03);
    }
    for (const y of [1.4, 3.4, 5.4]) b.add(G.box, "#6e6977", [0, y, 0.5], [4.6, 0.15, 0.15], [0, 0, 0], 0.03);
  },
};
const ROTORS: Record<string, { at: V3; speed: number; build: (b: Builder) => void }> = {
  windmill: {
    at: [0, 4.35, -2.6],
    speed: 0.7,
    build: (b) => {
      for (let i = 0; i < 4; i++)
        b.group([0, 0, 0], [0, 0, (i * Math.PI) / 2], () => {
          b.add(G.box, "#6e4224", [0, 0, 0], [0.13, 3.5, 0.1], [0, 0, 0], 0.025);
          b.add(G.box, "#f7efd8", [0.38, 0.8, 0], [0.7, 2.6, 0.05], [0, 0, 0], 0.03);
          for (let k = 0; k < 4; k++) b.add(G.box, "#6e4224", [0.38, 1.05 + k * 0.62, -0.04], [0.7, 0.07, 0.04], [0, 0, 0], 0);
        });
    },
  },
  turbine: {
    at: [0, 11.1, -0.85],
    speed: 1.5,
    build: (b) => {
      b.add(G.rock, "#ffffff", [0, 0, 0], [0.38, 0.38, 0.38]);
      for (let i = 0; i < 3; i++)
        b.group([0, 0, 0], [0, 0, (i * Math.PI * 2) / 3], () => {
          b.add(G.blade, "#ffffff", [0, 0.2, 0], [0.34, 5.4, 0.1], [0, 0, 0], 0.04);
          b.add(G.box, "#e02b20", [0, 4.3, 0], [0.16, 0.5, 0.12], [0, 0, 0], 0);
        });
    },
  },
};

// Silueta gigante de carretera, invención del juego: «El Promesas»
let promesas: THREE.Material | null = null;
const promesasGeo = new THREE.PlaneGeometry(7, 8.4).rotateY(Math.PI).translate(0, 4.6, 0.3);
function promesasMat() {
  if (promesas) return promesas;
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 768;
  const g = c.getContext("2d")!;
  g.lineJoin = g.lineCap = "round";
  g.strokeStyle = "#140d12";
  const shape = (fill: string, pts: number[], w = 14) => {
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath();
    g.fillStyle = fill;
    g.lineWidth = w;
    g.stroke();
    g.fill();
  };
  // Brazo señalando al horizonte, cuerpo trajeado
  shape("#274a9c", [380, 350, 560, 235, 590, 285, 430, 440]);
  shape("#f1c7a5", [560, 238, 628, 196, 636, 212, 612, 246, 622, 262, 590, 286]);
  shape("#274a9c", [130, 640, 118, 400, 190, 325, 390, 325, 452, 400, 440, 640]);
  shape("#ffffff", [235, 325, 345, 325, 292, 470], 10);
  shape("#e02b20", [276, 335, 306, 335, 318, 480, 290, 520, 264, 480], 9);
  shape("#1d3a7d", [118, 400, 60, 520, 120, 575, 175, 540, 150, 430]);
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(235, 328);
  g.lineTo(290, 520);
  g.lineTo(290, 636);
  g.stroke();
  // Cabeza, tupé, sonrisa y nariz de mentiroso
  g.fillStyle = "#f1c7a5";
  g.lineWidth = 14;
  g.beginPath();
  g.ellipse(290, 205, 112, 128, 0, 0, 7);
  g.stroke();
  g.fill();
  shape("#6b3a1e", [172, 190, 165, 110, 215, 52, 320, 40, 420, 78, 400, 120, 330, 112, 230, 128, 205, 200], 12);
  shape("#f1c7a5", [330, 205, 505, 178, 508, 202, 330, 243], 10);
  g.fillStyle = "#ffffff";
  for (const x of [258, 332]) {
    g.beginPath();
    g.ellipse(x, 178, 22, 26, 0, 0, 7);
    g.lineWidth = 7;
    g.stroke();
    g.fill();
    g.fillStyle = "#140d12";
    g.beginPath();
    g.arc(x + 7, 181, 10, 0, 7);
    g.fill();
    g.fillStyle = "#ffffff";
  }
  g.beginPath();
  g.moveTo(225, 256);
  g.quadraticCurveTo(290, 325, 362, 256);
  g.closePath();
  g.lineWidth = 9;
  g.stroke();
  g.fill();
  // Cartela
  g.fillStyle = "#140d12";
  g.fillRect(18, 610, 604, 150);
  g.fillStyle = "#ffd23a";
  g.fillRect(30, 622, 580, 126);
  g.fillStyle = "#140d12";
  g.font = "900 78px Impact, 'Arial Black', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("PROMETIDO, ¿EH?", 320, 690, 550);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  promesas = new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp, alphaTest: 0.5, side: THREE.DoubleSide });
  return promesas;
}

// ---------- Texturas de cultivo ----------
type Crop = "wheat" | "plough" | "green" | "sunflower" | "vine" | "meadow" | "lavender";
const cropMats = new Map<Crop, THREE.Material>();
function cropMat(k: Crop) {
  const hit = cropMats.get(k);
  if (hit) return hit;
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  let s = 91 + k.length * 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const base = { wheat: "#dcb24a", plough: "#9a6a42", green: "#7db24a", sunflower: "#6f9a3a", vine: "#b98a58", meadow: "#8cc058", lavender: "#8aa25a" }[k];
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  const rows = (n: number, w: number, col: string) => {
    g.fillStyle = col;
    for (let i = 0; i < n; i++) g.fillRect((i + 0.5) * (S / n) - w / 2, 0, w, S);
  };
  const specks = (n: number, cols: string[], w: number, h: number) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.fillRect(r() * (S - w), r() * (S - h), w, h);
    }
  };
  if (k === "wheat") {
    rows(8, 7, "#c4962f");
    specks(420, ["#f3d274", "#b98a28", "#e8c05a"], 3, 12);
  } else if (k === "plough") {
    rows(8, 14, "#7a4f2e");
    rows(8, 4, "#b98458");
    specks(110, ["#6a4326", "#b08058"], 6, 5);
  } else if (k === "green") {
    rows(8, 17, "#4f8f38");
    specks(260, ["#9fd06a", "#3f7a2e"], 6, 6);
  } else if (k === "meadow") specks(300, ["#a5d46c", "#77ab48", "#b9e080"], 3, 9);
  else {
    // Filas de matas o de flores
    const n = 6;
    const cols = k === "sunflower" ? ["#ffcf1f", "#ffb400"] : k === "vine" ? ["#4f8a34", "#6aa544"] : ["#8a63c9", "#a37fe0"];
    for (let i = 0; i < n; i++) for (let j = 0; j < (k === "sunflower" ? 6 : 12); j++) {
      const x = (i + 0.5) * (S / n), y = (j + 0.5) * (S / (k === "sunflower" ? 6 : 12)) + (i % 2) * 6 - 3;
      g.fillStyle = "rgba(30,40,15,0.35)";
      g.beginPath();
      g.arc(x + 4, y + 4, 14, 0, 7);
      g.fill();
      g.fillStyle = cols[(i + j) % 2];
      g.beginPath();
      g.arc(x, y, 13, 0, 7);
      g.fill();
      if (k === "sunflower") {
        g.fillStyle = "#6b3f1c";
        g.beginPath();
        g.arc(x, y, 6, 0, 7);
        g.fill();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  ground(t, { relief: 2.2, untile: k === "meadow" || k === "wheat" ? 1 : 0, kind: "none" });
  const m = new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  cropMats.set(k, m);
  return m;
}

// ---------- Rutas ----------
type Route = { trees: string[]; grove: string; crops: Crop[]; small: string[]; border: string; herd: string[]; landmarks: string[] };
export const GROUND: Record<number, [string, string]> = {
  1: ["#74b04c", "#64a042"],
  2: ["#a3b254", "#93a248"],
  3: ["#93b04e", "#83a044"],
  4: ["#a9ab54", "#999a48"],
  5: ["#a2a850", "#929846"],
  6: ["#66aa4c", "#579a42"],
};
const ROUTES: Record<number, Route> = {
  1: { trees: ["oak", "eucalyptus", "oak", "pine"], grove: "eucalyptus", crops: ["meadow", "green", "meadow"], small: ["tuft", "tuft", "daisy", "bush", "rock"], border: "wall", herd: ["cow", "cowBrown"], landmarks: ["horreo", "farm", "turbine", "station", "billboard", "village"] },
  2: { trees: ["oak", "poplar", "pine", "poplar"], grove: "poplar", crops: ["wheat", "plough", "wheat", "sunflower"], small: ["tuft", "poppy", "poppy", "rock", "bush"], border: "wall", herd: ["sheep", "bull"], landmarks: ["castle", "windmill", "turbine", "village", "billboard", "station"] },
  3: { trees: ["pine", "cypress", "palm", "pine"], grove: "orange", crops: ["vine", "green", "vine", "plough"], small: ["tuft", "oleander", "poppy", "rock", "oleander"], border: "fence", herd: ["bull", "sheep"], landmarks: ["masia", "barraca", "billboard", "castle", "station", "barraca", "village"] },
  4: { trees: ["olive", "oak", "cypress"], grove: "olive", crops: ["sunflower", "wheat", "plough"], small: ["tuft", "poppy", "rock"], border: "fence", herd: ["bull"], landmarks: ["village", "windmill", "castle", "windmill", "turbine"] },
  5: { trees: ["olive", "oak", "poplar"], grove: "olive", crops: ["wheat", "lavender", "green", "plough", "sunflower"], small: ["tuft", "rock", "bush"], border: "wall", herd: ["bull", "sheep"], landmarks: ["village", "farm", "windmill", "farm"] },
  6: { trees: ["fir", "oak", "fir", "fir"], grove: "fir", crops: ["meadow", "green", "meadow"], small: ["tuft", "daisy", "daisy", "bush", "rock"], border: "fence", herd: ["sheep", "cowBrown"], landmarks: ["caserio", "turbine", "caserio", "billboard", "station", "farm"] },
};

type Item = { x: number; z: number; s: number; rot: number; tone: number };
type Mark = { kind: string; x: number; z: number; rot: number };
type Field = { crop: Crop; x0: number; x1: number; z0: number; z1: number; turn: boolean };

function layout(from: number, course: RideEvent[], length: number) {
  const route = ROUTES[from] ?? ROUTES[1];
  const vehicle = RIDES[from]?.vehicle;
  let s = from * 5231 + 77;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5; i++) r();
  const pick = (a: number, b: number) => a + r() * (b - a);
  const items = new Map<string, Item[]>();
  const put = (k: string, x: number, z: number, scale = 1, rot = r() * Math.PI * 2) => {
    if (!items.has(k)) items.set(k, []);
    items.get(k)!.push({ x, z, s: scale, rot, tone: 0.86 + r() * 0.24 });
  };
  const marks: Mark[] = [];
  const fields: Field[] = [];
  // Cortes: ríos y, en helicóptero, las montañas de los puentes
  const cuts: [number, number][] = [];
  for (const e of course) {
    if (e.kind === "jump") cuts.push([e.z + GAP_START - 1.6, e.z + GAP_END + 1.6]);
    if (e.kind === "bridge") cuts.push([e.z + HELI_MOUNTAIN_SPAN[0] - 4, e.z + HELI_MOUNTAIN_SPAN[1] + 4]);
  }
  cuts.sort((a, b) => a[0] - b[0]);
  const stretches: [number, number][] = [];
  let a0 = -30;
  for (const [c0, c1] of cuts) {
    if (c0 - a0 > 6) stretches.push([a0, c0]);
    a0 = Math.max(a0, c1);
  }
  stretches.push([a0, length + 85]);

  const air = vehicle === "heli";
  const near = air ? 21 : vehicle === "avion" ? 12.5 : 17;
  const bands: [number, number][] = [[near, near + 27], [near + 29, 90]];
  let markI = Math.floor(r() * route.landmarks.length);
  let cropI = 0;
  let herdI = 0;
  const signs = [70, Math.round(length * 0.45), Math.round(length * 0.8)];
  bands.forEach(([x0, x1], band) => {
    if (band && vehicle === "avion") return; // desde el avión no se ve tan lejos
    for (const side of [-1, 1]) {
      let zone = Math.floor(r() * 8);
      for (const [z0, z1] of stretches) {
        let z = z0;
        while (z1 - z > 5) {
          let len = Math.min(z1 - z, pick(24, 40));
          if (z1 - z - len < 9) len = z1 - z;
          const za = z + 0.8, zb = z + len - 0.8;
          const w = x1 - x0;
          const cx = side * (x0 + w / 2), cz = (za + zb) / 2;
          const kind = len < 15 ? 3 : [1, 0, 2, 1, 3, 4, 1, 3][zone % 8];
          zone += r() < 0.75 ? 1 : 2;
          if (kind === 0 || kind === 4 || (band && kind === 1)) {
            // Cultivo, a veces partido en dos, con árboles en la linde
            const split = r() < 0.5 && len > 26;
            const zm = split ? pick(za + 9, zb - 9) : zb;
            fields.push({ crop: route.crops[cropI++ % route.crops.length], x0: side * x0, x1: side * x1, z0: za, z1: split ? zm - 0.7 : zb, turn: r() < 0.5 });
            if (split) fields.push({ crop: route.crops[cropI++ % route.crops.length], x0: side * x0, x1: side * x1, z0: zm + 0.7, z1: zb, turn: r() < 0.5 });
            const wheat = fields[fields.length - 1].crop === "wheat";
            if (wheat) for (let i = 0; i < 7; i++) put("bale", side * pick(x0 + 2, x1 - 2), pick((split ? zm : za) + 2, zb - 2), pick(0.95, 1.2));
            for (let x = x0 + 2; x < x1; x += pick(4, 8)) put(route.trees[Math.floor(r() * route.trees.length)], side * x, zb + 0.4, pick(0.9, 1.25));
            if (!band) for (let q = za + 2; q < zb - 1; q += 4) put(route.border, side * (x0 - 0.5), q, 1, 0);
          } else if (kind === 1) {
            // Edificio singular en un claro, rodeado de árboles
            let mk = route.landmarks[markI++ % route.landmarks.length];
            if (mk === "castle" && len < 24) mk = route.landmarks[markI++ % route.landmarks.length];
            const deep: Record<string, number> = { castle: 9.5, village: 7, billboard: 3, turbine: 5, barraca: 3, horreo: 3, station: 6 };
            const mx = side * (x0 + (deep[mk] ?? 4.5));
            marks.push({ kind: mk, x: mx, z: cz, rot: side * (mk === "turbine" || mk === "castle" ? 0.1 : 0.32) });
            const room: Record<string, number> = { castle: 11, village: 10, station: 8, billboard: 5, turbine: 3 };
            const clear = room[mk] ?? 6.5;
            for (let i = 0; i < 9; i++) {
              const x = side * pick(x0 + 0.5, x1), q = pick(za, zb);
              // Nada delante (hacia la cámara) que tape el edificio
              if (Math.abs(x - mx) < clear && q < cz + clear + 1) continue;
              put(route.trees[Math.floor(r() * route.trees.length)], x, q, pick(0.9, 1.3));
            }
            for (let i = 0; i < 4; i++) put("bush", mx + (r() - 0.5) * clear * 2.2, cz - clear * 0.5 - r() * 2, pick(0.8, 1.3));
          } else if (kind === 2) {
            // Dehesa con ganado y valla
            const h = route.herd[herdI++ % route.herd.length];
            const n = 5 + Math.floor(r() * 5);
            for (let i = 0; i < n; i++) put(h, side * pick(x0 + 2, x0 + 17), pick(za + 1.5, zb - 1.5), h === "sheep" ? pick(1.05, 1.3) : pick(1.1, 1.3));
            for (let i = 0; i < 4; i++) put(route.trees[0], side * pick(x0 + 8, x1), pick(za, zb), pick(1, 1.4));
            if (!band) for (let q = za + 2; q < zb - 1; q += 4) put("fence", side * (x0 - 0.5), q, 1, 0);
          } else {
            // Arboleda: plantación en filas o bosque suelto
            if (r() < 0.5 && len > 14) {
              const g = route.grove;
              fields.push({ crop: g === "olive" ? "plough" : g === "orange" ? "plough" : "meadow", x0: side * x0, x1: side * x1, z0: za, z1: zb, turn: false });
              for (let x = x0 + 2; x < x1 - 1; x += 3.9) for (let q = za + 2; q < zb - 1; q += 4) put(g, side * (x + (r() - 0.5) * 0.3), q + (r() - 0.5) * 0.3, pick(0.9, 1.08));
            } else {
              const n = Math.round((len * w) / 34);
              for (let i = 0; i < n; i++) put(route.trees[Math.floor(r() * route.trees.length)], side * (x0 + Math.pow(r(), 0.9) * w), pick(za, zb), pick(0.85, 1.4));
              for (let i = 0; i < n / 3; i++) put("bush", side * pick(x0, x1), pick(za, zb), pick(0.8, 1.4));
            }
          }
          z += len;
        }
      }
    }
  });
  // Franja junto a la carretera: hierbas, flores, matas y piedras
  for (const side of [-1, 1])
    for (const [z0, z1] of stretches)
      for (let z = z0 + 1; z < z1 - 1; z += 0.9 + r() * 1.1) {
        const k = route.small[Math.floor(r() * route.small.length)];
        // Las piezas con bulto, más afuera: el arcén es de los coches abandonados y las pancartas
        const big = !["tuft", "poppy", "daisy"].includes(k);
        const x = side * (big && !air && near > 16 ? 14.8 + r() * 1.7 : 10.9 + r() * (near - 11.6));
        if (side > 0 && signs.some((q) => Math.abs(q - z) < 2)) continue;
        put(k, x, z, k === "bush" || k === "oleander" ? pick(0.7, 1.05) : pick(0.8, 1.35));
      }
  // Colinas del fondo
  if (vehicle !== "avion") for (let z = 0; z < length + 80; z += 30) for (const side of [-1, 1]) put("hill", side * pick(104, 128), z + r() * 14, pick(13, 22), r() * 3);
  return { items, marks, fields };
}

// ---------- Copias con ventana ----------
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function Herd({ kind, items, back, front }: { kind: string; items: Item[]; back: number; front: number }) {
  const { solid, inked, z, mats, tones } = useMemo(() => {
    const def = MODELS[kind];
    const g = model(kind, def.build);
    const list = [...items].sort((a, b) => a.z - b.z);
    const mats = new Float32Array(list.length * 16);
    const tones = new Float32Array(list.length * 3);
    list.forEach((it, i) => {
      m4.compose(v1.set(it.x, 0, it.z), q4.setFromAxisAngle(UP, it.rot), v2.setScalar(it.s)).toArray(mats, i * 16);
      tones.set([it.tone, it.tone, it.tone], i * 3);
    });
    const z = list.map((i) => i.z);
    // Máximo de copias que caben a la vez en la ventana
    let cap = 1;
    for (let i = 0, j = 0; i < z.length; i++) {
      while (z[i] - z[j] > back + front + 14) j++;
      cap = Math.max(cap, i - j + 1);
    }
    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const im = new THREE.InstancedMesh(geo, mat, cap);
      im.frustumCulled = false;
      im.count = 0;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      return im;
    };
    const solid = mk(g.solid, def.sway ? solidSway : solidMat);
    solid.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    const inked = g.ink.attributes.position ? mk(g.ink, def.sway ? inkSway : inkMat) : null;
    if (inked) inked.instanceMatrix = solid.instanceMatrix; // comparten posiciones: una sola subida
    return { solid, inked, z, mats, tones };
  }, [kind, items, back, front]);
  useEffect(() => () => (solid.dispose(), void inked?.dispose()), [solid, inked]);
  const last = useRef(1e9);
  const lastX = useRef(0);
  useFrame(({ camera }) => {
    const c = camera.position.z;
    if (Math.abs(c - last.current) < 5 && Math.abs(camera.position.x - lastX.current) < 1.5) return;
    last.current = c;
    lastX.current = camera.position.x;
    let i = 0;
    while (i < z.length && z[i] < c - back - 5) i++;
    // Y por los lados: a cada distancia, solo el ancho que abarca la cámara
    const cam = camera as THREE.PerspectiveCamera;
    const tan = Math.tan(((cam.fov / 2) * Math.PI) / 180) * cam.aspect;
    const cap = solid.instanceMatrix.count;
    const A = solid.instanceMatrix.array as Float32Array, T = solid.instanceColor!.array as Float32Array;
    let n = 0;
    for (; i < z.length && z[i] < c + front + 5 && n < cap; i++) {
      const depth = back > 10 ? 32 : 9.8 + 0.76 * Math.max(0, z[i] - c + 5);
      if (kind !== "hill" && Math.abs(mats[i * 16 + 12] - camera.position.x) > depth * tan * 1.08 + 4) continue;
      A.set(mats.subarray(i * 16, i * 16 + 16), n * 16);
      T.set(tones.subarray(i * 3, i * 3 + 3), n * 3);
      n++;
    }
    solid.instanceMatrix.needsUpdate = true;
    solid.instanceColor!.needsUpdate = true;
    solid.count = n;
    solid.visible = n > 0;
    if (inked) {
      inked.count = n;
      inked.visible = n > 0;
    }
  });
  return (
    <>
      <primitive object={solid} />
      {inked && <primitive object={inked} />}
    </>
  );
}

// Los más altos, a escala: con la cámara mirando hacia abajo se saldrían por arriba
const SIZE: Record<string, number> = { billboard: 0.72, turbine: 0.56, castle: 0.82, windmill: 0.95, village: 0.9 };
function Landmark({ m, back, front }: { m: Mark; back: number; front: number }) {
  const g = useMemo(() => model("L" + m.kind, LANDMARKS[m.kind]), [m.kind]);
  const rot = ROTORS[m.kind];
  const rg = useMemo(() => (rot ? model("R" + m.kind, rot.build) : null), [rot, m.kind]);
  const root = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  useFrame(({ camera }, d) => {
    if (!root.current) return;
    const dz = m.z - camera.position.z;
    root.current.visible = dz > -back - 8 && dz < front + 10;
    if (spin.current && root.current.visible) spin.current.rotation.z += d * rot.speed;
  });
  return (
    <group ref={root} position={[m.x, 0, m.z]} rotation={[0, m.rot, 0]} scale={SIZE[m.kind] ?? 1} visible={false}>
      <mesh geometry={g.solid} material={solidMat} />
      <mesh geometry={g.ink} material={inkMat} />
      {m.kind === "billboard" && <mesh geometry={promesasGeo} material={promesasMat()} />}
      {rg && (
        <group ref={spin} position={rot.at}>
          <mesh geometry={rg.solid} material={solidMat} />
          <mesh geometry={rg.ink} material={inkMat} />
        </group>
      )}
    </group>
  );
}

function fieldGeometry(list: Field[]) {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const f of list) {
    const b = pos.length / 3;
    const [xa, xb] = f.x0 < f.x1 ? [f.x0, f.x1] : [f.x1, f.x0];
    for (const [x, z] of [[xa, f.z0], [xb, f.z0], [xb, f.z1], [xa, f.z1]]) {
      pos.push(x, -0.004, z);
      nor.push(0, 1, 0);
      uv.push((f.turn ? z : x) / 9, (f.turn ? x : z) / 9);
    }
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export const Landscape = memo(function Landscape({ from, course, length }: { from: number; course: RideEvent[]; length: number }) {
  const { items, marks, crops } = useMemo(() => {
    const l = layout(from, course, length);
    const by = new Map<Crop, Field[]>();
    for (const f of l.fields) by.set(f.crop, [...(by.get(f.crop) ?? []), f]);
    return { items: Array.from(l.items.entries()), marks: l.marks, crops: Array.from(by.entries()).map(([k, f]) => ({ k, g: fieldGeometry(f) })) };
  }, [from, course, length]);
  useEffect(() => () => crops.forEach((c) => c.g.dispose()), [crops]);
  // Desde el avión la cámara mira recto hacia abajo; en las demás, hacia delante
  const plane = RIDES[from]?.vehicle === "avion";
  const back = plane ? 24 : 2;
  const front = plane ? 24 : 88;
  useFrame((s) => {
    uT.value = s.clock.elapsedTime % 1000;
  });
  return (
    <group>
      {crops.map((c) => (
        <mesh key={c.k} geometry={c.g} material={cropMat(c.k)} receiveShadow />
      ))}
      {items.map(([k, list]) => (
        <Herd key={k} kind={k} items={list} back={k === "hill" ? 30 : back} front={k === "hill" ? 110 : front} />
      ))}
      {marks.map((m, i) => (
        <Landmark key={i} m={m} back={back} front={front} />
      ))}
    </group>
  );
});
