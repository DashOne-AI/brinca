// The way in and out that every camera game needs: title, camera, "step back", "ready", game, end. Also two languages, sound,
// going home, friendly answers when there is no camera, and playing by touch instead.
import { sound } from './sound.js';

const $ = (id) => document.getElementById(id);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt); // mix(a, b, ease(8, dt)) follows b equally fast at any frame rate
export const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* fine without */
    }
  },
};

const WORDS = {
  en: {
    code: 'en-US',
    other: 'Español',
    play: 'Play',
    players: (n) => `${n} players`,
    touch: 'Play by touch',
    back: 'Back',
    again: 'Again',
    menu: 'Menu',
    load: 'Getting ready',
    ready: 'Raise both arms to start!',
    step: 'Step back so the camera sees you.',
    noneH: 'No camera here',
    none: 'Playing with your body needs a browser with a camera, such as Chrome or Safari. Some apps cannot share theirs.',
    denied: 'The camera is off for this page. Allow it and try again, or play by touch.',
    slowH: 'Tracking did not load',
    slow: 'Reload the page and try again, or play by touch.',
    home: 'Back to start',
    sound: 'Sound',
    lens: { front: 'Front', wide: 'Wide lens' },
  },
  es: {
    code: 'es-MX',
    other: 'English',
    play: 'Jugar',
    players: (n) => `${n} jugadores`,
    touch: 'Jugar tocando',
    back: 'Volver',
    again: 'Otra vez',
    menu: 'Menú',
    load: 'Preparando',
    ready: '¡Brazos arriba para empezar!',
    step: 'Da un paso atrás para que te vea la cámara.',
    noneH: 'Aquí no hay cámara',
    none: 'Para jugar con el cuerpo hace falta un navegador con cámara, como Chrome o Safari. Algunas apps no pueden compartir la suya.',
    denied: 'La cámara está apagada para esta página. Actívala e intenta de nuevo, o juega tocando.',
    slowH: 'No cargó la detección',
    slow: 'Recarga la página e intenta de nuevo, o juega tocando.',
    home: 'Volver al inicio',
    sound: 'Sonido',
    lens: { front: 'Frontal', wide: 'Panorámica' },
  },
};
const PAGE = `
<section id="title" class="screen"><header><h1></h1><p></p></header><div class="row" id="modes"></div></section>
<section id="join" class="screen" hidden><h2></h2><canvas id="mirror" width="640" height="480"></canvas><div class="row" id="lens"></div><p></p></section>
<section id="sorry" class="screen" hidden><h2></h2><p></p><div class="row"><button class="main" data-do="touch"></button><button class="quiet" data-do="title"></button></div></section>
<section id="end" class="screen" hidden><h2></h2><p></p><div class="row"><button class="main" data-do="again"></button><button class="quiet" data-do="title"></button></div></section>
<div id="hud" hidden></div><div id="call" class="big" aria-live="polite"></div><canvas id="me" width="320" height="240" hidden></canvas>
<div id="bar"><button id="lang"></button><button id="home" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg></button><button id="mute" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="on" d="M17 9q2 3 0 6"/><path class="off" d="M17 9l5 6m0-6l-5 6" hidden/></svg></button></div>`;

// game: {
//   text: { en: { name, how, ... }, es: {...} }   your words; they may replace any of the ones above
//   players: [1, 2, 3]       pose: () => import('./pose.js')      leave pose out for a game without a camera
//   bodies: how many the tracker looks for (default: the number of players)
//   ready(people, dt, raw)   true when everyone is set. Default: all arms up for half a second
//   start(count, byTouch), stop(), body({ people, raw, asp, t, dt }), step(dt)
//   mark(ctx, w, h, people)  optional: draw over the camera picture
// }
export function ui(game) {
  document.body.insertAdjacentHTML('beforeend', PAGE);
  let lang = store.get('lang') || (navigator.language.startsWith('es') ? 'es' : 'en');
  if (!game.text[lang]) lang = Object.keys(game.text)[0];
  let w,
    pose = null,
    turn = 0,
    held = 0,
    waiting = false,
    last = 0,
    drawn = -1,
    armed = false;
  const app = {
    place: 'title',
    count: 1,
    byTouch: false,
    get words() {
      return w;
    },
    get lang() {
      return w.code;
    },
  };
  const screen = (id) => {
    for (const s of ['title', 'join', 'sorry', 'end']) $(s).hidden = s !== id;
  };
  const put = (id, head, text) => {
    $(id).querySelector('h2, h1').textContent = head;
    $(id).querySelector('p').textContent = text;
  };
  const button = (text, act, main) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.className = main ? 'main' : '';
    b.onclick = act;
    return b;
  };

  function speak() {
    w = { ...WORDS[lang], ...game.text[lang] };
    document.documentElement.lang = w.code;
    document.title = w.name;
    put('title', w.name, w.how);
    const n = game.players || [1];
    $('modes').replaceChildren(
      ...n.map((k, i) => button(n.length > 1 && k > 1 ? w.players(k) : w.play, () => begin(k), !i)),
      ...(game.pose
        ? [
            button(w.touch, () => {
              app.count = 1;
              sound.wake();
              play(true);
            }),
          ]
        : []),
    );
    for (const b of document.querySelectorAll('[data-do]')) {
      b.textContent = { touch: w.touch, again: w.again, title: b.closest('#sorry') ? w.back : w.menu }[b.dataset.do];
      b.onclick = { touch: () => play(true), again: () => play(app.byTouch), title: app.title }[b.dataset.do];
    }
    $('lang').textContent = w.other;
    $('home').ariaLabel = w.home;
    $('mute').ariaLabel = w.sound;
  }
  app.title = () => {
    turn++;
    app.place = 'title';
    pose?.close();
    game.stop?.();
    screen('title');
    $('hud').hidden = $('me').hidden = $('home').hidden = true;
    $('lang').hidden = Object.keys(game.text).length < 2;
    sound.near(false);
  };
  const sorry = (head, text) => {
    turn++;
    app.place = 'sorry';
    pose?.close();
    put('sorry', head, text);
    screen('sorry');
  };
  const refused = (e) =>
    sorry(w.noneH, e.name === 'NotAllowedError' && !/Claude|; wv\)/.test(navigator.userAgent) ? w.denied : w.none);

  async function begin(n) {
    app.count = n;
    sound.wake();
    if (!game.pose) return play(true);
    const my = ++turn;
    app.place = 'join';
    waiting = true;
    held = 0;
    put('join', w.load, w.step);
    screen('join');
    $('lens').replaceChildren();
    $('home').hidden = false;
    $('lang').hidden = true;
    try {
      pose ||= await game.pose();
      pose.expect(game.bodies || n);
      await pose.open(store.get('lens') || 'front');
      if (my === turn) lenses();
    } catch (e) {
      if (my === turn) refused(e);
      return;
    }
    try {
      await pose.load();
    } catch (e) {
      console.error(e);
      if (my === turn) sorry(w.slowH, w.slow);
      return;
    }
    if (my !== turn) {
      if (app.place === 'title') pose.close();
      return;
    }
    waiting = false;
    put('join', w.ready, w.step);
  }
  function lenses() {
    // phones have several; the widest view lets people stand closer
    const { cam } = pose;
    if (cam.lenses.length < 2) return $('lens').replaceChildren();
    $('lens').replaceChildren(
      ...cam.lenses.map((l) => {
        const b = button(w.lens[l.key] || l.label, async () => {
          const my = turn;
          try {
            await pose.open(l.key);
            store.set('lens', l.key);
          } catch (e) {
            if (my === turn) refused(e);
            return;
          }
          if (my === turn) lenses();
        });
        b.setAttribute('aria-pressed', l.key === cam.lens);
        b.className = l.key === cam.lens ? 'main' : 'quiet';
        return b;
      }),
    );
  }
  function play(touch) {
    turn++;
    app.byTouch = touch;
    if (touch) pose?.close();
    app.place = 'play';
    screen('');
    $('hud').hidden = false;
    $('home').hidden = false;
    $('lang').hidden = true;
    $('me').hidden = touch;
    armed = false;
    sound.near(true);
    game.start(app.count, touch);
  }
  app.finish = (head, text) => {
    app.place = 'end';
    held = 0;
    armed = false;
    put('end', head, text);
    screen('end');
    $('me').hidden = true;
    sound.near(false);
  };
  app.call = (text) => {
    const e = $('call');
    e.textContent = text;
    e.classList.remove('go');
    void e.offsetWidth;
    e.classList.add('go');
  };
  app.hud = (...cells) => {
    const h = $('hud');
    while (h.children.length < cells.length) h.append(document.createElement('span'));
    cells.forEach((c, i) => {
      if (h.children[i].textContent !== String(c)) h.children[i].textContent = c;
    });
  };

  const upFor = (people, dt, n) => {
    held = people.length >= n && people.slice(0, n).every((b) => b.up) ? held + dt : Math.max(0, held - dt);
    return held > 0.5;
  };
  function look() {
    const { cam } = pose,
      now = performance.now();
    if (!cam.live) return;
    if (pose.read(now)) {
      const t = cam.t / 1000,
        dt = clamp(t - last, 0.001, 0.25),
        all = { people: cam.people, raw: cam.raw, asp: cam.video.videoWidth / cam.video.videoHeight, t, dt };
      last = t;
      if (app.place === 'join' && !waiting) {
        if (game.ready ? game.ready(all, app.count) : upFor(cam.people, dt, app.count)) play(false);
      } else if (app.place === 'play') game.body?.(all);
      else if (app.place === 'end') {
        if (!cam.people.some((b) => b.up)) armed = true;
        if (armed && upFor(cam.people, dt, 1)) play(false);
      } // arms must come down first
    }
    if (cam.n !== drawn || app.place === 'join') {
      drawn = cam.n;
      if (app.place === 'join') paint($('mirror'));
      else if (app.place === 'play') paint($('me'));
    }
  }
  function paint(cv) {
    const v = pose.cam.video;
    if (!v.videoWidth) return;
    const h = Math.round((cv.width * v.videoHeight) / v.videoWidth);
    if (cv.height !== h) cv.height = h;
    const x = cv.getContext('2d'),
      W = cv.width;
    x.save();
    x.translate(W, 0);
    x.scale(-1, 1);
    x.drawImage(v, 0, 0, W, h);
    x.restore();
    if (game.mark) return game.mark(x, W, h, pose.cam.people);
    x.lineCap = 'round';
    x.lineWidth = W * 0.012;
    for (const b of pose.cam.people) {
      x.strokeStyle = b.up ? '#ffd23f' : '#ffffff';
      for (const l of [
        [15, 13, 11, 12, 14, 16],
        [11, 23, 24, 12],
      ]) {
        x.beginPath();
        l.forEach((i, k) => {
          const p = b.points[i];
          k ? x.lineTo((1 - p.x) * W, p.y * h) : x.moveTo((1 - p.x) * W, p.y * h);
        });
        x.stroke();
      }
    }
  }
  app.step = (dt) => {
    if (pose && !app.byTouch && app.place !== 'title') look();
    if (app.place === 'play') game.step(dt);
    else game.idle?.(dt);
  };

  $('home').onclick = app.title;
  $('lang').onclick = () => {
    const l = Object.keys(game.text);
    lang = l[(l.indexOf(lang) + 1) % l.length];
    store.set('lang', lang);
    speak();
  };
  $('mute').onclick = () => {
    const on = $('mute').getAttribute('aria-pressed') !== 'true';
    $('mute').setAttribute('aria-pressed', on);
    $('mute').querySelector('.on').toggleAttribute('hidden', on);
    $('mute').querySelector('.off').toggleAttribute('hidden', !on);
    sound.mute(on);
  };
  document.addEventListener('visibilitychange', () => sound.pause(document.hidden));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && app.place !== 'title') app.title();
  });
  setTimeout(() => sound.prepare(), 600);
  speak();
  app.title();
  return app;
}
