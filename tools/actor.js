// A made-up person who does what you ask, so a camera game can be tried without a camera, and a move can be measured
// a hundred times. Stands where the camera would see a player. Hand 0 and leg 0 are the person's left; x is to the person's left.
import * as T from '../lib/three.module.min.js';
import { person } from '../kit/person.js';
import { surface } from '../kit/surface.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  sm = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
const LOOKS = [
  {},
  { coat: '#e9e4da', coat2: '#31508a', legs: '#7a6a55', skin: '#7d4d33', hat: '#31508a', gloves: '#7d4d33' },
  { coat: '#8d3b4a', legs: '#39465e', skin: '#f3cba8', hat: '#e8b04b', gloves: '#f3cba8' },
];

// acts: [{ do, at, len, ... }]. len: how long it is held. do is one of:
//   up, wide, clap, squat, jump      whole-body moves
//   lean { v }, step { x }           -1 to 1 and metres; to the person's right is positive, as in a mirror
//   reach { hand, to: [x, y, z] }    one hand out to a spot, from the middle of the chest, and back
//   path { hand, along: (k) => [x, y, z] }     the hand goes along a path of your own, k from 0 to 1, fast, and back
//   circle { hand }, wave { hand }   a big circle in front; side to side above the head
//   knee { leg }, kick { leg }       up in front; out in front
export function actor({
  people = 1,
  distance = people > 1 ? 3.9 : 3.3,
  height = 1.1,
  look = 0,
  guard = false, // hands up in front of the chin, as in boxing
  canvas = document.createElement('canvas'),
} = {}) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }),
    S = new T.Scene(),
    eye = new T.PerspectiveCamera(48, 4 / 3, 0.1, 50),
    skin = surface();
  R.setSize(640, 480, false);
  S.background = new T.Color(['#c9c4b8', '#aab4bd', '#6b7280'][look % 3]);
  S.add(new T.HemisphereLight('#ffffff', '#99887a', 2.4));
  const sun = new T.DirectionalLight('#ffffff', 2.2);
  sun.position.set(2, 4, 5);
  S.add(sun);
  const floor = new T.Mesh(new T.PlaneGeometry(20, 20), new T.MeshLambertMaterial({ color: '#8d7f6d' }));
  floor.rotation.x = -Math.PI / 2;
  S.add(floor);
  const cast = Array.from({ length: people }, (_, i) => {
    const o = person(LOOKS[(look + i) % 3], { material: skin });
    o.position.x = (i - (people - 1) / 2) * 1.25;
    S.add(o);
    return { o, acts: [], t: 0, guard };
  });
  eye.position.set(0, height, distance);
  eye.lookAt(0, 0.95, 0);
  function pose(p, t) {
    const g = {
      x: Math.sin(t * 0.9) * 0.02,
      y: 0,
      duck: 0.03 + Math.sin(t * 2.6) * 0.008,
      tilt: 0,
      bend: 0.03,
      hands: p.guard ? [[0.13, 0.16 + Math.sin(t * 3) * 0.01, 0.27], [-0.13, 0.16, 0.25]] : [[0.32, -0.33 + Math.sin(t * 2.6) * 0.012, 0.1], [-0.32, -0.33 + Math.sin(t * 2.6) * 0.012, 0.1]],
      feet: [[0.12, 0, 0], [-0.12, 0, 0]],
    }; // prettier-ignore
    const to = (i, x, y, z, k) => {
      const h = g.hands[i];
      h[0] += (x - h[0]) * k;
      h[1] += (y - h[1]) * k;
      h[2] += (z - h[2]) * k;
    };
    let step = 0;
    for (const a of p.acts) {
      const e = t - a.at,
        L = a.len ?? 0.3,
        s = a.hand ?? a.leg ?? 0,
        m = s ? -1 : 1;
      if (e < -0.4 || e > L + 1) continue;
      const hold = sm(e / 0.24) * (1 - sm((e - 0.24 - L) / 0.28)),
        way = clamp(e / (0.3 + L)); // for moves that travel
      if (a.do === 'up') for (const i of [0, 1]) to(i, i ? -0.3 : 0.3, 0.68, 0.08, hold);
      if (a.do === 'wide') for (const i of [0, 1]) to(i, i ? -0.68 : 0.68, 0.17, 0.05, hold);
      if (a.do === 'clap') for (const i of [0, 1]) to(i, i ? -0.045 : 0.045, 0.02, 0.36, hold);
      if (a.do === 'lean') {
        g.x -= a.v * 0.12 * hold;
        g.tilt -= a.v * 0.5 * hold;
      }
      if (a.do === 'step') step -= a.x * hold;
      if (a.do === 'squat') {
        g.duck += 0.34 * hold;
        g.bend += 0.35 * hold;
      }
      if (a.do === 'jump') {
        g.duck += 0.13 * Math.sin(Math.PI * clamp((e + 0.3) / 0.36));
        g.y += 0.32 * Math.sin(Math.PI * clamp((e - 0.02) / 0.46));
      }
      if (a.do === 'reach') to(s, ...a.to, Math.sin(Math.PI * clamp(e / (0.32 + L))) ** 0.8);
      if (a.do === 'path') {
        const k = e < L ? clamp(e / L) ** 1.25 : 1 - sm((e - L * 1.15) / (L * 1.4));
        if (k > 0) {
          to(s, ...a.along(k), clamp(k * 4));
          g.twist = (g.twist || 0) + m * -0.4 * k;
        }
      }
      if (a.do === 'circle') {
        const u = way * Math.PI * 2;
        to(s, m * (0.3 + 0.32 * Math.sin(u)), 0.12 - 0.42 * Math.cos(u), 0.3, sm(e / 0.12) * (1 - sm((e - 0.3 - L) / 0.2)));
      }
      if (a.do === 'wave') to(s, m * 0.36 + Math.sin(e * 13) * 0.17, 0.6, 0.12, hold);
      if (a.do === 'knee' || a.do === 'kick') {
        const k = Math.sin(Math.PI * clamp(e / (0.34 + L)));
        g.feet[s][1] += (a.do === 'knee' ? 0.42 : 0.5) * k;
        g.feet[s][2] += (a.do === 'knee' ? 0.16 : 0.72) * k;
        g.x -= m * 0.04 * k;
        if (a.do === 'kick') g.bend -= 0.12 * k;
      }
    }
    g.x += step;
    for (const f of g.feet) f[0] += step;
    p.o.pose(g, clamp(t - p.t, 0.001, 0.1), { quick: 9 });
    p.t = t;
  }
  return {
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
