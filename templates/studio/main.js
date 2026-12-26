// {{name}}: teaches a game new moves by example. It asks people to show each move a few times ("Show me your jab. Now!"), learns
// what they have in common, says how well it can tell them apart, and gives you trained.js for your game.
// Only the positions of joints are kept, never pictures, and nothing leaves the page unless you save it.
import { sound } from './kit/sound.js';
import { ui, store } from './kit/ui.js';
import { coach } from './kit/coach.js';
import { moves } from './kit/moves.js';

// what to teach when the page opens; people can change it there
const QUICK = 'jab, cross, hook, uppercut', // strokes: something shoots out and comes back
  FLOWING = 'wave', // moves with a shape: circles, dance steps, swimming
  TIMES = 4; // how often each person shows each move
const text = {
  en: {
    name: '{{name}}',
    how: 'Show it your moves and it learns to recognize them.',
    play: 'Start',
    again: 'Next person',
    menu: 'Change moves',
    noted: (p) => `Learned from ${p} ${p === 1 ? 'person' : 'people'}`,
    tip: (p) =>
      p < 3 ? 'With three people or more it also works for people it has never seen.' : 'Raise your arms for the next person.',
  },
};
const $ = (id) => document.getElementById(id);
document.head.insertAdjacentHTML(
  'beforeend',
  `<style>
form { display: grid; gap: 14px; width: min(92vw, 560px); text-align: left; }
form label { display: grid; gap: 6px; font-weight: 700; }
form input { font: 500 18px/1.2 var(--text); padding: 13px 14px; border: 2px solid #ffffff40; border-radius: 12px; background: #0004; color: var(--paper); user-select: text; -webkit-user-select: text; }
form input:focus { outline: none; border-color: var(--main); }
#title { justify-content: center; gap: 26px; overflow: auto; background: none; } #title h1 { font-size: min(11vw, 9vh, 76px); }
#me { left: 50% !important; bottom: auto !important; top: 50%; transform: translate(-50%, -38%); height: min(56vh, 66vw) !important; }
#say { position: fixed; left: 0; right: 0; top: 7vh; padding: 0 16px; text-align: center; z-index: 4; } #say b { display: block; font: 800 clamp(32px, calc(var(--u) * 7), 80px)/1.05 var(--display); text-wrap: balance; } #say.go b { color: var(--main); }
#dots { display: flex; gap: 10px; justify-content: center; margin-top: 14px; } #dots i { width: 16px; height: 16px; border-radius: 50%; background: #ffffff33; } #dots i.on { background: var(--main); }
table { border-spacing: 22px 4px; font-size: 18px; } td:nth-child(2) { font-weight: 800; text-align: right; font-variant-numeric: tabular-nums; } td:nth-child(3) { color: var(--soft); text-align: left; }
#end { overflow: auto; justify-content: safe center; } #skip { position: fixed; left: 14px; bottom: 14px; z-index: 6; }
</style><!-- -->`,
);
document.body.insertAdjacentHTML(
  'afterbegin',
  '<div id="say" hidden><b></b><div id="dots"></div></div><button id="skip" class="quiet" hidden>Skip this move</button>',
);
const say = $('say'),
  line = say.querySelector('b');
let teacher = null,
  live = null,
  key = '';
const list = (id) => $(id).value.split(',').map((q) => q.trim().toLowerCase()).filter(Boolean); // prettier-ignore
const nice = (q) => q.replace(/_/g, ' ');
function wanted() {
  const a = (l, quick) => l.map((q) => ({ name: q.replace(/[^\p{L}\d]+/gu, '_'), ask: `Show me your ${q}`, quick }));
  return [...a(list('quick'), true), ...a(list('flow'), false)];
}
function told(what, m) {
  const put = (t, go = false) => {
    line.textContent = t;
    say.classList.toggle('go', go);
  };
  if (what === 'ask') {
    put(m.first ? m.ask : 'Again');
    if (m.first) sound.say(m.ask, app.lang);
    dots(m.n);
  } else if (what === 'go') {
    put('Now!', true);
    sound.good(3);
  } else if (what === 'got') {
    put('Got it');
    dots(m.n);
    sound.click?.();
  } else if (what === 'again') put(m.bad > 1 ? 'Bigger, please' : 'Once more');
  else if (what === 'done') results();
}
const dots = (n) =>
  $('dots').replaceChildren(
    ...Array.from({ length: TIMES }, (_, i) => Object.assign(document.createElement('i'), { className: i < n ? 'on' : '' })),
  );
let learned = null;
function results() {
  learned = teacher.learn();
  say.hidden = $('skip').hidden = true;
  const { people, moves: rows } = learned.report;
  sound.fanfare();
  app.finish(app.words.noted(people), app.words.tip(people));
  $('table').replaceChildren(
    ...Object.entries(rows).map(([name, r]) => {
      const tr = document.createElement('tr'),
        mixed = Object.entries(r.mistaken || {}).map(([k, n]) => `${n} taken for ${nice(k)}`);
      for (const t of [nice(name), r.used < 2 ? 'too few' : `${r.right} of ${r.used}`, mixed.join(', ')])
        tr.append(Object.assign(document.createElement('td'), { textContent: t }));
      return tr;
    }),
  );
}
const file = () =>
  `// Moves taught by ${learned.report.people} people in the studio. Put this file next to main.js.\nexport default ${JSON.stringify(learned.moves)};\n`;
function give(name, body) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type: name.endsWith('.json') ? 'application/json' : 'text/javascript' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const app = ui({
  text,
  bodies: 1,
  touch: false,
  pose: () => import('./kit/pose.js'),
  start() {
    const want = wanted();
    say.hidden = false;
    $('skip').hidden = !!live;
    if (live) {
      line.textContent = 'Do any of them';
      $('dots').replaceChildren();
      return;
    }
    // the same moves: one more person. Other moves: from the beginning
    if (!teacher || key !== JSON.stringify(want)) {
      teacher = coach(want, told, { times: TIMES });
      key = JSON.stringify(want);
    }
    store.set('moves', JSON.stringify([$('quick').value, $('flow').value]));
    teacher.start();
  },
  body({ raw, asp, t }) {
    if (raw[0]) (live || teacher).see(raw[0], asp, t);
  },
  stop() {
    teacher?.stop();
    live = null;
    say.hidden = $('skip').hidden = true;
  },
  step() {},
  idle() {
    if (app.place !== 'play') say.hidden = $('skip').hidden = true;
  },
});
$('skip').onclick = () => teacher.skip();
$('modes').insertAdjacentHTML(
  'beforebegin',
  `<form onsubmit="return false"><label>Quick moves<input id="quick" autocomplete="off"></label><label>Flowing moves<input id="flow" autocomplete="off"></label></form>`,
);
let old = null;
try {
  old = JSON.parse(store.get('moves'));
} catch {
  /* start from the list above */
}
$('quick').value = old?.[0] ?? QUICK;
$('flow').value = old?.[1] ?? FLOWING;
$('end').querySelector('p').insertAdjacentHTML('afterend', '<table id="table"></table><div class="row" id="keep"></div>');
const act = (label, f) => {
  const b = Object.assign(document.createElement('button'), { textContent: label, onclick: () => f(b) });
  $('keep').append(b);
};
act('Try them', () => {
  live = moves([learned.moves], (m) => m.name && ((line.textContent = nice(m.name)), sound.good(2)));
  document.querySelector('#end [data-do=again]').click();
});
act('Save trained.js', () => give('trained.js', file()));
act('Copy it', async (b) => {
  try {
    await navigator.clipboard.writeText(file());
    b.textContent = 'Copied';
  } catch {
    b.textContent = 'Could not copy, save it instead';
  }
  setTimeout(() => (b.textContent = 'Copy it'), 2500);
});
act('Save recordings', () => give('recordings.json', teacher.save()));
act('Add recordings', () => {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json', multiple: true });
  i.onchange = async () => {
    for (const f of i.files)
      try {
        teacher.load(await f.text());
      } catch (e) {
        app.finish(app.words.noted(learned.report.people), `${f.name}: ${e.message}`);
        return;
      }
    results();
  };
  i.click();
});

let before = performance.now();
const local = /^(localhost|127\.)/.test(location.hostname);
if (local)
  globalThis.test = {
    app,
    step: (dt) => app.step(dt),
    render() {},
    get teacher() {
      return teacher;
    },
    get learned() {
      return learned;
    },
  };
if (!local || !location.search.includes('still'))
  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - before) / 1000);
    before = now;
    if (!document.hidden) app.step(dt);
  });
