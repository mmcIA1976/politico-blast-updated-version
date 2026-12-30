import { reveal } from "./reveal";
import { createContext, useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { kinded } from "./surface";
import { toonRamp } from "./comic";
import { NO_REFLECT } from "./noReflect";

// Figuras de piezas (gente, bicis, puestos, animales). Cada pieza se escribe con <Part>, y todo lo que hay dentro de
// un <PartBatch> se funde en UNA sola malla: el procesador solo mueve las articulaciones y la gráfica coloca cada
// punto con la suya. Lo que era una orden de dibujo por pieza (y otra por su línea negra) es una para todos.
// Regla: lo que se anima es siempre un <group>; la <Part> va quieta dentro de él.

export const ink = reveal(new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }));
const mats = new Map<string, THREE.MeshToonMaterial>();
export const m = (c: string) => {
  if (!mats.has(c)) mats.set(c, reveal(kinded(new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp }), "none")));
  return mats.get(c)!;
};

type V3 = [number, number, number];
export type PartProps = { geo: THREE.BufferGeometry; color: string; at: V3; rot?: V3; scale?: number | V3; line?: number };
type Entry = { p: PartProps; parent: THREE.Object3D };

class Batch {
  parts = new Map<symbol, Entry>();
  dirty = true;
  root = new THREE.Group();
  mesh: THREE.SkinnedMesh | null = null;
  constructor() {
    this.root.matrixAutoUpdate = false;
  }
  put(k: symbol, e: Entry) {
    this.parts.set(k, e);
    this.dirty = true;
  }
  drop(k: symbol) {
    this.parts.delete(k);
    this.dirty = true;
  }
  clear() {
    if (!this.mesh) return;
    this.root.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.skeleton.dispose();
    this.mesh = null;
  }
  build() {
    this.dirty = false;
    this.clear();
    if (!this.parts.size) return;
    let nv = 0, ni = 0;
    this.parts.forEach(({ p }) => {
      const k = (p.line ?? LINE) > 0 ? 2 : 1, v = p.geo.attributes.position.count;
      nv += v * k;
      ni += (p.geo.index ? p.geo.index.count : v) * k;
    });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni), bone = new Uint16Array(nv * 2);
    const joints: THREE.Object3D[] = [], ids = new Map<THREE.Object3D, number>();
    let v = 0, i = 0;
    this.parts.forEach(({ p, parent }) => {
      let j = ids.get(parent);
      if (j === undefined) ids.set(parent, (j = joints.length)), joints.push(parent);
      const s: V3 = typeof p.scale === "number" ? [p.scale, p.scale, p.scale] : p.scale ?? [1, 1, 1], line = p.line ?? LINE;
      Q.setFromEuler(E.set(...(p.rot ?? ZERO)));
      const P = p.geo.attributes.position, N = p.geo.attributes.normal, I = p.geo.index, n = P.count, c = I ? I.count : n;
      for (const fat of line > 0 ? [0, line] : [0]) {
        const k = fat || 1;
        M.compose(A.set(...p.at), Q, S.set(s[0] * k, s[1] * k, s[2] * k));
        NM.getNormalMatrix(M);
        const C = fat ? ink.color : m(p.color).color;
        for (let q = 0; q < n; q++) {
          const o = (v + q) * 3;
          W.fromBufferAttribute(P, q).applyMatrix4(M).toArray(pos, o);
          W.fromBufferAttribute(N, q).applyMatrix3(NM).normalize().toArray(nor, o);
          C.toArray(col, o);
          bone[(v + q) * 2] = j;
          bone[(v + q) * 2 + 1] = fat ? 1 : 0;
        }
        // La línea negra es la misma pieza algo más gorda y vuelta del revés
        for (let q = 0; q < c; q++) idx[i + q] = v + (I ? I.getX(fat ? c - 1 - q : q) : fat ? c - 1 - q : q);
        v += n;
        i += c;
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(bone, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const mesh = new THREE.SkinnedMesh(g, fill());
    mesh.name = "piezas";
    mesh.boundingSphere = g.boundingSphere;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = true;
    mesh.customDepthMaterial = depth();
    mesh.layers.set(NO_REFLECT);
    mesh.bind(new Joints(joints), new THREE.Matrix4());
    this.root.add((this.mesh = mesh));
  }
}
const LINE = 1.15, ZERO: V3 = [0, 0, 0];
const A = new THREE.Vector3(), S = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), NM = new THREE.Matrix3();

// Las articulaciones son los propios <group> de la escena. Lo que está escondido se encoge a nada
class Joints extends THREE.Skeleton {
  constructor(list: THREE.Object3D[]) {
    super(list as THREE.Bone[], list.map(() => new THREE.Matrix4()));
  }
  update() {
    const { bones, boneMatrices } = this;
    for (let i = 0; i < bones.length; i++) {
      let o: THREE.Object3D | null = bones[i];
      while (o && o.visible) o = o.parent;
      if (o) boneMatrices.fill(0, i * 16, i * 16 + 16);
      else bones[i].matrixWorld.toArray(boneMatrices, i * 16);
    }
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}

// Un solo hueso por punto: sobra con leer una matriz, no cuatro
const rigid = (vs: string, varying: boolean) =>
  vs
    .replace("#include <common>", "#include <common>" + (varying ? "\nvarying float vInk;" : ""))
    .replace("#include <skinbase_vertex>", "mat4 joint = getBoneMatrix(skinIndex.x);" + (varying ? " vInk = skinIndex.y;" : ""))
    .replace("#include <skinnormal_vertex>", "objectNormal = mat3(joint) * objectNormal;")
    .replace("#include <skinning_vertex>", "transformed = (joint * vec4(transformed, 1.)).xyz;" + (varying ? "" : " if (skinIndex.y > .5) transformed = vec3(0., -999., 0.);"));
let fillMat: THREE.Material | null = null, depthMat: THREE.Material | null = null;
function fill() {
  if (fillMat) return fillMat;
  const mt = kinded(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), "none"), base = mt.onBeforeCompile;
  mt.onBeforeCompile = function (s, r) {
    base.call(mt, s, r);
    s.vertexShader = rigid(s.vertexShader, true);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vInk;")
      .replace("#include <opaque_fragment>", "if (vInk > .5) outgoingLight = vColor.rgb;\n#include <opaque_fragment>");
  };
  mt.customProgramCacheKey = () => "piezas";
  return (fillMat = reveal(mt));
}
function depth() {
  if (depthMat) return depthMat;
  const mt = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mt.onBeforeCompile = (s) => void (s.vertexShader = rigid(s.vertexShader, false));
  mt.customProgramCacheKey = () => "piezasSombra";
  return (depthMat = mt);
}

const Ctx = createContext<Batch | null>(null);

export function PartBatch({ children }: { children: ReactNode }) {
  const b = useMemo(() => new Batch(), []);
  useLayoutEffect(() => () => b.clear(), [b]);
  useFrame(() => b.dirty && b.build());
  return (
    <Ctx.Provider value={b}>
      {children}
      <primitive object={b.root} />
    </Ctx.Provider>
  );
}

export function Part(p: PartProps) {
  const b = useContext(Ctx);
  return b ? <Fused b={b} p={p} /> : <Loose {...p} />;
}
// Dentro de un PartBatch la pieza solo se apunta: deja un hueco para saber de qué articulación cuelga y lo quita
function Fused({ b, p }: { b: Batch; p: PartProps }) {
  const spot = useRef<THREE.Group>(null), parent = useRef<THREE.Object3D | null>(null), id = useMemo(() => Symbol(), []);
  const key = JSON.stringify([p.geo.uuid, p.color, p.at, p.rot, p.scale, p.line]);
  useLayoutEffect(() => {
    if (spot.current?.parent) (parent.current = spot.current.parent), parent.current.remove(spot.current);
    if (parent.current) b.put(id, { p, parent: parent.current });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b, id, key]);
  useLayoutEffect(() => () => b.drop(id), [b, id]);
  return <group ref={spot} />;
}
function Loose({ geo, color, at, rot, scale = 1, line = LINE }: PartProps) {
  const s: V3 = typeof scale === "number" ? [scale, scale, scale] : scale;
  return (
    <group position={at} rotation={rot}>
      <mesh geometry={geo} material={m(color)} scale={s} castShadow />
      {line > 0 && <mesh geometry={geo} material={ink} scale={s.map((v) => v * line) as V3} />}
    </group>
  );
}
