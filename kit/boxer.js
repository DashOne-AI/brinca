// A boxer you can pose by saying where the gloves go. In metres; faces +z. r = to the boxer's own right, u = up, f = forward.
import * as T from '../lib/three.module.min.js';
import { merge, box, ball, cyl, cap, tube } from './shapes.js';
const P = Math.PI,
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  up = V(0, 1, 0),
  both = (f) => [-1, 1].flatMap(f),
  tor = (r, t, a = P * 2) => new T.TorusGeometry(r, t, 9, 26, a);
const skinMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
  gloss = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 });

// ---- how each punch travels: places of the glove on the way out. s is the side: 1 the boxer's right hand, -1 the left.
const GUARD = [0.1, 1.47, 0.3],
  PATHS = {
    straight: [
      [0.08, 1.47, 0.42],
      [0.02, 1.5, 0.8],
    ],
    body: [
      [0.12, 1.3, 0.4],
      [0.03, 1.14, 0.74],
    ],
    over: [
      [0.2, 1.74, 0.3],
      [0.1, 1.72, 0.56],
      [0.0, 1.47, 0.72],
    ],
    hook: [
      [0.34, 1.43, 0.3],
      [0.32, 1.49, 0.48],
      [-0.12, 1.5, 0.56],
    ],
    bodyhook: [
      [0.36, 1.2, 0.26],
      [0.33, 1.1, 0.44],
      [-0.08, 1.12, 0.5],
    ],
    upper: [
      [0.14, 1.16, 0.26],
      [0.1, 1.2, 0.42],
      [0.02, 1.6, 0.54],
    ],
  };
export const curve = (kind, bend = (v) => v) =>
  new T.CatmullRomCurve3(
    [GUARD, ...PATHS[kind]].map((p, i) => bend(V(...p), i)),
    false,
    'centripetal',
  );
const curves = {};
export const KINDS = Object.keys(PATHS);
export function path(kind, s, k, out) {
  const c = (curves[kind] ||= curve(kind));
  c.getPoint(Math.min(1, Math.max(0, k)), out);
  out.x *= s;
  return out;
}
export const guardAt = (s, out, low = 0) => out.set(s * (0.1 + low * 0.06), 1.47 - low * 0.3, 0.3);

const bone = (r0, r1, c, mat, bulge = 0) => {
  const m = new T.Mesh(
    merge([
      [cyl(r1, r0, 1, 18), c, [0, 0.5, 0]],
      [ball(r0, 16), c],
      [ball(r1, 16), c, [0, 1, 0]],
      ...(bulge ? [[ball(bulge, 16), c, [0, 0.42, 0], [0, 0, 0], [1, (0.3 / bulge) * 0.8, 1]]] : []),
    ]),
    mat,
  );
  m.set = (a, b) => {
    const d = V().subVectors(b, a),
      l = d.length() || 0.001;
    m.position.copy(a);
    m.scale.set(1, l, 1);
    m.quaternion.setFromUnitVectors(up, d.divideScalar(l));
  };
  return m;
};
export function gloveShape(c, s, cuff = '#f6ead2') {
  return merge([
    [ball(0.083, 22), c, [0, 0.075, 0], [0, 0, 0], [0.95, 1.12, 1.02]],
    [ball(0.066, 18), c, [0, 0.115, 0.035], [0, 0, 0], [1.1, 0.85, 0.8]],
    [cap(0.03, 0.05), c, [-s * 0.068, 0.06, 0.045], [0.35, 0, s * 0.2]],
    [cyl(0.056, 0.064, 0.085, 20), cuff, [0, -0.028, 0]],
    [tor(0.06, 0.011), c, [0, -0.066, 0], [P / 2, 0, 0]],
    [tor(0.059, 0.008), c, [0, 0.008, 0], [P / 2, 0, 0]],
  ]);
}
const d_ = V(),
  e_ = V();
function ik(a, b, l1, l2, pole, out) {
  d_.subVectors(b, a);
  let d = d_.length();
  const m = (l1 + l2) * 0.998;
  if (d > m) {
    b.copy(a).addScaledVector(d_, m / d);
    d = m;
  }
  d_.normalize();
  const k = (l1 * l1 + d * d - l2 * l2) / (2 * d || 1),
    h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  e_.copy(pole).addScaledVector(d_, -pole.dot(d_)).normalize();
  return out.copy(a).addScaledVector(d_, k).addScaledVector(e_, h);
}

export function boxer(o) {
  const g = new T.Group(),
    b = o.build ?? 1,
    sk = o.skin,
    add = (geo, mat = skinMat, to = g) => {
      const m = new T.Mesh(geo, mat);
      m.frustumCulled = false;
      to.add(m);
      return m;
    };
  const pelvis = new T.Group(),
    chest = new T.Group(),
    head = new T.Group();
  g.add(pelvis, chest, head);
  g.chest = chest;
  g.head = head;
  add(
    merge([
      [cap(0.125 * b, 0.12), o.trunks, [0, 0, 0], [0, 0, P / 2], [1.15, 1.05, 0.95]],
      [cyl(0.148 * b, 0.165 * b, 0.1, 26), o.belt, [0, 0.1, 0], [0, 0, 0], [1.02, 1, 0.76]],
      [box(0.09, 0.055, 0.02), o.trunks, [0, 0.1, 0.125 * b]],
    ]),
    skinMat,
    pelvis,
  );
  add(
    merge([
      [cap(0.128 * b, 0.16), sk, [0, 0.1, 0], [0, 0, 0], [1.05, 1, 0.74]],
      [cap(0.12 * b, 0.16), o.top || sk, [0, 0.33, 0.005], [0, 0, P / 2], [1.12, 0.98, 0.88]],
      ...both((s) => [
        [
          ball(0.088 * b, 18),
          o.top || sk,
          [s * 0.066, 0.335, o.top ? 0.055 : 0.062],
          [0, 0, 0],
          o.top ? [1.05, 0.82, 0.62] : [1.02, 0.62, 0.42],
        ],
        [ball(0.08 * b, 18), sk, [s * 0.185 * Math.sqrt(b), 0.4, 0], [0, 0, 0], [1.05, 1, 1]],
        [cap(0.045, 0.07), sk, [s * 0.075, 0.47, -0.01], [0, 0, s * 1.05]],
      ]),
      ...(o.top
        ? [[cap(0.122 * b, 0.06), o.top, [0, 0.24, 0.004], [0, 0, 0], [1.08, 1, 0.78]]]
        : both((s) =>
            [0.05, 0.11, 0.17].map((y) => [ball(0.03 * b, 12), sk, [s * 0.031, y, 0.083 * b], [0, 0, 0], [1.05, 0.85, 0.5]]),
          )),
      [cyl(0.052, 0.06, 0.1, 16), sk, [0, 0.5, 0]],
    ]),
    skinMat,
    chest,
  );
  // face
  add(
    merge([
      [ball(0.098, 26), sk, [0, 0.02, 0], [0, 0, 0], [0.88, 1.16, 1]],
      [ball(0.066, 20), sk, [0, -0.052, 0.024], [0, 0, 0], [0.98, 0.82, 0.95]],
      [ball(0.02, 12), sk, [0, 0.002, 0.1], [0, 0, 0], [0.9, 1.1, 1]],
      ...both((s) => [
        [ball(0.024, 12), sk, [s * 0.087, 0.012, 0], [0, 0, 0], [0.5, 1.1, 0.8]],
        [ball(0.0165, 14), '#ffffff', [s * 0.034, 0.034, 0.083], [0, 0, 0], [1.15, 0.8, 0.6]],
        [ball(0.0085, 10), '#241318', [s * 0.033, 0.034, 0.0925]],
        [cap(0.0065, 0.026), o.hair, [s * 0.035, 0.064, 0.091], [0, 0, P / 2 + s * 0.28]],
      ]),
      [cap(0.006, 0.034), '#7c2f33', [0, -0.052, 0.086], [0, 0, P / 2]],
      ...o.hairdo(),
    ]),
    skinMat,
    head,
  );
  const arm = [0, 1].map(() => [
      bone(0.054 * b, 0.043 * b, sk, skinMat, 0.058 * b),
      bone(0.042 * b, 0.032 * b, sk, skinMat, 0.046 * b),
    ]),
    leg = [0, 1].map(() => [bone(0.088 * b, 0.06 * b, o.trunks, skinMat), bone(0.054 * b, 0.038, sk, skinMat, 0.06 * b)]);
  for (const l of [...arm, ...leg])
    for (const m of l) {
      m.frustumCulled = false;
      g.add(m);
    }
  const gl = [0, 1].map((i) => {
      const m = add(
        o.hands ? merge([[ball(0.05, 14), sk, [0, 0.05, 0], [0, 0, 0], [0.8, 1.1, 1]]]) : gloveShape(o.gloves, i ? 1 : -1),
        gloss,
      );
      return m;
    }),
    boot = [0, 1].map(() =>
      add(
        merge([
          [cap(0.043, 0.11), o.boots, [0, 0.035, 0.045], [P / 2, 0, 0], [1, 1, 0.9]],
          [cyl(0.045, 0.046, 0.15, 16), o.boots, [0, 0.1, 0]],
          [box(0.085, 0.015, 0.22), '#f6ead2', [0, -0.005, 0.045]],
        ]),
      ),
    );
  g.gloves = gl;
  g.joints = {
    sh: [V(), V()],
    el: [V(), V()],
    wr: [V(), V()],
    hip: [V(), V()],
    nose: V(),
    ear: [V(), V()],
    eye: [V(), V()],
    mouth: [V(), V()],
    knuckle: [V(), V()],
  };
  const A = V(),
    B = V(),
    E = V(),
    pole = V(),
    q = new T.Quaternion(),
    hand = [V(), V()],
    eu = new T.Euler();
  g.at = hand;
  // p: { hands:[left,right] in r/u/f, x, duck, back, twist, nod, tilt, elbows:[lift,lift], step }
  g.pose = (p) => {
    const duck = p.duck || 0,
      x = p.x || 0,
      back = p.back || 0,
      tw = p.twist || 0;
    pelvis.position.set(-x * 0.45, 0.97 - duck * 0.75, -back * 0.3 + (p.push || 0));
    pelvis.rotation.set(0, tw * 0.5, 0);
    chest.position.set(-x * 0.55, 1.03 - duck * 0.78, -back * 0.4 + (p.push || 0));
    eu.set(0.1 + duck * 0.7 - back * 0.8 + (p.nod || 0) * 0.3, tw, x * 0.75 + (p.tilt || 0));
    chest.rotation.copy(eu);
    chest.updateMatrix();
    head.position.set(0, 0.62, 0.035).applyMatrix4(chest.matrix);
    head.rotation.set((p.nod || 0) - duck * 0.2 + back * 0.2, tw * 0.35 + (p.look || 0), x * 0.3 + (p.roll || 0));
    for (const i of [0, 1]) {
      const s = i ? 1 : -1;
      A.set(-s * 0.19 * Math.sqrt(b), 0.4, 0).applyMatrix4(chest.matrix);
      const h = p.hands[i];
      B.set(-h.x - x * 0.9, h.y - duck * 0.85, h.z - back * 0.55 + (p.push || 0));
      const lift = p.elbows?.[i] || 0;
      pole.set(-s * (0.45 + lift * 0.9), -1 + lift * 1.15, -0.25);
      ik(A, B, 0.285, 0.27, pole, E);
      g.joints.sh[i].copy(A);
      g.joints.el[i].copy(E);
      g.joints.wr[i].copy(B);
      arm[i][0].set(A, E);
      arm[i][1].set(E, B);
      hand[i].copy(B);
      d_.subVectors(B, E).normalize();
      gl[i].position.copy(B);
      q.setFromUnitVectors(up, d_);
      gl[i].quaternion.copy(q);
      A.set(-s * 0.085, -0.03, 0)
        .applyEuler(pelvis.rotation)
        .add(pelvis.position);
      const st = i ? -0.17 : 0.17,
        lift2 = Math.max(0, p.step?.[i] || 0);
      B.set(-s * 0.17 - (p.feet || 0), 0.11 + lift2, st + (p.push || 0) * 0.6);
      pole.set(-s * 0.25, 0, 1);
      ik(A, B, 0.47, 0.46, pole, E);
      leg[i][0].set(A, E);
      leg[i][1].set(E, B);
      boot[i].position.set(B.x, B.y - 0.075, B.z);
      boot[i].rotation.y = i ? -0.5 : 0.12;
    }
    const J = g.joints,
      on = (v, x, y, z) => v.set(x, y, z).applyEuler(head.rotation).add(head.position);
    on(J.nose, 0, 0.002, 0.11);
    for (const i of [0, 1]) {
      const s = i ? -1 : 1;
      on(J.ear[i], s * 0.087, 0.012, 0);
      on(J.eye[i], s * 0.034, 0.034, 0.085);
      on(J.mouth[i], s * 0.028, -0.052, 0.086);
      J.hip[i]
        .set(s * 0.085, -0.03, 0)
        .applyEuler(pelvis.rotation)
        .add(pelvis.position);
      J.knuckle[i].copy(J.wr[i]).addScaledVector(d_.subVectors(J.wr[i], J.el[i]).normalize(), 0.08);
    }
  };
  return g;
}
export const HAIR = {
  short: (c) => () => [[ball(0.101, 22), c, [0, 0.055, -0.016], [0, 0, 0], [0.9, 1.03, 0.98]]],
  fade: (c) => () => [[ball(0.095, 22), c, [0, 0.083, -0.008], [0, 0, 0], [0.86, 0.92, 1]]],
  braids: (c) => () => [
    [ball(0.102, 22), c, [0, 0.05, -0.018], [0, 0, 0], [0.9, 1.03, 0.97]],
    ...both((s) => [
      [ball(0.03, 12), c, [s * 0.055, 0.03, -0.095]],
      [cap(0.021, 0.15), c, [s * 0.07, -0.07, -0.1], [0.15, 0, s * 0.12]],
    ]),
  ],
  bald: (c) => () => [
    [tor(0.03, 0.012, P), c, [0, -0.036, 0.084], [0, 0, 0], [1.1, 0.6, 1]],
    [ball(0.052, 16), c, [0, -0.088, 0.046], [0, 0, 0], [1.05, 0.62, 0.8]],
  ],
};
