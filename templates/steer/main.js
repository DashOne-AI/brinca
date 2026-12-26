// {{name}}: lean to steer, arms up to jump. One to three players, each with a lane of their own.
import { stage, T } from './kit/stage.js';
import { graphics } from './kit/graphics.js';
import { merge } from './kit/shapes.js';
import { surface } from './kit/surface.js';
import { person } from './kit/person.js';
import { land } from './kit/land.js';
import makeSparks from './kit/sparks.js';
import { sound } from './kit/sound.js';
import { ui, clamp, mix, ease } from './kit/ui.js';
//@camera {
import { steer } from './kit/track.js';
import { assign, spot, reach } from './kit/seats.js';
import { mimic } from './kit/person.js';
//@camera }

const ROUND = 45,
  SPEED = 21,
  LANE = 5;
const text = {
  en: {
    name: '{{name}}',
    how: 'Lean to steer. Raise your arms to jump for the high stars.',
    won: (n) => `${n} stars!`,
    bye: 'Raise your arms to go again.',
  },
};

// ---- things on the stage
const st = stage(document.getElementById('view')),
  { S, eye } = st,
  light = graphics(st, { time: '{{time}}', reach: 17 }),
  world = land(S, { kind: '{{land}}', wide: 11 }),
  sparks = makeSparks(S),
  dust = makeSparks(S, { soft: true }),
  paint = surface();
// a wooden board: it slides on snow, sand and grass
const plank = merge([
  [bent(0.46, 1.9), '#b5793f wood'],
  [bent(0.14, 1.88, 0.006), '#f3e9d6 wood'],
]);
function bent(w, l, up = 0) {
  const g = new T.BoxGeometry(w, 0.045, l, 4, 1, 14).deleteAttribute('uv'),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = Math.abs(p.getZ(i)) / (l / 2);
    p.setX(i, p.getX(i) * Math.sqrt(1 - Math.max(0, z - 0.62) * 1.7));
    p.setY(i, p.getY(i) + up + 0.17 * Math.max(0, z - 0.68) ** 1.5 * 5.5);
  }
  g.computeVertexNormals();
  return g;
}
const rider = (wear) => {
  const g = new T.Group(),
    o = person(wear),
    b = new T.Mesh(plank, paint);
  b.castShadow = true;
  b.position.y = 0.05;
  o.position.y = 0.07;
  o.rotation.y = Math.PI;
  g.add(b, o);
  g.who = o;
  g.visible = false;
  S.add(g);
  return g;
};
const star = merge([
  [new T.OctahedronGeometry(0.62), '#ffc21f'],
  [new T.OctahedronGeometry(0.62), '#ffe27a', [0, 0, 0], [0.8, 0, 0.8]],
]);
const gold = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#ff9d1a', emissiveIntensity: 0.55 });
const seats = [
  {},
  { coat: '#d9a441', legs: '#5a2d3c', skin: '#7d4d33' },
  { coat: '#7b3f8f', skin: '#f3cba8', hat: '#3f6fb0' },
].map((c, i) => ({
  i,
  o: rider(c),
  arms: null,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  was: false,
  roll: 0,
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
  half = () => (app.count === 1 ? 6 : 2.2);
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
  body({ people, asp, dt }) {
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
      p.arms = mimic(b, asp).hands; // the figure moves its arms like the player
    });
  },
  //@camera }
  step(dt) {
    time += dt;
    if (app.byTouch) hands();
    for (const p of playing()) {
      p.vx = mix(p.vx, p.turn * 13, ease(6, dt));
      p.x = clamp(p.x + p.vx * dt, middle(p) - half(), middle(p) + half());
      // a jump goes up and comes down, however long the arms stay up
      if (p.up && !p.was && p.y < 0.05) p.vy = 7.4;
      p.was = p.up;
      p.vy -= 17 * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      if (!p.y) p.vy = 0;
      if ((p.next -= dt) < 0 && time < ROUND - 3) {
        p.next = 0.9 + Math.random() * 0.5;
        const s = new T.Mesh(star, gold);
        s.castShadow = true;
        s.high = Math.random() < 0.25 ? 2.7 : 1;
        s.position.set(middle(p) + (Math.random() - 0.5) * 2 * half(), 0, -85);
        s.p = p;
        S.add(s);
        stars.push(s);
      }
    }
    for (const s of stars.slice()) {
      s.position.z += SPEED * dt;
      s.position.y = world.at(s.position.x, s.position.z) + s.high;
      s.rotation.y += dt * 3;
      const p = s.p,
        near = Math.abs(s.position.z) < 1.3 && Math.abs(s.position.x - p.x) < 1.5 && (s.high < 2 ? p.y < 1.1 : p.y > 0.5);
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
    const on = app.place === 'play' || app.place === 'end',
      go = SPEED * (app.place === 'play' ? 1 : 0.35);
    world.step(go * dt);
    let ground = 0;
    for (const p of seats) {
      const o = p.o;
      o.visible = on ? p.i < app.count : p.i === 0;
      if (!o.visible) continue;
      const y = world.at(p.x, 0),
        [front, side] = world.tilt(p.x, 0);
      p.roll = mix(p.roll, p.vx * 0.05, ease(7, dt));
      ground += y / (on ? app.count : 1);
      o.position.set(p.x, y + p.y, 0);
      o.rotation.set(-front * (p.y ? 0.3 : 1) + clamp(p.vy, -6, 6) * 0.03, -p.vx * 0.045, side - p.roll * 0.9);
      // the whole body answers: knees give, the weight goes into the turn, arms balance or copy the player's
      const air = p.y > 0.05,
        k = clamp(p.roll, -1, 1),
        [l, r] = p.arms || [];
      o.who.pose(
        {
          yaw: 1.05,
          twist: -0.55,
          look: 0.12 + k * 0.3,
          duck: air ? 0.24 : 0.17 + Math.abs(k) * 0.14 + Math.sin(clock * 5 + p.i) * 0.015,
          bend: 0.3,
          tilt: k * 0.55,
          hands: [l || [0.52, 0.02 + k * 0.25 + (air ? 0.3 : 0), 0.12], r || [-0.5, 0.05 - k * 0.25 + (air ? 0.3 : 0), 0.05]],
          feet: [[0.1, 0, -0.3], [-0.1, 0, 0.3]],
        },
        dt,
        { drag: [0, 0, go * 0.6] },
      ); // prettier-ignore
      // what the board throws up in a turn
      if (!air && go > 10 && Math.random() < 0.3 + Math.abs(k) * 2)
        for (let i = 0; i < 2; i++)
          dust.add(
            p.x - Math.sign(k || 1) * 0.2,
            y + 0.06,
            0.3 + Math.random() * 0.7,
            -k * 5 + (Math.random() - 0.5) * 2,
            0.8 + Math.random() * 2.6 * (0.3 + Math.abs(k)),
            2,
            world.dust,
            0.42,
            0.7,
            7,
          );
    }
    sparks.step(dt, 0);
    dust.step(dt, go * dt);
    dust.m.uniforms.h.value = sparks.m.uniforms.h.value = st.pixels();
    light.under(seats.filter((p) => p.o.visible).map((p) => [p.x, world.at(p.x, 0), 0, 1.7 - Math.min(1, p.y * 0.4)]));
    const wide = app.count === 1 ? 11 : LANE * 1.15 * app.count + 2,
      back = 6.6 + app.count;
    eye.position.set(0, ground + 3.1 + app.count * 0.35, back);
    eye.lookAt(0, ground + 0.7, -9);
    st.frame(wide, back);
    light.step(dt, 0, ground, -5);
  },
  {
    app,
    seats,
    get got() {
      return got;
    },
  },
);
