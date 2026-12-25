// {{name}}: a heavy bag that knows its boxing. Every punch is told apart, and combos are read as sequences.
import { stage, T } from './kit/stage.js';
import { merge, box, cyl } from './kit/shapes.js';
import makeSparks from './kit/sparks.js';
import { sound } from './kit/sound.js';
import { ui, clamp, mix, ease } from './kit/ui.js';
import { combos } from './kit/combo.js';
//@camera {
import { reader } from './kit/punch.js';
//@camera }

const ROUND = 60;
// gym numbers, for someone who leads with the left: 1 jab, 2 cross, 3 left hook, 4 right hook, 5 and 6 uppercuts, b to the body
const CODE = [
  { straight: '1', hook: '3', upper: '5', body: '1b', bodyhook: '3b', over: 'O' },
  { straight: '2', hook: '4', upper: '6', body: '2b', bodyhook: '4b', over: 'O' },
];
const COMBOS = [
  ['1', '2'],
  ['1', '1', '2'],
  ['1', '2', '3'],
  ['1', '2', '3', '2'],
  ['1', '2', '5', '2'],
  ['1', '2b', '3'],
  ['3', '4', '3'],
  ['5', '6', '3'],
  ['1', '2', '3', '4', '5', '6'],
].map((seq) => ({ seq }));
const POINTS = { straight: 10, body: 12, hook: 15, bodyhook: 15, upper: 16, over: 18 };
const text = {
  en: {
    name: '{{name}}',
    how: 'Punch the bag. 1 jab, 2 cross, 3 and 4 hooks, 5 and 6 uppercuts.',
    ready: 'Both fists up to start!',
    won: (n) => `${n} points`,
    bye: (a, b) => `${a} punches, ${b} combos.`,
  },
  es: {
    name: '{{name}}',
    how: 'Dale al costal. 1 jab, 2 recto, 3 y 4 ganchos, 5 y 6 uppers.',
    ready: '¡Los dos puños arriba para empezar!',
    won: (n) => `${n} puntos`,
    bye: (a, b) => `${a} golpes, ${b} combos.`,
  },
};

const st = stage(document.getElementById('view'), { sky: '#26140f', ground: '#5a3320' }),
  { S, eye } = st,
  sparks = makeSparks(S);
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
const floor = new T.Mesh(new T.CircleGeometry(9, 48), new T.MeshStandardMaterial({ color: '#6d3d25', roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2;
S.add(floor);
const bag = new T.Group();
bag.position.y = 3.3;
bag.add(
  new T.Mesh(
    merge([
      [new T.CapsuleGeometry(0.36, 0.95, 8, 28), '#c9302c', [0, -1.75, 0]],
      [cyl(0.372, 0.372, 0.09, 28), '#f3e3c3', [0, -1.4, 0]],
      [cyl(0.372, 0.372, 0.09, 28), '#f3e3c3', [0, -2.1, 0]],
      [box(0.04, 0.95, 0.04), '#c8ccd6', [0, -0.5, 0]],
    ]),
    paint,
  ),
);
S.add(bag);
const glove = (s) => {
    const m = new T.Mesh(
      merge([
        [new T.SphereGeometry(0.15, 20, 14), '#2f6bdc', [0, 0, 0], [0, 0, 0], [1, 0.95, 1.2]],
        [new T.CapsuleGeometry(0.05, 0.08, 4, 10), '#2f6bdc', [-s * 0.13, 0.02, -0.02], [1, 0, 0]],
        [cyl(0.1, 0.11, 0.16, 18), '#ffffff', [0, 0, 0.2], [Math.PI / 2, 0, 0]],
      ]),
      paint,
    );
    m.userData = { t: 9, kind: '', s };
    S.add(m);
    return m;
  },
  gloves = [glove(-1), glove(1)];
const swing = { x: 0, z: 0, vx: 0, vz: 0 };
let time = 0,
  score = 0,
  thrown = 0,
  made = 0,
  serial = 0;
const judge = combos(COMBOS, (c) => {
  made++;
  score += c.seq.length * 25;
  app.call(c.seq.join(' '));
  sound.fanfare();
  sparkle(60);
});
const sparkle = (n) => {
  for (let i = 0; i < n; i++)
    sparks.add(
      (Math.random() - 0.5) * 0.4,
      1.6 + Math.random() * 0.4,
      0.4,
      (Math.random() - 0.5) * 4,
      Math.random() * 3,
      Math.random() * 3,
      '#ffd23f',
      0.12,
      0.5,
      6,
    );
};

function hit(hand, kind, id = null) {
  const g = gloves[hand];
  g.userData.t = 0;
  g.userData.kind = kind;
  thrown++;
  score += POINTS[kind];
  sound.hit(kind === 'straight' ? 0.4 : 0.8);
  sparkle(8);
  const side = /hook/.test(kind);
  swing.vz -= side ? 0.5 : 1.5;
  swing.vx += side ? (hand ? -1.5 : 1.5) : (Math.random() - 0.5) * 0.4;
  judge.add(CODE[hand][kind], { id });
}
//@camera {
// The camera calls a punch the moment it leaves, and a tenth of a second later says for sure which one it was
const eyes = reader(
  (p) => app.place === 'play' && hit(p.hand, p.kind, p.id),
  (p) =>
    judge.settle(
      p.id,
      CODE[p.hand][p.kind],
      Object.fromEntries(Object.entries(p.odds).map(([k, v]) => [CODE[p.hand][k], v])),
      p.sure,
    ),
);
//@camera }

const app = ui({
  text,
  bodies: 1,
  //@camera {
  pose: () => import('./kit/pose.js'),
  body: ({ raw, people, asp, t }) => raw[0] && eyes.see(raw[0], people[0], asp, t),
  //@camera }
  start() {
    time = score = thrown = made = 0;
    judge.clear();
    sound.mood('fight');
    eyes.reset(); /*@camera*/
  },
  stop() {
    sound.mood('calm');
  },
  step(dt) {
    time += dt;
    judge.step(dt);
    app.hud(score, Math.max(0, Math.ceil(ROUND - time)));
    if (time > ROUND - 15) sound.mood('hot');
    if (time > ROUND) {
      sound.whistle();
      sound.mood('calm');
      app.finish(app.words.won(score), app.words.bye(thrown, made));
    }
  },
});
// keys 1 to 6, or a finger: left or right half, high, middle or low
addEventListener('keydown', (e) => {
  const n = '123456'.indexOf(e.key);
  if (n >= 0 && app.place === 'play' && !e.repeat) hit(n % 2, ['straight', 'hook', 'upper'][n >> 1]);
});
st.R.domElement.addEventListener('pointerdown', (e) => {
  if (app.place === 'play' && app.byTouch)
    hit(
      e.clientX > innerWidth / 2 ? 1 : 0,
      e.clientY < innerHeight * 0.38 ? 'hook' : e.clientY < innerHeight * 0.68 ? 'straight' : 'upper',
    );
});

const REACH = {
    straight: [0, 1.75, 0.35],
    body: [0, 1.25, 0.35],
    over: [0, 1.95, 0.3],
    hook: [0.36, 1.75, 0.05],
    bodyhook: [0.36, 1.25, 0.05],
    upper: [0, 1.5, 0.32],
  },
  at = new T.Vector3();
st.run(
  (dt) => {
    app.step(dt);
    swing.vx += (-swing.x * 16 - swing.vx * 1.6) * dt;
    swing.vz += (-swing.z * 16 - swing.vz * 1.6) * dt;
    swing.x = clamp(swing.x + swing.vx * dt, -0.6, 0.6);
    swing.z = clamp(swing.z + swing.vz * dt, -0.6, 0.6);
    bag.rotation.set(-swing.z, 0, swing.x);
    gloves.forEach((g) => {
      const u = g.userData,
        s = u.s;
      u.t += dt;
      const k = u.t < 0.07 ? u.t / 0.07 : Math.max(0, 1 - (u.t - 0.07) / 0.22),
        r = REACH[u.kind] || REACH.straight;
      at.set(mix(s * 0.3, s * r[0] || s * 0.05, k), mix(1.5, r[1], k), mix(1.15, r[2], k));
      g.position.lerp(at, ease(40, dt));
      g.rotation.y = /hook/.test(u.kind) ? s * k * 1.3 : 0;
    });
    sparks.step(dt, 0);
    sparks.m.uniforms.h.value = st.pixels();
    eye.position.set(0, 1.85, 2.9);
    eye.lookAt(0, 1.55, 0);
    st.frame(1.7, 2.9, 40, 70);
  },
  {
    app,
    hit,
    eyes: typeof eyes === 'undefined' ? null : eyes,
    get score() {
      return score;
    },
    get made() {
      return made;
    },
  },
);
