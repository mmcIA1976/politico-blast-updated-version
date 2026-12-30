import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PatinadorModel, type PatinadorRig } from "./Patinador";
import { CUT, PACK, type Pack, type Skater } from "./packMoves";

type Run = { x: number; y: number; z: number; pack: Pack };
const SCALE = 1.5, WHEEL = 0.135 * SCALE;

// ---------- Los patinadores de la transición ----------
export function SkatePack({ run }: { run: Run }) {
  const now = useRef(run);
  now.current = run;
  const [cut, setCut] = useState(false);
  useFrame(() => {
    const on = now.current.pack.cut >= 0;
    if (on !== cut) setCut(on);
  });
  return (
    <>
      {Array.from({ length: PACK.models }, (_, i) => (
        <One key={i} run={now} i={i} />
      ))}
      {cut && <ComicPage run={now} />}
    </>
  );
}

function One({ run, i }: { run: React.MutableRefObject<Run>; i: number }) {
  const root = useRef<THREE.Group>(null), tip = useRef<THREE.Group>(null), rig = useRef<PatinadorRig>(null);
  const S = useMemo(() => ({ steer: 0, crouch: 0, push: 0, spin: 0 }), []);
  useFrame((state, delta) => {
    const s: Skater = run.current.pack.list[i], g = root.current;
    if (!g || !tip.current || !rig.current) return;
    g.visible = s.on;
    if (!s.on) return;
    const dt = Math.min(delta, 0.05), t = state.clock.elapsedTime + i * 0.8;
    const f = s.down ? Math.min(1, s.down * 3.2) ** 2 : 0, dir = s.push >= 0 ? 1 : -1;
    // Se inclina hacia fuera al coger impulso, y hacia ti al lanzarse
    const lean = s.wind > 0 ? s.side * 0.9 : s.lunge > 0 ? s.lungeDir : Math.max(-1, Math.min(1, s.vx * 0.13 + s.push * 0.1));
    S.steer += (lean - S.steer) * Math.min(1, dt * 11);
    S.crouch += ((s.wind > 0 ? 1 : 0) - S.crouch) * Math.min(1, dt * 12);
    S.push += ((s.lunge > 0 ? s.lungeDir : s.wind > 0 ? -s.side * 0.35 : 0) - S.push) * Math.min(1, dt * 18);
    S.spin += (s.speed * dt) / WHEEL;
    const wobble = s.stun > 0 && !s.down ? Math.sin(t * 19) * 0.16 * s.stun : 0;
    const slide = Math.min(1, s.down / 0.9);
    g.position.set(s.x, s.how === "water" && s.down ? -Math.min(1.6, s.down * 2.6) : s.y, s.z);
    g.rotation.y = -s.vx * 0.02 + dir * (1 - (1 - slide) ** 2) * 1.9 * (s.down ? 1 : 0) + wobble;
    tip.current.rotation.set(s.air ? -s.vy * 0.035 : 0, 0, -dir * f * 1.42 + wobble);
    tip.current.position.y = f * 0.12 + Math.sin(Math.PI * Math.min(1, s.down * 3.2)) * 0.45;
    // Los últimos en caer se quedan en la calzada; en el agua se hunden
    g.scale.setScalar(s.how === "water" && s.down > 0.7 ? 0.001 : 1);
    rig.current.pose({ t, speed: s.speed, steer: S.steer * (1 - f), crouch: S.crouch, shoot: 0, hit: s.hit * s.hit, fall: f, spin: S.spin, push: S.push });
  });
  return (
    <group ref={root} visible={false}>
      <group ref={tip}>
        <PatinadorModel ref={rig} look={i % 2 ? "gorra" : "pelo"} scale={SCALE} />
      </group>
    </group>
  );
}

// ---------- La escena: una página de cómic con viñetas en movimiento ----------
type V2 = [number, number];
type Panel = { at: number; from: V2; pts: V2[]; view: ((c: THREE.PerspectiveCamera, r: Run, t: number) => void) | null };
// Coordenadas de la pantalla (0 a 1, y hacia arriba)
const PANELS: Panel[] = [
  {
    at: 0.05, from: [0, 1.1], pts: [[0.025, 0.47], [0.975, 0.4], [0.975, 0.965], [0.025, 0.965]],
    // De frente: tú delante y la banda entera detrás
    view: (c, r, t) => {
      c.fov = 42;
      c.position.set(r.x + 1.5 - t * 0.25, 1.75, r.z + 7.2 - t * 0.5);
      c.lookAt(r.x - 0.1, 1.75, r.z - 3);
    },
  },
  {
    at: 0.75, from: [-1.1, 0], pts: [[0.025, 0.035], [0.44, 0.035], [0.5, 0.4], [0.025, 0.435]],
    // Primer plano de uno
    view: (c, r, t) => {
      const s = r.pack.list[0];
      c.fov = 34;
      c.position.set(s.x + 1.35 - t * 0.12, 2.35, s.z + 3.5);
      c.lookAt(s.x - 0.15, 2.32, s.z);
    },
  },
  { at: 1.35, from: [1.1, 0], pts: [[0.465, 0.035], [0.975, 0.035], [0.975, 0.365], [0.525, 0.398]], view: null },
];
const box = (pts: V2[]) => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};
const poly = (pts: V2[], b: ReturnType<typeof box>, gx = 0, gy = 0) => {
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const p = pts.map(([x, y]) => [x + Math.sign(x - cx) * gx, y + Math.sign(y - cy) * gy] as V2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((k) => [p[k][0], p[k][1], 0]), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((k) => [(p[k][0] - b.x0) / (b.x1 - b.x0), (p[k][1] - b.y0) / (b.y1 - b.y0)]), 2));
  return g;
};
const VERT = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }";
// Líneas de velocidad hacia el centro y trama de puntos en las esquinas
const FRAG = `uniform sampler2D map; uniform float t, live, dot; uniform vec3 color; varying vec2 vUv;
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){
  vec2 p=vUv-.5; float r=length(p*vec2(1.15,1.25)), a=atan(p.y,p.x);
  vec3 c=live>.5?texture2D(map,vUv).rgb:color;
  float n=h(floor(a*(live>.5?26.:7.))+floor(t*(live>.5?14.:0.))*3.1);
  if(live>.5) c=mix(c,vec3(1.),step(.7,n)*smoothstep(.33+.2*h(n*9.),.72,r)*.9);
  else c=mix(c,vec3(1.,.93,.45),step(.0,sin(a*18.+t*.8))*.75);
  vec2 q=mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/dot;
  float d=length(fract(q)-.5); c*=1.-.45*step(d,smoothstep(.45,.95,r)*.5);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function ComicPage({ run }: { run: React.MutableRefObject<Run> }) {
  const page = useMemo(() => {
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
    const flat = (color: string) => new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const all: V2[] = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const paper = new THREE.Mesh(poly(all, box(all)), flat("#f4f1e6"));
    const root = new THREE.Group();
    scene.add(root);
    root.add(paper);
    const parts = PANELS.map((p, i) => {
      const b = box(p.pts), g = new THREE.Group();
      const rt = p.view ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }) : null;
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: rt?.texture ?? null }, t: { value: 0 }, live: { value: rt ? 1 : 0 }, dot: { value: 9 }, color: { value: new THREE.Color("#ffc91f") } } });
      const ink = new THREE.Mesh(poly(p.pts, b, 0.0055, 0.0098), flat("#140d12")), pic = new THREE.Mesh(poly(p.pts, b), mat);
      ink.renderOrder = i * 2 + 1;
      pic.renderOrder = i * 2 + 2;
      g.add(ink, pic);
      root.add(g);
      return { p, b, g, rt, mat, cam: new THREE.PerspectiveCamera(45, 1, 0.1, 300) };
    });
    return { scene, cam, root, parts, size: new THREE.Vector2() };
  }, []);
  useEffect(
    () => () => {
      page.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose();
      });
      page.parts.forEach((q) => q.rt?.dispose());
    },
    [page],
  );
  // Después de todo lo demás: pinta cada viñeta con su cámara y las coloca en la página
  useFrame((state) => {
    const { gl, scene, camera } = state, r = run.current, t = r.pack.cut;
    if (state.internal.priority <= 1) gl.render(scene, camera); // sin efectos, nadie ha pintado el juego
    if (t < 0) return;
    const { size, parts, root } = page, clear = gl.autoClear, shadows = gl.shadowMap.autoUpdate;
    gl.getDrawingBufferSize(size);
    gl.autoClear = true;
    gl.shadowMap.autoUpdate = false;
    for (const q of parts) {
      q.mat.uniforms.t.value = t;
      q.mat.uniforms.dot.value = Math.max(4, size.y / 110);
      const k = Math.min(1, Math.max(0, (t - q.p.at) / 0.24)), e = 1 - (1 - k) ** 3, bump = Math.sin(k * Math.PI) * 0.012;
      q.g.visible = k > 0;
      q.g.position.set(q.p.from[0] * (1 - e) - Math.sign(q.p.from[0]) * bump, q.p.from[1] * (1 - e) - Math.sign(q.p.from[1]) * bump, 0);
      if (!q.rt || !q.g.visible) continue;
      const w = Math.round((q.b.x1 - q.b.x0) * size.x), h = Math.round((q.b.y1 - q.b.y0) * size.y);
      if (q.rt.width !== w || q.rt.height !== h) q.rt.setSize(w, h);
      q.p.view!(q.cam, r, t);
      q.cam.aspect = w / h;
      q.cam.updateProjectionMatrix();
      q.cam.updateMatrixWorld();
      gl.setRenderTarget(q.rt);
      gl.render(scene, q.cam);
    }
    gl.setRenderTarget(null);
    // Al acabar, la página entera sale hacia arriba
    const o = Math.max(0, (t - (CUT.end - CUT.out)) / CUT.out);
    root.position.y = o * o * 1.1;
    gl.autoClear = false;
    gl.render(page.scene, page.cam);
    gl.autoClear = clear;
    gl.shadowMap.autoUpdate = shadows;
  }, 10);
  return null;
}
