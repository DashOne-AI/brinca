// {{name}}: lean to steer, arms up to jump. One to three players, each with a lane of their own.
import { stage, T } from './kit/stage.js';
import { merge, box, ball, cyl } from './kit/shapes.js';
import makeSparks from './kit/sparks.js';
import { sound } from './kit/sound.js';
import { ui, clamp, mix, ease } from './kit/ui.js';
//@camera {
import { steer } from './kit/track.js';
import { assign, spot, reach } from './kit/seats.js';
//@camera }

const ROUND = 45,
  SPEED = 26,
  LANE = 7;
const text = {
  en: {
    name: '{{name}}',
    how: 'Lean to fly. Raise your arms to jump for the high stars.',
    won: (n) => `${n} stars!`,
    bye: 'Raise your arms to fly again.',
  },
  es: {
    name: '{{name}}',
    how: 'Inclínate para volar. Sube los brazos y salta por las estrellas altas.',
    won: (n) => `¡${n} estrellas!`,
    bye: 'Sube los brazos para volar otra vez.',
  },
};

// ---- things on the stage
const st = stage(document.getElementById('view'), { sky: '#1b2559', fog: 90 }),
  { S, eye } = st,
  sparks = makeSparks(S);
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
const ground = new T.Mesh(new T.PlaneGeometry(200, 260), new T.MeshStandardMaterial({ color: '#3d4f9e', roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -3, -90);
S.add(ground);
const posts = Array.from({ length: 24 }, (_, i) => {
  const m = new T.Mesh(cyl(0.25, 0.4, 5), new T.MeshStandardMaterial({ color: i % 4 < 2 ? '#ffd23f' : '#ff5a5f' }));
  m.position.set(i % 2 ? 15 : -15, -0.6, -i * 6);
  S.add(m);
  return m;
});
const board = (c) => {
  const g = new T.Mesh(
    merge([
      [box(1.6, 0.18, 3.2), c],
      [ball(0.55), '#ffd9b8', [0, 2.1, 0]],
      [new T.CapsuleGeometry(0.5, 0.8, 5, 14), c, [0, 1, 0]],
      [ball(0.2), '#ffffff', [0, 0, -1.6]],
    ]),
    paint,
  );
  g.visible = false;
  S.add(g);
  return g;
};
const star = merge([
  [new T.OctahedronGeometry(0.8), '#ffd23f'],
  [new T.OctahedronGeometry(0.8), '#ffe88a', [0, 0, 0], [0.8, 0, 0.8]],
]);
const seats = ['#ff5a5f', '#2fcf8f', '#4fa8ff'].map((c, i) => ({
  i,
  o: board(c),
  x: 0,
  y: 0,
  vx: 0,
  turn: 0,
  up: false,
  home: null,
  who: null,
  lost: 0,
  next: 0,
}));
const stars = [],
  keys = {},
  touch = {};
let time = 0,
  got = 0,
  clock = 0;

const middle = (p) => (p.i - (app.count - 1) / 2) * LANE * 1.15,
  half = () => (app.count === 1 ? 6 : 2.7);
const playing = () => seats.slice(0, app.count);

const app = ui({
  text,
  players: {{players}},
  //@camera {
  pose: () => import('./kit/pose.js'),
  //@camera }
  start() {
    time = got = 0;
    sound.mood('fight');
    for (const s of stars) S.remove(s);
    stars.length = 0;
    for (const p of seats)
      Object.assign(p, {
        x: middle(p),
        y: 0,
        turn: 0,
        up: false,
        who: null,
        home: null,
        lost: 0,
        next: 1 + p.i * 0.4,
        on: p.i < app.count,
      });
  },
  stop() {
    sound.mood('calm');
  },
  //@camera {
  body({ people, dt }) {
    const bodies = assign(people, playing());
    playing().forEach((p, i) => {
      const b = bodies[i];
      p.lost = b ? 0 : p.lost + dt;
      if (!b) {
        if (p.lost > 0.7) p.turn = 0;
        return;
      }
      p.home ??= b.x;
      p.turn = steer(b, app.count === 1 ? spot(0, 1) : p.home, reach(app.count));
      p.up = b.up;
    });
  },
  //@camera }
  step(dt) {
    time += dt;
    if (app.byTouch) hands();
    for (const p of playing()) {
      p.vx = mix(p.vx, p.turn * 13, ease(6, dt));
      p.x = clamp(p.x + p.vx * dt, middle(p) - half(), middle(p) + half());
      p.y = mix(p.y, p.up ? 3.2 : 0, ease(7, dt));
      if ((p.next -= dt) < 0 && time < ROUND - 3) {
        p.next = 0.9 + Math.random() * 0.5;
        const s = new T.Mesh(star, paint);
        s.position.set(middle(p) + (Math.random() - 0.5) * 2 * half(), Math.random() < 0.25 ? 4.6 : 1.2, -85);
        s.p = p;
        S.add(s);
        stars.push(s);
      }
    }
    for (const s of stars.slice()) {
      s.position.z += SPEED * dt;
      s.rotation.y += dt * 3;
      const p = s.p,
        near = Math.abs(s.position.z) < 1.6 && Math.abs(s.position.x - p.x) < 1.9 && Math.abs(s.position.y - 1.2 - p.y) < 2.2;
      if (near) {
        got++;
        sound.good(got);
        for (let i = 0; i < 24; i++)
          sparks.add(
            s.position.x,
            s.position.y,
            0,
            (Math.random() - 0.5) * 9,
            Math.random() * 7,
            (Math.random() - 0.5) * 9,
            '#ffd23f',
            0.5,
            0.7,
            9,
          );
        if (got % 10 === 0) app.call(got);
      }
      if (near || s.position.z > 12) {
        S.remove(s);
        stars.splice(stars.indexOf(s), 1);
      }
    }
    if (time > ROUND * 0.7) sound.mood('hot');
    app.hud(got, Math.max(0, Math.ceil(ROUND - time)));
    if (time > ROUND) {
      sound.fanfare();
      sound.mood('calm');
      app.finish(app.words.won(got), app.byTouch ? '' : app.words.bye);
    }
  },
});

// ---- fingers and keys. With several players the screen is shared out from left to right
function hands() {
  playing().forEach((p) => {
    const [l, r, u] = [
        ['ArrowLeft', 'ArrowRight', 'ArrowUp'],
        ['KeyA', 'KeyD', 'KeyW'],
        ['KeyJ', 'KeyL', 'KeyI'],
      ][p.i],
      f = Object.values(touch).find((q) => Math.min(app.count - 1, ((q.x / innerWidth) * app.count) | 0) === p.i);
    p.turn = f ? clamp(((f.x / innerWidth) * app.count - p.i - 0.5) * 3, -1, 1) : (keys[r] ? 1 : 0) - (keys[l] ? 1 : 0);
    p.up = f ? f.y < innerHeight * 0.45 : !!keys[u];
  });
}
const view = st.R.domElement;
for (const e of ['pointerdown', 'pointermove'])
  view.addEventListener(e, (q) => {
    if (e === 'pointerdown' || touch[q.pointerId]) touch[q.pointerId] = { x: q.clientX, y: q.clientY };
  });
for (const e of ['pointerup', 'pointercancel']) view.addEventListener(e, (q) => delete touch[q.pointerId]);
addEventListener('keydown', (e) => {
  keys[e.code] = true;
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

st.run(
  (dt) => {
    clock += dt;
    app.step(dt);
    for (const m of posts) if ((m.position.z += SPEED * dt * (app.place === 'play' ? 1 : 0.25)) > 14) m.position.z -= 144;
    for (const p of seats) {
      p.o.visible = app.place !== 'play' && app.place !== 'end' ? p.i === 0 : p.i < app.count;
      p.o.position.set(p.x, p.y + Math.sin(clock * 3 + p.i) * 0.12, 0);
      p.o.rotation.z = -p.vx * 0.045;
    }
    sparks.step(dt, 0);
    sparks.m.uniforms.h.value = st.pixels();
    const wide = app.count === 1 ? 16 : LANE * 1.15 * app.count + 3;
    eye.position.set(0, 6.5, 13 + app.count * 1.5);
    eye.lookAt(0, 0.8, -14);
    st.frame(wide, eye.position.z);
  },
  {
    app,
    seats,
    get got() {
      return got;
    },
  },
);
