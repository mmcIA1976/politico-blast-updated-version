import { memo, useEffect, useMemo } from "react";
import * as THREE from "three";
import { toonRamp } from "./comic";
import { Builder, GEO, inkMat, mat, prep } from "./toonBuild";
import { Fire, FireGlow } from "./FireFx";
import { GAP_END, GAP_START, type RideEvent } from "./rideConfig";

// Rastro de los disturbios: frenazos, grietas, manchas, cristales, papeles y pintadas en el
// asfalto (todo en una lámina de dibujos y una malla por tramo) y, fuera del quitamiedos,
// coches abandonados, pancartas, tiendas de campaña y trastos.
const CELL = 512;
const GRID = 4;
const ART = {
  skid: 0, skidCurve: 1, web: 2, crack: 3, oil: 4, glass: 5, burn: 6, patch: 7,
  papers: 8, txt1: 9, txt2: 10, txt3: 11, hole: 12, cloth: 13, tracks: 14, txt4: 15,
} as const;

let atlas: THREE.Material | null = null;
function decalMat() {
  if (atlas) return atlas;
  const c = document.createElement("canvas");
  c.width = c.height = CELL * GRID;
  const g = c.getContext("2d")!;
  let s = 4242;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cell = (k: number, fn: () => void) => {
    g.save();
    g.beginPath();
    g.rect((k % GRID) * CELL + 2, Math.floor(k / GRID) * CELL + 2, CELL - 4, CELL - 4);
    g.clip();
    g.translate((k % GRID) * CELL + CELL / 2, Math.floor(k / GRID) * CELL + CELL / 2);
    fn();
    g.restore();
  };
  const blob = (x: number, y: number, rad: number, wob: number, n = 22) => {
    g.beginPath();
    const f = r() * 9;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const d = rad * (1 + Math.sin(a * 3 + f) * wob + Math.sin(a * 5 + f * 2) * wob * 0.7);
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.closePath();
  };
  // Goma quemada: dos rodadas con dibujo, que aparecen y se van poco a poco
  const skid = (bend: number) => {
    for (const x0 of [-130, 90])
      for (let i = 0; i < 110; i++) {
        const u = i / 110;
        const y = 245 - u * 490;
        const a = Math.min(1, u * 4, (1 - u) * 2.2) * 0.85;
        g.fillStyle = `rgba(16,11,16,${a})`;
        g.fillRect(x0 + bend * u * u * 90, y, 44, 5.2);
        g.fillStyle = `rgba(70,60,72,${a * 0.5})`;
        g.fillRect(x0 + 14 + bend * u * u * 90, y, 4, 5.2);
        g.fillRect(x0 + 27 + bend * u * u * 90, y, 4, 5.2);
      }
  };
  cell(ART.skid, () => skid(0));
  cell(ART.skidCurve, () => skid(1));
  const branch = (x: number, y: number, a: number, len: number, w: number) => {
    let px = x, py = y;
    const n = Math.ceil(len / 26);
    for (let i = 0; i < n; i++) {
      a += (r() - 0.5) * 1.1;
      const nx = px + Math.cos(a) * 26, ny = py + Math.sin(a) * 26;
      g.lineWidth = w * (1 - (i / n) * 0.7);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(nx, ny);
      g.stroke();
      if (w > 4 && r() < 0.4) branch(nx, ny, a + (r() < 0.5 ? 0.9 : -0.9), len * 0.35, w * 0.6);
      px = nx;
      py = ny;
    }
  };
  g.strokeStyle = "#140d12";
  g.lineCap = "round";
  cell(ART.web, () => {
    for (let i = 0; i < 8; i++) branch(0, 0, (i / 8) * Math.PI * 2, 190, 10);
    g.lineWidth = 5;
    blob(0, 0, 62, 0.12, 9);
    g.stroke();
    blob(0, 0, 125, 0.1, 10);
    g.stroke();
  });
  cell(ART.crack, () => branch(-235, 30, 0, 480, 12));
  cell(ART.oil, () => {
    g.fillStyle = "rgba(14,10,18,0.9)";
    blob(0, 0, 165, 0.14);
    g.fill();
    for (let i = 0; i < 7; i++) {
      blob((r() - 0.5) * 460, (r() - 0.5) * 440, 10 + r() * 20, 0.1, 10);
      g.fill();
    }
    // Irisado
    ["#5a3f8a", "#2f6f8f", "#3f8a6a"].forEach((col, i) => {
      g.strokeStyle = col;
      g.lineWidth = 12;
      g.beginPath();
      g.arc(-20, -14, 98 - i * 22, 3.4, 5.6);
      g.stroke();
    });
    g.strokeStyle = "#140d12";
  });
  cell(ART.glass, () => {
    for (let i = 0; i < 95; i++) {
      const a = r() * 6.28, d = Math.pow(r(), 0.7) * 225, q = 5 + r() * 15;
      g.fillStyle = ["#d8f4ff", "#9fdcf2", "#ffffff", "#5fb0cc"][Math.floor(r() * 4)];
      g.beginPath();
      for (let k = 0; k < 3; k++) g.lineTo(Math.cos(a) * d + Math.cos(k * 2.1 + d) * q, Math.sin(a) * d + Math.sin(k * 2.1 + d) * q);
      g.fill();
    }
  });
  cell(ART.burn, () => {
    const gr = g.createRadialGradient(0, 0, 20, 0, 0, 245);
    gr.addColorStop(0, "rgba(10,7,9,0.95)");
    gr.addColorStop(0.6, "rgba(14,9,11,0.75)");
    gr.addColorStop(1, "rgba(14,9,11,0)");
    g.fillStyle = gr;
    blob(0, 0, 225, 0.09);
    g.fill();
    for (let i = 0; i < 40; i++) {
      g.fillStyle = r() < 0.5 ? "#8b8590" : "#3a3238";
      g.fillRect((r() - 0.5) * 260, (r() - 0.5) * 260, 5 + r() * 9, 5 + r() * 6);
    }
  });
  cell(ART.patch, () => {
    g.fillStyle = "rgba(18,14,20,0.6)";
    g.fillRect(-215, -160, 430, 320);
    g.strokeStyle = "rgba(8,5,8,0.95)";
    g.lineWidth = 11;
    g.strokeRect(-215, -160, 430, 320);
    g.strokeStyle = "#140d12";
  });
  cell(ART.papers, () => {
    for (let i = 0; i < 15; i++) {
      g.save();
      g.translate((r() - 0.5) * 400, (r() - 0.5) * 400);
      g.rotate(r() * 6);
      g.fillStyle = "#140d12";
      g.fillRect(-28, -37, 56, 74);
      g.fillStyle = ["#f7f2e2", "#f7f2e2", "#ffd84a", "#ff8fb8"][Math.floor(r() * 4)];
      g.fillRect(-24, -33, 48, 66);
      g.fillStyle = "#c62f2a";
      g.fillRect(-18, -26, 36, 11);
      g.fillStyle = "#55505c";
      for (let k = 0; k < 4; k++) g.fillRect(-18, -8 + k * 9, 36 - (k % 2) * 10, 4);
      g.restore();
    }
  });
  const text = (lines: string[], col: string) => {
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    const size = Math.min(lines.length > 1 ? 160 : 210, (470 / Math.max(...lines.map((l) => l.length))) * 1.75);
    g.font = `900 ${size}px Impact, 'Arial Black', sans-serif`;
    lines.forEach((l, i) => {
      const y = (i - (lines.length - 1) / 2) * size * 1.05;
      const w = Math.min(480, g.measureText(l).width);
      g.fillStyle = col;
      g.fillText(l, 0, y, 480);
      // Chorretones del espray
      for (let k = 0; k < 4; k++) g.fillRect(-w / 2 + r() * w, y + size * 0.3, 7, 20 + r() * 50);
    });
  };
  cell(ART.txt1, () => text(["¡HUELGA!"], "#f4f1e6"));
  cell(ART.txt2, () => text(["DIMITID", "TODOS"], "#ff4b3e"));
  cell(ART.txt3, () => text(["PUNK", "NO HA", "MUERTO"], "#ff5fb0"));
  cell(ART.txt4, () => text(["¡POR AQUÍ", "NO!"], "#ffd84a"));
  cell(ART.hole, () => {
    g.fillStyle = "#140d12";
    blob(0, 0, 175, 0.12, 14);
    g.fill();
    g.fillStyle = "#4b3b38";
    blob(4, 10, 145, 0.12, 14);
    g.fill();
    g.fillStyle = "#33272a";
    blob(-6, -22, 112, 0.12, 14);
    g.fill();
    for (let i = 0; i < 12; i++) {
      g.fillStyle = "#77706f";
      blob(Math.cos(i * 0.6) * 205, Math.sin(i * 0.6) * 200, 8 + r() * 13, 0.15, 7);
      g.fill();
    }
  });
  cell(ART.cloth, () => {
    // Pancarta caída y pisoteada
    g.rotate(-0.08);
    g.fillStyle = "#140d12";
    g.fillRect(-250, -92, 500, 184);
    g.fillStyle = "#f4efe0";
    g.fillRect(-240, -82, 480, 164);
    g.fillStyle = "rgba(120,100,90,0.35)";
    for (let i = 0; i < 6; i++) g.fillRect(-220 + i * 78, -82, 12, 164);
    g.font = "900 104px Impact, 'Arial Black', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#c62f2a";
    g.fillText("¡BASTA YA DE CUENTOS!", 0, 4, 450);
  });
  cell(ART.tracks, () => {
    // Rodadas de barro
    for (const x0 of [-150, 95]) for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(96,64,40,${Math.min(1, i / 5, (26 - i) / 6) * 0.9})`;
      g.save();
      g.translate(x0 + 25, 240 - i * 19);
      g.transform(1, 0.35, 0, 1, 0, 0);
      g.fillRect(-26, -5, 23, 10);
      g.fillRect(4, -14, 23, 10);
      g.restore();
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  atlas = new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return atlas;
}

type Decal = { k: number; x: number; z: number; w: number; l: number; rot: number };

function decalChunk(list: Decal[]) {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const d of list) {
    const b = pos.length / 3;
    const c = Math.cos(d.rot), s = Math.sin(d.rot);
    const u0 = (d.k % GRID) / GRID, v1 = 1 - Math.floor(d.k / GRID) / GRID;
    const e = 3 / (CELL * GRID);
    // La cámara mira hacia +z, así que la derecha de la pantalla es -x
    for (const [sx, sz] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) {
      const lx = (sx * d.w) / 2, lz = (sz * d.l) / 2;
      pos.push(d.x + lx * c + lz * s, 0.038, d.z - lx * s + lz * c);
      nor.push(0, 1, 0);
      uv.push(sx > 0 ? u0 + e : u0 + 1 / GRID - e, sz < 0 ? v1 - 1 / GRID + e : v1 - e);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// ---------- Trastos del arcén (fuera del quitamiedos) ----------
const VG = {
  tent: prep(new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(Math.PI / 2).rotateZ(0)),
  wheel: prep(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14).rotateZ(Math.PI / 2)),
  hub: prep(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 10).rotateZ(Math.PI / 2)),
  cabin: prep(
    (() => {
      // Techo más estrecho que la base
      const g = new THREE.BoxGeometry(1, 1, 1);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * 0.82, p.getY(i), p.getZ(i) * 0.68);
      g.computeVertexNormals();
      return g;
    })(),
  ),
};

function car(b: Builder, color: string, burnt: boolean, flat: boolean) {
  const c = burnt ? "#3d3438" : color;
  const glass = burnt ? "#120d10" : "#3f5a6b";
  b.add(GEO.box, c, [0, 0.62, 0], [1.75, 0.55, 3.9]);
  b.add(GEO.box, burnt ? "#6b3b24" : "#2f2b35", [0, 0.4, 0], [1.8, 0.2, 3.98], [0, 0, 0], 0.03);
  b.add(VG.cabin, glass, [0, 1.15, 0.2], [1.6, 0.62, 2.3]);
  b.add(GEO.box, c, [0, 1.47, 0.2], [1.32, 0.09, 1.55], [0, 0, 0], 0.03);
  for (const s of [-1, 1]) {
    b.add(GEO.box, c, [s * 0.73, 1.15, 0.2], [0.12, 0.62, 0.14], [0, 0, s * 0.2], 0.02);
    b.add(GEO.box, burnt ? "#6b3b24" : "#ffe9a8", [s * 0.6, 0.68, 1.96], [0.36, 0.2, 0.06], [0, 0, 0], 0.02);
    b.add(GEO.box, burnt ? "#241c20" : "#e02b20", [s * 0.62, 0.7, -1.96], [0.36, 0.18, 0.06], [0, 0, 0], 0.02);
    for (const z of [-1.2, 1.25]) {
      const down = flat && s > 0;
      b.add(VG.wheel, "#26222a", [s * 0.82, down ? 0.26 : 0.36, z], [1, down ? 0.72 : 1, 1]);
      b.add(VG.hub, burnt ? "#6b3b24" : "#b9bcc7", [s * 0.82, down ? 0.26 : 0.36, z], [1, 1, 1], [0, 0, 0], 0);
    }
  }
  // Capó levantado o puerta abierta
  if (burnt) b.add(GEO.box, c, [0, 1.15, 1.35], [1.5, 0.07, 1.15], [-0.95, 0, 0]);
  else b.add(GEO.box, c, [1.25, 0.85, 0.75], [0.08, 0.8, 1.05], [0, 0.95, 0]);
}

type Prop = { x: number; z: number; side: number; kind: number; rot: number };
const PROP_KINDS = 7;
const BANNERS: [string, string][] = [["¡HUELGA!", "#c62f2a"], ["MENOS PROMESAS", "#2b2732"], ["¡QUE PAGUEN ELLOS!", "#1f6f4a"], ["PEAJE NO", "#c62f2a"]];
const bannerMats: THREE.Material[] = [];
function bannerMat(i: number) {
  if (bannerMats[i]) return bannerMats[i];
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = ["#f4efe0", "#ffd84a", "#f4efe0", "#f7c6d6"][i];
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "rgba(120,100,90,0.18)";
  for (let k = 0; k < 9; k++) g.fillRect(k * 118 + 20, 0, 30, 256);
  g.fillStyle = BANNERS[i][1];
  g.font = "900 190px Impact, 'Arial Black', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(BANNERS[i][0], 512, 138, 950);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (bannerMats[i] = new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp }));
}
const bannerGeo = new THREE.PlaneGeometry(4.4, 1.15);

function buildProp(b: Builder, p: Prop, r: () => number) {
  const dir = -p.side; // hacia la carretera
  b.group([p.x, 0, p.z], [0, p.rot, 0], () => {
    if (p.kind === 0) {

      car(b, "#fff", true, true);
      b.fire([0, 0.95, 1.3], 1.5, 1.6);
    } else if (p.kind === 1) {
      car(b, ["#d6552c", "#e0b21e", "#4a86b8"][Math.floor(r() * 977) % 3], false, true);
    } else if (p.kind === 2) {
      // Volcado sobre el techo
      b.group([0, 1.5, 0], [0, 0, Math.PI - 0.06], () => car(b, ["#7a9a4a", "#b84a6a"][Math.floor(r() * 977) % 2], false, false));
    } else if (p.kind === 3) {
      // Pancarta entre dos palos (la tela va aparte, con su texto)
      for (const s of [-1, 1]) b.add(GEO.cyl, "#8a5a32", [s * 2.25, 1.25, 0], [0.07, 2.5, 0.07]);
      b.add(GEO.box, "#f4efe0", [0, 1.85, 0.04], [4.5, 1.2, 0.05]);
      for (let i = 0; i < 4; i++) b.add(GEO.bag, "#4a4655", [-1.6 + i * 1.0 + r() * 0.4, 0.22, 0.5], [0.32, 0.26, 0.3]);
    } else if (p.kind === 4) {
      // Acampada: tienda, sillas y nevera
      const [c, d] = r() < 0.5 ? ["#ff8a2a", "#c25a10"] : ["#3aa0c8", "#1f6a8a"];
      b.add(VG.tent, c, [0, 0.55, 0], [1.35, 1.15, 2.4]);
      b.add(VG.tent, d, [0, 0.42, -1.22], [0.72, 0.85, 0.08], [0, 0, 0], 0.02);
      b.add(GEO.box, "#e02b20", [dir * 1.7, 0.25, -0.9], [0.6, 0.45, 0.42]);
      b.add(GEO.box, "#ffffff", [dir * 1.7, 0.5, -0.9], [0.64, 0.1, 0.46], [0, 0, 0], 0.03);
      b.add(GEO.box, "#39a05a", [dir * 1.7, 0.42, 0.3], [0.6, 0.08, 0.55], [0, 0.4, 0]);
      b.add(GEO.box, "#39a05a", [dir * 1.9, 0.75, 0.35], [0.1, 0.6, 0.55], [0, 0.4, 0]);
    } else if (p.kind === 5) {
      // Retrete portátil torcido
      b.group([0, 0, 0], [0, 0, dir * 0.12], () => {
        b.add(GEO.box, "#2f7fc0", [0, 1.15, 0], [1.25, 2.3, 1.25]);
        b.add(GEO.box, "#e9e4d6", [0, 2.38, 0], [1.4, 0.18, 1.4]);
        b.add(GEO.box, "#8cc4ec", [0, 1.1, -0.64], [0.85, 1.85, 0.05], [0, 0, 0], 0.02);
        b.add(GEO.box, "#e02b20", [0.3, 1.15, -0.68], [0.1, 0.16, 0.05], [0, 0, 0], 0.015);
      });
      b.add(GEO.cyl, "#ffffff", [dir * 1.0, 0.14, -0.6], [0.14, 0.26, 0.14], [0, 0, Math.PI / 2], 0.03);
    } else {
      // Montón de neumáticos, señal doblada y cono
      for (const [x, y, z] of [[0, 0.17, 0], [0.05, 0.51, 0.05], [0.95, 0.17, 0.3], [-0.6, 0.17, 0.95]]) b.add(GEO.tire, "#3b3742", [x, y, z], [1, 1, 1], [0, r() * 3, 0], 0.04);
      b.add(GEO.cyl, "#b9bcc7", [-1.1, 0.8, -0.3], [0.06, 1.7, 0.06], [0, 0, 0.45], 0.03);
      b.add(GEO.cyl, "#e02b20", [-1.55, 1.6, -0.34], [0.5, 0.06, 0.5], [Math.PI / 2, 0.45, 0]);
      b.add(GEO.box, "#ffffff", [-1.55, 1.6, -0.39], [0.62, 0.15, 0.05], [0, 0, 0.45], 0);
    }
  });
}

const CHUNK = 60;

export const RoadDetail = memo(function RoadDetail({ course, length, seed, verge }: { course: RideEvent[]; length: number; seed: number; verge: boolean }) {
  const { decals, chunks, banners, fires } = useMemo(() => {
    let s = seed * 7717 + 91;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 5; i++) r();
    const jumps = course.filter((e): e is Extract<RideEvent, { kind: "jump" }> => e.kind === "jump");
    const wet = (z: number, pad: number) => jumps.some((j) => z > j.z + GAP_START - pad && z < j.z + GAP_END + pad);
    const list: Decal[] = [];
    const put = (k: number, x: number, z: number, w: number, l: number, rot = 0) => {
      if (!wet(z, l / 2 + 0.5)) list.push({ k, x, z, w, l, rot });
    };
    // Cada obstáculo deja su huella
    for (const e of course) {
      if (e.kind === "barricade") {
        const gx = e.gaps[0]?.x ?? 0;
        put(ART.skid, gx + (r() - 0.5), e.z - 9, 2.6, 9);
        put(ART.skidCurve, gx > 0 ? gx - 4.5 : gx + 4.5, e.z - 8, 2.8, 8.5, (r() - 0.5) * 0.3);
        put(ART.glass, (r() - 0.5) * 12, e.z - 2.6, 2.6, 2.2, r() * 6);
        put(ART.papers, (r() - 0.5) * 12, e.z - 3.8, 3.2, 3.2, r() * 0.8);
        put(ART.burn, (r() - 0.5) * 13, e.z + 2.6, 3.6, 3);
      } else if (e.kind === "barrels") for (const x of e.xs) put(ART.burn, x, e.z + 0.6, 2.6, 2.6, r() * 6);
      else if (e.kind === "jump") {
        const side = e.x > 0 ? -1 : 1;
        put(ART.skidCurve, e.x + side * 5, e.z - 3, 2.8, 9, side * 0.25);
        put(ART.web, e.x + side * 3.6, e.z + 0.5, 4.5, 4.5, r() * 6);
        put(ART.web, (r() - 0.5) * 10, e.z + GAP_END + 3.2, 5, 5, r() * 6);
      }
    }
    // Y el resto, desgaste repartido por toda la carretera
    const loose: [number, number, number, number][] = [
      [ART.crack, 5, 5, 0.4], [ART.web, 3.2, 3.2, 6], [ART.oil, 2.4, 2.2, 6], [ART.patch, 3.4, 3, 0.1], [ART.tracks, 2.6, 9, 0.2],
      [ART.skid, 2.5, 8, 0.25], [ART.papers, 3, 3, 6], [ART.glass, 2, 2, 6], [ART.hole, 1.5, 1.3, 6], [ART.skidCurve, 2.7, 8, 0.3], [ART.crack, 4, 4, 3],
    ];
    let q = Math.floor(r() * loose.length);
    for (let z = -20; z < length + 40; z += 5.5 + r() * 5) {
      const [k, w, l, rot] = loose[q % loose.length];
      q += 1 + Math.floor(r() * 3);
      put(k, (r() - 0.5) * 13, z, w, l, (r() - 0.5) * rot);
    }
    // Pintadas grandes, legibles al llegar
    const texts = [ART.txt1, ART.txt2, ART.cloth, ART.txt3, ART.txt4];
    let ti = seed % texts.length;
    for (let z = 34; z < length - 20; z += 62 + r() * 22) {
      const k = texts[ti++ % texts.length];
      if (course.every((e) => e.kind !== "jump" || Math.abs(e.z - 6 - z) > 9)) put(k, (r() < 0.5 ? -1 : 1) * (3.6 + r()), z, 5.6, k === ART.cloth ? 5 : 6.6, (r() - 0.5) * 0.16);
    }
    const by = new Map<number, Decal[]>();
    for (const d of list) {
      const c = Math.floor(d.z / CHUNK);
      by.set(c, [...(by.get(c) ?? []), d]);
    }
    const decals = Array.from(by.values()).map(decalChunk);

    // Trastos del arcén y hitos kilométricos
    const props: Prop[] = [];
    if (verge) {
      let kind = Math.floor(r() * PROP_KINDS);
      let side = r() < 0.5 ? -1 : 1;
      for (let z = 22; z < length - 24; z += 14 + r() * 11) {
        side = r() < 0.75 ? -side : side;
        const sideUsed = course.some((e) => (e.kind === "punks" && e.sides.includes(side as -1 | 1) && Math.abs(e.z - z) < 7) || (e.kind === "spikes" && e.side === side && Math.abs(e.z - z) < 7));
        const sign = side > 0 && [70, Math.round(length * 0.45), Math.round(length * 0.8)].some((q) => Math.abs(q - z) < 7);
        if (sideUsed || sign || wet(z, 5)) continue;
        const face = kind === 3 ? Math.PI * 0 + side * 0.35 : (r() - 0.5) * 1.1;
        props.push({ x: side * (kind === 3 ? 13 : 12.2 + r() * 0.8), z, side, kind, rot: face });
        kind = (kind + 1 + Math.floor(r() * 3)) % PROP_KINDS;
      }
    }
    const builders = new Map<number, Builder>();
    const get = (z: number) => {
      const c = Math.floor(z / CHUNK);
      if (!builders.has(c)) builders.set(c, new Builder());
      return builders.get(c)!;
    };
    for (const p of props) buildProp(get(p.z), p, r);
    if (verge)
      for (let z = -20; z < length + 40; z += 14)
        for (const x of [-10.1, 10.1]) {
          if (wet(z, 1)) continue;
          const b = get(z);
          b.add(GEO.box, "#f7f4ea", [x, 0.5, z], [0.2, 1.0, 0.14], [0, 0, 0], 0.03);
          b.add(GEO.box, "#2b2732", [x, 0.82, z], [0.21, 0.2, 0.15], [0, 0, 0], 0);
          b.add(GEO.box, "#ffb21e", [x, 0.82, z - 0.075], [0.1, 0.13, 0.03], [0, 0, 0], 0);
        }
    const chunks = Array.from(builders.values()).map((b) => b.merge());
    const fires = Array.from(builders.values()).flatMap((b) => b.fires);
    const banners = props.filter((p) => p.kind === 3).map((p, i) => ({ ...p, txt: (i + seed) % BANNERS.length }));
    return { decals, chunks, banners, fires };
  }, [course, length, seed, verge]);

  useEffect(
    () => () => {
      decals.forEach((g) => g.dispose());
      chunks.forEach((c) => (c.solid.dispose(), c.ink.dispose()));
    },
    [decals, chunks],
  );

  return (
    <group>
      {decals.map((g, i) => (
        <mesh key={`d${i}`} geometry={g} material={decalMat()} receiveShadow />
      ))}
      {chunks.map((c, i) => (
        <group key={`c${i}`}>
          <mesh geometry={c.solid} material={mat} castShadow />
          <mesh geometry={c.ink} material={inkMat} />
        </group>
      ))}
      {banners.map((p, i) => (
        <group key={`b${i}`} position={[p.x, 0, p.z]} rotation={[0, p.rot, 0]}>
          <mesh geometry={bannerGeo} material={bannerMat(p.txt)} position={[0, 1.85, 0.0]} rotation={[0, Math.PI, 0]} />
        </group>
      ))}
      {fires.map((f, i) => (
        <group key={`f${i}`}>
          <Fire at={f.at} w={f.w} h={f.h} smoke />
          <group position={[f.at[0], 0, f.at[2]]}>
            <FireGlow r={3} />
          </group>
        </group>
      ))}
    </group>
  );
});
