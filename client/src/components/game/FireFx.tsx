import { useMemo } from "react";
import * as THREE from "three";

// Fuego de cómic: un solo plano por hoguera que siempre mira a la cámara. La llama (contorno
// oscuro y bandas planas de color), las chispas y el humo se dibujan en el propio shader, así
// que no hay que animar nada desde React.
const time = { value: 0 };
const tick = () => {
  time.value = (performance.now() / 1000) % 600;
};

const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
`;

const fireMaterial = (smoke: boolean) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: time },
    defines: smoke ? { SMOKE: 1 } : {},
    vertexShader: `
      attribute float seed; varying vec2 vUv; varying float vSeed;
      void main(){
        vUv = vec2(position.x * 2.0, position.y); vSeed = seed;
        vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        c.x += position.x * length(modelMatrix[0].xyz);
        c.y += position.y * length(modelMatrix[1].xyz);
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: `
      uniform float t; varying vec2 vUv; varying float vSeed;
      ${NOISE}
      void main(){
        float T = t + vSeed * 17.0;
        vec4 col = vec4(0.0);
        #ifdef SMOKE
          float FH = 0.56;
          // Humo: bolas que suben, crecen y se deshacen
          for (int i = 0; i < 5; i++) {
            float k = fract(T * 0.34 + float(i) * 0.2);
            float r = 0.1 + k * 0.2;
            vec2 c = vec2(sin(float(i) * 2.4 + vSeed * 9.0 + k * 2.5) * (0.1 + k * 0.28) + k * 0.16, 0.42 + k * 0.45);
            vec2 q = vec2(vUv.x * 0.5 - c.x * 0.5, vUv.y - c.y);
            q *= vec2(1.0, 1.0);
            float d = length(q) + (noise(vUv * 9.0 + float(i) * 5.0 - vec2(0.0, T * 0.6)) - 0.5) * 0.09;
            float a = step(d, r * 0.55) * (1.0 - k) * 0.78;
            vec3 g = mix(vec3(0.035,0.03,0.04), vec3(0.11,0.1,0.12), step(length(q - vec2(-0.03, 0.035)), r * 0.36));
            col = mix(col, vec4(g, 1.0), a);
          }
        #else
          float FH = 1.0;
        #endif
        vec2 p = vec2(vUv.x, vUv.y / FH);
        // Llama: gota ancha abajo, con lenguas que suben
        float sway = (noise(vec2(vSeed * 7.0, p.y * 1.6 - T * 2.2)) - 0.5) * 0.75 * p.y;
        float n = noise(vec2(p.x * 2.6 + vSeed * 31.0, p.y * 2.4 - T * 3.4)) * 0.62
                + noise(vec2(p.x * 6.0 - vSeed * 13.0, p.y * 5.0 - T * 5.6)) * 0.38;
        float w = 0.62 * pow(max(0.0, 1.0 - p.y), 0.7) * (0.72 + 0.55 * smoothstep(0.0, 0.25, p.y));
        float f = (w - abs(p.x + sway)) * 1.35 + (n - 0.52) * (0.25 + p.y * 1.25);
        f -= smoothstep(0.8, 1.0, p.y) * 0.5;
        f -= smoothstep(0.12, 0.0, p.y) * abs(p.x) * 0.9;
        if (p.y < 1.0) {
          vec3 c = vec3(0.12, 0.012, 0.01);
          c = mix(c, vec3(0.95, 0.06, 0.012), step(0.07, f));
          c = mix(c, vec3(1.0, 0.24, 0.015), step(0.2, f));
          c = mix(c, vec3(1.0, 0.58, 0.04), step(0.38, f));
          c = mix(c, vec3(1.0, 0.92, 0.5), step(0.6, f));
          col = mix(col, vec4(c, 1.0), smoothstep(0.0, 0.015, f) * 0.97);
        }
        // Chispas
        for (int i = 0; i < 5; i++) {
          float h = hash(vec2(float(i) + 3.0, vSeed * 50.0 + 1.0));
          float k = fract(T * (0.55 + h * 0.5) + h * 7.0);
          vec2 c = vec2((h - 0.5) * 0.9 + sin(k * 7.0 + h * 20.0) * 0.16, 0.12 + k * 0.85);
          vec2 q = abs(vec2(vUv.x - c.x, (vUv.y - c.y) * 2.0));
          float s = 0.05 * (1.0 - k);
          if (q.x + q.y < s) col = vec4(1.0, 0.62, 0.12, 1.0);
        }
        if (col.a < 0.02) discard;
        gl_FragColor = col;
        #include <colorspace_fragment>
      }`,
  });

const MAT = { plain: fireMaterial(false), smoke: fireMaterial(true) };

// Ocho planos iguales con distinta semilla: cada hoguera baila a su aire
const QUADS = Array.from({ length: 8 }, (_, i) => {
  const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  g.setAttribute("seed", new THREE.BufferAttribute(new Float32Array(4).fill((i * 0.618 + 0.13) % 1), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.6);
  return g;
});
let nextQuad = 0;

export function Fire({ w = 1, h = 1.4, smoke = false, at = [0, 0, 0] }: { w?: number; h?: number; smoke?: boolean; at?: [number, number, number] }) {
  const geo = useMemo(() => QUADS[nextQuad++ % QUADS.length], []);
  // Con humo el plano es más alto: la llama ocupa la parte de abajo
  return <mesh geometry={geo} material={smoke ? MAT.smoke : MAT.plain} position={at} scale={smoke ? [w, h / 0.56, w] : [w, h, w]} onBeforeRender={tick} renderOrder={3} />;
}

// Luz del fuego sobre el asfalto (parpadea)
const glowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { t: time },
  vertexShader: `varying vec2 vUv; varying float vS; void main(){ vUv = uv * 2.0 - 1.0; vS = modelMatrix[3].x * 3.1 + modelMatrix[3].z * 1.7; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float t; varying vec2 vUv; varying float vS;
    void main(){ float d = length(vUv); if (d > 1.0) discard;
      float k = 0.82 + 0.12 * sin(t * 11.0 + vS) + 0.08 * sin(t * 23.0 + vS * 2.0);
      gl_FragColor = vec4(vec3(1.0, 0.3, 0.05) * pow(1.0 - d, 2.0) * 0.32 * k, 1.0);
      #include <colorspace_fragment>
    }`,
});
const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
export function FireGlow({ r = 2 }: { r?: number }) {
  return <mesh geometry={FLAT} material={glowMat} position={[0, 0.06, 0]} scale={[r, 1, r]} onBeforeRender={tick} renderOrder={1} />;
}

// Combustible ardiendo en el suelo: borde irregular, asfalto quemado y vetas de fuego
const poolMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { t: time },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float t; varying vec2 vUv; ${NOISE}
    void main(){
      float d = length(vUv) + (noise(vUv * 3.2 + 4.0) - 0.5) * 0.42;
      if (d > 0.92) discard;
      float n = noise(vUv * 4.5 + vec2(t * 0.5, -t * 0.35)) * 0.6 + noise(vUv * 9.0 - t * 0.7) * 0.4;
      vec3 c = vec3(0.02, 0.012, 0.014); float a = 0.8;
      if (d < 0.76) { c = vec3(0.55, 0.03, 0.01); a = 0.92;
        if (n > 0.4) c = vec3(1.0, 0.2, 0.015);
        if (n > 0.55) c = vec3(1.0, 0.52, 0.04);
        if (n > 0.68) c = vec3(1.0, 0.86, 0.36); }
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`,
});
export function FirePool({ r = 1.6 }: { r?: number }) {
  return <mesh geometry={FLAT} material={poolMat} position={[0, 0.04, 0]} scale={[r, 1, r]} onBeforeRender={tick} />;
}
