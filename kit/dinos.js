// Friendly dinosaurs that turn up by surprise. All of them face away from the camera (-z) like the reindeer.
import * as T from '../lib/three.module.min.js';
import { merge, ball, cyl, cap, tube, ex } from './shapes.js';
const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
  sheet = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: T.DoubleSide });
const P = Math.PI,
  cone = (r, h, n = 10) => new T.ConeGeometry(r, h, n),
  mesh = (parts, m = solid) => {
    const o = new T.Mesh(merge(parts), m);
    o.frustumCulled = false;
    return o;
  },
  group = (at, ...kids) => {
    const g = new T.Group();
    g.position.set(...at);
    g.add(...kids);
    return g;
  };
const hat = (x, y, z, s, tilt = 0) => [
  [new T.TorusGeometry(0.47 * s, 0.16 * s, 8, 20), '#fff', [x, y, z], [P / 2 + tilt, 0, 0]],
  [cone(0.46 * s, 1.15 * s, 16), '#e2334a', [x, y + 0.5 * s, z + 0.08 * s], [tilt + 0.15, 0, -0.18]],
  [ball(0.2 * s, 9), '#fff', [x + 0.14 * s, y + 1.08 * s, z + 0.2 * s]],
];
// two big eyes that look ahead
const eyes = (x, y, z, r) =>
  [-1, 1].flatMap((s) => [
    [ball(r, 14), '#fff', [s * x, y, z]],
    [ball(r * 0.62, 12), '#1d1430', [s * x * 0.96, y, z - r * 0.55]],
    [ball(r * 0.2, 8), '#fff', [s * x * 0.96 - r * 0.2, y + r * 0.28, z - r * 1.08]],
  ]);
const chain = (from, n, r0, r1, step, c) =>
  Array.from({ length: n }, (_, i) => {
    const k = i / (n - 1),
      p = step(k);
    return [ball(r0 + (r1 - r0) * k, 12), c, [from[0] + p[0], from[1] + p[1], from[2] + p[2]]];
  });
const legOf = (r, h, c, toe) =>
  mesh([
    [cap(r, h), c, [0, -h * 0.5, 0]],
    [ball(r * 1.25, 12), c, [0, -h - r * 0.35, -r * 0.45], [0, 0, 0], [1, 0.55, 1.35]],
    ...[-1, 0, 1].map((s) => [ball(r * 0.3, 8), toe, [s * r * 0.6, -h - r * 0.6, -r * 1.75]]),
  ]);

export function rex() {
  const c = '#37b36b',
    d = '#1f8a52',
    b = '#d9f2b0',
    g = new T.Group();
  const body = mesh([
    [ball(1.5, 20), c, [0, 3.2, 0], [0.25, 0, 0], [0.92, 1.05, 1.12]],
    [ball(1.3, 18), b, [0, 3.05, -0.42], [0.25, 0, 0], [0.8, 1, 1]],
    [cap(0.72, 0.9), c, [0, 4.5, -0.55], [0.35, 0, 0]],
    ...chain([0, 3, 1], 9, 1.05, 0.16, (k) => [0, Math.sin(k * 3) * 0.5 - k * 0.2, k * 4.1], c),
    ...Array.from({ length: 9 }, (_, i) => [
      cone(0.24, 0.6, 6),
      '#ffb52e',
      [0, [5.3, 4.9, 4.75, 4.6, 4.35, 4.15, 3.95, 3.7, 3.45][i], 0.05 + i * 0.52],
      [0.5, 0, 0],
      [0.6, 1, 1.3],
    ]),
    ...[
      [0.95, 4, 0.4],
      [-1, 3.6, 0.7],
      [1.15, 3.2, 0.75],
      [-1.05, 4.1, 0.05],
    ].map((p) => [ball(0.26, 9), d, p, [0, 0, 0], [0.5, 1, 1]]),
    [new T.TorusGeometry(0.78, 0.24, 8, 22), '#e2334a', [0, 4.85, -0.72], [P / 2 + 0.35, 0, 0]],
    [cap(0.2, 0.9), '#e2334a', [0.5, 4.2, -1.45], [0.2, 0, 0.2]],
  ]);
  g.head = group(
    [0, 5.7, -0.95],
    mesh([
      [ball(1.12, 20), c, [0, 0.1, 0], [0, 0, 0], [0.95, 0.9, 1]],
      [ball(0.95, 18), c, [0, -0.05, -0.95], [0, 0, 0], [0.9, 0.62, 1]],
      ...eyes(0.5, 0.55, -0.62, 0.36),
      [ball(0.09, 7), d, [-0.26, 0.28, -1.82]],
      [ball(0.09, 7), d, [0.26, 0.28, -1.82]],
      [ball(0.2, 9), '#ff9fb0', [-0.86, -0.05, -0.65], [0, 0, 0], [0.4, 0.7, 1]],
      [ball(0.2, 9), '#ff9fb0', [0.86, -0.05, -0.65], [0, 0, 0], [0.4, 0.7, 1]],
      ...[-3, -1, 1, 3].map((s) => [cone(0.1, 0.24, 7), '#fff', [s * 0.17, -0.5, -1.68 + Math.abs(s) * 0.1], [P, 0, 0]]),
      ...hat(0, 1.02, 0.1, 1.25),
    ]),
  );
  g.jaw = group(
    [0, -0.42, -0.2],
    mesh([
      [ball(0.85, 16), c, [0, -0.08, -0.72], [0, 0, 0], [0.85, 0.34, 1]],
      [ball(0.7, 14), '#ff7a8f', [0, 0.06, -0.72], [0, 0, 0], [0.85, 0.26, 0.95]],
    ]),
  );
  g.head.add(g.jaw);
  g.arms = [-1, 1].map((s) =>
    group(
      [s * 1.1, 3.95, -0.9],
      mesh([
        [cap(0.2, 0.5), c, [0, -0.3, -0.2], [0.7, 0, 0]],
        [ball(0.24, 10), c, [0, -0.52, -0.5]],
      ]),
    ),
  );
  g.legs = [-1, 1].map((s) => group([s * 0.85, 2.5, 0.2], legOf(0.55, 1.45, c, '#fff3cf')));
  g.body = group([0, 0, 0], body, g.head, ...g.arms);
  g.add(g.body, ...g.legs);
  g.scale.setScalar(2.3);
  return g;
}
export function trike(c = '#ff9a4d', d = '#d96a2b') {
  const b = '#ffe3b8',
    g = new T.Group();
  g.body = group(
    [0, 0, 0],
    mesh([
      [ball(1.5, 20), c, [0, 2.2, 0.3], [0, 0, 0], [0.95, 0.85, 1.3]],
      [ball(1.35, 16), b, [0, 1.9, 0.2], [0, 0, 0], [0.85, 0.75, 1.2]],
      ...chain([0, 2.2, 1.9], 6, 0.75, 0.14, (k) => [0, -k * 0.7, k * 1.9], c),
      ...[
        [0.9, 3, 0.6],
        [-1, 2.9, 0],
        [0.5, 3.35, -0.2],
        [-0.6, 3.2, 1.1],
      ].map((p) => [ball(0.28, 9), d, p, [0, 0, 0], [1, 0.5, 1]]),
    ]),
  );
  g.head = group(
    [0, 2.7, -1.6],
    mesh([
      [cyl(1.6, 1.45, 0.28, 26), d, [0, 0.55, 0.1], [P / 2 - 0.35, 0, 0]],
      [cyl(1.25, 1.15, 0.34, 24), '#ffc77a', [0, 0.52, 0.02], [P / 2 - 0.35, 0, 0]],
      ...[-3, -2, -1, 0, 1, 2, 3].map((i) => [
        ball(0.2, 8),
        '#fff3cf',
        [Math.sin(i * 0.5) * 1.55, 0.55 + Math.cos(i * 0.5) * 1.45, 0.55 * Math.cos(i * 0.5)],
      ]),
      [ball(0.95, 18), c, [0, -0.05, -0.65], [0, 0, 0], [0.9, 0.85, 1.1]],
      [ball(0.5, 14), b, [0, -0.3, -1.5], [0, 0, 0], [0.85, 0.75, 1]],
      ...eyes(0.5, 0.28, -1.2, 0.27),
      [cone(0.16, 1.25, 10), '#fff6dc', [-0.48, 1, -1.05], [-0.75, 0, 0.12]],
      [cone(0.16, 1.25, 10), '#fff6dc', [0.48, 1, -1.05], [-0.75, 0, -0.12]],
      [cone(0.15, 0.55, 9), '#fff6dc', [0, 0.22, -1.75], [-0.6, 0, 0]],
      ...hat(0, 1.95, 0.5, 0.95),
    ]),
  );
  g.body.add(g.head);
  g.legs = [
    [-0.85, -0.7],
    [0.85, -0.7],
    [-0.85, 1.3],
    [0.85, 1.3],
  ].map(([x, z]) => group([x, 1.5, z], legOf(0.42, 0.75, c, '#fff3cf')));
  g.add(g.body, ...g.legs);
  g.scale.setScalar(2.1);
  return g;
}
export function longneck() {
  const c = '#6f8df2',
    d = '#4d68cf',
    b = '#dbe6ff',
    g = new T.Group();
  g.body = group(
    [0, 0, 0],
    mesh([
      [ball(2.6, 22), c, [0, 5, 0.6], [0, 0, 0], [0.95, 0.85, 1.25]],
      [ball(2.35, 18), b, [0, 4.5, 0.5], [0, 0, 0], [0.85, 0.75, 1.15]],
      ...chain([0, 5, 3.4], 9, 1.4, 0.18, (k) => [Math.sin(k * 2) * 0.8, -k * 2.6, k * 5], c),
      ...[
        [1.6, 6.4, 1],
        [-1.8, 6.1, -0.2],
        [0.4, 7.1, 0.2],
        [-0.8, 6.9, 1.9],
        [2.2, 5.6, -0.4],
      ].map((p) => [ball(0.45, 9), d, p, [0, 0, 0], [1, 0.6, 1]]),
    ]),
  );
  const neck = (k) => [0, k * 9.4, -Math.sin(k * P * 0.62) * 3.1];
  g.neck = group(
    [0, 5.8, -2],
    mesh([
      ...chain([0, 0, 0], 17, 1.35, 0.62, neck, c),
      ...[
        [0.4, 0],
        [0.52, 0.5],
        [0.66, -0.45],
      ].map(([k, x]) => {
        const p = neck(k);
        return [ball(0.32, 8), d, [x, p[1], p[2] + 0.75], [0, 0, 0], [1, 1, 0.5]];
      }),
      [new T.TorusGeometry(0.92, 0.32, 8, 20), '#ffd24d', [0, 7.4, -2.95], [P / 2 - 0.1, 0, 0]],
      [cap(0.26, 1.4), '#ffd24d', [0.6, 6.4, -3.85], [0.1, 0, 0.15]],
    ]),
  );
  g.head = group(
    [0, 9.6, -3],
    mesh([
      [ball(1.05, 18), c, [0, 0, 0], [0, 0, 0], [0.95, 0.9, 1]],
      [ball(0.85, 16), b, [0, -0.18, -0.95], [0, 0, 0], [0.95, 0.66, 1]],
      ...eyes(0.52, 0.42, -0.6, 0.34),
      [ball(0.08, 7), d, [-0.25, 0.1, -1.72]],
      [ball(0.08, 7), d, [0.25, 0.1, -1.72]],
      [
        tube(
          [
            [-0.45, -0.3, -1.6],
            [0, -0.46, -1.82],
            [0.45, -0.3, -1.6],
          ],
          0.05,
          10,
        ),
        '#3a3f8a',
      ],
      ...hat(0, 0.92, 0.1, 1.15),
    ]),
  );
  g.neck.add(g.head);
  g.legs = [
    [-1.5, -1],
    [1.5, -1],
    [-1.5, 2.2],
    [1.5, 2.2],
  ].map(([x, z]) => group([x, 3.4, z], legOf(0.8, 2, c, '#fff')));
  g.add(g.body, g.neck, ...g.legs);
  g.scale.setScalar(1.75);
  return g;
}
const egg = (dots) => {
  const l = new T.SphereGeometry(0.62, 20, 16);
  l.scale(1, 1.28, 1);
  return [
    [l, '#fff6df', [0, 0, 0]],
    ...[
      [0.4, 0.3, -0.36],
      [-0.45, 0.1, -0.36],
      [0.05, -0.42, -0.46],
      [-0.1, 0.58, -0.24],
      [0.5, -0.2, 0.28],
      [-0.4, 0.3, 0.4],
      [0.1, 0, 0.6],
      [-0.35, -0.45, 0.3],
      [0.3, 0.55, 0.22],
    ].map((p) => [ball(0.13, 8), dots, p]),
  ];
};
const eggs = ['#ff7eb0', '#4fc3a1', '#6f8df2'].map((c) => merge(egg(c)));
export const eggMesh = (i) => {
  const m = new T.Mesh(eggs[i % 3], solid);
  m.frustumCulled = false;
  return m;
};
export function ptero() {
  const c = '#b06be0',
    d = '#8745bd',
    g = new T.Group(),
    wing = new T.Shape();
  wing.moveTo(0, -0.9);
  wing.quadraticCurveTo(2.4, -1.7, 5, -0.7);
  wing.quadraticCurveTo(3.9, 0.1, 3.2, 0.9);
  wing.quadraticCurveTo(2.4, 0.6, 1.7, 1.3);
  wing.quadraticCurveTo(0.9, 0.9, 0, 1.3);
  wing.closePath();
  const w = ex(wing, 0.1, 0.06);
  w.rotateX(P / 2);
  g.head = group(
    [0, 0.35, -1.6],
    mesh([
      [ball(0.7, 16), c, [0, 0, 0]],
      [cone(0.42, 1.7, 12), '#ffb52e', [0, -0.12, -1.15], [-P / 2, 0, 0], [1, 1, 0.7]],
      [cone(0.34, 1.6, 10), d, [0, 0.55, 0.8], [0.95 + P / 8, 0, 0], [0.6, 1, 1]],
      ...eyes(0.34, 0.22, -0.42, 0.25),
    ]),
  );
  g.wings = [-1, 1].map((s) => {
    const m = mesh([[w, c]], sheet);
    m.scale.x = s;
    return group([s * 0.35, 0.1, 0], m);
  });
  g.add(
    mesh([
      [ball(0.95, 16), c, [0, 0, 0], [0, 0, 0], [0.75, 0.7, 1.5]],
      [ball(0.8, 14), '#f0d6ff', [0, -0.15, -0.1], [0, 0, 0], [0.72, 0.65, 1.5]],
      [cone(0.25, 1.2, 8), c, [0, 0, 1.8], [P / 2, 0, 0]],
      [new T.TorusGeometry(0.52, 0.17, 8, 18), '#e2334a', [0, 0.15, -1.05], [0.2, 0, 0]],
      [
        tube(
          [
            [-0.35, -0.5, 0.5],
            [-0.6, -1.6, 0.3],
            [0, -2.1, 0.2],
          ],
          0.06,
          8,
        ),
        d,
      ],
      [
        tube(
          [
            [0.35, -0.5, 0.5],
            [0.6, -1.6, 0.3],
            [0, -2.1, 0.2],
          ],
          0.06,
          8,
        ),
        d,
      ],
    ]),
    g.head,
    ...g.wings,
  );
  g.nest = group(
    [0, -2.6, 0.2],
    mesh([
      [new T.TorusGeometry(0.95, 0.3, 8, 20), '#b98046', [0, -0.2, 0], [P / 2, 0, 0]],
      [ball(0.9, 14), '#9a6636', [0, -0.35, 0], [0, 0, 0], [1, 0.45, 1]],
    ]),
    ...[-0.45, 0.45, 0].map((x, i) => {
      const e = eggMesh(i);
      e.position.set(x, 0.35, i === 2 ? -0.4 : 0.2);
      e.scale.setScalar(0.8);
      return e;
    }),
  );
  g.add(g.nest);
  g.scale.setScalar(2.1);
  return g;
}
// hatched on the sleigh: it looks back at the children
export function baby(i) {
  const c = ['#5ed492', '#ff9a4d', '#7f9bff'][i % 3],
    g = new T.Group();
  g.arms = [-1, 1].map((s) => group([s * 0.42, 0.5, 0.12], mesh([[cap(0.1, 0.3), c, [s * 0.08, 0.2, 0], [0, 0, -s * 0.35]]])));
  g.add(
    mesh([
      [new T.SphereGeometry(0.62, 18, 8, 0, P * 2, P * 0.5, P * 0.5), '#fff6df', [0, 0.28, 0]],
      ...Array.from({ length: 9 }, (_, k) => [
        cone(0.17, 0.26, 4),
        '#fff6df',
        [Math.sin((k / 9) * 2 * P) * 0.55, 0.36, Math.cos((k / 9) * 2 * P) * 0.55],
      ]),
      [ball(0.48, 14), c, [0, 0.45, 0]],
      [ball(0.62, 18), c, [0, 1.15, 0], [0, 0, 0], [1, 0.92, 0.95]],
      [ball(0.36, 12), '#fff0cf', [0, 0.98, 0.42], [0, 0, 0], [1, 0.7, 0.7]],
      ...[-1, 1].flatMap((s) => [
        [ball(0.2, 12), '#fff', [s * 0.27, 1.3, 0.44]],
        [ball(0.125, 10), '#1d1430', [s * 0.26, 1.3, 0.56]],
      ]),
      ...[0, 1, 2].map((k) => [cone(0.1, 0.24, 6), '#ffd24d', [0, 1.7 - k * 0.22, -0.2 - k * 0.2], [-0.5 - k * 0.3, 0, 0]]),
    ]),
    ...g.arms,
  );
  g.scale.setScalar(0.001);
  return g;
}
export const run = (d, t, speed = 11, wide = 0.75) => {
  d.legs.forEach((l, i) => {
    l.rotation.x = Math.sin(t * speed + (d.legs.length > 2 ? [0, P, P, 0][i] : i * P)) * wide;
  });
};
