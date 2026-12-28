import * as THREE from "three";

// Cómo se mueve el soldado. No hay animaciones grabadas: en cada fotograma se decide dónde van la cadera,
// los pies y las manos, y las piernas y los brazos se doblan solos para llegar. Así los pies pisan sin patinar,
// las dos manos sujetan el fusil y en los vehículos se agarra al manillar.
// Medidas en las unidades del modelo (mira a +z; su izquierda es +x). En el juego se escala por SCALE.
export const SCALE = 0.815;
export type SoldierMode = "foot" | "moto" | "patin" | "techo" | "heli";
export type SoldierInput = {
  mode: SoldierMode;
  vx: number; vz: number; // velocidad en el mundo, m/s
  aim: boolean; // disparando (o recién)
  shots: number; // cuenta de disparos: cuando cambia, retroceso
  tuck: number; // 0..1: hecho una bola (voltereta)
  flail: number; // 0..1: por los aires, agarrado o resbalando
  bank: number; // inclinación del vehículo
};
const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils;
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const q1 = Q(), q2 = Q(), q3 = Q(), m1 = new THREE.Matrix4(), e1 = new THREE.Euler();
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), a6 = V();
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const GUN = 0.88; // tamaño del fusil respecto al soldado
const MUZZLE = new THREE.Vector3(0, 0.135, 1.02);
// Dónde se agarra cada mano, en el espacio del fusil
const GRIP = new THREE.Vector3(0, -0.02, -0.02), GUARD = new THREE.Vector3(0, 0.055, 0.42);

type Side = { s: number; upper: THREE.Object3D; lower: THREE.Object3D; hand: THREE.Object3D; thigh: THREE.Object3D; shin: THREE.Object3D; foot: THREE.Object3D; fingers: { b: THREE.Object3D; axis: THREE.Vector3; k: number; thumb: boolean }[]; f: THREE.Vector3; p: THREE.Vector3; grip: number; lid: THREE.Object3D; brow: THREE.Object3D; ribbon: THREE.Object3D };
type Hold = { pos: THREE.Vector3; f: THREE.Vector3; p: THREE.Vector3; curl: number };
const hold = (): Hold => ({ pos: V(), f: V(), p: V(), curl: 1 });

export function makeSoldierRig(model: THREE.Object3D) {
  const bones: Record<string, THREE.Object3D> = {}, skins: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh);
    if ((o as THREE.Bone).isBone) bones[o.name] = o;
  });
  const b = (n: string) => bones[n] ?? bones[n.replace(".", "")] ?? bones[n.replace(".", "_")];
  // Postura de partida: brazos en cruz, tal como está atada la piel
  skins[0].skeleton.pose();
  const parent = model.parent;
  parent?.remove(model);
  model.updateMatrixWorld(true);
  const rest = new Map<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion; wp: THREE.Vector3; wq: THREE.Quaternion }>();
  for (const o of Object.values(bones)) rest.set(o, { p: o.position.clone(), q: o.quaternion.clone(), wp: o.getWorldPosition(V()), wq: o.getWorldQuaternion(Q()) });
  parent?.add(model);
  const side = (s: number): Side => {
    const L = s > 0 ? "L" : "R", hinge = new THREE.Vector3(0, 0, s > 0 ? -1 : 1), fingers: Side["fingers"] = [];
    for (const f of ["Index", "Middle", "Pinky"]) for (const i of [1, 2, 3]) {
      const o = b(`${f}${i}.${L}`);
      fingers.push({ b: o, axis: hinge.clone().applyQuaternion(rest.get(o)!.wq.clone().invert()), k: [0.35, 1.25, 1.05][i - 1], thumb: false });
    }
    for (const i of [1, 2]) {
      const o = b(`Thumb${i}.${L}`);
      fingers.push({ b: o, axis: new THREE.Vector3(s * 0.75, 0, 0.5).normalize().applyQuaternion(rest.get(o)!.wq.clone().invert()), k: [0.75, 0.75][i - 1], thumb: true });
    }
    return { s, upper: b(`UpperArm.${L}`), lower: b(`LowerArm.${L}`), hand: b(`Hand.${L}`), thigh: b(`UpperLeg.${L}`), shin: b(`LowerLeg.${L}`), foot: b(`Foot.${L}`), fingers, f: new THREE.Vector3(s, 0, 0), p: new THREE.Vector3(0, -1, 0), grip: 0.5, lid: b(`Parpado.${L}`), brow: b(`Ceja.${L}`), ribbon: b(`Cinta.${L}`) };
  };
  const L = side(1), R = side(-1);
  const B = { root: b("Root"), body: b("Body"), hips: b("Hips"), belly: b("Abdomen"), chest: b("Torso"), neck: b("Neck"), head: b("Head"), antenna: b("Antena"), pack: b("Espalda") };
  const armLen = [rest.get(L.upper)!.wp.distanceTo(rest.get(L.lower)!.wp), rest.get(L.lower)!.wp.distanceTo(rest.get(L.hand)!.wp)];
  const ankleOf = (s: Side) => new THREE.Vector3(rest.get(s.foot)!.wp.x, 0.229, -0.019);
  const legLen = [rest.get(L.thigh)!.wp.distanceTo(rest.get(L.shin)!.wp), rest.get(L.shin)!.wp.distanceTo(ankleOf(L))];
  const gun = new THREE.Group();
  const st = {
    t: 0, phase: 0, speed: 0, vx: 0, vz: 0, yaw: 0, lean: 0, side: 0, aim: 0, kick: 0, shots: 0, tuck: 0, flail: 0, go: 0, bank: 0, blink: 0, hand: 0, look: 0, land: 0,
    ant: { x: 0, z: 0, vx: 0, vz: 0 }, rib: { x: 0, z: 0, vx: 0, vz: 0 }, pack: { y: 0, v: 0 }, last: V(), lastV: V(), fresh: true,
  };
  const HL = hold(), HR = hold(), HL2 = hold(), gunP = V(), gunQ = Q(), footP = [V(), V()], footQ = [Q(), Q()];
  return { model, bones, rest, L, R, B, armLen, legLen, ankleOf, gun, st, HL, HR, HL2, gunP, gunQ, footP, footQ, muzzle: V() };
}
export type SoldierRig = ReturnType<typeof makeSoldierRig>;

// Gira un hueso alrededor de su articulación, con ejes del modelo
const spinTo = (o: THREE.Object3D, world: THREE.Quaternion) => {
  o.parent!.getWorldQuaternion(q3).invert();
  o.quaternion.copy(q3.multiply(world));
  o.updateMatrixWorld(true);
};
const turn = (o: THREE.Object3D, x: number, y: number, z: number) => {
  o.getWorldQuaternion(q1);
  spinTo(o, q2.setFromEuler(e1.set(x, y, z, "YXZ")).multiply(q1));
};

// Dobla dos huesos (muslo y espinilla, o brazo y antebrazo) para llegar a un punto. pole: hacia dónde va la rodilla o el codo
function reach(rig: SoldierRig, up: THREE.Object3D, low: THREE.Object3D, end: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3, tip: THREE.Vector3) {
  const A = up.getWorldPosition(a1), d = a2.copy(end).sub(A);
  const max = (l1 + l2) * 0.995, len = d.length(), stretch = clamp(len / max, 1, 1.14), dist = clamp(len / stretch, Math.abs(l1 - l2) + 0.02, max);
  d.normalize();
  const c = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1), h = Math.sqrt(1 - c * c);
  const side = a3.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
  const mid = a4.copy(d).multiplyScalar(c * l1).addScaledVector(side, h * l1); // desde A
  // El primer hueso apunta al codo; el segundo, del codo al final
  const r1 = rig.rest.get(up)!, r2 = rig.rest.get(low)!;
  const dir1 = a5.copy(r2.wp).sub(r1.wp).normalize(), dir2 = a6.copy(tip).sub(r2.wp).normalize();
  // Además de apuntar, se orienta con el plano del codo para que no se retuerza
  const bend = new THREE.Vector3().crossVectors(d, side).normalize();
  const frame = (dir: THREE.Vector3, up_: THREE.Vector3) => {
    const z = dir, x = new THREE.Vector3().crossVectors(up_, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
    return new THREE.Quaternion().setFromRotationMatrix(m1.makeBasis(x, y, z));
  };
  const restBend = up.userData.bend as THREE.Vector3;
  const w1 = frame(mid.clone().normalize(), bend).multiply(frame(dir1, restBend).invert()).multiply(q1.copy(r1.wq));
  spinTo(up, w1);
  up.scale.setScalar(1);
  low.position.copy(rig.rest.get(low)!.p).multiplyScalar(stretch);
  const to = d.clone().multiplyScalar(dist).sub(mid).normalize();
  const w2 = frame(to, bend).multiply(frame(dir2, restBend).invert()).multiply(q1.copy(r2.wq));
  spinTo(low, w2);
  return stretch;
}
// Orientación de la mano: hacia dónde van los dedos (f) y hacia dónde mira la palma (p)
const handQ = (S: Side, f: THREE.Vector3, p: THREE.Vector3, out: THREE.Quaternion) => {
  const base = (F: THREE.Vector3, P: THREE.Vector3) => {
    const x = F.clone().normalize(), y = P.clone().addScaledVector(x, -P.dot(x)).normalize(), z = new THREE.Vector3().crossVectors(x, y);
    return new THREE.Quaternion().setFromRotationMatrix(m1.makeBasis(x, y, z));
  };
  return out.copy(base(f, p)).multiply(base(S.f, S.p).invert());
};
const mixHold = (a: Hold, b: Hold, k: number) => {
  a.pos.lerp(b.pos, k);
  a.f.lerp(b.f, k).normalize();
  a.p.lerp(b.p, k).normalize();
  a.curl = lerp(a.curl, b.curl, k);
};
const qw = Q(), qh = Q(), wrist = V(), pole = V(), t1 = V(), t2 = V(), t3 = V();

function arm(rig: SoldierRig, S: Side, h: Hold, out: number) {
  handQ(S, h.f, h.p, qh);
  // La muñeca queda detrás del punto que se agarra
  wrist.copy(h.pos).addScaledVector(h.f, -0.115).addScaledVector(h.p, -0.05);
  pole.set(S.s * (0.55 + out), -0.9, -0.35);
  const st = reach(rig, S.upper, S.lower, wrist, rig.armLen[0], rig.armLen[1], pole, rig.rest.get(S.hand)!.wp);
  // El antebrazo acompaña la mitad del giro de la mano, para que no se retuerza la muñeca
  const low = S.lower.getWorldQuaternion(qw), axis = t1.copy(wrist).sub(S.lower.getWorldPosition(t2)).normalize();
  const want = qh.clone().multiply(rig.rest.get(S.hand)!.wq), have = low.clone().multiply(rig.rest.get(S.lower)!.wq.clone().invert()).multiply(rig.rest.get(S.hand)!.wq);
  const diff = want.clone().multiply(have.invert()), tw = 2 * Math.atan2(diff.x * axis.x + diff.y * axis.y + diff.z * axis.z, diff.w);
  spinTo(S.lower, q1.setFromAxisAngle(axis, wrap(tw) * 0.5).multiply(low.clone()));
  S.hand.position.copy(rig.rest.get(S.hand)!.p).multiplyScalar(st);
  spinTo(S.hand, want);
  S.grip += (h.curl - S.grip) * 0.3;
  for (const g of S.fingers) g.b.quaternion.copy(rig.rest.get(g.b)!.q).multiply(q1.setFromAxisAngle(g.axis, g.k * S.grip));
}

// Cadera, pies y manos en cada vehículo (unidades del modelo). bar: puños del manillar
const RIDE: Record<Exclude<SoldierMode, "foot">, { hip: [number, number, number]; lean: number; feet: [number, number, number][]; bar?: [number, number, number]; knees: number }> = {
  moto: { hip: [0, 1.56, 0.13], lean: 0.52, feet: [[0.37, 0.84, 0.29], [-0.37, 0.84, 0.29]], bar: [0.58, 1.767, 1.13], knees: 0.75 },
  patin: { hip: [0, 0.80, -0.1], lean: 0.2, feet: [[0.09, 0.0, 0.3], [-0.09, 0.0, -0.32]], bar: [0.335, 1.115, 0.70], knees: 0.35 },
  techo: { hip: [0, 1.16, 0.02], lean: 0.06, feet: [[0.2, 0.3, 0.05], [-0.2, 0.3, -0.08]], knees: 0.25 },
  heli: { hip: [0, 0.86, 0], lean: 0.02, feet: [[0.2, 0.42, 0.5], [-0.2, 0.42, 0.5]], knees: 0.2 },
};

export function poseSoldier(rig: SoldierRig, i: SoldierInput, delta: number) {
  const { st, rest, B, L, R } = rig, dt = Math.min(delta, 0.05), ease = (r: number) => 1 - Math.exp(-dt * r), sides = [L, R];
  if (!L.upper.userData.bend) for (const S of sides) {
    S.upper.userData.bend = new THREE.Vector3(0, S.s, 0); // el codo dobla con la punta hacia atrás
    S.thigh.userData.bend = new THREE.Vector3(-1, 0, 0); // y la rodilla, hacia delante
  }
  st.t += dt;
  const t = st.t, foot = i.mode === "foot";
  st.vx += (i.vx - st.vx) * ease(16);
  st.vz += (i.vz - st.vz) * ease(16);
  const speed = Math.hypot(st.vx, st.vz), go = foot ? smooth(speed, 0.3, 3) : 0;
  st.aim += ((i.aim ? 1 : 0) - st.aim) * ease(i.aim ? 26 : 7);
  if (i.shots !== st.shots) (st.shots = i.shots), (st.kick = 1);
  st.kick *= Math.exp(-dt * 17);
  st.tuck += (i.tuck - st.tuck) * ease(18);
  st.flail += (i.flail - st.flail) * ease(14);
  st.bank += (i.bank - st.bank) * ease(8);
  const { tuck, flail, kick, aim } = st;

  rest.forEach((r, o) => (o.position.copy(r.p), o.quaternion.copy(r.q)));
  const home = rig.model.parent;
  rig.model.parent = null;
  rig.model.updateMatrixWorld(true);

  // ---- Hacia dónde camina ---- la cadera se gira hacia allí y el pecho sigue mirando al frente
  let way = Math.atan2(st.vx, st.vz);
  const back = Math.abs(way) > 1.85;
  if (back) way = wrap(way + Math.PI);
  st.yaw += (clamp(way, -1.05, 1.05) * go - st.yaw) * ease(11);
  const ux = speed > 0.01 ? st.vx / speed : 0, uz = speed > 0.01 ? st.vz / speed : 1;
  // Zancada: cuanto más corre, más larga. El reloj avanza con los metros recorridos, así el pie no patina
  const stride = (1.5 + speed * 0.2) / SCALE, A = Math.min(0.44, 0.2 + speed * 0.03), plant = clamp((2 * A) / stride, 0.12, 0.6);
  if (foot) st.phase = (st.phase + ((speed / SCALE) * dt) / stride) % 1;
  const ph = st.phase * Math.PI * 2, run = smooth(speed, 2, 9) * go;
  // Se echa hacia delante al arrancar y hacia atrás al frenar
  const ax = (i.vx - st.vx) * 0.02, az = (i.vz - st.vz) * 0.03;
  st.lean += (go * (uz > 0 ? 0.24 * uz : 0.1 * uz) * smooth(speed, 1, 9) + az - st.lean) * ease(9);
  st.side += (go * ux * 0.12 + ax - st.side) * ease(9);

  // ---- Cadera ----
  const ride = foot ? null : RIDE[i.mode as keyof typeof RIDE], breath = Math.sin(t * 1.9);
  const hipRest = rest.get(L.thigh)!.wp.y, hip = t1;
  if (ride) {
    hip.set(ride.hip[0] - st.bank * 0.12, ride.hip[1] + Math.sin(t * 23) * 0.006, ride.hip[2]);
  } else {
    const bob = Math.cos(ph * 2 - 0.9) * 0.055 * run, idle = 1 - go;
    hip.set(Math.sin(ph) * 0.025 * go, hipRest - 0.075 - 0.02 * run + bob + breath * 0.006 * idle, -0.01 + st.lean * 0.1);
    hip.y -= tuck * 0.2;
    hip.y += flail * 0.02;
  }
  const lean = ride ? ride.lean : st.lean;
  B.body.position.add(t2.set(hip.x, hip.y - hipRest, hip.z).applyQuaternion(B.body.parent!.getWorldQuaternion(q1).invert()));
  turn(B.body, lean * (ride ? 0.45 : 0.4) + tuck * 0.35, st.yaw, -st.side * 0.5 + (ride ? st.bank * 0.25 : Math.sin(ph) * 0.05 * run));
  // Al apuntar adelanta el hombro izquierdo; corriendo, el pecho contrarresta el giro de la cadera
  const twist = lerp(-0.12, -0.42, aim) * (ride?.bar ? aim : 1), chest = -st.yaw + twist * (1 - tuck) + Math.sin(ph) * 0.1 * run * (1 - aim);
  const pitch = lean * (ride ? 0.55 : 0.5) + tuck * 0.5 - kick * 0.045 + breath * 0.014;
  turn(B.belly, pitch * 0.5, chest * 0.4, -st.side * 0.2 + Math.sin(ph) * -0.03 * run);
  turn(B.chest, pitch * 0.5, chest * 0.6, -st.side * 0.1);
  if (flail > 0.01) turn(B.chest, Math.sin(t * 13) * 0.12 * flail, Math.sin(t * 9) * 0.2 * flail, Math.sin(t * 11) * 0.15 * flail);
  // La cabeza se queda mirando al frente
  const face = -twist * (1 - tuck) * 0.85, level = -(lean + 0) * 0.9 + tuck * 0.2;
  st.look += ((go < 0.2 && !i.aim && foot ? Math.sin(t * 0.5) * 0.35 * smooth(Math.sin(t * 0.23), 0.2, 0.6) : clamp(ux * go * 0.25, -0.25, 0.25)) - st.look) * ease(4);
  turn(B.neck, level * 0.45, face * 0.4, 0);
  turn(B.head, level * 0.55 + kick * 0.02 + Math.sin(ph * 2) * 0.02 * run, face * 0.6 + st.look, aim * 0.07 * (1 - tuck) + Math.sin(t * 15) * 0.12 * flail);

  // ---- Piernas ----
  sides.forEach((S, n) => {
    const F = rig.footP[n], q = rig.footQ[n], stand = n ? -0.07 : 0.1;
    if (ride) {
      F.set(...ride.feet[n]);
      q.setFromEuler(e1.set(i.mode === "moto" ? 0.12 : 0, S.s * (i.mode === "patin" ? 0.25 : 0.12), 0));
    } else {
      const u = (st.phase + (n ? 0.5 : 0)) % 1, cy = Math.cos(st.yaw), sy = Math.sin(st.yaw), wide = lerp(0.19, 0.1, run);
      let along: number, up = 0, tip = 0;
      if (u < plant) along = lerp(A, -A, u / plant), (tip = u / plant < 0.2 ? lerp(-0.3, 0, u / plant / 0.2) : smooth(u / plant, 0.55, 1) * 0.55);
      else {
        // En el aire: el talón sube por detrás y la rodilla pasa por delante
        const k = (u - plant) / (1 - plant), e = k * k * (3 - 2 * k);
        along = lerp(-A, A, e) + Math.sin(k * Math.PI) * 0.03;
        up = Math.sin(Math.pow(k, 0.8) * Math.PI) * lerp(0.1, 0.36, run);
        tip = lerp(0.55, -0.3, smooth(k, 0.25, 1)) + Math.sin(k * Math.PI) * 0.7 * run * (1 - k);
      }
      if (back) tip *= -0.5;
      const x = S.s * wide * cy, z = -S.s * wide * sy;
      F.set(x + ux * along * go + (1 - go) * S.s * 0.03, up * go, z + uz * along * go + (1 - go) * stand);
      if (tip > 0) F.y += Math.sin(Math.min(tip, 1.2)) * 0.13 * go; // de puntillas: el talón sube
      q.setFromEuler(e1.set(tip * go, st.yaw + S.s * lerp(0.28, 0.06, go), 0, "YXZ"));
    }
    if (tuck > 0.01) F.lerp(t2.set(S.s * 0.15, 0.36, 0.33), tuck), q.slerp(q1.setFromEuler(e1.set(0.5, 0, 0)), tuck);
    if (flail > 0.01) F.lerp(t2.set(S.s * 0.26, 0.2 + Math.sin(t * 14 + n * 3) * 0.12, Math.sin(t * 14 + n * 3.14) * 0.42), flail), q.slerp(q1.setFromEuler(e1.set(0.4 + Math.sin(t * 14 + n * 3) * 0.4, 0, 0)), flail);
    // El hueso del pie va suelto: se coloca donde pisa; la pierna llega hasta el tobillo
    const r = rest.get(S.foot)!, base = t3.set(F.x, F.y + r.wp.y, F.z + 0.02);
    S.foot.position.copy(S.foot.parent!.worldToLocal(t2.copy(base)));
    spinTo(S.foot, q1.copy(q).multiply(r.wq));
    const ankle = a6.set(0, 0.229 - r.wp.y, -0.019 - r.wp.z).applyQuaternion(q).add(base).clone();
    const knee = new THREE.Vector3(S.s * (ride ? ride.knees : 0.16 + tuck * 0.3), 0.1, 1).applyAxisAngle(Y, st.yaw);
    reach(rig, S.thigh, S.shin, ankle, rig.legLen[0], rig.legLen[1], knee, rig.ankleOf(S));
  });

  // ---- Fusil y manos ---- apoyado en el hombro al disparar; cruzado delante del pecho si no
  const C = B.chest.getWorldPosition(t1).clone(), cq = B.chest.getWorldQuaternion(Q()).multiply(rest.get(B.chest)!.wq.clone().invert());
  const sway = Math.sin(ph) * 0.035 * run, bounce = Math.cos(ph * 2 - 0.4) * 0.02 * run + breath * 0.008;
  const at = (x: number, y: number, z: number, out: THREE.Vector3) => out.set(x, y - 1.099, z).applyQuaternion(cq).add(C); // punto pegado al pecho
  const carry = at(-0.1 + sway, 1.0 + bounce, 0.4, V()), shoulder = at(-0.2, 1.27 + bounce * 0.4, 0.4 - kick * 0.07, V());
  const slung = ride?.bar ? 1 - aim : 0;
  const face0 = Q().setFromEuler(e1.set(-kick * 0.07 + (ride ? 0.02 : 0), 0, 0)); // al apuntar, siempre recto al frente
  const cross = cq.clone().multiply(q1.setFromEuler(e1.set(-0.42 + sway, 0.95, 0.25, "YXZ")));
  rig.gunP.copy(carry).lerp(shoulder, aim);
  rig.gunQ.copy(cross).slerp(face0, aim);
  if (slung > 0) {
    // En la moto y el patinete lo lleva cruzado a la espalda, sobre la mochila
    const bk = at(-0.12, 1.02, -0.56, V());
    rig.gunP.lerp(bk, slung);
    rig.gunQ.slerp(cq.clone().multiply(q1.setFromEuler(e1.set(-1.05, Math.PI / 2, 0, "YXZ"))), slung);
  }
  if (tuck > 0.01) rig.gunP.lerp(at(-0.05, 1.02, 0.38, V()), tuck), rig.gunQ.slerp(cq.clone().multiply(q1.setFromEuler(e1.set(-0.9, 1.2, 0, "YXZ"))), tuck);
  if (flail > 0.01) rig.gunP.lerp(at(-0.62, 1.35 + Math.sin(t * 12) * 0.12, 0.2, V()), flail), rig.gunQ.slerp(cq.clone().multiply(q1.setFromEuler(e1.set(-0.6 + Math.sin(t * 12) * 0.4, -0.9, 0, "YXZ"))), flail);
  const onGun = (h: Hold, p: THREE.Vector3, f: [number, number, number], pal: [number, number, number], curl: number) => {
    h.pos.copy(p).multiplyScalar(GUN).applyQuaternion(rig.gunQ).add(rig.gunP);
    h.f.set(...f).normalize().applyQuaternion(rig.gunQ);
    h.p.set(...pal).normalize().applyQuaternion(rig.gunQ);
    h.curl = curl;
  };
  onGun(rig.HR, GRIP, [0.12, -0.3, 0.95], [1, 0, 0], 1);
  onGun(rig.HL, GUARD, [-0.72, 0.1, 0.7], [0.1, 1, 0.05], 0.85);
  if (ride?.bar) {
    // Los puños giran con el manillar cuando se tumba
    const [bx, by, bz] = ride.bar;
    for (const [S, h, k] of [[L, rig.HL, 1], [R, rig.HR, slung]] as const) {
      const g = rig.HL2;
      g.pos.set(S.s * bx, by + 0.03, bz - S.s * st.bank * 0.06);
      g.f.set(S.s * -0.12, -0.12, 1).normalize();
      g.p.set(0, -1, -0.12).normalize();
      g.curl = 1;
      mixHold(h, g, k);
    }
  }
  if (flail > 0.01) {
    const g = rig.HL2;
    at(0.66, 1.4 + Math.sin(t * 13 + 1) * 0.25, 0.12 + Math.cos(t * 13) * 0.2, g.pos);
    g.f.set(1, 0.4, 0.1).normalize();
    g.p.set(0, -0.3, 1).normalize();
    g.curl = 0.15;
    mixHold(rig.HL, g, flail);
  }
  arm(rig, R, rig.HR, aim * 0.35);
  arm(rig, L, rig.HL, 0);
  rig.gun.position.copy(rig.gunP);
  rig.gun.quaternion.copy(rig.gunQ);
  rig.gun.scale.setScalar(GUN);
  rig.muzzle.copy(MUZZLE).multiplyScalar(GUN).applyQuaternion(rig.gunQ).add(rig.gunP);

  // ---- Cara ---- parpadea, y frunce el ceño al disparar
  const c = t % 3.7, shut = c < 0.14 ? Math.sin((c / 0.14) * Math.PI) : 0, squint = aim * 0.16 + kick * 0.2 - flail * 0.5;
  for (const S of sides) {
    turn(S.lid, clamp(shut * 1.35 + squint, -0.45, 1.35), 0, 0);
    S.brow.position.y += (-aim * 0.012 - kick * 0.01 + flail * 0.05 + Math.sin(t * 0.8 + S.s) * 0.004);
  }
  // ---- Lo que cuelga ---- antena, colas del pañuelo y mochila van a remolque
  const now = B.head.getWorldPosition(t2);
  if (st.fresh) st.last.copy(now), (st.fresh = false);
  const fx = -(i.vx - st.lastV.x) * 1.1, fz = -(i.vz - st.lastV.z) * 1.1, jolt = dt > 0 ? (now.y - st.last.y) / dt : 0;
  st.lastV.set(i.vx, 0, i.vz);
  st.last.copy(now);
  const n = Math.min(dt, 0.033);
  for (const [o, k, d, wind] of [[st.ant, 190, 5, 0.012], [st.rib, 60, 6, 0.075]] as const) {
    const wx = -st.vx * wind + (o === st.rib ? Math.sin(t * 13) * speed * 0.012 : 0), wz = -st.vz * wind + (o === st.rib ? -jolt * 0.12 : 0) - (ride && o === st.rib ? 0.9 + Math.sin(t * 17) * 0.12 : 0);
    o.vx += (-(o.x - wx) * k - o.vx * d) * n + fx * (o === st.ant ? 0.5 : 0.25) + (o === st.ant ? Math.sin(t * 31) * jolt * 0.05 : 0);
    o.vz += (-(o.z - wz) * k - o.vz * d) * n + fz * (o === st.ant ? 0.5 : 0.25) - (o === st.ant ? kick * 0.25 : 0);
    o.x = clamp(o.x + o.vx * n, -1.1, 1.1);
    o.z = clamp(o.z + o.vz * n, -1.3, 0.6);
  }
  turn(B.antenna, st.ant.z * 0.8, 0, -st.ant.x * 0.8);
  for (const S of sides) turn(S.ribbon, -Math.min(0.15, st.rib.z) * 1.1 + Math.sin(t * 9 + S.s) * 0.05 * (0.3 + run), st.rib.x * 0.9, S.s * 0.04);
  st.pack.v += (-st.pack.y * 260 - st.pack.v * 14 - jolt * 26) * n;
  st.pack.y = clamp(st.pack.y + st.pack.v * n, -0.05, 0.05);
  B.pack.position.add(t3.set(0, st.pack.y, 0).applyQuaternion(B.chest.getWorldQuaternion(q1).invert()));
  turn(B.pack, st.pack.y * 1.6, 0, Math.sin(ph) * 0.03 * run);

  rig.model.parent = home;
}
