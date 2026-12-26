// Any movement, for any game. Nothing here knows about sports. Three layers, use what you need:
//   signals   numbers about the body, always up to date: how far to the side, how low, where each hand and foot is and how fast
//   MOVES     simple moves written as rules over those numbers: jump, squat, clap... Add your own in one line
//   learned   moves taught by showing them a few times (see the workshop, `--type studio`), kept as a little JSON
// Everything is measured in torsos, so it is the same for tall and small people, near and far. Pure: no camera, no drawing.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  JOINTS = [0, 13, 14, 15, 16, 25, 26, 27, 28]; // nose, elbows, wrists, knees, ankles

export function signals() {
  let T = 0,
    last = 0,
    home = null,
    calm = 0;
  const spot = () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, speed: 0, seen: 0 }),
    s = {
      ready: false,
      feet: false, // are both feet in the picture
      side: 0, // steps to the side, from where the player stood; right is positive, as in a mirror
      lean: 0, // shoulders over hips
      rise: 0, // the whole body up (a jump) or down (a squat)
      vy: 0,
      head: spot(),
      hands: [spot(), spot()], // left, right, from the middle of the shoulders; up is positive
      feet_: [spot(), spot()].map((f) => ({ ...f, foot: true })), // left, right, from where they stand
      gap: 1, // between the hands
      energy: 0, // how much is moving, 0 at rest
      limbs: null, // each hand and foot with its elbow or knee, for quick moves
      shape: null, // the whole posture as a list of numbers, for learned moves
    };
  const r = {
    s,
    reset() {
      T = 0;
      home = null;
      calm = 0;
      s.ready = false;
    },
    center() {
      home = null;
    },
    see(p, asp, t) {
      if (!p) return s;
      const dt = clamp(t - last, 0.012, 0.3);
      if (t - last > 1.5) r.reset();
      last = t;
      const vis = (i) => p[i].visibility ?? 1,
        X = (i) => (1 - p[i].x) * asp,
        mid = (a, b) => ({ x: (X(a) + X(b)) / 2, y: (p[a].y + p[b].y) / 2, z: ((p[a].z ?? 0) + (p[b].z ?? 0)) / 2 }),
        sh = mid(11, 12),
        hip = mid(23, 24),
        hips = Math.min(vis(23), vis(24)) > 0.45 && hip.y < 1.04,
        wide = Math.hypot(X(11) - X(12), p[11].y - p[12].y);
      // the back when it shows, else the shoulders
      const size = hips ? Math.max(Math.hypot(sh.x - hip.x, sh.y - hip.y), wide * 0.9) : wide * 1.45;
      T = T ? T + (size - T) * Math.min(1, dt * (size > T ? 1.6 : 0.4)) : size;
      const c = hips ? hip : { x: sh.x, y: sh.y + T, z: sh.z };
      home ??= { x: c.x, y: sh.y, hip: c.y, f: [], k: 0 };
      const rise = hips
          ? Math.min(Math.abs(home.y - sh.y), Math.abs(home.hip - c.y)) * Math.sign(home.y - sh.y)
          : (home.y - sh.y) * 0.8,
        agree = !hips || (home.y - sh.y) * (home.hip - c.y) > 0;
      const up = agree ? rise / T : 0,
        k = 1 - Math.exp(-dt * 22),
        slow = 1 - Math.exp(-dt * 14);
      s.vy += ((up - s.rise) / dt - s.vy) * k;
      s.rise = up;
      s.side = (c.x - home.x) / T;
      s.lean = hips ? (sh.x - hip.x) / T : 0;
      s.feet = Math.min(vis(27), vis(28)) > 0.45 && Math.max(p[27].y, p[28].y) < 1.03;
      const put = (o, x, y, z, seen) => {
        o.vx += ((x - o.x) / dt - o.vx) * slow;
        o.vy += ((y - o.y) / dt - o.vy) * slow;
        o.vz += ((z - o.z) / dt - o.vz) * slow;
        // depth is seen less well, so it counts half for hands. For feet it trembles too much to count at all
        Object.assign(o, { x, y, z, seen, speed: Math.hypot(o.vx, o.vy, o.foot ? 0 : o.vz * 0.5) });
      };
      put(s.head, (X(0) - sh.x) / T, (sh.y - p[0].y) / T, 0, vis(0));
      [15, 16].forEach((i, a) =>
        put(s.hands[a], (X(i) - sh.x) / T, (sh.y - p[i].y) / T, (((p[i].z ?? 0) - sh.z) * asp) / T, vis(i)),
      );
      s.gap = Math.hypot(X(15) - X(16), p[15].y - p[16].y) / T;
      [27, 28].forEach((i, a) => {
        home.f[a] ??= p[i].y;
        put(s.feet_[a], (X(i) - hip.x) / T, (home.f[a] - p[i].y) / T, (((p[i].z ?? 0) - hip.z) * asp) / T, vis(i));
      });
      s.energy +=
        (Math.max(s.hands[0].speed, s.hands[1].speed, Math.abs(s.vy) * 2, s.feet_[0].speed * 0.6, s.feet_[1].speed * 0.6) -
          s.energy) *
        k;
      // where the player stands is learned slowly, and only while nothing is going on
      calm = s.energy < 0.9 && Math.abs(s.rise) < 0.12 ? calm + dt : 0;
      if (++home.k < 7 || calm > 0.35) {
        const q = home.k < 6 ? 0.5 : Math.min(1, dt * 0.8);
        home.y += (sh.y - home.y) * q;
        home.hip += (c.y - home.hip) * q;
        if (Math.abs(s.side) < 0.35) home.x += (c.x - home.x) * q * 0.4;
        [27, 28].forEach((i, a) => (home.f[a] += (p[i].y - home.f[a]) * q));
      }
      s.shape = [
        s.side,
        s.rise * 1.6,
        ...JOINTS.flatMap((i) =>
          vis(i) < 0.3
            ? [NaN, NaN]
            : i < 23
              ? [(X(i) - sh.x) / T, (sh.y - p[i].y) / T]
              : [(X(i) - hip.x) / T, (hip.y - p[i].y) / T],
        ),
      ];
      const by = (i, o, c) => (vis(i) < 0.3 ? [NaN, NaN] : [(X(i) - c.x) / T, (o - p[i].y) / T]);
      s.limbs = [
        [s.hands[0].x, s.hands[0].y, s.hands[0].z, ...by(13, sh.y, sh)],
        [s.hands[1].x, s.hands[1].y, s.hands[1].z, ...by(14, sh.y, sh)],
        [s.feet_[0].x, s.feet_[0].y, s.feet_[0].z, ...by(25, hip.y, hip)],
        [s.feet_[1].x, s.feet_[1].y, s.feet_[1].z, ...by(26, hip.y, hip)],
      ];
      s.ready = home.k > 5;
      return s;
    },
  };
  return r;
}

// Moves as rules. on: it is happening. off: it is over, and may happen again. hold: seconds it has to last. need: 'feet' when they must show.
// To make a new one, write it the same way and give it to moves(): { duck: { on: (s) => s.head.y < 0.2, off: (s) => s.head.y > 0.35 } }
export const MOVES = {
  jump: { on: (s) => s.rise > 0.13 && s.vy > 0.25, off: (s) => s.rise < 0.06, rest: 0.35 },
  squat: { on: (s) => s.rise < -0.24, off: (s) => s.rise > -0.12, hold: 0.16 },
  up: { on: (s) => s.hands.every((h) => h.seen > 0.3 && h.y > 0.45), off: (s) => s.hands.some((h) => h.y < 0.25), hold: 0.05 },
  wide: {
    on: (s) => s.hands.every((h, i) => h.seen > 0.3 && (i ? h.x : -h.x) > 0.66 && Math.abs(h.y) < 0.42),
    off: (s) => s.hands.some((h, i) => (i ? h.x : -h.x) < 0.5),
    hold: 0.08,
  },
  clap: { on: (s) => s.gap < 0.3 && s.hands.every((h) => h.seen > 0.3 && h.y > -0.75), off: (s) => s.gap > 0.55 },
  left: { on: (s) => s.side < -0.5, off: (s) => s.side > -0.28, hold: 0.05 },
  right: { on: (s) => s.side > 0.5, off: (s) => s.side < 0.28, hold: 0.05 },
  leanLeft: { on: (s) => s.lean < -0.21, off: (s) => s.lean > -0.1, hold: 0.08 },
  leanRight: { on: (s) => s.lean > 0.21, off: (s) => s.lean < 0.1, hold: 0.08 },
  kneeLeft: { need: 'feet', on: (s) => s.feet_[0].y - s.feet_[1].y > 0.3 && s.rise < 0.12, off: (s) => s.feet_[0].y < 0.14 },
  kneeRight: { need: 'feet', on: (s) => s.feet_[1].y - s.feet_[0].y > 0.3 && s.rise < 0.12, off: (s) => s.feet_[1].y < 0.14 },
};

// ---- learned moves
const STEPS = 14;
// n postures evenly spread over the time from a to b
function sample(log, a, b, n = STEPS) {
  const out = [];
  let i = 0;
  for (let k = 0; k < n; k++) {
    const t = a + ((b - a) * k) / (n - 1);
    while (i < log.length - 2 && log[i + 1].t < t) i++;
    const p = log[i],
      q = log[i + 1] || p,
      f = q.t > p.t ? clamp((t - p.t) / (q.t - p.t), 0, 1) : 0;
    out.push(p.v.map((x, j) => (Number.isNaN(x) ? q.v[j] : Number.isNaN(q.v[j]) ? x : x + (q.v[j] - x) * f)));
  }
  return out;
}
// how different two moves are, letting one be a little faster or slower in places. w: how much each number matters
function apart(a, b, w) {
  const n = a.length,
    D = Array(n + 1).fill(Infinity);
  D[0] = 0;
  for (let i = 1; i <= n; i++) {
    let diag = D[0];
    D[0] = Infinity;
    for (let j = 1; j <= n; j++) {
      const keep = D[j];
      if (Math.abs(i - j) > 3) D[j] = Infinity;
      else {
        let c = 0,
          m = 0;
        const p = a[i - 1],
          q = b[j - 1];
        for (let k = 0; k < p.length; k++)
          if (!Number.isNaN(p[k]) && !Number.isNaN(q[k])) {
            c += w[k] * (p[k] - q[k]) ** 2;
            m += w[k];
          }
        D[j] = Math.sqrt(c / (m || 1)) + Math.min(diag, D[j], D[j - 1]);
      }
      diag = keep;
    }
  }
  return D[n] / n;
}
// The part of a recording where something happens, from the first real movement to the last
export function cut(log) {
  const e = log.map((q, i) =>
      i ? Math.max(...q.v.map((x, k) => Math.abs(x - log[i - 1].v[k]) || 0)) / Math.max(0.01, q.t - log[i - 1].t) : 0,
    ),
    top = Math.max(...e),
    a = e.findIndex((x) => x > top * 0.22),
    b = e.length - 1 - [...e].reverse().findIndex((x) => x > top * 0.22);
  return top < 0.8 ? null : [log[Math.max(0, a - 1)].t, log[b].t];
}
// ---- quick moves: strokes of one hand or foot, such as a punch, a kick or a swipe
const SETS = 1.3, // torsos a second: faster than this is a stroke, anything slower is fidgeting
  POINTS = 8,
  MATTERS = [1, 1, 0.1, 1, 1]; // hand across, up, toward the camera, and the same for the elbow. Depth is seen badly
const GAP = 0.03,
  SHARE = 0.85,
  off = (a, b) => Math.sqrt(a.reduce((z, x, i) => z + (Number.isNaN(x - b[i]) ? 0 : MATTERS[i] * (x - b[i]) ** 2), 0));
// Follows the limbs and tells when one shoots off and when it arrives. end({ limb, from, to, top }), begin({ limb, t })
function spotter(begin, end) {
  let run = null,
    rested = false,
    was = 9,
    past = [],
    back = null;
  return {
    log: () => past,
    see(s, t) {
      const v = [...s.hands, ...(s.feet ? s.feet_ : [])].map((l) => (l.seen < 0.3 ? 0 : l.speed)),
        top = Math.max(...v);
      past.push({ t, v, l: s.limbs });
      while (past[0].t < t - 1.2) past.shift();
      if (!run) {
        if (top < SETS * 0.75) rested = true;
        // something much faster than the last tremble is a stroke even if the hand never rested
        if ((rested || top > was * 2.2) && top > SETS) {
          run = { t, top, limb: v.indexOf(top) };
          rested = false;
          // the way back from the last stroke is not a new one
          const at = s.limbs[run.limb];
          run.home = back && back.limb === run.limb && t - back.t < 0.9 && off(at, back.p) > GAP ? back : null;
          if (!run.home) begin?.({ limb: run.limb, t });
        }
        return;
      }
      if (top > run.top) {
        run.top = top;
        run.limb = v.indexOf(top);
      }
      // it looked like the way back, but it is going out again
      if (
        run.home &&
        off(s.limbs[run.limb], run.home.p) > (run.least = Math.min(run.least ?? 9, off(s.limbs[run.limb], run.home.p))) + 0.12
      ) {
        run.home = null;
        begin?.({ limb: run.limb, t });
      }
      if ((top > run.top * 0.7 || t - run.t < 0.18) && t - run.t < 0.55) return;
      const i = past.findIndex((q) => q.t >= run.t);
      // the trunk turns and carries the other hand along: the one that went furthest made the stroke
      if (run.limb < 2) {
        const f = past[Math.max(0, i - 2)].l;
        run.limb = off(s.limbs[0], f[0]) > off(s.limbs[1], f[1]) ? 0 : 1;
      }
      let k = Math.max(0, i);
      while (k > 0 && run.t - past[k].t < 0.25 && past[k - 1].v[run.limb] > Math.min(0.5, run.top * 0.15)) k--;
      k = Math.max(0, k - 1);
      const a = past[k].l[run.limb],
        b = s.limbs[run.limb],
        h = run.home;
      if (!(h && h.limb === run.limb && off(b, h.p) < off(a, h.p) * SHARE)) {
        const way = path(past, run.limb, past[k].t, t);
        // a tremble is fast too, but it goes nowhere
        if (Math.max(...way.map((q) => off(q, way[0]))) < 0.16) return void ((was = run.top), (run = null));
        end({ limb: run.limb, from: past[k].t, to: t, top: run.top, path: way });
        back = { limb: run.limb, t, p: a };
      }
      was = run.top;
      run = null;
    },
  };
}
// the way a limb went, as steps from where it set off
function path(log, limb, a, b) {
  const p = sample(
    log.map((q) => ({ t: q.t, v: q.l[limb] })),
    a,
    b,
    POINTS,
  );
  return p.map((q) => q.map((x, j) => x - p[0][j]));
}
// The one stroke in a recording: the fastest
function stroke(log) {
  let best = null;
  const s = spotter(null, (e) => {
    if (!best || e.top > best.top) best = e;
  });
  for (const q of log) s.see({ hands: q.h.slice(0, 2), feet_: q.h.slice(2), feet: q.h.length > 2, limbs: q.l }, q.t);
  return best;
}
const heavy = (n) => Array.from({ length: n }, (_, i) => MATTERS[i]);
// shown as in train(), for strokes
function trainQuick(shown, keep) {
  const report = { people: new Set(), moves: {} },
    all = [];
  for (const [name, list] of Object.entries(shown)) {
    const good = list.map(({ who = '', log }) => ({ who, name, ...stroke(log) })).filter((q) => q.path);
    report.moves[name] = { shown: list.length, used: good.length };
    if (good.length < 2) continue;
    all.push(...good);
    for (const q of good) report.people.add(q.who);
  }
  const names = [...new Set(all.map((q) => q.name))],
    many = report.people.size > 1,
    w = heavy(5),
    out = {},
    r3 = (x) => (Number.isNaN(x) ? null : +x.toFixed(3)),
    // how far a stroke is from a move, by its two nearest examples from other people
    far = (q, name) =>
      nearest(
        all
          .filter((z) => z.name === name && z.limb === q.limb && z !== q && !(many && z.who === q.who))
          .map((z) => apart(q.path, z.path, w)),
      );
  for (const name of names) {
    const mine = all.filter((q) => q.name === name),
      own = mine
        .map((q) => far(q, name))
        .filter((x) => x < Infinity)
        .sort((a, b) => a - b),
      size =
        mine.reduce(
          (z, q) =>
            z +
            apart(
              q.path,
              q.path.map((p) => p.map(() => 0)),
              w,
            ),
          0,
        ) / mine.length;
    out[name] = {
      quick: true,
      near: r3(clamp((own[Math.floor(own.length * 0.8)] ?? size * 0.4) * 2, size * 0.35, size * 0.8)),
      takes: spread(mine, keep).map((q) => ({ limb: q.limb, path: q.path.map((p) => p.map(r3)) })),
    };
  }
  for (const name of names) {
    const row = Object.assign(report.moves[name], { right: 0, mistaken: {} });
    for (const q of all.filter((z) => z.name === name)) {
      const best = names.map((n) => [far(q, n), n]).sort((a, b) => a[0] - b[0])[0],
        k = best[0] > out[best[1]].near * 1.3 ? 'nothing' : best[1];
      if (k === name) row.right++;
      else row.mistaken[k] = (row.mistaken[k] || 0) + 1;
    }
    row.score = +(row.right / row.used).toFixed(2);
  }
  report.people = report.people.size;
  return { moves: out, report };
}
const nearest = (l) => {
  l.sort((a, b) => a - b);
  return l.length ? (l[0] + (l[1] ?? l[0])) / 2 : Infinity;
};
const spread = (l, keep) => {
  const n = Math.min(keep, l.length);
  return Array.from({ length: n }, (_, i) => l[Math.floor((i * l.length) / n)]);
};

// Learns from people. shown: { jab: [{ who: 'Ana', log }, ...], cross: [...] }, where a log is what recorder() gave back.
// Every move needs two takes or more; several people make it work for people it has never seen.
// quick: for strokes such as a punch, a kick or a swipe. They are told apart when the hand or foot arrives, not after it has come back.
// Answers { moves, report }: `moves` goes into a game as JSON, `report` says how well each move was told apart, tried on takes it had not seen.
export function train(shown, { keep = 9, quick = false } = {}) {
  if (quick) return trainQuick(shown, keep);
  const sets = {},
    report = { people: new Set(), moves: {} };
  for (const [name, list] of Object.entries(shown)) {
    const good = list.map(({ who = '', log }) => ({ who, log, cut: cut(log) })).filter((q) => q.cut);
    report.moves[name] = { shown: list.length, used: good.length };
    if (good.length < 2) continue;
    for (const q of good) {
      q.m = sample(q.log, ...q.cut);
      report.people.add(q.who);
    }
    const dims = good[0].m[0].length;
    // a number matters when it changes during the move, and does so in the same way every time
    const w = Array.from({ length: dims }, (_, k) => {
      const mean = Array.from({ length: STEPS }, (_, i) => {
          const v = good.map((q) => q.m[i][k]).filter((x) => !Number.isNaN(x));
          return v.length > good.length / 2 ? v.reduce((z, x) => z + x, 0) / v.length : NaN;
        }),
        m = mean.reduce((z, x) => z + x, 0) / STEPS,
        range = Math.sqrt(mean.reduce((z, x) => z + (x - m) ** 2, 0) / STEPS),
        noise = Math.sqrt(
          good.reduce((z, q) => z + q.m.reduce((y, p, i) => y + (Number.isNaN(p[k]) ? 0 : (p[k] - mean[i]) ** 2), 0), 0) /
            (good.length * STEPS),
        );
      return Number.isNaN(range + noise) ? 0 : +(0.04 + range / (noise + 0.12)).toFixed(3);
    });
    sets[name] = { good, w, len: good.reduce((z, q) => z + q.cut[1] - q.cut[0], 0) / good.length };
  }
  const names = Object.keys(sets),
    many = report.people.size > 1,
    // how far a take is from a move, leaving out the take itself and, with several people, everything that person did
    far = (q, name) =>
      Math.min(
        Infinity,
        ...sets[name].good.filter((z) => z !== q && !(many && z.who === q.who)).map((z) => apart(q.m, z.m, sets[name].w)),
      );
  const out = {},
    r3 = (x) => (Number.isNaN(x) ? null : +x.toFixed(3));
  for (const name of names) {
    const { good, w, len } = sets[name],
      own = good
        .map((q) => far(q, name))
        .filter((x) => x < Infinity)
        .sort((a, b) => a - b),
      still = Math.min(
        ...good.flatMap(({ m }) =>
          [m[0], m[STEPS - 1]].map((p) =>
            apart(
              m,
              m.map(() => p),
              w,
            ),
          ),
        ),
      ),
      others = Math.min(Infinity, ...names.filter((n) => n !== name).flatMap((n) => sets[n].good.map((q) => far(q, name)))),
      usual = own[Math.floor(own.length * 0.85)] ?? still * 0.4;
    // the line is drawn between this move and whatever comes closest: another move, or doing nothing
    sets[name].near = clamp(Math.min(usual * 1.7, (usual + others) / 2), still * 0.3, still * 0.62);
    out[name] = { len: r3(len), near: r3(sets[name].near), w, takes: spread(good, keep).map((q) => q.m.map((p) => p.map(r3))) };
  }
  for (const name of names) {
    const row = Object.assign(report.moves[name], { right: 0, mistaken: {} });
    for (const q of sets[name].good) {
      const best = names.map((n) => [far(q, n) / sets[n].near, n]).sort((a, b) => a[0] - b[0])[0];
      if (best[0] > 1) row.mistaken.nothing = (row.mistaken.nothing || 0) + 1;
      else if (best[1] === name) row.right++;
      else row.mistaken[best[1]] = (row.mistaken[best[1]] || 0) + 1;
    }
    row.score = +(row.right / row.used).toFixed(2);
  }
  report.people = report.people.size;
  return { moves: out, report };
}

// want: names from MOVES, and/or { name: rule }, and/or { name: learned }. on({ name, t, sure, s }) once for each time it happens
// begin({ limb, t, s }) comes the moment a quick stroke sets off, before anyone knows which one it is: make the sound and the swing there
export function moves(want, on, begin) {
  const eye = signals(),
    rules = [],
    known = [],
    strokes = [],
    log = [];
  const add = (name, m) => {
    if (m.quick)
      strokes.push({
        name,
        near: m.near,
        takes: m.takes.map((q) => ({ limb: q.limb, path: q.path.map((p) => p.map((x) => x ?? NaN)) })),
      });
    else if (m.takes)
      known.push({
        name,
        ...m,
        takes: m.takes.map((a) => a.map((p) => p.map((x) => x ?? NaN))),
        best: Infinity,
        at: 0,
        busy: 0,
        free: true,
      });
    else if (m.on) rules.push({ name, hold: 0, rest: 0.25, ...m, since: null, armed: false, last: -9 });
    else throw Error(`${name} is not a move`);
  };
  for (const q of [want].flat())
    if (typeof q === 'string') {
      if (!MOVES[q]) throw Error(`no move called ${q}. There are: ${Object.keys(MOVES).join(', ')}`);
      add(q, MOVES[q]);
    } else for (const [k, m] of Object.entries(q)) add(k, m);
  const LIMBS = ['left hand', 'right hand', 'left foot', 'right foot'],
    w = heavy(5),
    hands = spotter(
      (e) => begin?.({ limb: LIMBS[e.limb], t: e.t, s: eye.s }),
      (e) => {
        const odds = strokes
            .map((q) => [nearest(q.takes.filter((z) => z.limb === e.limb).map((z) => apart(e.path, z.path, w))), q])
            .filter(([d]) => d < Infinity)
            .sort((a, b) => a[0] - b[0]),
          [d, q] = odds[0] || [Infinity];
        // name is null when it is like nothing it was taught. sure: how much better than the second best, 0 to 1
        on({
          name: q && d < q.near * 1.3 ? q.name : null,
          limb: LIMBS[e.limb],
          quick: true,
          t: e.to,
          sure: +clamp(1 - d / (odds[1]?.[0] ?? d * 3), 0, 1).toFixed(2),
          odds: Object.fromEntries(odds.map(([x, z]) => [z.name, +(d / x).toFixed(2)])),
          power: e.top,
          stroke: { limb: e.limb, path: e.path }, // keep it as one more example: { quick: true, near, takes: [stroke, ...] }
          s: eye.s,
        });
      },
    );
  const r = {
    s: eye.s,
    add,
    // other examples for the quick moves, while playing: what the game has learned from this player
    relearn(taught) {
      strokes.length = 0;
      for (const [k, m] of Object.entries(taught)) if (m.quick) add(k, m);
    },
    // which moves are going on right now
    is: (name) => rules.some((q) => q.name === name && q.going),
    reset() {
      eye.reset();
      log.length = 0;
      for (const q of rules) Object.assign(q, { since: null, armed: false, going: false });
      for (const q of known) Object.assign(q, { best: Infinity, busy: 0 });
    },
    // raw: the 33 points as they come (all.raw[i] in ui.js), t in seconds
    see(raw, asp, t) {
      const s = eye.see(raw, asp, t);
      if (!s.ready) return s;
      for (const q of rules) {
        if (q.need === 'feet' && !s.feet) continue;
        if (q.going || !q.armed) {
          if (q.off(s)) {
            q.going = false;
            q.armed = true;
            q.since = null;
          }
        }
        if (q.armed && !q.going) {
          if (!q.on(s)) q.since = null;
          else {
            q.since ??= t;
            if (t - q.since >= q.hold && t - q.last > q.rest) {
              q.going = true;
              q.last = t;
              on({ name: q.name, t, sure: 1, s });
            }
          }
        }
      }
      if (known.length) {
        log.push({ t, v: s.shape });
        while (log[0].t < t - 4) log.shift();
        // each learned move is compared with the last moments at three speeds. It counts when the likeness stops growing
        let hit = null;
        for (const q of known) {
          let d = Infinity;
          for (const k of [0.78, 1, 1.28]) {
            const a = t - q.len * k;
            if (log[0].t > a) continue;
            const m = sample(log.slice(Math.max(0, log.findIndex((z) => z.t >= a) - 1)), a, t);
            for (const z of q.takes) d = Math.min(d, apart(m, z, q.w));
          }
          const sure = 1 - d / q.near;
          if (d > q.near * 1.15) q.free = true; // it has to be over before it can happen again
          if (t < q.busy || !q.free) continue;
          if (sure > 0 && d < q.best) {
            q.best = d;
            q.at = t;
          } else if (q.best < Infinity && (d > q.best * 1.04 || t - q.at > 0.12)) {
            const z = 1 - q.best / q.near;
            q.best = Infinity;
            if (!hit || z > hit.sure) hit = { q, sure: z };
          }
        }
        // two learned moves that look alike: only the nearer one counts
        if (hit) {
          for (const q of known) {
            q.busy = t + (q === hit.q ? q.len * 0.5 : 0.25);
            q.best = Infinity;
          }
          hit.q.free = false;
          on({ name: hit.q.name, t, sure: +hit.sure.toFixed(2), s });
        }
      }
      if (strokes.length) hands.see(s, t);
      return s;
    },
  };
  return r;
}
// Remembers what the body does, for train()
export function recorder() {
  const eye = signals();
  let log = [],
    live = false;
  return {
    s: eye.s,
    see(raw, asp, t) {
      const s = eye.see(raw, asp, t);
      if (live && s.shape)
        log.push({
          t,
          v: s.shape,
          l: s.limbs,
          h: [...s.hands, ...(s.feet ? s.feet_ : [])].map(({ speed, seen }) => ({ speed, seen })),
        });
      return s;
    },
    start() {
      log = [];
      live = true;
    },
    stop() {
      live = false;
      return log;
    },
  };
}
