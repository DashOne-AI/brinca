// {{name}}: kick for real. The side comes from where the foot swings, the height from how high it ends.
import { stage, T } from './kit/stage.js';
import { merge, box, cyl } from './kit/shapes.js';
import makeSparks from './kit/sparks.js';
import { sound } from './kit/sound.js';
import { ui, clamp } from './kit/ui.js';
//@camera {
import { reader, aimOf } from './kit/kick.js';
//@camera }

const BALLS = 10,
  WALL = -9;
const text = {
  en: {
    name: '{{name}}',
    how: 'Kick the ball at the targets.',
    ready: 'Raise both arms to start!',
    step: 'Step back until your feet show. Clear some space to kick.',
    won: (n) => `${n} points`,
    bye: 'Raise your arms to go again.',
    near: 'Close!',
  },
  es: {
    name: '{{name}}',
    how: 'Patea el balón a los blancos.',
    ready: '¡Brazos arriba para empezar!',
    step: 'Aléjate hasta que se vean tus pies. Haz espacio para patear.',
    won: (n) => `${n} puntos`,
    bye: 'Sube los brazos para otra vez.',
    near: '¡Cerca!',
  },
};
const st = stage(document.getElementById('view'), { sky: '#123b2e', ground: '#2c7a4b' }),
  { S, eye } = st,
  sparks = makeSparks(S);
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
const grass = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({ color: '#2f9a4a', roughness: 1 }));
grass.rotation.x = -Math.PI / 2;
S.add(grass);
S.add(
  new T.Mesh(
    merge([
      [box(8, 3.4, 0.3), '#f4efe2', [0, 1.7, WALL - 0.3]],
      [box(8.4, 0.25, 0.5), '#ff5a5f', [0, 3.5, WALL - 0.3]],
      ...[-1, 1].map((s) => [box(0.25, 3.5, 0.5), '#ff5a5f', [s * 4.1, 1.75, WALL - 0.3]]),
    ]),
    paint,
  ),
);
const disc = merge(
  [
    ['#ff5a5f', 0.62],
    ['#ffffff', 0.43],
    ['#ffd23f', 0.23],
  ].map(([c, r], i) => [cyl(r, r, 0.05 + i * 0.03, 32), c, [0, 0, 0], [Math.PI / 2, 0, 0]]),
);
const target = new T.Mesh(disc, paint),
  ball = new T.Mesh(
    merge([
      [
        new T.IcosahedronGeometry(0.13, 5),
        (x, y, z) => (Math.sin(x * 40) * Math.sin(y * 40) * Math.sin(z * 40 + 1) > 0.25 ? '#1c2030' : '#ffffff'),
      ],
    ]),
    paint,
  );
S.add(target, ball);
let left = 0,
  score = 0,
  shot = null,
  wait = 0;

const app = ui({
  text,
  bodies: 1,
  //@camera {
  pose: () => import('./kit/pose.js'),
  ready: ({ raw, people, asp, t, dt }) => {
    if (!raw[0]) return false;
    const s = eyes.see(raw[0], people[0], asp, t);
    held = s.feet && s.up ? held + dt : 0;
    return held > 0.6;
  },
  body: ({ raw, people, asp, t }) => raw[0] && eyes.see(raw[0], people[0], asp, t),
  //@camera }
  start() {
    left = BALLS;
    score = 0;
    sound.mood('fight');
    place();
    held = 0;
    eyes.center(); /*@camera*/
  },
  stop() {
    sound.mood('calm');
  },
  step(dt) {
    app.hud(score, '●'.repeat(left));
    if (shot) {
      const k = (shot.t += dt) / shot.fly,
        e = Math.min(1, k);
      ball.position.set(shot.x * e, 0.13 + (shot.y - 0.13) * e + Math.sin(e * Math.PI) * 0.6, WALL * e);
      ball.rotation.x -= dt * 14;
      if (k >= 1 && !shot.done) {
        shot.done = true;
        const d = Math.hypot(shot.x - target.position.x, shot.y - target.position.y),
          n = d < 0.36 ? 50 : d < 0.6 ? 30 : d < 0.82 ? 10 : 0;
        score += n;
        if (n) {
          app.call('+' + n);
          sound.good(n / 10);
          sound.cheer(n / 50);
          for (let i = 0; i < n * 2; i++)
            sparks.add(
              shot.x,
              shot.y,
              WALL + 0.3,
              (Math.random() - 0.5) * 7,
              Math.random() * 6,
              Math.random() * 5,
              ['#ffd23f', '#ff5a5f', '#ffffff'][i % 3],
              0.2,
              0.8,
              8,
            );
        } else {
          sound.hit(0.3);
          if (d < 1.4) app.call(app.words.near);
        }
        wait = 1;
      }
    }
    if (shot?.done && (wait -= dt) < 0) {
      left--;
      if (left) place();
      else {
        shot = null;
        sound.whistle();
        sound.mood('calm');
        app.finish(app.words.won(score), app.byTouch ? '' : app.words.bye);
      }
    }
  },
});
function place() {
  shot = null;
  ball.position.set(0, 0.13, 0);
  target.position.set((Math.random() - 0.5) * 6, 0.75 + Math.random() * 1.9, WALL);
}
function kick(a) {
  if (app.place !== 'play' || shot) return;
  shot = { ...a, t: 0, fly: 0.95 - a.power * 0.4 };
  sound.hit(a.power);
}
//@camera {
let held = 0;
const eyes = reader((what, d) => {
  if (what === 'kick') kick(aimOf(d));
});
//@camera }

// a swipe from the ball toward the wall
let from = null;
const view = st.R.domElement,
  ray = new T.Raycaster(),
  wall = new T.Plane(new T.Vector3(0, 0, 1), -WALL),
  p = new T.Vector3();
view.addEventListener('pointerdown', (e) => {
  from = { y: e.clientY, t: performance.now() };
});
view.addEventListener('pointerup', (e) => {
  if (!from || !app.byTouch || from.y - e.clientY < 20) return;
  ray.setFromCamera(new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), eye);
  if (ray.ray.intersectPlane(wall, p))
    kick({ x: clamp(p.x, -3.9, 3.9), y: clamp(p.y, 0.15, 3.2), power: clamp(180 / (performance.now() - from.t)) });
  from = null;
});
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && app.byTouch)
    kick({
      x: target.position.x + (Math.random() - 0.5) * 1.6,
      y: clamp(target.position.y + (Math.random() - 0.5) * 1.2, 0.2, 3.2),
      power: 0.6,
    });
});

st.run(
  (dt) => {
    app.step(dt);
    target.rotation.z += dt * 0.3;
    sparks.step(dt, 0);
    sparks.m.uniforms.h.value = st.pixels();
    eye.position.set(0, 1.9, 5.4);
    eye.lookAt(0, 0.9, WALL);
    st.frame(9.4, 14.4, 36, 75);
  },
  {
    app,
    kick,
    target,
    eyes: typeof eyes === 'undefined' ? null : eyes,
    get score() {
      return score;
    },
  },
);
place();
