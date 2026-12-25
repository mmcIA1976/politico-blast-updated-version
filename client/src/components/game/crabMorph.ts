import * as THREE from "three";
import { toonRamp } from "./comic";
// Transformación del político en cangrejo (escena de Valencia). Une tres modelos: el político entero,
// el de la ropa rota y las piezas de cangrejo. pose(t) lo coloca todo para el segundo t.
const V = THREE.Vector3, Q = THREE.Quaternion, sm = THREE.MathUtils.smoothstep, cl = THREE.MathUtils.clamp;
const pop = (t: number, a: number, d = 0.45) => { const x = cl((t - a) / d, 0, 1); return x <= 0 ? 0 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2; }; // crece pasándose un poco
export const BL = 3.1, BR = 3.75, BODY = 4.7, ROAR = 5.9, SWELL = 6.9, BURST = 7.7; // pinzas, caparazón, rugido, se hincha y salen los demás
export const DROP = 0.4075;
export function build(A: any, B: any, C: any) {
  const root = new THREE.Group(), tint = { uRed: { value: 0 }, uEye: { value: 0 } };
  const inks: THREE.Material[] = [];
  const dress = (g: any, ink = 0.0065) => {
    const list: any[] = [];
    g.scene.traverse((o: any) => o.isSkinnedMesh && list.push(o));
    const eyes = list[0].skeleton.bones.map((b: any, i: number) => (/^Eye[LR]$/.test(b.name) ? i : -1)).filter((i: number) => i >= 0);
    for (const m of list) {
      const src = m.material, mat = new THREE.MeshToonMaterial({ map: src.map, gradientMap: toonRamp, emissive: "#ffffff", emissiveMap: src.map, emissiveIntensity: 0.16, side: THREE.DoubleSide });
      if (eyes.length) mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, tint);
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vEye;").replace("#include <begin_vertex>", `#include <begin_vertex>\nvEye = (abs(skinIndex.x - ${eyes[0]}.) < .5 || abs(skinIndex.x - ${eyes[1]}.) < .5) && skinWeight.x > .6 ? 1. : 0.;`);
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vEye; uniform float uRed, uEye;").replace("#include <map_fragment>", `#include <map_fragment>
          { vec3 c = diffuseColor.rgb; float skin = smoothstep(.18, .38, c.r - c.b) * smoothstep(.02, .1, c.r - c.g) * (1. - step(.5, vEye));
          diffuseColor.rgb = mix(c, vec3(c.r * 1.02, c.g * .5, c.b * .45), skin * uRed);
          if (vEye > .5) { float l = dot(c, vec3(.33)); diffuseColor.rgb = mix(c, l > .12 ? vec3(1., .82, .08) * (.55 + l * .6) : vec3(.04, .02, 0.), uEye); } }`);
      };
      m.material = mat; m.frustumCulled = false; m.castShadow = true;
      const im = new THREE.MeshBasicMaterial({ color: "#140d12", side: THREE.BackSide }); inks.push(im);
      im.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normal * ${ink};`); };
      const o = new THREE.SkinnedMesh(m.geometry, im); o.bind(m.skeleton, m.bindMatrix); o.frustumCulled = false; o.morphTargetInfluences = m.morphTargetInfluences; o.morphTargetDictionary = m.morphTargetDictionary; o.name = m.name + "_tinta";
      m.parent.add(o); m.userData.ink = o;
    }
    return list;
  };
  const who = (g: any) => {
    const meshes = dress(g), b: Record<string, THREE.Bone> = {}; g.scene.traverse((o: any) => o.isBone && (b[o.name] = o));
    const mix = new THREE.AnimationMixer(g.scene), act = (n: string) => { const a = mix.clipAction(g.animations.find((c: any) => c.name === n)); a.play(); return a; };
    const h = new THREE.Group(); h.add(g.scene); root.add(h);
    const clean = Object.values(b).map((o) => [o, o.position.clone(), o.quaternion.clone(), o.scale.clone()] as const);
    return { clean, h, meshes, b, mix, idle: act("Reposo"), walk: act("Andar"), face: meshes.find((m) => m.morphTargetInfluences) };
  };
  const a = who(A), b = who(B), crabMeshes = dress(C, 0.008), cb: Record<string, THREE.Bone> = {};
  C.scene.traverse((o: any) => o.isBone && (cb[C.parser.json.nodes[C.parser.associations.get(o).nodes].name] = o)); for (const m of crabMeshes) m.name = C.parser.json.nodes[C.parser.associations.get(m)?.nodes ?? -1]?.name ?? m.name; const crab = new THREE.Group(); crab.add(C.scene); root.add(crab);
  const rest: Record<string, { p: THREE.Vector3; q: THREE.Quaternion }> = {}; for (const k in cb) rest[k] = { p: cb[k].position.clone(), q: cb[k].quaternion.clone() };
  const wp = (o: THREE.Object3D) => o.getWorldPosition(new V()), wq = (o: THREE.Object3D) => o.getWorldQuaternion(new Q());
  // gira un hueso, visto desde el mundo
  const spin = (o: THREE.Object3D, d: THREE.Quaternion) => { const p = wq(o.parent!); o.quaternion.copy(p.clone().invert().multiply(d).multiply(p).multiply(o.quaternion)); o.updateMatrixWorld(true); };
  const turn = (o: THREE.Object3D, ax: number, ay: number, az: number) => spin(o, new Q().setFromEuler(new THREE.Euler(ax, ay, az)));
  const reach = (R: any, s: string, T: THREE.Vector3, pole: THREE.Vector3, w: number) => {
    if (w <= 0) return;
    const U = R.b["UpperArm" + s], L = R.b["LowerArm" + s], H = R.b["Hand" + s], u0 = U.quaternion.clone(), l0 = L.quaternion.clone();
    const P = wp(U), l1 = P.distanceTo(wp(L)), l2 = wp(L).distanceTo(wp(H)), d = T.clone().sub(P), D = Math.min(d.length(), (l1 + l2) * 0.999), u = d.normalize();
    const x = (l1 * l1 + D * D - l2 * l2) / (2 * D), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0)), v = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), E = P.clone().addScaledVector(u, x).addScaledVector(v, h);
    spin(U, new Q().setFromUnitVectors(wp(L).sub(P).normalize(), E.clone().sub(P).normalize()));
    spin(L, new Q().setFromUnitVectors(wp(H).sub(wp(L)).normalize(), P.clone().addScaledVector(u, D).sub(wp(L)).normalize()));
    U.quaternion.slerpQuaternions(u0, U.quaternion.clone(), w); L.quaternion.slerpQuaternions(l0, L.quaternion.clone(), w); R.h.updateMatrixWorld(true);
  };
  // Encaje de las pinzas: cómo van puestas respecto al antebrazo
  const fit: Record<string, THREE.Matrix4> = {}, WR = new V(0.665, 0.93, 0.1);
  root.updateMatrixWorld(true); b.h.position.y = -DROP; b.h.updateMatrixWorld(true);
  for (const [s, g] of [["L", 1], ["R", -1]] as const) { reach(b, s, new V(WR.x * g, WR.y, WR.z), new V(0, -1, 0), 1); fit[s] = b.b["LowerArm" + s].matrixWorld.clone().invert().multiply(cb["Pinza_" + s].matrixWorld); }
    const m4 = new THREE.Matrix4(), S = new V();
  function pose(t: number) {
    const home = root.parent; // las cuentas se hacen en metros del político, sin la calle
    root.parent = null;
    root.scale.setScalar(1);
    const torn = t >= BL, R = torn ? b : a, walk = 1 - sm(t, 1.5, 1.9), look = sm(t, 1.8, 2.4) * (1 - sm(t, 4.0, 4.4)), bend = sm(t, 4.0, 4.6), burst = t >= BODY, roar = sm(t, 5.9, 6.25), shake = (sm(t, 2.1, 2.9) * (1 - sm(t, 5.4, 5.8))) * 1;
    a.h.visible = !torn; b.h.visible = torn; tint.uRed.value = sm(t, 1.9, 4.2) * 0.5; tint.uEye.value = sm(t, 1.9, 2.3);
    R.walk.weight = Math.max(walk, 0.0001); R.idle.weight = 1.0001 - walk; for (const [o, p, q, c] of R.clean) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(c); } R.mix.setTime(t + 48); for (const [o, p, q, c] of R.clean) { p.copy(o.position); q.copy(o.quaternion); c.copy(o.scale); }
    const n = Math.sin(t * 47) * 0.02 * shake, up = t > BODY ? Math.sin(cl((t - BODY) / 0.9, 0, 1) * Math.PI) * 0.12 : 0;
    root.position.z = -1.6 * walk * Math.max(0, (1.7 - t) / 1.7);
    R.h.position.set(n, burst ? -DROP + up : 0, 0); R.b.Hips.position.y += burst ? 0 : 0; root.updateMatrixWorld(true);
    if (!burst && bend > 0) { // se agacha: baja la cadera y dobla las rodillas
      const p = wp(R.b.Hips); p.y -= DROP * bend; R.b.Hips.position.copy(R.b.Hips.parent!.worldToLocal(p)); R.b.Hips.updateMatrixWorld(true);
      for (const s of ["L", "R"]) { const g = s === "L" ? 1 : -1; turn(R.b["UpperLeg" + s], -1.25 * bend, 0, 0.35 * g * bend); turn(R.b["LowerLeg" + s], 2.2 * bend, 0, 0); turn(R.b["Foot" + s], -0.95 * bend, 0, 0); }
    }
    const lean = burst ? 0.45 * (1 - sm(t, 5.0, 5.7)) - 0.22 * roar : 0.45 * bend;
    turn(R.b.Spine, lean * 0.6 + look * 0.08, 0, n); turn(R.b.Chest, lean * 0.6, 0, -n);
    turn(R.b.Head, look * 0.42 + lean * 0.2 - roar * 0.16, look * (t < BL ? 0.12 : t < BR ? 0.3 : -0.3), n * 4);
    // Brazos: se mira las manos, se agarra la tripa, y al final los abre arriba
    for (const [s, g] of [["L", 1], ["R", -1]] as const) {
      const c = wp(R.b.Chest), sn = Math.sin(t * 9 + g) * 0.05 * roar;
      reach(R, s, c.clone().add(new V(0.25 * g, 0.12, 0.4)), new V(g * 0.7, -1, -0.1), look);
      reach(R, s, c.clone().add(new V(0.34 * g, -0.2, 0.36)), new V(g, -0.3, 0), bend * (burst ? 1 - sm(t, 5.1, 5.7) : 1));
      if (burst) reach(R, s, new V(0.665 * g, 0.96 + sn + up, 0.12), new V(0, -1, 0), sm(t, 5.1, 5.8));
      // La mano se hincha y revienta
      const at = s === "L" ? BL : BR, sw = t < at ? 1 + 0.95 * sm(t, at - 0.65, at) * (0.85 + 0.15 * Math.sin(t * 40)) : 0.0001, H = R.b["Hand" + s];
      if (look > 0.3 && t < at) turn(H, 0, 0, 0);
      H.scale.setScalar(sw);
      const k = pop(t, at), P = cb["Pinza_" + s], F = cb["PinzaDedo_" + s];
      R.h.updateMatrixWorld(true);
      m4.multiplyMatrices(R.b["LowerArm" + s].matrixWorld, fit[s]); m4.premultiply(P.parent!.matrixWorld.clone().invert()); m4.decompose(P.position, P.quaternion, S); P.scale.setScalar(Math.max(k, 0.0001));
      const snap = t > at + 0.2 ? Math.max(0, Math.sin((t - at) * (roar > 0.5 ? 14 : 9))) : 0; P.updateMatrixWorld(true); F.quaternion.copy(rest["PinzaDedo_" + s].q); F.updateMatrixWorld(true); F.rotateOnWorldAxis(new V(0, 0, 1).applyQuaternion(wq(P).multiply(rest["Pinza_" + s].q.clone().invert())), 0.42 * snap * g);
    }
    // Caparazón y patas
    const k = pop(t, BODY, 0.5), shell = cb.Caparazon; crab.position.set(n, up, 0);
    shell.scale.setScalar(Math.max(k, 0.0001)); shell.position.copy(rest.Caparazon.p); 
    for (const s of ["L", "R"]) for (let i = 1; i <= 3; i++) {
      const g = s === "L" ? 1 : -1, o = cl(pop(t, BODY + 0.12 + i * 0.05, 0.5), 0, 1.15), B1 = cb[`Pata_${s}${i}_1`], B2 = cb[`Pata_${s}${i}_2`], B3 = cb[`Pata_${s}${i}_3`];
      for (const [x, j] of [[B1, 1], [B2, 2], [B3, 3]] as const) x.quaternion.copy(rest[`Pata_${s}${i}_${j}`].q);
      crab.updateMatrixWorld(true); const y = [0.75, 0, -0.75][i - 1], f = (x: THREE.Bone, v: number) => spin(x, new Q().setFromAxisAngle(new V(Math.sin(y) * -1, 0, Math.cos(y) * g).normalize(), v));
      B1.scale.setScalar(Math.max(o, 0.0001));
      const c = 1 - Math.min(o, 1), l = up * 1.5; f(B1, c * 0.9 + l * 0.6); f(B2, -c * 1.5 + l); f(B3, -c * 0.8);
    }
    for (const x of crabMeshes) { x.visible = x.name.startsWith("Pinza") ? t >= (x.name.includes("L") ? BL : BR) : t >= BODY; x.userData.ink.visible = x.visible; }
    for (const x of b.meshes) if (x.name === "Piernas") x.visible = x.userData.ink.visible = !burst;
    // Cara
    const M = R.face.morphTargetInfluences, scare = sm(t, 2.0, 2.3) * (1 - sm(t, 4.1, 4.5)), rage = sm(t, 4.2, 4.7);
    M[0] = rage; M[1] = (1 - sm(t, 1.6, 1.9)) * 0.8; M[2] = scare;
    const jaw = scare * 0.3 + rage * 0.28 + roar * 0.22; turn(R.b.Jaw, jaw, 0, 0);
    // Al final se hincha a golpes y, cada vez que sale uno, da una sacudida
    const w = sm(t, SWELL, BURST), q = w * (0.1 + 0.07 * Math.sin(t * 34)) * (1 - sm(t, BURST + 1, BURST + 1.3));
    root.scale.set(1 + q, 1 - q * 0.5, 1 + q);
    root.parent = home;
    root.updateMatrixWorld(true);
  }
  return { root, pose };
}
