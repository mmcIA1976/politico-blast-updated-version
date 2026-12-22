import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useArcadeGame, type ActivePowerUp } from "@/lib/stores/useArcadeGame";
import { NO_REFLECT } from "./noReflect";

// Resplandor de neón alrededor del soldado mientras dura un poder. No hay línea: es luz difusa en
// el suelo y un velo que sube alrededor. Según se gasta el tiempo se va desvaneciendo desde un
// punto y da la vuelta entera hasta volver a él.
const COLORS: Record<string, [string, string]> = {
  // color de la luz y color, más claro, del centro del tubo (los del objeto que se recoge)
  tripleShot: ["#ff2f66", "#ffb3a0"],
  speedBoost: ["#18e06a", "#d8ff9a"],
  powerShot: ["#ff6a00", "#ffd873"],
  rapidFire: ["#a63dff", "#f0a8ff"],
};
const SIZE = 9;
const floorGeo = new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2);
const veilGeo = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0);
const SWEEP = /* glsl */ `
  uniform float uLeft, uTime, uPower;
  // 1 donde aún queda luz; el borde por el que se apaga es largo y suave
  float sweep(vec2 p) {
    float a = atan(p.x, p.y + 0.00001) / 6.2831853;
    a = a < 0.0 ? a + 1.0 : a;
    float gone = 1.0 - uLeft;
    float soft = 0.2 * min(1.0, uLeft * 2.5) + 0.02;
    float k = smoothstep(gone * (1.0 + soft) - soft, gone * (1.0 + soft), a);
    // Vida del gas: ondas lentas que recorren el tubo
    return clamp(k * (0.9 + 0.1 * sin(a * 18.85 - uTime * 3.0)), 0.0, 1.0);
  }`;
const make = (color: string, core: string, tint: number, vertex: string, body: string) =>
  new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uCore: { value: new THREE.Color(core) }, uLeft: { value: 1 }, uTime: { value: 0 }, uPower: { value: 0 }, uR: { value: 1.25 }, uTint: { value: tint } },
    vertexShader: vertex,
    fragmentShader: `varying vec3 vP; uniform vec3 uColor, uCore; uniform float uR, uTint; ${SWEEP}
      void main() { ${body}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    // Suma luz y a la vez tiñe un poco, para que también se vea sobre las rayas blancas
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
const VERT = `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export function PowerGlow({ powerUp, slot, target }: { powerUp: ActivePowerUp; slot: number; target: React.RefObject<THREE.Object3D> }) {
  const group = useRef<THREE.Group>(null);
  const veil = useRef<THREE.Mesh>(null);
  const r = useRef(1.25 + slot * 0.75);
  // Sobre arena clara la luz sola no se ve: ahí tiñe más el suelo
  const tint = useArcadeGame((s) => (s.level === 2 || s.level === 4 || s.level === 7 ? 2 : 1));
  const [floor, haze] = useMemo(() => {
    const [c, k] = COLORS[powerUp.type];
    return [
      make(c, k, tint, VERT, `
        float d = length(vP.xz) - uR;
        float s = sweep(vP.xz) * uPower;
        float tube = exp(-d * d / 0.09);      // corazón de la luz, sin borde
        float near = exp(-d * d / 0.42);      // resplandor alrededor
        float far = exp(-abs(d) * 1.15);      // derrame sobre el suelo
        far *= 1.0 - smoothstep(1.4, ${(SIZE / 2).toFixed(1)}, length(vP.xz));
        vec3 col = uCore * tube * 0.16 + uColor * (near * 0.6 + far * 0.36);
        gl_FragColor = vec4(col * s, min(0.92, (near * 0.42 + far * 0.18) * uTint) * s);`),
      make(c, k, tint, VERT, `
        float s = sweep(vP.xz) * uPower;
        float h = vP.y;
        float a = pow(clamp(1.0 - h, 0.0, 1.0), 1.8) * smoothstep(0.0, 0.4, h) * 0.42;
        gl_FragColor = vec4(uColor * a * s, a * 0.25 * s);`),
    ];
  }, [powerUp.type, tint]);
  useEffect(() => () => (floor.dispose(), haze.dispose()), [floor, haze]);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g || !target.current) return;
    g.position.set(target.current.position.x, 0, target.current.position.z);
    const now = state.clock.elapsedTime;
    const left = Math.max(0, Math.min(1, (powerUp.expiresAt - now) / powerUp.duration));
    // Con varios poderes, cada resplandor va por fuera del anterior
    r.current += (1.25 + slot * 0.75 - r.current) * Math.min(1, delta * 6);
    // Se enciende como un neón: un par de parpadeos al arrancar
    const age = now - powerUp.startedAt;
    const on = age < 0.45 ? (Math.sin(age * 42) > -0.2 ? Math.min(1, 0.4 + age * 1.6) : 0.15) : 1;
    for (const m of [floor, haze]) {
      m.uniforms.uLeft.value = left;
      m.uniforms.uTime.value = now;
      m.uniforms.uPower.value = on * (0.96 + Math.sin(now * 5) * 0.04);
      m.uniforms.uR.value = r.current;
    }
    veil.current?.scale.set(r.current, 1.15, r.current);
  });
  return (
    <group ref={group}>
      <mesh geometry={floorGeo} material={floor} position={[0, 0.035 + slot * 0.004, 0]} renderOrder={3} layers={NO_REFLECT} />
      <mesh ref={veil} geometry={veilGeo} material={haze} position={[0, 0.03, 0]} renderOrder={4} layers={NO_REFLECT} />
    </group>
  );
}
