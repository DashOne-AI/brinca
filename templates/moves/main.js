// {{name}}: the game calls a move and you do it, faster and faster. Works with any move: the simple ones below, and whatever you teach it.
import { stage, T } from './kit/stage.js';
import { graphics } from './kit/graphics.js';
import { merge, box, cyl } from './kit/shapes.js';
import { surface } from './kit/surface.js';
import { bake } from './kit/bake.js';
import { person } from './kit/person.js';
import makeSparks from './kit/sparks.js';
import { sound } from './kit/sound.js';
import { ui } from './kit/ui.js';
import trained from './trained.js';
//@camera {
import { moves } from './kit/moves.js';
import { mimic } from './kit/person.js';
//@camera }

// what the game can call, and the words for it. Names come from MOVES in kit/moves.js; taught moves are added by themselves
const CALLS = { jump: 'Jump!', squat: 'Squat!', clap: 'Clap!', up: 'Arms up!', wide: 'Arms wide!' };
for (const k in trained) CALLS[k] ||= k[0].toUpperCase() + k.slice(1).replace(/_/g, ' ') + '!';
const NAMES = Object.keys(CALLS),
  ROUND = 60;
const text = {
  en: {
    name: '{{name}}',
    how: 'Do the move the game calls, before time runs out.',
    won: (n) => `${n} points`,
    bye: (n) => `Best streak: ${n}.`,
  },
};

document.head.insertAdjacentHTML(
  'beforeend',
  `<style>
#now { position: fixed; left: 50%; top: 5vh; transform: translateX(-50%); text-align: center; z-index: 2; pointer-events: none; }
#now b { display: block; font: 800 clamp(40px, calc(var(--u) * 9), 104px)/1 var(--display); letter-spacing: -.02em; text-shadow: 0 4px 24px #0009; white-space: nowrap; }
#now i { display: block; height: 10px; margin: 18px auto 0; width: min(60vw, 420px); border-radius: 9px; background: linear-gradient(90deg, var(--main) calc(var(--p, 0) * 1%), #0007 0); }
#pick { position: fixed; left: 14px; right: 14px; bottom: 84px; z-index: 4; }
</style><!-- -->`,
);
document.body.insertAdjacentHTML(
  'afterbegin',
  '<div id="now" hidden><b></b><i></i></div><div id="pick" class="row" hidden></div>',
);
const now = document.getElementById('now'),
  pick = document.getElementById('pick');

// ---- a room with a stage. It never moves, so its shadows are painted in once
const st = stage(document.getElementById('view'), { fov: 36 }),
  { S, eye } = st,
  light = graphics(st, { time: 'hall', reach: 5, haze: 40, sky: false }),
  sparks = makeSparks(S),
  room = [
    merge([
      [box(16, 0.2, 12), '#7a4a30 wood', [0, -0.42, 0]],
      ...Array.from({ length: 24 }, (_, i) => [box(0.02, 0.012, 12), '#3a2014 wood', [-8 + i * 0.68, -0.316, 0]]),
      [cyl(2.1, 2.25, 0.32, 48), '#a86c40 wood', [0, -0.16, 0]],
      [cyl(2.13, 2.13, 0.05, 48), '#e9c46a leather', [0, -0.04, 0]],
      [cyl(2.02, 2.02, 0.06, 48), '#8a5230 wood', [0, -0.028, 0]],
      [box(16, 7, 0.3), '#25505a cloth', [0, 3, -4.2]],
      ...Array.from({ length: 27 }, (_, i) => [
        cyl(0.2, 0.2, 7, 10),
        i % 2 ? '#1f6f78 cloth' : '#1a5f6a cloth',
        [-7.8 + i * 0.6, 3, -3.9 + (i % 2) * 0.12],
      ]),
      ...[-1, 1].flatMap((s) => [
        [box(0.9, 1.3, 0.7), '#2a2523 leather', [s * 3.2, 0.33, -2]],
        [cyl(0.32, 0.32, 0.05, 24), '#5b5552 knit', [s * 3.2, 0.12, -1.63], [Math.PI / 2, 0, 0]],
        [cyl(0.16, 0.16, 0.05, 20), '#5b5552 knit', [s * 3.2, 0.7, -1.63], [Math.PI / 2, 0, 0]],
      ]),
    ]),
  ];
bake(room, { around: 1.3, dark: 0.85 });
const set = new T.Mesh(room[0], surface());
set.receiveShadow = true;
S.add(set);
const star = person({ coat: '#e76f51', coat2: '#ffe8c2', legs: '#264653', hat: '#2a9d8f', hat3: '#e76f51', gloves: '#2a9d8f' });
S.add(star);

let time = 0,
  points = 0,
  streak = 0,
  best = 0,
  want = '',
  left = 0,
  limit = 3,
  pause = 0,
  clock = 0,
  cheer = 0,
  pose = {};
function call() {
  const l = NAMES.filter((n) => n !== want);
  want = l[(Math.random() * l.length) | 0];
  limit = left = Math.max(1.5, 3.4 - time * 0.03);
  now.firstChild.textContent = CALLS[want];
  sound.say(CALLS[want], app.lang);
}
function did(name) {
  if (app.place !== 'play' || pause > 0 || name !== want) return;
  streak++;
  best = Math.max(best, streak);
  points += 10 + Math.min(streak, 10) + Math.round((10 * left) / limit);
  sound.good(streak);
  cheer = 1;
  pause = 0.55;
  now.firstChild.textContent = streak > 2 ? `${streak} in a row` : 'Yes!';
  for (let i = 0; i < 40; i++)
    sparks.add(
      0,
      1.2,
      0.3,
      (Math.random() - 0.5) * 6,
      Math.random() * 5,
      (Math.random() - 0.5) * 4,
      ['#ffd166', '#ef476f', '#06d6a0'][i % 3],
      0.12,
      0.9,
      7,
    );
}
//@camera {
const eyes = moves([NAMES.filter((n) => !trained[n]), trained].flat(), (m) => did(m.name));
//@camera }
const app = ui({
  text,
  //@camera {
  pose: () => import('./kit/pose.js'),
  body({ raw, people, asp, t }) {
    if (raw[0]) eyes.see(raw[0], asp, t);
    if (people[0]) pose = mimic(people[0], asp, { s: eyes.s, mirror: true });
  },
  //@camera }
  start(count, touch) {
    time = points = streak = best = 0;
    pause = 1;
    want = '';
    now.hidden = false;
    now.firstChild.textContent = 'Ready';
    pick.hidden = !touch;
    pick.replaceChildren(
      ...NAMES.map((n) => {
        const b = document.createElement('button');
        b.textContent = CALLS[n].replace('!', '');
        b.onclick = () => {
          show(n);
          did(n);
        };
        return b;
      }),
    );
    pose = {};
    sound.mood('fight');
  },
  stop() {
    sound.mood('calm');
    now.hidden = pick.hidden = true;
  },
  step(dt) {
    time += dt;
    if (pause > 0) {
      if ((pause -= dt) <= 0) call();
    } else if ((left -= dt) < 0) {
      streak = 0;
      sound.bad();
      now.firstChild.textContent = 'Next one';
      pause = 0.6;
    }
    now.style.setProperty('--p', pause > 0 ? 100 : (left / limit) * 100);
    app.hud(points, Math.max(0, Math.ceil(ROUND - time)));
    if (time > ROUND * 0.6) sound.mood('hot');
    if (time > ROUND) {
      now.hidden = pick.hidden = true;
      sound.fanfare();
      sound.mood('calm');
      app.finish(app.words.won(points), app.words.bye(best));
    }
  },
});
// without a camera, the figure does the move of the button
let shown = null;
const SHOW = {
  jump: { y: 0.35, duck: 0, feet: [[0.14, 0.32, 0], [-0.14, 0.32, 0]], hands: [[0.4, 0.4, 0.1], [-0.4, 0.4, 0.1]] },
  squat: { duck: 0.36, bend: 0.4, hands: [[0.2, 0.05, 0.4], [-0.2, 0.05, 0.4]] },
  clap: { hands: [[0.04, 0.1, 0.36], [-0.04, 0.1, 0.36]] },
  up: { hands: [[0.28, 0.7, 0.05], [-0.28, 0.7, 0.05]] },
  wide: { hands: [[0.68, 0.17, 0.05], [-0.68, 0.17, 0.05]] },
}; // prettier-ignore
const show = (n) => (shown = { p: SHOW[n] || { hands: [[0.3, 0.3, 0.4], undefined] }, left: 0.45 });

st.run(
  (dt) => {
    clock += dt;
    app.step(dt);
    cheer = Math.max(0, cheer - dt * 1.5);
    if (shown && (shown.left -= dt) < 0) shown = null;
    const idle = {
        duck: 0.05 + Math.sin(clock * 5) * 0.02,
        tilt: Math.sin(clock * 2.5) * 0.06,
        twist: Math.sin(clock * 2.5) * 0.1,
        look: Math.sin(clock * 0.7) * 0.15,
      },
      live = app.place === 'play' && !app.byTouch;
    star.pose(live ? pose : { ...idle, ...shown?.p }, dt, { quick: live ? 5 : 3.2 });
    sparks.step(dt, 0);
    sparks.m.uniforms.h.value = st.pixels();
    light.under([[0, 0, 0, 1.1]]);
    eye.position.set(Math.sin(clock * 0.25) * 0.35, 1.45, 6.2 - cheer * 0.25);
    eye.lookAt(0, 1.3, 0);
    st.frame(3.6, 6.2, 34);
    light.step(dt, 0, 0, 0);
  },
  {
    app,
    did,
    get want() {
      return want;
    },
  },
);
