// A person with a skeleton: one skinned mesh, one draw call, about 5,000 triangles. Elbows and knees bend on their own when you say where
// hands and feet are, clothes have folds, and the tassels of the hat swing. Every move is softened, so you can jump from pose to pose.
// Metres. Faces +z. The person's left is +x.
import * as T from '../lib/three.module.min.js';
import { MADE } from './shapes.js';
import { surface } from './surface.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  sm = (x, a, b) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x));
export const WEAR = {
  coat: '#138a8a',
  coat2: '#f3e9d6',
  legs: '#2c3144',
  boots: '#6b4128',
  gloves: '#c8472f',
  hat: '#c8472f',
  hat2: '#ffc857',
  hat3: '#138a8a',
  skin: '#c98d66',
  hair: '#2b1c16',
};
const HIP = 0,
  SPINE = 1,
  CHEST = 2,
  HEAD = 3,
  ARM = 4,
  FORE = 6,
  HAND = 8,
  THIGH = 10,
  SHIN = 12,
  FOOT = 14,
  TAIL = 16; // two tassels of three
const LEN = { arm: 0.27, fore: 0.25, thigh: 0.43, shin: 0.41 },
  SHOULDER = V(0.185, 0.17, 0),
  HIPS = V(0.095, -0.03, 0);
const TAILS = [V(0.118, 0.0, 0.0), V(-0.118, 0.0, 0.0)],
  LINK = 0.075;

// ---- the body, built standing with the arms a little away from it
function build(w) {
  const pos = [],
    col = [],
    made = [],
    si = [],
    sw = [],
    idx = [],
    c = new T.Color();
  const put = (p, colour, stuff, k, b) => {
    pos.push(p.x, p.y, p.z);
    c.set(colour).multiplyScalar(k);
    col.push(c.r, c.g, c.b);
    made.push(MADE.indexOf(stuff));
    si.push(b[0], b[1] ?? 0, 0, 0);
    sw.push(1 - (b[2] ?? 0), b[2] ?? 0, 0, 0);
  };
  // rings along a path, each [centre, half width, half depth, colour, made of, [bone, bone, how much of the second], shade]
  const loft = (rings, n = 14, side = V(1, 0, 0), front = V(0, 0, 1), closed = true) => {
    const at = pos.length / 3,
      out =
        V()
          .crossVectors(side, front)
          .dot(V().subVectors(rings[rings.length - 1][0], rings[0][0])) > 0,
      tri = (a, b, d) => (out ? idx.push(a, b, d) : idx.push(b, a, d)); // outsides face out, whichever way the path runs
    rings.forEach(([p, a, b, colour, stuff, bones, shade = 1, fold = 0], j) => {
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2,
          f = 1 + fold * Math.sin(t * 3 + j * 2.1) + fold * 0.6 * Math.sin(t * 5 - j * 1.3);
        put(
          p
            .clone()
            .addScaledVector(side, Math.cos(t) * a * f)
            .addScaledVector(front, Math.sin(t) * b * f),
          colour,
          stuff,
          shade,
          bones,
        );
      }
    });
    for (let j = 0; j + 1 < rings.length; j++)
      for (let i = 0; i < n; i++) {
        const a = at + j * n + i,
          b = at + j * n + ((i + 1) % n);
        tri(a, b, a + n);
        tri(b, b + n, a + n);
      }
    if (closed)
      for (const [j, flip] of [
        [0, 1],
        [rings.length - 1, 0],
      ]) {
        const [p, , , colour, stuff, bones, shade = 1] = rings[j],
          m = pos.length / 3;
        put(p, colour, stuff, shade, bones);
        for (let i = 0; i < n; i++) {
          const a = at + j * n + i,
            b = at + j * n + ((i + 1) % n);
          flip ? tri(b, a, m) : tri(a, b, m);
        }
      }
  };
  const ball = (p, a, b, d, colour, stuff, bone, n = 12, shade = 1) => {
    const r = [],
      m = Math.max(5, Math.round(n * 0.6));
    for (let j = 0; j <= m; j++) {
      const t = (j / m - 0.5) * Math.PI * 0.985;
      r.push([V(p.x, p.y + Math.sin(t) * b, p.z), Math.cos(t) * a, Math.cos(t) * d, colour, stuff, [bone], shade]);
    }
    loft(r, n);
  };
  const Y = (y, z = 0, x = 0) => V(x, y, z);
  // trunk: hips at .95, chest from 1.22
  loft(
    [
      [Y(0.8), 0.15, 0.115, w.coat, 'cloth', [HIP], 0.45],
      [Y(0.795), 0.182, 0.142, w.coat2, 'cloth', [HIP], 0.9, 0.02],
      [Y(0.825), 0.186, 0.146, w.coat2, 'cloth', [HIP], 1, 0.02],
      [Y(0.835), 0.176, 0.137, w.coat, 'cloth', [HIP], 0.75, 0.025],
      [Y(0.9), 0.172, 0.134, w.coat, 'cloth', [HIP], 0.95, 0.03],
      [Y(0.98), 0.163, 0.127, w.coat, 'cloth', [HIP, SPINE, 0.45], 0.92, 0.035],
      [Y(1.05), 0.165, 0.13, w.coat, 'cloth', [HIP, SPINE, 0.9], 1, 0.03],
      [Y(1.13), 0.176, 0.137, w.coat, 'cloth', [SPINE, CHEST, 0.35], 1, 0.028],
      [Y(1.22), 0.189, 0.141, w.coat, 'cloth', [SPINE, CHEST, 0.85], 1, 0.02],
      [Y(1.31), 0.198, 0.138, w.coat, 'cloth', [CHEST], 1, 0.012],
      [Y(1.385), 0.193, 0.127, w.coat, 'cloth', [CHEST], 1.04],
      [Y(1.435), 0.158, 0.111, w.coat, 'cloth', [CHEST], 1.05],
      [Y(1.47), 0.1, 0.095, w.coat, 'cloth', [CHEST], 0.9],
      [Y(1.482, 0.004), 0.088, 0.09, w.coat2, 'knit', [CHEST], 0.7],
      [Y(1.5, 0.006), 0.1, 0.102, w.coat2, 'knit', [CHEST], 1],
      [Y(1.53, 0.01), 0.097, 0.1, w.coat2, 'knit', [CHEST], 1],
      [Y(1.548, 0.01), 0.075, 0.078, w.coat2, 'knit', [CHEST], 0.7],
    ],
    20,
  );
  // a stripe across the chest and a pocket flap give the light something to catch
  loft(
    [
      [Y(1.255), 0.196, 0.146, w.coat2, 'cloth', [SPINE, CHEST, 0.95], 0.8],
      [Y(1.262), 0.2, 0.15, w.coat2, 'cloth', [CHEST], 1],
      [Y(1.292), 0.203, 0.15, w.coat2, 'cloth', [CHEST], 1],
      [Y(1.3), 0.199, 0.146, w.coat2, 'cloth', [CHEST], 0.8],
    ],
    20,
    undefined,
    undefined,
    false,
  );
  for (const s of [0, 1]) {
    const x = s ? -1 : 1,
      a0 = rest(ARM + s),
      dir = V(x * 0.42, -0.9, 0).normalize(),
      sideA = V(0, 0, 1),
      frontA = V().crossVectors(dir, sideA).normalize(),
      A = (d) => a0.clone().addScaledVector(dir, d),
      E = LEN.arm;
    const bend = (d) => [ARM + s, FORE + s, sm(d, E - 0.065, E + 0.065)];
    loft(
      [
        [-0.085, 0.03, 0.03],
        [-0.065, 0.062, 0.06],
        [-0.02, 0.083, 0.08],
        [0.04, 0.081, 0.077, 1, 0.01],
        [0.12, 0.07, 0.068, 1, 0.03],
        [0.19, 0.065, 0.064, 0.95, 0.045],
        [0.235, 0.064, 0.063, 0.9, 0.05],
        [0.27, 0.064, 0.063, 0.92, 0.04],
        [0.305, 0.062, 0.06, 0.95, 0.05],
        [0.36, 0.06, 0.057, 1, 0.03],
        [0.43, 0.056, 0.053, 1, 0.03],
        [0.475, 0.055, 0.052, 0.95, 0.02],
        [0.482, 0.045, 0.043, 0.5],
      ].map(([d, a, b, k = 1, f = 0]) => [A(d), a, b, w.coat, 'cloth', bend(d), k, f]),
      14,
      sideA,
      frontA,
    );
    // cuff, mitten and thumb
    loft(
      [
        [0.47, 0.042, 0.04, 0.6],
        [0.474, 0.056, 0.053, 0.9],
        [0.505, 0.058, 0.054, 1],
        [0.512, 0.046, 0.04, 0.8],
        [0.545, 0.05, 0.034, 1],
        [0.585, 0.052, 0.033, 1],
        [0.62, 0.044, 0.028, 1],
        [0.64, 0.02, 0.016, 0.95],
      ].map(([d, a, b, k]) => [A(d), a, b, w.gloves, 'leather', [FORE + s, HAND + s, sm(d, 0.49, 0.53)], k]),
      12,
      sideA,
      frontA,
    );
    const th = A(0.55).addScaledVector(sideA, 0.05);
    loft(
      [
        [-0.03, 0.012],
        [-0.02, 0.02],
        [0.012, 0.019],
        [0.036, 0.015],
        [0.044, 0.005],
      ].map(([d, r]) => [
        th
          .clone()
          .addScaledVector(dir, d)
          .addScaledVector(sideA, d * 0.4),
        r,
        r,
        w.gloves,
        'leather',
        [HAND + s],
        1,
      ]),
      8,
      sideA,
      frontA,
    );
    // leg
    const L = (y, dx = 0, dz = 0) => V(x * (HIPS.x + dx), y, dz),
      K = 0.92 - LEN.thigh,
      knee = (y) => [THIGH + s, SHIN + s, sm(-y, -K - 0.07, -K + 0.07)];
    loft(
      [
        [0.98, 0.06, 0.07, 0.7],
        [0.93, 0.098, 0.11, 0.7],
        [0.86, 0.1, 0.112, 0.75, 0.01],
        [0.76, 0.092, 0.101, 0.95, 0.02],
        [0.66, 0.083, 0.092, 1, 0.025],
        [0.56, 0.077, 0.086, 0.97, 0.04],
        [0.52, 0.076, 0.087, 0.92, 0.045],
        [0.48, 0.076, 0.087, 0.95, 0.04],
        [0.43, 0.074, 0.083, 0.95, 0.045],
        [0.36, 0.073, 0.081, 1, 0.03],
        [0.28, 0.075, 0.083, 1, 0.035],
        [0.235, 0.078, 0.086, 0.9, 0.03],
        [0.228, 0.06, 0.066, 0.45],
      ].map(([y, a, b, k, f = 0]) => [L(y), a, b, w.legs, 'cloth', knee(y), k, f]),
      16,
    );
    // boot
    loft(
      [
        [0.25, 0.055, 0.06, 0, w.boots, 0.5],
        [0.255, 0.068, 0.073, 0, w.coat2, 0.95],
        [0.215, 0.07, 0.075, 0, w.coat2, 1],
        [0.205, 0.062, 0.068, 0, w.boots, 0.7],
        [0.14, 0.057, 0.072, 0.008, w.boots, 1],
        [0.1, 0.058, 0.098, 0.03, w.boots, 1],
        [0.07, 0.061, 0.132, 0.055, w.boots, 1],
        [0.04, 0.062, 0.142, 0.06, w.boots, 0.95],
        [0.032, 0.066, 0.147, 0.06, '#1d1a1c', 1],
        [0.004, 0.066, 0.147, 0.06, '#1d1a1c', 0.9],
        [0.0, 0.055, 0.13, 0.06, '#1d1a1c', 0.6],
      ].map(([y, a, b, z, colour, k]) => [
        L(y, 0, z),
        a,
        b,
        colour,
        colour === w.coat2 ? 'knit' : 'leather',
        [FOOT + s, SHIN + s, y > 0.19 ? 0.8 : y > 0.12 ? 0.35 : 0],
        k,
      ]),
      14,
    );
  }
  // head, a little larger than life so it reads from far away
  const h = rest(HEAD).y;
  loft(
    [
      [Y(1.5), 0.05, 0.05, w.skin, 'plain', [CHEST, HEAD, 0.3], 0.6],
      [Y(h), 0.052, 0.054, w.skin, 'plain', [HEAD], 0.7],
      [Y(h + 0.012, 0.03), 0.066, 0.078, w.skin, 'plain', [HEAD], 0.85],
      [Y(h + 0.035, 0.022), 0.09, 0.102, w.skin, 'plain', [HEAD], 0.95],
      [Y(h + 0.075, 0.012), 0.108, 0.118, w.skin, 'plain', [HEAD], 1],
      [Y(h + 0.125, 0.006), 0.117, 0.125, w.skin, 'plain', [HEAD], 1],
      [Y(h + 0.175, 0), 0.116, 0.124, w.skin, 'plain', [HEAD], 1],
      [Y(h + 0.22, 0), 0.1, 0.11, w.skin, 'plain', [HEAD], 1],
    ],
    20,
  );
  ball(V(0, h + 0.098, 0.135), 0.018, 0.018, 0.02, w.skin, 'plain', HEAD, 10, 1.06);
  for (const x of [-1, 1]) {
    ball(V(x * 0.044, h + 0.128, 0.112), 0.021, 0.026, 0.017, '#ffffff', 'plain', HEAD, 12);
    ball(V(x * 0.043, h + 0.127, 0.124), 0.0125, 0.0165, 0.009, '#23140f', 'plain', HEAD, 10);
    ball(V(x * 0.044 + 0.005, h + 0.134, 0.132), 0.0036, 0.0036, 0.003, '#ffffff', 'plain', HEAD, 6);
    ball(V(x * 0.068, h + 0.078, 0.098), 0.022, 0.014, 0.012, '#d9745c', 'plain', HEAD, 8);
  }
  loft(
    [-0.032, -0.018, 0, 0.018, 0.032].map((x) => [
      V(x, h + 0.055 + x * x * 9, 0.127 - x * x * 8),
      0.0045,
      0.0045,
      '#7c2f2a',
      'plain',
      [HEAD],
    ]),
    6,
    V(0, 1, 0),
  );
  ball(V(0, h + 0.115, -0.03), 0.122, 0.105, 0.108, w.hair, 'needles', HEAD, 14, 0.9);
  // knitted hat with ear flaps and a zigzag, as in the Andes
  const H = (y, r, colour, k = 1, z = -0.008) => [Y(h + y, z), r, r * 1.05, colour, 'knit', [HEAD], k];
  loft(
    [
      H(0.158, 0.118, w.hat, 0.6),
      H(0.155, 0.13, w.hat2, 0.9),
      H(0.182, 0.133, w.hat2),
      H(0.186, 0.129, w.hat, 0.9),
      H(0.212, 0.127, w.hat),
      H(0.214, 0.1275, w.hat3),
      H(0.236, 0.119, w.hat3),
      H(0.238, 0.1185, w.hat),
      H(0.265, 0.1, w.hat),
      H(0.267, 0.0985, w.hat2),
      H(0.282, 0.083, w.hat2),
      H(0.284, 0.081, w.hat),
      H(0.306, 0.045, w.hat),
      H(0.312, 0.018, w.hat, 0.9),
    ],
    22,
  );
  ball(V(0, h + 0.335, -0.008), 0.037, 0.035, 0.037, w.hat2, 'knit', HEAD, 12);
  TAILS.forEach((q, i) => {
    const x = i ? -1 : 1;
    loft(
      [
        [0.175, 0.062, 1],
        [0.12, 0.058, 1],
        [0.07, 0.044, 1],
        [0.03, 0.024, 0.95],
        [0.005, 0.01, 0.8],
      ].map(([y, b, k]) => [
        V(x * (0.121 - (0.175 - y) * 0.05), h + y, -0.005),
        0.011,
        b,
        y > 0.1 ? w.hat : w.hat3,
        'knit',
        [HEAD],
        k,
      ]),
      10,
    );
    const b = TAIL + i * 3,
      p = V(q.x, h + q.y, q.z);
    loft(
      [0, 0.03, 0.075, 0.11, 0.15, 0.178].map((d) => [
        p.clone().add(V(0, -d, 0)),
        0.0095,
        0.0095,
        w.hat2,
        'knit',
        [b + Math.min(1, (d / LINK) | 0), b + Math.min(2, ((d / LINK) | 0) + 1), sm((d / LINK) % 1, 0.3, 1)],
      ]),
      7,
    );
    ball(p.clone().add(V(0, -0.205, 0)), 0.026, 0.034, 0.026, w.hat, 'knit', b + 2, 9);
  });

  const g = new T.BufferGeometry(),
    f = (a, k) => new T.Float32BufferAttribute(a, k);
  g.setAttribute('position', f(pos, 3));
  g.setAttribute('color', f(col, 3));
  g.setAttribute('made', f(made, 1));
  g.setAttribute('skinIndex', new T.Uint8BufferAttribute(si, 4));
  g.setAttribute('skinWeight', f(sw, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// where each bone starts in the standing body
function rest(b) {
  const s = b % 2 ? -1 : 1,
    arm = V(s * 0.42, -0.9, 0).normalize();
  if (b === HIP) return V(0, 0.95, 0);
  if (b === SPINE) return V(0, 1.03, 0);
  if (b === CHEST) return V(0, 1.21, 0);
  if (b === HEAD) return V(0, 1.535, 0.01);
  const sh = V(s * SHOULDER.x, 1.21 + SHOULDER.y, 0);
  if (b < FORE) return sh;
  if (b < HAND) return sh.addScaledVector(arm, LEN.arm);
  if (b < THIGH) return sh.addScaledVector(arm, LEN.arm + LEN.fore);
  if (b < SHIN) return V(s * HIPS.x, 0.92, 0);
  if (b < FOOT) return V(s * HIPS.x, 0.92 - LEN.thigh, 0);
  if (b < TAIL) return V(s * HIPS.x, 0.08, 0);
  const i = b - TAIL,
    q = TAILS[(i / 3) | 0];
  return V(q.x, 1.535 + q.y - (i % 3) * LINK, q.z);
}

const X = V(),
  Yv = V(),
  Z = V(),
  M = new T.Matrix4(),
  D = V(),
  E = V();
// turns a bone so it points from a to b, with its front toward `pole`
const aim = (bone, a, b, pole) => {
  Yv.subVectors(b, a).normalize();
  Z.copy(pole).addScaledVector(Yv, -pole.dot(Yv));
  if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1).addScaledVector(Yv, -Yv.z);
  Z.normalize();
  X.crossVectors(Yv, Z);
  bone.position.copy(a);
  bone.quaternion.setFromRotationMatrix(M.makeBasis(X, Yv, Z));
};
// two bones that reach from a toward b; the middle joint goes to the side of `pole`. b is pulled in when it is too far
const reach = (a, b, l1, l2, pole, out) => {
  D.subVectors(b, a);
  let d = D.length() || 1e-4;
  const most = (l1 + l2) * 0.997;
  if (d > most) {
    b.copy(a).addScaledVector(D, most / d);
    d = most;
  }
  d = Math.max(d, Math.abs(l1 - l2) + 0.01);
  D.normalize();
  const k = (l1 * l1 + d * d - l2 * l2) / (2 * d),
    h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  E.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  return out.copy(a).addScaledVector(D, k).addScaledVector(E, h);
};

// A pose, all of it optional:
//   x, y      where the hips are, from standing. duck: how far they sink
//   yaw       which way the hips face; twist: how much further the chest turns; look: where the head faces, all in radians from +z
//   bend, tilt   forward, and to the person's left. nod: the head, up is positive
//   hands     [left, right], from the middle of the chest, in directions of the body as a whole (not turned by twist)
//   feet      [left, right], on the ground
export const REST = {
  x: 0, y: 0, z: 0, duck: 0.03, yaw: 0, twist: 0, look: 0, bend: 0.03, tilt: 0, nod: 0,
  hands: [[0.34, -0.3, 0.1], [-0.34, -0.3, 0.1]],
  feet: [[0.12, 0, 0], [-0.12, 0, 0]],
}; // prettier-ignore
export function person(wear = {}, { material } = {}) {
  const g = new T.Group(),
    bones = Array.from({ length: TAIL + 6 }, () => new T.Bone()),
    mesh = new T.SkinnedMesh(build({ ...WEAR, ...wear }), material || (person.paint ||= surface()));
  g.add(...bones, mesh);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  // the standing body, in the same way as every pose, so the two match
  const down = V(0, 0, 1);
  bones.forEach((b, i) => {
    b.position.copy(rest(i));
    if (i >= ARM && i < THIGH) {
      const s = i % 2 ? -1 : 1,
        d = V(s * 0.42, -0.9, 0);
      aim(b, b.position.clone(), b.position.clone().add(d), down);
    } else if (i >= THIGH && i < FOOT) aim(b, b.position.clone(), b.position.clone().add(V(0, -1, 0)), down);
    else if (i >= TAIL) aim(b, b.position.clone(), b.position.clone().add(V(0, -1, 0)), down);
  });
  g.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(bones));

  const flat = (p) => [p.x, p.y, p.z, p.duck, p.yaw, p.twist, p.look, p.bend, p.tilt, p.nod, ...p.hands.flat(), ...p.feet.flat()],
    now = flat(REST),
    speed = now.map(() => 0),
    q = Array.from({ length: 4 }, () => new T.Quaternion()),
    eu = new T.Euler(0, 0, 0, 'YXZ'),
    turn = (o, yaw, bend, tilt) => o.setFromEuler(eu.set(bend, yaw, -tilt)),
    hip = V(),
    spine = V(),
    chest = V(),
    neck = V(),
    a = V(),
    b = V(),
    c = V(),
    pole = V(),
    tails = [0, 1].map((i) => [0, 1, 2, 3].map((k) => ({ p: rest(TAIL + i * 3).add(V(0, -k * LINK, 0)), v: V() }))),
    world = V(),
    was = V(),
    wind = V(),
    back = new T.Quaternion();
  let first = true;
  // quick: how fast the body follows, in moves a second. drag: air that pushes the tassels, in metres a second
  g.pose = (p = {}, dt = 1 / 60, { quick = 3.2, drag } = {}) => {
    const all = { ...REST, ...p },
      to = flat({ ...all, hands: all.hands.map((h, i) => h || REST.hands[i]) }),
      w = quick * 6.283,
      n = Math.max(1, Math.ceil(dt / 0.012)),
      h = dt / n;
    for (let i = 0; i < now.length; i++) {
      if (first) now[i] = to[i];
      else
        for (let k = 0; k < n; k++) {
          // a spring that hardly swings past
          speed[i] += ((to[i] - now[i]) * w * w - speed[i] * 1.7 * w) * h;
          now[i] += speed[i] * h;
        }
    }
    const [x, y, z, duck, yaw, twist, look, bend, tilt, nod] = now;
    turn(q[0], yaw, bend * 0.35, tilt * 0.35);
    turn(q[1], yaw + twist * 0.45, bend * 0.7, tilt * 0.7);
    turn(q[2], yaw + twist, bend, tilt);
    turn(q[3], look, bend * 0.3 - nod, tilt * 0.25);
    hip.set(x, 0.95 + y - duck, z);
    spine.copy(a.set(0, 0.08, 0).applyQuaternion(q[0])).add(hip);
    chest.copy(a.set(0, 0.18, 0).applyQuaternion(q[1])).add(spine);
    neck.copy(a.set(0, 0.325, 0.01).applyQuaternion(q[2])).add(chest);
    [hip, spine, chest, neck].forEach((v, i) => {
      bones[i].position.copy(v);
      bones[i].quaternion.copy(q[i]);
    });
    for (const s of [0, 1]) {
      const m = s ? -1 : 1,
        o = 10 + s * 3;
      a.set(SHOULDER.x * m, SHOULDER.y, 0);
      b.set(now[o], now[o + 1], now[o + 2]).add(chest);
      a.y += clamp((b.y - chest.y) * 0.12, 0, 0.06); // shoulders rise with the arms
      a.applyQuaternion(q[2]).add(chest);
      pole.set(m * 0.55, -0.75, -0.6).applyQuaternion(q[2]);
      reach(a, b, LEN.arm, LEN.fore, pole, c);
      pole.negate();
      aim(bones[ARM + s], a, c, pole);
      aim(bones[FORE + s], c, b, pole);
      bones[HAND + s].position.copy(b);
      bones[HAND + s].quaternion.copy(bones[FORE + s].quaternion);
      const f = 16 + s * 3;
      a.set(HIPS.x * m, HIPS.y, 0)
        .applyQuaternion(q[0])
        .add(hip);
      b.set(now[f], now[f + 1] + 0.08 + Math.max(0, y), now[f + 2]);
      pole.set(m * 0.25, 0, 1).applyQuaternion(turn(back, yaw * 0.85, 0, 0));
      reach(a, b, LEN.thigh, LEN.shin, pole, c);
      aim(bones[THIGH + s], a, c, pole);
      aim(bones[SHIN + s], c, b, pole);
      bones[FOOT + s].position.copy(b);
      turn(bones[FOOT + s].quaternion, yaw * 0.95, 0, 0);
    }
    // tassels: small weights on strings, hanging from the hat and pushed by the air
    g.getWorldPosition(world);
    g.getWorldQuaternion(back).invert();
    wind.subVectors(first ? world : was, world).divideScalar(Math.max(dt, 1e-3));
    if (wind.lengthSq() > 900) wind.set(0, 0, 0);
    was.copy(world);
    if (drag) wind.add(D.set(...drag));
    wind.applyQuaternion(back);
    const fall = D.set(0, -9, 0).applyQuaternion(back).clone();
    tails.forEach((t, i) => {
      t[0].p.copy(TAILS[i]).applyQuaternion(q[3]).add(neck);
      for (let k = 1; k < 4; k++) {
        const j = t[k];
        for (let e = 0; e < n; e++) {
          j.v.addScaledVector(fall, h);
          j.v.addScaledVector(a.copy(wind).sub(j.v), Math.min(1, h * 2.6));
          j.p.addScaledVector(j.v, h);
        }
        a.copy(j.p);
        // out of the head and the shoulders
        b.copy(j.p).sub(c.copy(neck).add(E.set(0, 0.06, 0)));
        if (b.length() < 0.135) j.p.add(b.setLength(0.135 - b.length()));
        b.subVectors(j.p, t[k - 1].p).setLength(LINK);
        j.p.copy(t[k - 1].p).add(b);
        if (first) j.v.set(0, 0, 0);
        else j.v.addScaledVector(b.subVectors(j.p, a), 0.6 / Math.max(dt, 0.008)).clampLength(0, 12);
        aim(bones[TAIL + i * 3 + k - 1], t[k - 1].p, j.p, down);
      }
    });
    first = false;
    return g;
  };
  g.mesh = mesh;
  g.chest = chest;
  g.pose({});
  return g;
}
// What the player's body is doing, from the camera, as part of a pose: with it the figure does what you do.
// body: a steadied person from track.js. s: the numbers from moves.js, for legs and jumps. mirror: the figure faces the player, as in a mirror
export function mimic(body, asp, { s, mirror = false } = {}) {
  const p = body.points,
    x = (p[11].x + p[12].x) / 2,
    y = (p[11].y + p[12].y) / 2,
    k = 0.35 / Math.max(0.05, body.wide),
    m = mirror ? -1 : 1;
  const hand = (w) =>
    (p[w].visibility ?? 1) < 0.35
      ? undefined
      : [clamp((p[w].x - x) * asp * k, -0.62, 0.62) * m, clamp((y - p[w].y) * k + 0.15, -0.42, 0.72), 0.17];
  const hands = [hand(15), hand(16)],
    out = { hands: mirror ? hands.reverse() : hands };
  if (!s) return out;
  const f = s.feet_.map((q) => (s.feet ? clamp(q.y - Math.max(0, s.rise), 0, 0.9) * 0.5 : 0));
  if (mirror) f.reverse();
  return { ...out, x: -s.side * 0.5 * m, y: Math.max(0, s.rise) * 0.55, duck: 0.03 + Math.max(0, -s.rise) * 0.55, bend: 0.03 + Math.max(0, -s.rise) * 0.5, tilt: -s.lean * m,
    feet: f.map((h, i) => [(i ? -0.12 : 0.12) - s.side * 0.5 * m, h, h * 0.4]) }; // prettier-ignore
}
