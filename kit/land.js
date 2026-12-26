// Ground that never ends, coming toward the player: soft hills, a clear way in the middle, and trees and stones on both sides. It is
// made in strips that are used again, and every tree is drawn in one go, so it stays light however far you travel.
import * as T from '../lib/three.module.min.js';
import { merge, rng } from './shapes.js';
import { surface } from './surface.js';

const wave = (x, z, s) =>
  Math.sin(x * 0.21 + s) * Math.sin(z * 0.13 + s * 2) +
  0.5 * Math.sin(x * 0.47 - z * 0.31 + s) +
  0.25 * Math.sin(x * 0.9 + z * 0.77);
export const LANDS = {
  snow: { made: 'snow', color: '#f1f6ff', tree: '#2f5a4a needles', trunk: '#6b4a33 wood', stone: '#77808f rock', cap: 0.8, dust: '#ffffff', peak: ['#7d8aa6', '#f4f8ff'] },
  meadow: { made: 'grass', color: '#86b04a', tree: '#4c8a3a needles', trunk: '#7a5236 wood', stone: '#8d8b84 rock', cap: 0, dust: '#a8c070', peak: ['#6d86a0', '#a9bccb'], round: true },
  desert: { made: 'snow', color: '#e2b27a', tree: '#5d8a52 leather', trunk: '#5d8a52 leather', stone: '#b0673f rock', cap: 0, dust: '#e8bd88', peak: ['#a35f45', '#d99a6c'], cactus: true },
}; // prettier-ignore
// wide: half of the clear way, in metres. steep: how much it goes down for each metre ahead
export function land(S, { kind = 'snow', wide = 9, steep = 0, trees = 150, stones = 40, hills = 1, seed = 3, ahead = 150 } = {}) {
  const L = typeof kind === 'string' ? LANDS[kind] : kind,
    LONG = 24,
    N = Math.ceil(ahead / LONG) + 2,
    mat = surface({ made: L.made, colors: false, color: L.color }),
    thing = surface({ cap: L.cap });
  // across: fine where the player is, coarse far to the sides
  const xs = [];
  for (let x = 0; x < wide * 1.6; x += 0.9) xs.push(x);
  for (let x = xs.at(-1), d = 1.3; x < 95; d *= 1.32) xs.push((x += d));
  const X = [
      ...xs
        .slice(1)
        .map((x) => -x)
        .reverse(),
      ...xs,
    ],
    ZN = 20;
  // height of the ground at x, `far` metres from the start
  const height = (x, far) => {
    const s = Math.max(0, Math.abs(x) - wide),
      soft = s / (s + 6);
    return hills * (wave(x, far, seed) * (0.16 + soft * 1.5) + s * 0.1 + soft * s * 0.17) - far * steep;
  };
  const strips = Array.from({ length: N }, () => {
    const g = new T.BufferGeometry(),
      n = X.length * (ZN + 1),
      idx = [];
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3));
    for (let j = 0; j < ZN; j++)
      for (let i = 0; i < X.length - 1; i++) {
        const a = j * X.length + i,
          b = a + X.length;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    g.setIndex(idx);
    const m = new T.Mesh(g, mat);
    m.receiveShadow = true;
    m.frustumCulled = false;
    S.add(m);
    return { m, k: null };
  });
  const r = rng(seed),
    jag = (g, a) => {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          k = 1 + a * Math.sin(x * 19 + z * 23 + y * 11);
        p.setXYZ(i, x * k, y + (k - 1) * 0.5, z * k);
      }
      g.computeVertexNormals();
      return g;
    };
  const pine = () => [
      [new T.CylinderGeometry(0.1, 0.17, 1.1, 7), L.trunk, [0, 0.45, 0]],
      ...[0, 1, 2, 3].map((i) => [
        jag(new T.ConeGeometry(1.35 - i * 0.29, 1.55 - i * 0.12, 11, 2), 0.16),
        L.tree,
        [0, 1.35 + i * 0.82, 0],
        [0.03 * i, i * 1.7, 0],
      ]),
    ],
    leafy = () => [
      [new T.CylinderGeometry(0.13, 0.24, 1.9, 8), L.trunk, [0, 0.9, 0]],
      ...[[0, 2.7, 0, 1.25], [0.75, 2.2, 0.2, 0.8], [-0.7, 2.35, -0.2, 0.85], [0.1, 2.3, 0.8, 0.75], [0, 3.5, 0.1, 0.8]].map(([x, y, z, s]) => [jag(new T.IcosahedronGeometry(s, 2).deleteAttribute('uv'), 0.12), L.tree, [x, y, z]]),
    ], // prettier-ignore
    cactus = () => {
      const c = (h, a) => new T.CapsuleGeometry(a, h, 4, 10);
      return [
        [c(2.2, 0.27), L.tree, [0, 1.3, 0]],
        [c(0.4, 0.16), L.tree, [0.45, 1.3, 0], [0, 0, Math.PI / 2]],
        [c(0.7, 0.16), L.tree, [0.72, 1.7, 0]],
        [c(0.4, 0.15), L.tree, [-0.4, 1.7, 0], [0, 0, Math.PI / 2]],
        [c(0.5, 0.15), L.tree, [-0.65, 1.98, 0]],
      ];
    };
  const many = (geo, count, near, far, small, big, sink) => {
    const o = new T.InstancedMesh(geo, thing, count);
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    S.add(o);
    const span = N * LONG,
      list = Array.from({ length: count }, (_, i) => ({
        side: i % 2 ? 1 : -1,
        x: near + (far - near) * r() ** 1.7,
        z: (i / count) * span + r() * 3,
        s: small + (big - small) * r(),
        a: r() * 7,
        tall: 0.85 + r() * 0.35,
      }));
    return { o, list, sink, span };
  };
  const crowd = [
    many(merge(L.cactus ? cactus() : L.round ? leafy() : pine()), trees, wide + 2.5, 60, 0.85, 1.75, 0.1),
    many(
      merge([
        [jag(new T.IcosahedronGeometry(0.8, 2).deleteAttribute('uv'), 0.17), L.stone, [0, 0.15, 0], [0, 0, 0], [1.2, 0.8, 1]],
      ]),
      stones,
      wide + 0.8,
      34,
      0.4,
      1.7,
      0.1,
    ),
  ];
  // mountains far away: one ring of ridges that the haze turns to blue
  const ridge = (() => {
    const p = [],
      c = [],
      ix = [],
      n = 72,
      [lo, hi] = L.peak.map((q) => new T.Color(q)),
      k = new T.Color();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 1.5 - Math.PI * 0.25,
        q = i % n,
        h = 13 + 11 * Math.abs(Math.sin(q * 0.52 + seed)) + 9 * Math.abs(Math.sin(q * 1.27 + 1)) + 3 * r();
      [-14, h * 0.55, h].forEach((y, j) => {
        const d = ahead * (1.06 + j * 0.07);
        p.push(Math.cos(a) * d + (j === 1 ? Math.sin(i * 2.3) * 5 : 0), y, -Math.sin(a) * d);
        k.lerpColors(lo, hi, j === 2 ? 1 : j * 0.35);
        c.push(k.r, k.g, k.b);
        if (i < n && j < 2) {
          const e = i * 3 + j;
          ix.push(e, e + 1, e + 3, e + 1, e + 4, e + 3);
        }
      });
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.setIndex(ix);
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    const m = new T.Mesh(flat, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, fog: false }));
    const veil = S.fog?.color || new T.Color('#cfe3f5');
    m.material.onBeforeCompile = (s) => {
      s.uniforms.veil = { value: veil };
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 veil; varying float vH;')
        .replace(
          '#include <opaque_fragment>',
          '#include <opaque_fragment>\ngl_FragColor.rgb = mix(veil, gl_FragColor.rgb, .1 + .42 * smoothstep(0., 26., vH));',
        );
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vH;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y;');
    };
    m.frustumCulled = false;
    S.add(m);
    return m;
  })();
  const M = new T.Matrix4(),
    Q = new T.Quaternion(),
    E = new T.Euler(),
    P = new T.Vector3(),
    Z = new T.Vector3();
  const me = {
    far: 0,
    dust: L.dust,
    mat,
    ridge,
    // height of the ground under a place in the scene: x to the side, z toward the camera
    at: (x, z = 0) => height(x, me.far - z) + me.far * steep,
    // how the ground tilts there, as [forward, sideways] angles
    tilt: (x, z = 0) => [
      Math.atan((me.at(x, z + 0.8) - me.at(x, z - 0.8)) / 1.6),
      Math.atan((me.at(x + 0.6, z) - me.at(x - 0.6, z)) / 1.2),
    ],
    step(metres = 0) {
      me.far += metres;
      const first = Math.floor((me.far - 20) / LONG),
        drop = me.far * steep;
      for (let i = 0; i < N; i++) {
        const k = first + i,
          s = strips[((k % N) + N) % N];
        if (s.k !== k) {
          s.k = k;
          const p = s.m.geometry.attributes.position,
            q = s.m.geometry.attributes.normal,
            f0 = k * LONG;
          for (let j = 0, v = 0; j <= ZN; j++)
            for (const x of X) {
              const z = (j / ZN) * LONG,
                h = height(x, f0 + z) + f0 * steep,
                hx = height(x + 0.4, f0 + z) - height(x - 0.4, f0 + z),
                hz = height(x, f0 + z + 0.4) - height(x, f0 + z - 0.4),
                l = 1 / Math.hypot(hx / 0.8, 1, hz / 0.8);
              p.setXYZ(v, x, h, -z);
              q.setXYZ(v++, (-hx / 0.8) * l, l, (hz / 0.8) * l);
            }
          p.needsUpdate = q.needsUpdate = true;
        }
        s.m.position.set(0, drop - k * LONG * steep, me.far - k * LONG);
      }
      for (const { o, list, sink, span } of crowd) {
        list.forEach((t, i) => {
          const z = 20 - ((((t.z - me.far) % span) + span) % span),
            x = t.side * t.x,
            y = me.at(x, z);
          M.compose(P.set(x, y - sink * t.s, z), Q.setFromEuler(E.set(0, t.a, 0)), Z.set(t.s, t.s * t.tall, t.s));
          o.setMatrixAt(i, M);
        });
        o.instanceMatrix.needsUpdate = true;
      }
    },
  };
  me.step(0);
  return me;
}
