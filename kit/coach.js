// Asks people to show moves and keeps what they do, so the game learns from real bodies: "Show me your jab. Now!" It knows nothing about
// what the moves are, only their names. Used by the studio (`--type studio`), and any game can use it to learn from its own player.
import { recorder, train } from './moves.js';
// want: [{ name: 'jab', ask: 'Show me your jab', quick: true }, ...]. quick: a stroke (punch, kick, swipe); leave it out for moves that flow.
// tell(what, info): 'ask' (say it), 'set' (get ready), 'go' (do it now), 'got', 'again' (nothing was seen), 'done' (this person is finished)
export function coach(want, tell, { times = 4, listen = 2.4 } = {}) {
  const rec = recorder(),
    shown = Object.fromEntries(want.map((m) => [m.name, []]));
  let i = 0,
    n = 0,
    phase = 'off',
    left = 0,
    last = 0,
    who = '',
    moved = false,
    calm = 0,
    bad = 0;
  const to = (p, s, ...a) => {
    phase = p;
    left = s;
    tell(p, ...a);
  };
  const ask = () => to('ask', n ? 0.5 : 2.2, { ...want[i], first: !n, n, i });
  const me = {
    shown,
    s: rec.s,
    get phase() {
      return phase;
    },
    get at() {
      return { i, n, move: want[i], times };
    },
    // a new person begins. Their recordings are added to those already there
    start(
      name = `person ${
        new Set(
          Object.values(shown)
            .flat()
            .map((q) => q.who),
        ).size + 1
      }`,
    ) {
      who = name;
      i = n = bad = 0;
      ask();
    },
    skip() {
      if (phase === 'off') return;
      n = 0;
      bad = 0;
      if (++i >= want.length) end();
      else ask();
    },
    stop() {
      rec.stop();
      phase = 'off';
    },
    // raw: the 33 points as they come, t in seconds
    see(raw, asp, t) {
      const s = rec.see(raw, asp, t),
        dt = Math.min(0.25, Math.max(0, t - last));
      last = t;
      if (phase === 'off' || !s.ready) return s;
      left -= dt;
      if (phase === 'ask' && left < 0 && (s.energy < 1.3 || left < -1.5)) {
        rec.start();
        to('set', 0.6, want[i]);
      } else if (phase === 'set' && left < 0) {
        moved = false;
        calm = 0;
        to('go', listen, want[i]);
      } else if (phase === 'go') {
        if (s.energy > 1.7) moved = true;
        calm = moved && s.energy < 0.8 ? calm + dt : 0;
        if (calm > 0.4 || left < 0) {
          const log = rec.stop(),
            q = moved && train({ x: [{ log }, { log }] }, { quick: want[i].quick }).report.moves.x.used;
          if (q) {
            shown[want[i].name].push({ who, log });
            n++;
            bad = 0;
            tell('got', { ...want[i], n, times });
            if (n >= times) {
              n = 0;
              i++;
            }
            if (i >= want.length) end();
            else ask();
          } else {
            bad++;
            to('again', 1.4, { ...want[i], bad });
            phase = 'ask';
          }
        }
      }
      return s;
    },
    // what was learned so far: { moves, report }. moves goes into moves(), and into a file for the finished game
    learn() {
      const out = { moves: {}, report: { people: 0, moves: {} } };
      for (const quick of [true, false]) {
        const part = Object.fromEntries(
          want.filter((m) => !!m.quick === quick && shown[m.name].length).map((m) => [m.name, shown[m.name]]),
        );
        if (!Object.keys(part).length) continue;
        const r = train(part, { quick });
        Object.assign(out.moves, r.moves);
        Object.assign(out.report.moves, r.report.moves);
        out.report.people = Math.max(out.report.people, r.report.people);
      }
      return out;
    },
    // recordings as text, to put together what people showed on different computers. Only positions of joints, never pictures
    save: () =>
      JSON.stringify({ recordings: 1, shown }, (k, v) => (typeof v === 'number' ? (Number.isNaN(v) ? null : +v.toFixed(3)) : v)),
    load(text) {
      const d = JSON.parse(text);
      if (!d.recordings) throw Error('these are not recordings');
      let k = 0;
      for (const m of want)
        for (const q of d.shown[m.name] || []) {
          shown[m.name].push({
            who: q.who,
            log: q.log.map((z) => ({ ...z, v: z.v.map((x) => x ?? NaN), l: z.l.map((p) => p.map((x) => x ?? NaN)) })),
          });
          k++;
        }
      return k;
    },
  };
  const end = () => {
    phase = 'off';
    tell('done', { who });
  };
  return me;
}
