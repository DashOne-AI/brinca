// A made-up person who does what you ask, so a camera game can be tried without a camera, and a move can be measured
// a hundred times. Stands where the camera would see a player. Angles and sides are the person's own: hand 0 and leg 0 are the left.
import * as T from '../lib/three.module.min.js';
import { footballer, stand } from './people.js';
import { boxer, path, guardAt, HAIR } from '../kit/boxer.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  mix = (a, b, k) => a + (b - a) * k,
  sm = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
const LOOKS = [
  { skin: 2 },
  { skin: 4, a: '#ffffff', pattern: 'plain', shorts: '#16161c' },
  { skin: 0, a: '#2563eb', shorts: '#1b2559' },
];

// acts: [{ do, at, len, ... }]. do is one of:
//   up                        both arms up for len
//   lean { v }                lean and step to the side, -1 to 1
//   point { x, y, hand }      hand to a spot: x metres outward from the middle, y metres from the ground
//   punch { kind, hand }      straight, body, over, hook, bodyhook, upper
//   kick { leg, x, y }        x metres to the person's right of straight ahead, y how high the foot ends
//   knee { leg }, squat, step { x }
export function actor({
  people = 1,
  boxing = false,
  distance = people > 1 ? 3.6 : boxing ? 2.3 : 3.3,
  height = 1.1,
  look = 0,
  canvas = document.createElement('canvas'),
} = {}) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }),
    S = new T.Scene(),
    eye = new T.PerspectiveCamera(48, 4 / 3, 0.1, 50);
  R.setSize(640, 480, false);
  S.background = new T.Color(['#c9c4b8', '#d9dee2', '#6b7280'][look % 3]);
  S.add(new T.HemisphereLight('#ffffff', '#99887a', 2.2));
  const sun = new T.DirectionalLight('#ffffff', 1.8);
  sun.position.set(2, 4, 5);
  S.add(sun);
  const floor = new T.Mesh(new T.PlaneGeometry(20, 20), new T.MeshLambertMaterial({ color: '#8d7f6d' }));
  floor.rotation.x = -Math.PI / 2;
  S.add(floor);
  const cast = Array.from({ length: people }, (_, i) => {
    const skin = ['#c98d66', '#5b3624', '#f0c6a0'][look % 3];
    const o = boxing
      ? boxer({
          skin,
          shade: skin,
          trunks: '#39465e',
          belt: '#39465e',
          boots: '#333333',
          hair: '#2b1c16',
          hairdo: HAIR.short('#2b1c16'),
          top: ['#7b8f5a', '#e9e9ea', '#31508a'][look % 3],
          gloves: '#c33333',
          hands: true,
          build: 1,
        })
      : footballer(LOOKS[(look + i) % 3]);
    o.position.x = (i - (people - 1) / 2) * 1.15;
    S.add(o);
    return { o, acts: [], x: o.position.x };
  });
  eye.position.set(0, height, distance);
  eye.lookAt(0, boxing ? 1.2 : 0.95, 0);
  const v = new T.Vector3();
  function pose(p, t) {
    const q = stand(),
      g = {
        x: Math.sin(t * 0.9) * 0.03,
        y: 0,
        bend: 0.02,
        tilt: 0,
        twist: boxing ? 0.2 : 0,
        duck: 0.03 + Math.sin(t * 3) * 0.012,
        elbows: [0, 0],
      };
    if (boxing)
      for (const i of [0, 1]) {
        guardAt(i ? 1 : -1, q.hands[i]);
        q.hands[i].y += Math.sin(t * 3 + i) * 0.012;
      }
    else for (const h of q.hands) h.y += Math.sin(t * 3) * 0.02;
    for (const a of p.acts) {
      const e = t - a.at,
        L = a.len ?? 0.4,
        back = a.do === 'kick' ? 0.4 : 0;
      if (e < -back || e > L * 2.2 + 0.6) continue;
      const hold = sm(e / 0.3) * (1 - sm((e - L) / 0.35));
      if (a.do === 'up') for (const i of [0, 1]) q.hands[i].lerp(v.set(i ? 0.4 : -0.4, 1.85, 0.1), hold);
      if (a.do === 'lean') {
        g.x += a.v * 0.3 * hold;
        g.tilt += a.v * 0.35 * hold;
      }
      if (a.do === 'step') g.x += a.x * hold;
      if (a.do === 'squat') {
        g.y -= 0.22 * hold;
        g.duck += 0.3 * hold;
      }
      if (a.do === 'point') {
        const s = a.hand ?? 1;
        q.hands[s].lerp(v.set(a.x, a.y, 0.32), hold);
      }
      if (a.do === 'punch') {
        const o = clamp(e / L),
          b = e > L * 1.1 ? 1 - clamp((e - L * 1.1) / (L * 1.1)) : 1,
          k = o < 1 ? o ** 1.25 : sm(b),
          s = a.hand ? 1 : -1;
        if (k <= 0) continue;
        path(a.kind, s, k, v);
        q.hands[a.hand].copy(v);
        g.elbows[a.hand] = /hook/.test(a.kind) ? Math.min(1, k * 2) * 0.85 : a.kind === 'over' ? k * 0.6 : 0;
        g.twist += s * 0.45 * k;
        if (/hook|upper|over/.test(a.kind)) g.tilt -= s * 0.12 * k;
        if (/body/.test(a.kind)) g.duck += 0.08 * k;
      }
      if (a.do === 'kick') {
        const s = a.leg ? 1 : -1,
          f = q.feet[a.leg],
          swing = sm((e + 0.4) / 0.4),
          go = sm(e / L),
          rest = sm((e - L - 0.05) / 0.45),
          u = (from, b, to) => mix(mix(mix(from, b, swing), to, go), from, rest);
        f.set(u(f.x, s * 0.13, s * 0.09 + a.x), u(f.y, 0.36, a.y) - Math.sin(go * Math.PI) * 0.12, u(f.z, -0.42, 0.62));
        g.bend = -0.12 * go * (1 - rest);
      }
      if (a.do === 'knee') {
        const k = Math.sin(Math.PI * clamp(e / (L * 1.6)));
        q.feet[a.leg].set((a.leg ? 1 : -1) * 0.13, mix(0.11, 0.62, k), 0.22 * k);
      }
    }
    for (const f of q.feet) f.x += g.x * 0.6;
    if (!boxing) for (const h of q.hands) h.x += g.x * 0.9;
    p.o.pose({ ...q, ...g, back: 0 });
  }
  const me = {
    canvas,
    cast,
    act: (acts, i = 0) => {
      cast[i].acts = acts;
    },
    draw: (t) => {
      for (const p of cast) pose(p, t);
      R.render(S, eye);
    },
  };
  return me;
}

// Puts the actor where the page expects its camera
export function pretend(options) {
  const a = actor(options),
    start = performance.now();
  a.now = () => (performance.now() - start) / 1000;
  setInterval(() => a.draw(a.now()), 70);
  const stream = a.canvas.captureStream(15);
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { enumerateDevices: async () => [], getUserMedia: async () => stream.clone() },
  });
  return a;
}
