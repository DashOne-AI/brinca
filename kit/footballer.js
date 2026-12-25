// A footballer you can dress and pose. In metres; faces +z. In every pose r = to the player's own right, u = up, f = forward.
import * as T from '../lib/three.module.min.js';
import { merge, box, ball, cyl, cap, tube } from './shapes.js';
const P = Math.PI,
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  UP = V(0, 1, 0),
  both = (f) => [-1, 1].flatMap(f),
  tor = (r, t, a = P * 2) => new T.TorusGeometry(r, t, 9, 26, a),
  W = '#ffffff';
export const SKIN = ['#f3cba8', '#dfa77c', '#c98d66', '#a8704d', '#7d4d33', '#5a3524'],
  INK = ['#1d1614', '#4a2c1c', '#8a5a2e', '#d9a441', '#b5432a', '#8d8a88', '#e24f9c', '#3c8bea'],
  DYE = [
    '#e0263a',
    '#ff7a1f',
    '#ffc928',
    '#18a558',
    '#12b5b0',
    '#2563eb',
    '#1b2559',
    '#7a35d6',
    '#ff5fa8',
    '#ffffff',
    '#16161c',
    '#8f1230',
  ];
export const PATTERN = ['plain', 'stripes', 'hoops', 'sash', 'halves', 'checks', 'fade', 'pins'],
  HAIRS = ['short', 'fade', 'curls', 'mohawk', 'tail', 'braids', 'bun', 'bald'],
  EXTRA = ['band', 'glasses', 'captain', 'gloves', 'cap', 'crown', 'santa', 'beard'];
export const FIRST = {
  skin: 2,
  hair: 'short',
  ink: 0,
  a: '#18a558',
  b: '#ffffff',
  pattern: 'sash',
  number: 10,
  name: '',
  shorts: '#ffffff',
  socks: '#18a558',
  boots: '#ff7a1f',
  extra: [],
};

// cloth that can be plain, striped, checked... The pattern is worked out from where each point is on the body
function cloth(flat = 0) {
  const u = { a: { value: new T.Color() }, b: { value: new T.Color() }, k: { value: 0 }, flat: { value: flat } },
    m = new T.MeshStandardMaterial({ roughness: 0.72 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uA: u.a, uB: u.b, uK: u.k, uF: u.flat });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vO; uniform vec3 uA, uB; uniform float uK, uF; float ed(float v){ float w = fwidth(v); return smoothstep(-w, w, v); }',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float q = 0.; vec3 o = vO; if (uF > .5) { q = uK > 3.5 && uK < 4.5 ? step(1.5, uF) : ed(o.y - .86); } else {
      if (uK > 6.5) q = ed(cos(o.x * 6.2832 / .036) - .82); else if (uK > 5.5) q = smoothstep(.42, .04, o.y); else if (uK > 4.5) q = ed(sin((o.x + .035) * 6.2832 / .14) * sin(o.y * 6.2832 / .14)); else if (uK > 3.5) q = ed(o.x); else if (uK > 2.5) q = ed(.052 - abs(o.x * .82 + o.y * .62 - .16)); else if (uK > 1.5) q = ed(sin(o.y * 6.2832 / .13)); else if (uK > .5) q = ed(sin((o.x + .0225) * 6.2832 / .09)); }
      diffuseColor.rgb = mix(uA, uB, q);`,
      );
  };
  m.u = u;
  return m;
}
const solid = (r = 0.6) => new T.MeshStandardMaterial({ roughness: r }),
  dot = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
const bone = (r0, r1, mat, bulge = 0, to, round = 3) => {
  const m = new T.Mesh(
    merge([
      [cyl(r1, r0, 1, 18), W, [0, 0.5, 0]],
      [ball(r0, 16), W, [0, 0, 0], [0, 0, 0], [1, round, 1]],
      [ball(r1, 16), W, [0, 1, 0], [0, 0, 0], [1, round, 1]],
      ...(bulge ? [[ball(bulge, 16), W, [0, 0.4, 0], [0, 0, 0], [1, (0.3 / bulge) * 0.8, 1]]] : []),
    ]),
    mat,
  );
  m.frustumCulled = false;
  to.add(m);
  const d = V();
  m.set = (a, b, s = 0, e = 1) => {
    d.subVectors(b, a);
    const l = d.length() || 0.001;
    m.position.copy(a).addScaledVector(d, s);
    m.scale.set(1, l * (e - s), 1);
    m.quaternion.setFromUnitVectors(UP, d.divideScalar(l));
  };
  return m;
};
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

const HAIR = {
  short: () => [
    [ball(0.101, 22), W, [0, 0.055, -0.016], [0, 0, 0], [0.92, 1.03, 0.98]],
    [ball(0.05, 14), W, [0.02, 0.128, 0.05], [0.3, 0, -0.3], [1.35, 0.6, 0.9]],
  ],
  fade: () => [[ball(0.096, 22), W, [0, 0.083, -0.008], [0, 0, 0], [0.86, 0.95, 1]]],
  curls: () =>
    Array.from({ length: 26 }, (_, i) => {
      const y = 1 - (i / 25) * 1.15,
        r = Math.sqrt(Math.max(0, 1 - y * y)),
        a = i * 2.4;
      return [ball(0.038, 10), W, [Math.cos(a) * r * 0.088, 0.05 + y * 0.088, Math.sin(a) * r * 0.09 - 0.022]];
    }),
  mohawk: () =>
    Array.from({ length: 8 }, (_, i) => {
      const a = -0.75 + i * 0.33;
      return [
        new T.ConeGeometry(0.024, 0.085, 8),
        W,
        [0, 0.035 + Math.cos(a) * 0.128, -Math.sin(a) * 0.118],
        [-a, 0, 0],
        [0.75, 1, 1.5],
      ];
    }),
  tail: () => [
    [ball(0.101, 22), W, [0, 0.055, -0.016], [0, 0, 0], [0.92, 1.03, 0.98]],
    [ball(0.032, 12), W, [0, 0.1, -0.115]],
    [cap(0.03, 0.13), W, [0, 0.02, -0.15], [0.25, 0, 0]],
    [ball(0.022, 10), W, [0, -0.075, -0.17]],
  ],
  braids: () => [
    [ball(0.102, 22), W, [0, 0.05, -0.018], [0, 0, 0], [0.92, 1.03, 0.97]],
    ...both((s) =>
      [0, 1, 2, 3].map((k) => [ball(0.026 - k * 0.003, 10), W, [s * (0.085 + k * 0.004), 0.0 - k * 0.042, -0.045 - k * 0.004]]),
    ),
  ],
  bun: () => [
    [ball(0.1, 22), W, [0, 0.056, -0.014], [0, 0, 0], [0.91, 1.02, 0.97]],
    [ball(0.045, 14), W, [0, 0.165, -0.045]],
  ],
  bald: () => [],
};
const THINGS = {
  // [where it goes, shapes]
  band: ['head', () => [[tor(0.0915, 0.0125), '#e0263a', [0, 0.072, -0.004], [P / 2 - 0.08, 0, 0], [0.95, 1.08, 1.4]]]],
  glasses: [
    'head',
    () => [
      ...both((s) => [
        [tor(0.026, 0.0052), '#16161c', [s * 0.035, 0.033, 0.1]],
        [cyl(0.024, 0.024, 0.004, 18), '#4fc3f7', [s * 0.035, 0.033, 0.1], [P / 2, 0, 0]],
        [cap(0.003, 0.09), '#16161c', [s * 0.076, 0.036, 0.05], [P / 2, 0, 0]],
      ]),
      [cap(0.004, 0.012), '#16161c', [0, 0.036, 0.104], [0, 0, P / 2]],
    ],
  ],
  cap: [
    'head',
    () => [
      [new T.SphereGeometry(0.108, 22, 10, 0, P * 2, 0, P / 2), '#2563eb', [0, 0.058, -0.01], [-0.12, 0, 0], [0.94, 0.98, 1]],
      [cyl(0.075, 0.075, 0.012, 24), '#1b2559', [0, 0.055, -0.105], [0.18, 0, 0], [0.95, 1, 1.05]],
      [ball(0.012, 8), '#ffc928', [0, 0.165, -0.022]],
    ],
  ],
  crown: [
    'head',
    () => [
      [cyl(0.086, 0.08, 0.045, 24), '#ffc928', [0, 0.138, -0.01]],
      ...Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * 2 * P;
        return [
          [new T.ConeGeometry(0.02, 0.05, 8), '#ffc928', [Math.cos(a) * 0.072, 0.18, Math.sin(a) * 0.072 - 0.01]],
          [ball(0.009, 8), i % 2 ? '#e0263a' : '#2563eb', [Math.cos(a) * 0.073, 0.207, Math.sin(a) * 0.073 - 0.01]],
        ];
      }).flat(),
    ],
  ],
  santa: [
    'head',
    () => [
      [tor(0.088, 0.023), '#ffffff', [0, 0.09, -0.01], [P / 2 - 0.06, 0, 0], [0.95, 1.05, 1]],
      [new T.ConeGeometry(0.088, 0.2, 20), '#e0263a', [0, 0.19, -0.02], [-0.22, 0, -0.1]],
      [ball(0.028, 12), '#ffffff', [0.012, 0.292, -0.045]],
    ],
  ],
};
export const ball3 = () => {
  const g = new T.IcosahedronGeometry(0.115, 12),
    v = new T.IcosahedronGeometry(1, 0).attributes.position,
    dirs = [];
  for (let i = 0; i < v.count; i++) {
    const p = V().fromBufferAttribute(v, i).normalize();
    if (!dirs.some((q) => q.distanceTo(p) < 0.1)) dirs.push(p);
  }
  const pos = g.attributes.position,
    c = [],
    k = V(),
    seam = new T.Color('#aeb4c4'),
    white = new T.Color('#fbfbff'),
    dark = new T.Color('#1c2030');
  for (let i = 0; i < pos.count; i++) {
    k.fromBufferAttribute(pos, i).normalize();
    const s = dirs.map((d) => d.dot(k)).sort((a, b) => b - a),
      q = s[0] > 0.933 ? dark : s[0] > 0.92 || (s[0] - s[1] < 0.02 && s[0] < 0.9) ? seam : white;
    c.push(q.r, q.g, q.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }));
  m.frustumCulled = false;
  return m;
};

export function player() {
  const g = new T.Group(),
    M = {
      skin: solid(0.55),
      hair: solid(0.8),
      shirt: cloth(),
      sleeveL: cloth(1),
      sleeveR: cloth(2),
      shorts: solid(0.75),
      socks: solid(0.85),
      boots: solid(0.32),
      trim: solid(0.7),
      glove: solid(0.5),
    },
    add = (parts, mat, to) => {
      const m = new T.Mesh(merge(parts), mat);
      m.frustumCulled = false;
      to.add(m);
      return m;
    };
  const pelvis = new T.Group(),
    chest = new T.Group(),
    head = new T.Group();
  head.scale.setScalar(1.2);
  g.add(pelvis, chest, head);
  Object.assign(g, { chest, head, M });
  add(
    [
      [cap(0.115, 0.1), W, [0, -0.01, 0], [0, 0, P / 2], [1.1, 1.06, 0.98]],
      [cyl(0.12, 0.155, 0.1, 26), W, [0, 0.03, 0], [0, 0, 0], [1.02, 1, 0.74]],
    ],
    M.shorts,
    pelvis,
  );
  add(
    [
      [cap(0.137, 0.2), W, [0, 0.1, 0], [0, 0, 0], [1.06, 1, 0.77]],
      [cap(0.122, 0.17), W, [0, 0.33, 0.004], [0, 0, P / 2], [1.1, 1, 0.9]],
      ...both((s) => [[ball(0.085, 18), W, [s * 0.172, 0.392, 0]]]),
      [cyl(0.146, 0.18, 0.16, 26), W, [0, -0.03, 0], [0, 0, 0], [1.02, 1, 0.82]],
    ],
    M.shirt,
    chest,
  );
  add([[tor(0.062, 0.013), W, [0, 0.462, 0.006], [P / 2 - 0.22, 0, 0]]], M.trim, chest);
  add([[cyl(0.05, 0.056, 0.12, 16), W, [0, 0.5, 0]]], M.skin, chest);
  // number on the back, small one in front, and the name
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const print = new T.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const back = new T.Mesh(new T.CylinderGeometry(0.176, 0.176, 0.27, 24, 1, true, P - 0.82, 1.64), print);
  back.scale.z = 0.69;
  back.position.set(0, 0.245, 0);
  back.frustumCulled = false;
  chest.add(back);
  const front = new T.Mesh(
    new T.CylinderGeometry(0.177, 0.177, 0.11, 12, 1, true, 0.3, 0.5),
    new T.MeshStandardMaterial({
      map: tex.clone(),
      transparent: true,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    }),
  );
  front.material.map.repeat.set(1, 0.72);
  front.material.map.offset.set(0, 0.13);
  front.scale.z = 0.73;
  front.position.set(0, 0.33, 0);
  front.frustumCulled = false;
  chest.add(front);
  add(
    [
      [ball(0.098, 26), W, [0, 0.02, 0], [0, 0, 0], [0.9, 1.14, 1]],
      [ball(0.068, 20), W, [0, -0.05, 0.022], [0, 0, 0], [1, 0.82, 0.95]],
      [ball(0.019, 12), W, [0, 0.004, 0.1], [0, 0, 0], [0.95, 1, 1]],
      ...both((s) => [[ball(0.024, 12), W, [s * 0.089, 0.012, 0], [0, 0, 0], [0.5, 1.1, 0.8]]]),
    ],
    M.skin,
    head,
  );
  add(
    both((s) => [
      [ball(0.021, 16), '#ffffff', [s * 0.035, 0.034, 0.081], [0, 0, 0], [1.05, 1.05, 0.6]],
      [ball(0.0125, 12), '#241318', [s * 0.034, 0.034, 0.0905], [0, 0, 0], [1, 1.1, 0.7]],
      [ball(0.004, 8), '#ffffff', [s * 0.034 + 0.004, 0.039, 0.099]],
    ]),
    dot,
    head,
  );
  add(
    [
      [
        tube(
          [
            [-0.03, -0.044, 0.083],
            [-0.015, -0.056, 0.091],
            [0, -0.06, 0.093],
            [0.015, -0.056, 0.091],
            [0.03, -0.044, 0.083],
          ],
          0.0052,
          14,
        ),
        '#7c2f33',
      ],
    ],
    dot,
    head,
  );
  add(
    both((s) => [[cap(0.0068, 0.026), W, [s * 0.036, 0.072, 0.089], [0, 0, P / 2 + s * -0.14]]]),
    M.hair,
    head,
  );
  const hair = Object.fromEntries(
      HAIRS.map((h) => {
        const p = HAIR[h]();
        return [h, p.length ? add(p, M.hair, head) : null];
      }),
    ),
    extra = {};
  for (const [k, [, f]] of Object.entries(THINGS)) extra[k] = add(f(), dot, head);
  extra.beard = add(
    [
      [ball(0.07, 18), W, [0, -0.062, 0.026], [0, 0, 0], [1.05, 0.72, 0.98]],
      [cap(0.009, 0.04), W, [0, -0.03, 0.096], [0, 0, P / 2]],
    ],
    M.hair,
    head,
  );
  extra.beard.scale.set(1.02, 1, 1.02);
  const arm = [0, 1].map((i) => [
      bone(0.052, 0.042, M.skin, 0, g),
      bone(0.041, 0.031, M.skin, 0.045, g),
      bone(0.066, 0.062, i ? M.sleeveR : M.sleeveL, 0, g, 0.1),
    ]),
    leg = [0, 1].map(() => [
      bone(0.082, 0.056, M.skin, 0, g),
      bone(0.053, 0.036, M.skin, 0, g),
      bone(0.103, 0.1, M.shorts, 0, g, 0.12),
      bone(0.062, 0.043, M.socks, 0.068, g, 0.12),
    ]);
  extra.captain = bone(0.0675, 0.0665, solid(0.6), 0, g, 0.1);
  extra.captain.material.color.set('#ffc928');
  const hand = [0, 1].map((i) =>
      add(
        [
          [ball(0.045, 14), W, [0, 0.05, 0], [0, 0, 0], [0.82, 1.15, 0.6]],
          [cap(0.012, 0.03), W, [(i ? 1 : -1) * -0.036, 0.035, 0.012], [0, 0, (i ? 1 : -1) * 0.5]],
        ],
        M.skin,
        g,
      ),
    ),
    mitt = [0, 1].map((i) =>
      add(
        [
          [ball(0.062, 16), W, [0, 0.062, 0], [0, 0, 0], [0.95, 1.2, 0.55]],
          [cap(0.02, 0.035), W, [(i ? 1 : -1) * -0.055, 0.045, 0.01], [0, 0, (i ? 1 : -1) * 0.5]],
          [cyl(0.042, 0.044, 0.05, 16), W, [0, -0.01, 0]],
        ],
        M.glove,
        g,
      ),
    ),
    boot = [0, 1].map(() => {
      const o = new T.Group();
      g.add(o);
      add(
        [
          [cap(0.043, 0.12), W, [0, 0.03, 0.05], [P / 2, 0, 0], [1, 1, 0.92]],
          [cyl(0.045, 0.046, 0.08, 16), W, [0, 0.06, 0]],
        ],
        M.boots,
        o,
      );
      add(
        [
          [box(0.08, 0.014, 0.22), '#f4f4f8', [0, -0.006, 0.045]],
          ...[-0.03, 0.05, 0.12].flatMap((z) => both((s) => [[cyl(0.009, 0.007, 0.016, 8), '#f4f4f8', [s * 0.026, -0.02, z]]])),
          ...[0.03, 0.055, 0.08].map((z) => [cap(0.0035, 0.03), '#ffffff', [0, 0.07 - (z - 0.03) * 0.28, z], [0, 0, P / 2]]),
        ],
        dot,
        o,
      );
      return o;
    });

  g.dress = (l) => {
    M.skin.color.set(SKIN[l.skin] || l.skin);
    M.hair.color.set(INK[l.ink] || l.ink);
    for (const h of HAIRS)
      if (hair[h])
        hair[h].visible =
          (h === l.hair && !(l.extra.includes('cap') || l.extra.includes('santa'))) ||
          (h === 'fade' && l.hair !== 'bald' && (l.extra.includes('cap') || l.extra.includes('santa')));
    for (const m of [M.shirt, M.sleeveL, M.sleeveR]) {
      m.u.a.value.set(l.a);
      m.u.b.value.set(l.b);
      m.u.k.value = PATTERN.indexOf(l.pattern);
    }
    M.trim.color.set(l.b);
    M.shorts.color.set(l.shorts);
    M.socks.color.set(l.socks);
    M.boots.color.set(l.boots);
    M.glove.color.set(l.glove || '#ffc928');
    for (const k of EXTRA) if (extra[k]) extra[k].visible = l.extra.includes(k);
    g.gloved = l.extra.includes('gloves');
    hand.forEach((h, i) => {
      h.visible = !g.gloved;
      mitt[i].visible = g.gloved;
    });
    const c = cv.getContext('2d'),
      lum = (h) => {
        const q = new T.Color(h);
        return q.r * 0.3 + q.g * 0.6 + q.b * 0.1;
      },
      busy = !['plain', 'fade'].includes(l.pattern),
      bright = busy ? (lum(l.a) + lum(l.b)) / 2 : lum(l.a),
      ink = !busy && Math.abs(lum(l.b) - lum(l.a)) > 0.22 ? l.b : bright > 0.36 ? '#16161c' : '#ffffff',
      edge = lum(ink) > 0.4 ? '#16161c' : '#ffffff';
    c.clearRect(0, 0, 256, 256);
    c.textAlign = 'center';
    c.lineJoin = 'round';
    c.fillStyle = ink;
    c.strokeStyle = edge;
    const put = (t, y, s, w) => {
      c.font = `400 ${s}px Anton, Impact, sans-serif`;
      c.lineWidth = w;
      if (busy) c.strokeText(t, 128, y, 236);
      c.fillText(t, 128, y, 236);
    };
    if (l.name) put(l.name.toUpperCase(), 58, 46, 9);
    put(String(l.number), l.name ? 226 : 206, l.name ? 176 : 196, 14);
    tex.needsUpdate = true;
    front.material.map.needsUpdate = true;
  };
  const A = V(),
    B = V(),
    E = V(),
    pole = V(),
    q = new T.Quaternion();
  g.at = {
    hand: [V(), V()],
    foot: [V(), V()],
    knee: [V(), V()],
    sh: [V(), V()],
    el: [V(), V()],
    hip: [V(), V()],
    toe: [V(), V()],
  };
  // p: { hands:[left,right], feet:[left,right], x, y, z, twist, bend, tilt, nod, look, roll, elbow, knee }
  g.pose = (p) => {
    const x = -(p.x || 0),
      y = p.y || 0,
      z = p.z || 0,
      tw = p.twist || 0,
      bend = p.bend || 0,
      tilt = p.tilt || 0;
    pelvis.position.set(x, 0.97 + y, z);
    pelvis.rotation.set(bend * 0.3, tw * 0.5, tilt * 0.5);
    chest.position.set(x, 1.04 + y, z);
    chest.rotation.set(0.04 + bend, tw, tilt);
    chest.updateMatrix();
    head.position.set(0, 0.635, 0.03).applyMatrix4(chest.matrix);
    head.rotation.set((p.nod || 0) + bend * 0.3, tw * 0.4 + (p.look || 0), tilt * 0.5 + (p.roll || 0));
    for (const i of [0, 1]) {
      const s = i ? 1 : -1,
        J = g.at;
      A.set(-s * 0.186, 0.395, 0).applyMatrix4(chest.matrix);
      const h = p.hands[i];
      B.set(-h.x, h.y, h.z);
      pole.set(-s * 0.7, -0.7 + (p.elbow || 0), -0.55);
      ik(A, B, 0.285, 0.27, pole, E);
      arm[i][0].set(A, E);
      arm[i][1].set(E, B);
      arm[i][2].set(A, E, 0, 0.62);
      if (!i) extra.captain.set(A, E, 0.4, 0.6);
      d_.subVectors(B, E).normalize();
      q.setFromUnitVectors(UP, d_);
      for (const m of [hand[i], mitt[i]]) {
        m.position.copy(B);
        m.quaternion.copy(q);
      }
      J.sh[i].copy(A);
      J.el[i].copy(E);
      J.hand[i].copy(B).addScaledVector(d_, 0.06);
      const f = p.feet[i];
      A.set(-s * 0.09, -0.03, 0)
        .applyEuler(pelvis.rotation)
        .add(pelvis.position);
      B.set(-f.x, f.y, f.z);
      pole.set(-s * (0.12 + (p.knee || 0)), 0.15, 1);
      ik(A, B, 0.46, 0.45, pole, E);
      leg[i][0].set(A, E);
      leg[i][1].set(E, B);
      leg[i][2].set(A, E, -0.02, 0.62);
      leg[i][3].set(E, B, 0.16, 1);
      J.hip[i].copy(A);
      J.knee[i].copy(E);
      J.foot[i].copy(B);
      boot[i].position.set(B.x, B.y - 0.075, B.z);
      const up = Math.max(0, B.y - 0.13),
        fw = B.z - z;
      boot[i].rotation.set(p.toe?.[i] ?? (up > 0.04 ? (fw < -0.12 ? 1.1 : 0.55 - up * 0.9) : 0), -s * 0.16 + tw * 0.3, 0);
      J.toe[i].set(0, 0.02, 0.17).applyEuler(boot[i].rotation).add(boot[i].position);
    }
  };
  g.dress(FIRST);
  return g;
}
export const stand = () => ({
  hands: [V(-0.3, 0.98, 0.12), V(0.3, 0.98, 0.12)],
  feet: [V(-0.12, 0.11, 0.02), V(0.12, 0.11, -0.02)],
});
