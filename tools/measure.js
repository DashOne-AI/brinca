// Films the actor doing a list of moves, runs the real tracker on every picture, and counts what was understood.
import { actor } from './actor.js';
import { create } from '../kit/pose-engine.js';
import { moves, recorder, train } from '../kit/moves.js';

let sd = 7;
const rnd = () => (sd = (sd * 48271) % 2147483647) / 2147483647,
  sp = (r) => (rnd() - 0.5) * 2 * r,
  any = (a) => a[(rnd() * a.length) | 0];
const quickLen = () => 0.15 + rnd() * 0.12,
  G = (h) => [h ? -0.13 : 0.13, 0.16, 0.26],
  bez = (a, b, c) => (k) => a.map((x, i) => x * (1 - k) ** 2 + 2 * b[i] * k * (1 - k) + c[i] * k * k),
  stab = (hand, to) => {
    const c = to.map((x) => x + sp(0.04));
    return {
      do: 'path',
      hand,
      len: quickLen(),
      along: bez(
        G(hand),
        G(hand).map((x, i) => (x + c[i]) / 2),
        c,
      ),
    };
  },
  swing = (hand, y) => {
    const m = hand ? -1 : 1;
    return {
      do: 'path',
      hand,
      len: quickLen() + 0.03,
      along: bez(G(hand), [m * (0.62 + sp(0.06)), y + sp(0.05), 0.22], [m * (-0.06 + sp(0.04)), y + 0.03 + sp(0.04), 0.4]),
    };
  },
  scoop = (hand) => {
    const m = hand ? -1 : 1;
    return {
      do: 'path',
      hand,
      len: quickLen() + 0.03,
      along: bez(G(hand), [m * (0.17 + sp(0.03)), -0.55 + sp(0.06), 0.3], [m * (0.03 + sp(0.03)), 0.34 + sp(0.04), 0.36]),
    };
  };
// what to film for each name. Every take is a little different
export const ACTS = {
  jump: () => ({ do: 'jump', len: 0.2 }),
  squat: () => ({ do: 'squat', len: 0.25 + rnd() * 0.3 }),
  up: () => ({ do: 'up', len: 0.25 + rnd() * 0.3 }),
  wide: () => ({ do: 'wide', len: 0.25 + rnd() * 0.3 }),
  clap: () => ({ do: 'clap', len: rnd() * 0.12 }),
  left: () => ({ do: 'step', x: -0.36 - rnd() * 0.12, len: 0.4 }),
  right: () => ({ do: 'step', x: 0.36 + rnd() * 0.12, len: 0.4 }),
  leanLeft: () => ({ do: 'lean', v: -0.8 - rnd() * 0.3, len: 0.4 }),
  leanRight: () => ({ do: 'lean', v: 0.8 + rnd() * 0.3, len: 0.4 }),
  kneeLeft: () => ({ do: 'knee', leg: 0, len: 0.1 + rnd() * 0.15 }),
  kneeRight: () => ({ do: 'knee', leg: 1, len: 0.1 + rnd() * 0.15 }),
  // moves with no rule: these are taught
  circle: () => ({ do: 'circle', hand: 1, len: 0.45 + rnd() * 0.25 }),
  wave: () => ({ do: 'wave', hand: 1, len: 0.75 + rnd() * 0.2 }),
  jab: () => ({ do: 'reach', hand: 0, to: [0.1 + sp(0.05), 0.2 + sp(0.05), 0.5], len: rnd() * 0.12 }),
  cross: () => ({ do: 'reach', hand: 1, to: [0.42 + sp(0.05), 0.12 + sp(0.05), 0.3], len: rnd() * 0.12 }),
  // strokes from a guard, told apart as they arrive: measure with --quick
  straightL: () => stab(0, [0.02, 0.2, 0.5]),
  straightR: () => stab(1, [-0.02, 0.2, 0.5]),
  hookL: () => swing(0, 0.17),
  hookR: () => swing(1, 0.17),
  upperL: () => scoop(0),
  upperR: () => scoop(1),
  bodyL: () => stab(0, [0.02, -0.16, 0.5]),
  bodyR: () => stab(1, [-0.02, -0.16, 0.5]),
  kick: () => ({ do: 'kick', leg: 1, len: 0.05 + rnd() * 0.12 }),
};
let engine;
const cast = {}; // one actor for each setup, used again: a page can only have a few 3D canvases
async function film(o, list, see, rest = 2.4) {
  engine ||= await create(() => {}, 1, 'CPU');
  const { fps, ...who } = o,
    a = (cast[JSON.stringify(who)] ||= actor(who));
  a.act(list);
  a.cast[0].t = 0;
  film.clock = (film.clock || 1000) + 5000;
  const end = list.at(-1).at + (list.at(-1).len ?? 0) + rest;
  for (let t = 0; t < end; t += 1 / fps) {
    a.draw(t);
    const raw = engine.detectForVideo(a.canvas, film.clock + t * 1000).landmarks[0];
    if (raw) see(raw, t);
  }
  film.clock += end * 1000;
}
const line = (names, count, gap) => {
  let at = 1.6;
  return Array.from({ length: count }, (_, i) => {
    const name = names[i % names.length],
      q = { name, at, ...ACTS[name]() };
    at += q.len + gap;
    return q;
  });
};
// names: which moves to film, mixed. listen: which ones to understand; those in `teach` are first shown `takes` times by each of two other people
export async function measure(
  names,
  {
    count = 24,
    look = 0,
    distance,
    height,
    fps = 20,
    seed = 7,
    gap = 1.35,
    teach = [],
    takes = 3,
    quick = false,
    guard = quick,
  } = {},
) {
  sd = seed * 7919 + 13;
  for (let i = 0; i < 9; i++) rnd();
  // the teachers are the two people who are not in the test
  const shown = {};
  for (const n of teach) {
    shown[n] = [];
    for (const who of [1, 2])
      for (let k = 0; k < takes; k++) {
        const r = recorder(),
          q = { at: 1, ...ACTS[n]() };
        let on = false;
        await film(
          { look: (look + who) % 3, fps: 20, guard },
          [q],
          (raw, t) => {
            if (!on && t > 0.5) {
              r.start();
              on = true;
            }
            r.see(raw, 4 / 3, t);
          },
          0.75,
        );
        shown[n].push({ who, log: r.stop() });
      }
  }
  const { moves: taught, report } = teach.length ? train(shown, { quick }) : {};
  const events = [],
    list = line(names, count, gap),
    m = moves([...names.filter((n) => !teach.includes(n) && !n.startsWith('-')), ...(teach.length ? [taught] : [])], (e) =>
      events.push({ name: e.name ?? 'unsure', t: e.t, sure: e.sure }),
    );
  // shuffled, so no move always follows the same one
  for (let i = list.length - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0,
      { at: x, ...p } = list[i],
      { at: y, ...q } = list[j];
    list[i] = { ...q, at: x };
    list[j] = { ...p, at: y };
  }
  await film({ look, distance, height, fps, guard }, list, (raw, t) => m.see(raw, 4 / 3, t));
  const used = new Set(),
    wrong = [],
    late = [];
  let right = 0;
  for (const q of list) {
    const i = events.findIndex((e, k) => !used.has(k) && e.name === q.name && e.t > q.at - 0.3 && e.t < q.at + q.len + 1.1);
    if (i < 0) {
      wrong.push(`missed ${q.name} at ${q.at.toFixed(1)}`);
      continue;
    }
    used.add(i);
    right++;
    late.push(events[i].t - q.at);
  }
  events.forEach(
    (e, k) =>
      used.has(k) ||
      wrong.push(`${e.name} (${e.sure}) at ${e.t.toFixed(1)} during ${list.findLast((q) => q.at - 0.3 < e.t)?.name}`),
  );
  return {
    asked: list.length,
    right,
    extra: events.length - used.size,
    secondsAfterStart: +(late.sort((x, y) => x - y)[late.length >> 1] || 0).toFixed(2),
    ...(teach.length ? { learned: Object.fromEntries(Object.entries(report.moves).map(([k, v]) => [k, v.score])) } : {}),
    wrong: wrong.slice(0, 14),
  };
}
