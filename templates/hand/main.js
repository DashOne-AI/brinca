// {{name}}: point with one hand and wait a moment to choose. Plain page, no 3D: nothing to load but the tracker.
import { sound } from './kit/sound.js';
import { ui } from './kit/ui.js';
//@camera {
import { pointer, chooser } from './kit/pointer.js';
//@camera }

const ROUNDS = 10,
  WAIT = 0.85; // seconds a hand has to rest on a card
const text = {
  en: {
    name: '{{name}}',
    how: 'Find the one that is different.',
    ready: 'Raise one hand to start!',
    step: 'Point at a card and wait for the ring to fill.',
    won: (s) => `Done in ${s} s`,
    bye: (n) => (n ? `${n} wrong.` : 'Not one mistake.'),
  },
  es: {
    name: '{{name}}',
    how: 'Encuentra la que es distinta.',
    ready: '¡Sube una mano para empezar!',
    step: 'Apunta a una carta y espera a que se llene el círculo.',
    won: (s) => `Listo en ${s} s`,
    bye: (n) => (n ? `${n} errores.` : 'Ni un error.'),
  },
};
const SHAPES = [
    'circle(46%)',
    'polygon(50% 4%, 96% 92%, 4% 92%)',
    'inset(9% round 14%)',
    'polygon(50% 2%, 98% 50%, 50% 98%, 2% 50%)',
    'polygon(35% 4%, 65% 4%, 65% 35%, 96% 35%, 96% 65%, 65% 65%, 65% 96%, 35% 96%, 35% 65%, 4% 65%, 4% 35%, 35% 35%)',
  ],
  COLOURS = ['#ff5a5f', '#ffd23f', '#2fcf8f', '#4fa8ff', '#c77dff'];

document.head.insertAdjacentHTML(
  'beforeend',
  `<style>
#cards { position: fixed; inset: 13vh 4vw 21vh; display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(2, 1fr); gap: 3vmin; }
#cards button { min-height: 0; padding: 0; display: grid; place-items: center; background: #ffffff1c; box-shadow: none; border-radius: 28px; transition: transform .15s, background .15s; }
#cards i { width: min(17vw, 25vh); aspect-ratio: 1; display: block; }
#cards .aim { transform: scale(1.06); background: #ffffff40; outline: 6px solid var(--main); }
#cards .no { opacity: .2; }
#hand { position: fixed; left: 0; top: 0; width: 84px; height: 84px; margin: -42px; border-radius: 50%; pointer-events: none; z-index: 4; background: conic-gradient(var(--main) calc(var(--p, 0) * 1%), #0008 0); display: grid; place-items: center; }
#hand::after { content: ''; width: 58px; height: 58px; border-radius: 50%; background: var(--paper); }
@media (max-aspect-ratio: 1/1) { #cards { grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(3, 1fr); } #cards i { width: min(30vw, 18vh); } }
</style><!-- -->`,
);
document.body.insertAdjacentHTML('afterbegin', '<div id="cards" hidden></div><div id="hand" hidden></div>');
const cards = document.getElementById('cards'),
  ring = document.getElementById('hand'),
  any = (a) => a[(Math.random() * a.length) | 0];
let round = 0,
  wrong = 0,
  time = 0,
  odd = 0;
//@camera {
let boxes = [],
  on = null,
  wait = 0;
const hand = pointer(),
  pick = chooser();
//@camera }

function deal() {
  const s = any(SHAPES),
    c = any(COLOURS),
    byShape = Math.random() < 0.5,
    s2 = byShape ? any(SHAPES.filter((q) => q !== s)) : s,
    c2 = byShape ? c : any(COLOURS.filter((q) => q !== c));
  odd = (Math.random() * 6) | 0;
  cards.replaceChildren(
    ...Array.from({ length: 6 }, (_, i) => {
      const b = document.createElement('button'),
        k = document.createElement('i');
      b.ariaLabel = i + 1;
      k.style.clipPath = i === odd ? s2 : s;
      k.style.background = i === odd ? c2 : c;
      b.append(k);
      b.onclick = () => choose(i, b);
      return b;
    }),
  );
  //@camera {
  boxes = [...cards.children].map((el) => {
    const r = el.getBoundingClientRect();
    return { el, x: r.x, y: r.y, w: r.width, h: r.height };
  });
  pick.clear();
  //@camera }
}
function choose(i, b) {
  if (app.place !== 'play') return;
  if (i !== odd) {
    wrong++;
    b.classList.add('no');
    sound.bad();
    return;
  }
  sound.good(round);
  if (++round === ROUNDS) {
    sound.fanfare();
    app.finish(app.words.won(time.toFixed(0)), app.words.bye(wrong));
  } else deal();
}
const app = ui({
  text,
  bodies: 1,
  //@camera {
  pose: () => import('./kit/pose.js'),
  ready: ({ people, dt }) => hand.choose(people, dt) > 0.6,
  body: ({ people, asp, t }) => hand.see(people, asp, t),
  //@camera }
  start() {
    round = wrong = time = 0;
    cards.hidden = false;
    sound.mood('fight');
    deal();
  },
  stop() {
    sound.mood('calm');
    cards.hidden = ring.hidden = true;
    hand.reset(); /*@camera*/
  },
  step(dt) {
    time += dt;
    app.hud(`${round} / ${ROUNDS}`, time.toFixed(0));
    //@camera {
    if (!app.byTouch) aim(dt);
    //@camera }
  },
  idle() {
    ring.hidden = true;
    if (app.place !== 'play') cards.hidden = true;
  },
});
//@camera {
// The hand rests on the nearest card and barely follows the real one, so it is always clear which card it is
function aim(dt) {
  ring.hidden = !hand.live;
  if (!hand.live) return void (wait = 0);
  const x = hand.x * innerWidth,
    y = hand.y * innerHeight,
    el = pick.step(boxes, x, y, dt),
    r = el && boxes.find((q) => q.el === el);
  if (el !== on) {
    on?.classList.remove('aim');
    el?.classList.add('aim');
    on = el;
    wait = 0;
  }
  ring.style.transform = r
    ? `translate(${r.x + r.w / 2 + (x - r.x - r.w / 2) * 0.12}px, ${r.y + r.h * 0.6 + (y - r.y - r.h * 0.6) * 0.12}px)`
    : `translate(${x}px, ${y}px)`;
  wait = el && !el.classList.contains('no') ? wait + dt : 0;
  ring.style.setProperty('--p', Math.min(100, (wait / WAIT) * 100));
  if (wait > WAIT) {
    wait = 0;
    el.click();
  }
}
//@camera }

let before = performance.now();
const still = /^(localhost|127\.)/.test(location.hostname) && location.search.includes('still');
if (/^(localhost|127\.)/.test(location.hostname))
  globalThis.test = {
    app,
    step: (dt) => app.step(dt),
    render() {},
    get odd() {
      return odd;
    },
    get round() {
      return round;
    },
  };
if (!still)
  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - before) / 1000);
    before = now;
    if (!document.hidden) app.step(dt);
  });
