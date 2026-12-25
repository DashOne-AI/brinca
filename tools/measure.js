// Films the actor doing a list of moves, runs the real tracker on every picture, and counts what the reader understood.
import { actor } from './actor.js';
import { create } from '../kit/pose-engine.js';
import { tracker, steer } from '../kit/track.js';

let sd = 7;
const rnd = () => (sd = (sd * 48271) % 2147483647) / 2147483647,
  sp = (r) => (rnd() - 0.5) * 2 * r,
  any = (a) => a[(rnd() * a.length) | 0];
const corr = (l) => {
  const n = l.length,
    a = l.reduce((s, q) => s + q[0], 0) / n,
    b = l.reduce((s, q) => s + q[1], 0) / n;
  let x = 0,
    y = 0,
    z = 0;
  for (const [p, q] of l) {
    x += (p - a) * (q - b);
    y += (p - a) ** 2;
    z += (q - b) ** 2;
  }
  return +(x / Math.sqrt(y * z || 1)).toFixed(2);
};

// One entry per kind of move. acts: what to film. read(emit): a function that is given every picture. match: was this event that act?
// To measure a move of your own, add an entry here, and to actor.js if the actor cannot do it yet.
export const TESTS = {
  punch: {
    boxing: true,
    gap: 0.75,
    acts: () => ({
      do: 'punch',
      kind: any(['straight', 'body', 'over', 'hook', 'bodyhook', 'upper']),
      hand: rnd() < 0.5 ? 0 : 1,
      len: 0.15 + rnd() * 0.12,
    }),
    read: async (emit) => {
      const { reader } = await import('../kit/punch.js'),
        r = reader(
          () => {},
          (p) => p.sure > 0.23 && emit(p),
        );
      return (raw, person, t) => r.see(raw, person, 4 / 3, t);
    },
    window: (a) => [a.at, a.at + a.len + 0.3],
    match: (a, e) => a.kind === e.kind && a.hand === e.hand,
  },
  kick: {
    gap: 1.6,
    acts: () =>
      rnd() < 0.75
        ? { do: 'kick', leg: rnd() < 0.5 ? 0 : 1, x: sp(0.42), y: 0.3 + rnd() * 0.55, len: 0.24 + rnd() * 0.12 }
        : { do: any(['squat', 'step']), x: sp(0.35), len: 0.4, ignore: true },
    read: async (emit) => {
      const { reader } = await import('../kit/kick.js'),
        r = reader((k, d) => k === 'kick' && emit(d));
      return (raw, person, t) => r.see(raw, person, 4 / 3, t);
    },
    window: (a) => [a.at - 0.1, a.at + a.len + 0.4],
    match: (a, e) => a.leg === e.leg,
    value: (a, e) => [a.x, e.x],
  },
  lean: {
    gap: 1.5,
    acts: () => ({ do: 'lean', v: any([-1, 1]) * (0.5 + rnd() * 0.5), len: 0.7 }),
    read: async (emit) => {
      let was = 0;
      return (raw, person, t) => {
        if (!person) return;
        const v = steer(person, 0.5, 0.42),
          now = Math.abs(v) > 0.3 ? Math.sign(v) : Math.abs(v) < 0.15 ? 0 : was;
        if (now && now !== was) emit({ t, v: now });
        was = now;
      };
    },
    window: (a) => [a.at, a.at + 1],
    match: (a, e) => Math.sign(a.v) === e.v,
  },
  up: {
    gap: 1.6,
    acts: () => ({ do: 'up', len: 0.6 }),
    read: async (emit) => {
      let was = false;
      return (raw, person, t) => {
        if (!person) return;
        if (person.up && !was) emit({ t });
        was = person.up;
      };
    },
    window: (a) => [a.at, a.at + 1],
    match: () => true,
  },
};
let engine;
export async function measure(kind, { count = 20, look = 0, distance, height, fps = 20, seed = 7 } = {}) {
  sd = seed * 7919 + 13;
  for (let i = 0; i < 9; i++) rnd();
  engine ||= await create(() => {}, 1, 'CPU');
  const T = TESTS[kind],
    a = actor({ boxing: !!T.boxing, look, distance, height }),
    acts = [];
  let at = 1.2;
  for (let i = 0; i < count; i++) {
    const q = T.acts();
    q.at = at + (q.do === 'kick' ? 0.4 : 0);
    at = q.at + q.len + T.gap;
    acts.push(q);
  }
  a.act(acts);
  const events = [],
    see = await T.read((e) => events.push(e)),
    follow = tracker();
  measure.clock ||= 1000;
  measure.clock += 5000;
  for (let t = 0; t < at; t += 1 / fps) {
    a.draw(t);
    const ms = measure.clock + t * 1000,
      raw = engine.detectForVideo(a.canvas, ms).landmarks,
      people = follow(raw, 4 / 3, ms);
    if (raw[0]) see(raw[0], people[0], t);
  }
  measure.clock += at * 1000;
  const used = new Set(),
    wrong = [],
    pairs = [],
    late = [];
  let seen = 0,
    right = 0,
    total = 0;
  for (const q of acts) {
    const [from, to] = T.window(q),
      i = events.findIndex((e, k) => !used.has(k) && e.t >= from && e.t <= to);
    if (q.ignore) continue;
    total++;
    if (i < 0) {
      wrong.push(['missed', q]);
      continue;
    }
    used.add(i);
    seen++;
    const e = events[i];
    late.push(e.t - q.at - q.len);
    if (T.match(q, e)) right++;
    else wrong.push([q, e]);
    if (T.value) pairs.push(T.value(q, e));
  }
  return {
    move: kind,
    asked: total,
    seen,
    right,
    extra: events.length - used.size,
    secondsLate: +(late.sort((x, y) => x - y)[late.length >> 1] || 0).toFixed(2),
    ...(pairs.length > 4 ? { aim: corr(pairs) } : {}),
    wrong: wrong
      .slice(0, 8)
      .map((w) =>
        w.map((q) =>
          typeof q === 'string'
            ? q
            : [
                q.do,
                q.kind,
                q.hand ?? q.leg,
                q.x !== undefined && `x ${q.x.toFixed(2)}`,
                q.y !== undefined && `y ${q.y.toFixed(2)}`,
                q.at && `at ${q.at.toFixed(1)} s`,
              ]
                .filter((z) => z !== undefined && z !== false)
                .join(' '),
        ),
      ),
  };
}
