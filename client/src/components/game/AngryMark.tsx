import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import * as THREE from "three";
import scoreFont from "@fontsource/inter/files/inter-latin-800-normal.woff?url";
import type { Rage } from "./angry";

// Lo que se le ve a un vehículo enfadado: el «¡EH!» al encararse y ráfagas de luces al embestir.
// Va dentro del grupo del vehículo, que mira hacia +z
const beamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "varying vec2 u; void main(){ float w = mix(0.12, 0.5, u.y); float s = 1.0 - smoothstep(w * 0.5, w, abs(u.x - 0.5)); gl_FragColor = vec4(1.0, 0.86, 0.5, s * (1.0 - u.y) * 0.75); }",
});
const beamGeo = new THREE.PlaneGeometry(4, 7).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.08, 5.4);
const lampGeo = new THREE.SphereGeometry(0.17, 8, 6);
const lampMat = new THREE.MeshBasicMaterial({ color: "#fff2b0", toneMapped: false });

export function AngryMark({ of, moto = false }: { of: () => Rage | null | undefined; moto?: boolean }) {
  const label = useRef<THREE.Group>(null), lights = useRef<THREE.Group>(null);
  useFrame(() => {
    const r = of();
    if (label.current) {
      label.current.visible = !!r && r.t < 0.85;
      if (r) label.current.scale.setScalar(Math.min(1, r.t / 0.12) * (1 + Math.max(0, 0.3 - r.t)));
    }
    if (lights.current) lights.current.visible = !!r && r.mode !== "pass" && Math.sin(r.t * 38) > -0.2;
  });
  return (
    <>
      <group ref={label} visible={false}>
        <Billboard position={[0, moto ? 3 : 3.3, 0]}>
          <Text font={scoreFont} fontSize={1.05} color="#ff3b2a" outlineWidth={0.1} outlineColor="#ffffff" anchorX="center" anchorY="middle">
            ¡EH!
          </Text>
        </Billboard>
      </group>
      <group ref={lights} visible={false}>
        <mesh geometry={beamGeo} material={beamMat} />
        {(moto ? [0] : [-0.72, 0.72]).map((x) => (
          <mesh key={x} geometry={lampGeo} material={lampMat} position={[x, moto ? 1.05 : 0.8, moto ? 0.95 : 2.05]} />
        ))}
      </group>
    </>
  );
}
