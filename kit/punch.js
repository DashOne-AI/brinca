// From a body in front of the camera to boxing. It follows the head (where it is and where it looks), the posture (shoulders, spine, hips,
// which foot leads) and both arms. A small network trained on simulated boxers (brain.js) looks at the last third of a second of all that:
// it calls a punch as soon as it is clear, then settles which one it was while the arm finishes.
import { layers, mean, dev, anchors, stance, version } from './brain.js';
export const KINDS = ['straight', 'body', 'over', 'hook', 'bodyhook', 'upper'],
  NT = 9,
  DT = 0.036;
const PTS = [0, 2, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24]; // nose, eyes, ears, mouth, shoulders, elbows, wrists, knuckles, hips
const last = layers[2],
  own = { w: Float32Array.from(last.w), b: Float32Array.from(last.b) },
  H = 48,
  K = 7;
const soft = (h, w, b) => {
  const o = new Array(K);
  let hi = -1e9,
    s = 0;
  for (let j = 0; j < K; j++) {
    let v = b[j];
    for (let i = 0; i < H; i++) v += h[i] * w[i * K + j];
    o[j] = v;
    if (v > hi) hi = v;
  }
  for (let j = 0; j < K; j++) s += o[j] = Math.exp(o[j] - hi);
  for (let j = 0; j < K; j++) o[j] /= s;
  return o;
};
export function think(x) {
  let v = new Float32Array(x.length);
  for (let i = 0; i < v.length; i++) v[i] = (x[i] - mean[i]) / dev[i];
  for (let k = 0; k < 2; k++) {
    const { w, b } = layers[k],
      n = b.length,
      y = new Float32Array(n);
    for (let i = 0; i < v.length; i++) {
      const a = v[i];
      if (a) for (let j = 0, q = i * n; j < n; j++) y[j] += a * w[q + j];
    }
    for (let j = 0; j < n; j++) y[j] = Math.max(0, y[j] + b[j]);
    v = y;
  }
  return { h: v, p: soft(v, own.w, own.b) };
}

// ---- learning how this person punches: only the last step of the network moves, and never far
let lessons = [];
const study = () => {
  own.w.set(last.w);
  own.b.set(last.b);
  if (lessons.length < 6) return; // read well enough already: changing it would only add noise
  const all = lessons.map((l) => ({ ...l, g: 1.6 })).concat(anchors.map(([k, h]) => ({ k, h, g: k ? 1 : 4 }))),
    n = all.reduce((s, a) => s + a.g, 0);
  for (let e = 0; e < 160; e++) {
    const gw = new Float32Array(H * K),
      gb = new Float32Array(K);
    for (const { h, k, g } of all) {
      const p = soft(h, own.w, own.b);
      for (let j = 0; j < K; j++) {
        const d = ((p[j] - (j === k ? 1 : 0)) * g) / n;
        gb[j] += d;
        for (let i = 0; i < H; i++) if (h[i]) gw[i * K + j] += d * h[i];
      }
    }
    for (let i = 0; i < gw.length; i++) own.w[i] -= 0.035 * (gw[i] + 0.02 * (own.w[i] - last.w[i]));
    for (let j = 0; j < K; j++) own.b[j] -= 0.035 * (gb[j] + 0.02 * (own.b[j] - last.b[j]));
  }
};
export const teacher = {
  add(h, kind) {
    lessons.push({ h: Array.from(h, (v) => +v.toFixed(3)), k: 1 + KINDS.indexOf(kind) });
    if (lessons.length > 72) lessons.shift();
  },
  study,
  save: () => JSON.stringify({ version, lessons }),
  load(s) {
    try {
      const d = JSON.parse(s);
      if (d?.version === version && Array.isArray(d.lessons)) {
        lessons = d.lessons.filter((l) => l.h?.length === H && l.k > 0 && l.k < K);
        study();
      }
    } catch {
      /* start from the general one */
    }
  },
  clear() {
    lessons = [];
    study();
  },
  get count() {
    return lessons.length;
  },
};

export function reader(onPunch, onSettle = () => {}) {
  let past = [],
    scale = 0,
    home = null,
    id = 0,
    lean = [];
  const arms = [0, 1].map(() => ({ last: -9, armed: true, cur: null }));
  const state = {
    x: 0,
    duck: 0,
    back: 0,
    step: 0,
    guard: 0,
    up: false,
    hands: [
      { x: -0.3, y: 0.1 },
      { x: 0.3, y: 0.1 },
    ],
    head: { yaw: 0, pitch: 0, roll: 0 },
    spine: 0,
    turn: 0,
    seen: -9,
    lead: null,
  };
  const r = {
    state,
    reset() {
      past = [];
      scale = 0;
      home = null;
      lean = [];
      state.lead = null;
      state.now = null;
      for (const a of arms) Object.assign(a, { last: -9, armed: true, cur: null });
    },
    set home(h) {
      home = h;
    },
    get home() {
      return home;
    },
  };
  const feat = (a, t) => {
    const x = new Float32Array(NT * 16),
      sg = a ? -1 : 1,
      o = 1 - a,
      J = [11 + a, 13 + a, 9 + a, 7 + o, 0, 11 + o, 15 + a];
    let i = past.length - 1;
    for (let k = 0; k < NT; k++) {
      const u = Math.max(t - k * DT, past[0].t);
      while (i > 0 && past[i].t > u) i--;
      const A = past[i],
        B = past[Math.min(i + 1, past.length - 1)],
        f = B.t > A.t ? (u - A.t) / (B.t - A.t) : 0;
      const v = (F, m) => {
        const p = F.p,
          s = 7 + a;
        if (m < 14) {
          const j = J[m >> 1];
          return m & 1 ? (p[j * 2 + 1] - p[s * 2 + 1]) / F.s : ((p[j * 2] - p[s * 2]) * sg) / F.s;
        }
        return m === 14 ? ((p[0] - (p[6] + p[8]) / 2) * sg) / F.s : (p[1] - (p[7] + p[9]) / 2) / F.s;
      };
      for (let m = 0; m < 16; m++) {
        const q = v(A, m);
        x[k * 16 + m] = f ? q + (v(B, m) - q) * f : q;
      }
    }
    return x;
  };
  const settle = (a, A) => {
    const c = A.cur;
    if (!c) return;
    A.cur = null;
    let k = 1;
    for (let i = 2; i < K; i++) if (c.sum[i] > c.sum[k]) k = i;
    const s = c.sum.slice(1).reduce((q, v) => q + v, 0) || 1;
    onSettle({
      id: c.id,
      sure: 1 - c.sum[0] / (c.sum[0] + s),
      hand: a,
      kind: KINDS[k - 1],
      first: c.kind,
      t: c.t,
      h: c.h,
      odds: Object.fromEntries(KINDS.map((n, i) => [n, c.sum[i + 1] / s])),
    });
  };
  // raw: the points as they come, for speed. body: the steadied ones, for where the head is
  r.see = (raw, body, asp, t) => {
    if (past.length && t - past[past.length - 1].t > 0.6) past = [];
    const p = new Float32Array(34);
    PTS.forEach((i, j) => {
      p[j * 2] = raw[i].x * asp;
      p[j * 2 + 1] = raw[i].y;
    });
    const sx = (p[14] + p[16]) / 2,
      sy = (p[15] + p[17]) / 2,
      w = Math.max(
        Math.hypot(p[14] - p[16], p[15] - p[17]),
        Math.hypot(sx - (p[30] + p[32]) / 2, sy - (p[31] + p[33]) / 2) * 0.72,
      );
    scale = scale ? Math.max(w, scale * 0.998) : w;
    past.push({ t, p, s: scale });
    while (past.length > 3 && past[1].t < t - 0.4) past.shift();
    if (past.length > 4)
      for (const a of [0, 1]) {
        const A = arms[a],
          { p: o, h } = think(feat(a, t)),
          q = 1 - o[0];
        let k = 1;
        for (let i = 2; i < K; i++) if (o[i] > o[k]) k = i;
        if (A.cur) {
          const e = t - A.cur.t;
          if (e <= 0.1) {
            const g = 1 + 40 * e;
            for (let i = 0; i < K; i++) A.cur.sum[i] += o[i] * g;
            if (q > 0.5) A.cur.h = h;
          } else settle(a, A);
        }
        if (!A.armed) {
          if ((q < 0.4 && t - A.last > 0.12) || t - A.last > 0.45) A.armed = true;
          else continue;
        }
        if (q > ((state.rush || 0) > 1.3 ? 0.82 : 0.62) && o[k] > 0.34) {
          settle(a, A);
          const m = 11 + a,
            B = past[Math.max(0, past.length - 4)],
            v = Math.hypot(p[m * 2] - B.p[m * 2], p[m * 2 + 1] - B.p[m * 2 + 1]) / scale / Math.max(0.03, t - B.t);
          A.last = t;
          A.armed = false;
          A.cur = { id: ++id, t, kind: KINDS[k - 1], sum: o.slice(), h };
          onPunch({ id, hand: a, kind: KINDS[k - 1], t, snap: Math.max(0.8, Math.min(1.3, 0.7 + v / 14)) });
        }
      }
    if (!body) return state;
    const b = body.points,
      m = (i, j) => ({ x: 1 - (b[i].x + b[j].x) / 2, y: (b[i].y + b[j].y) / 2 }),
      see = (i) => b[i].visibility ?? 1,
      sh = m(11, 12),
      hip = m(23, 24),
      ear = m(7, 8),
      W = home?.w || body.wide,
      nose = { x: 1 - b[0].x, y: b[0].y },
      ears = Math.hypot((b[7].x - b[8].x) * asp, b[7].y - b[8].y),
      span = Math.hypot((b[11].x - b[12].x) * asp, b[11].y - b[12].y),
      busy = t - Math.max(arms[0].last, arms[1].last) < 0.3,
      hips = Math.min(see(23), see(24)) > 0.5 && hip.y < 1.03;
    // the head: turned, nodded, tilted. The middle of the ears is a steadier place than the nose, which moves when it turns
    const e = Math.max(0.02, ears),
      at = { x: ear.x * 0.65 + nose.x * 0.35, y: ear.y * 0.65 + nose.y * 0.35 };
    state.head = {
      yaw: Math.max(-1, Math.min(1, ((nose.x - ear.x) * asp) / e)),
      pitch: Math.max(-1, Math.min(1, (nose.y - ear.y) / e)),
      roll: Math.atan2(b[2].y - b[5].y, Math.max(0.001, (b[2].x - b[5].x) * asp)),
      x: at.x,
      y: at.y,
      r: Math.max(e, W * 0.38) * 0.75,
    };
    state.spine = hips ? ((sh.x - hip.x) * asp) / W : 0;
    state.turn = 1 - span / Math.max(span, scale);
    const hand = [
        [15, 19],
        [16, 20],
      ].map(([i, j]) => {
        const q = m(i, j);
        return {
          x: ((q.x - sh.x) * asp) / W,
          y: (sh.y - q.y) / W,
          n: Math.hypot((q.x - at.x) * asp, q.y - at.y) / W,
          ok: see(i) > 0.25,
        };
      }),
      neck = (sh.y - at.y) / W,
      old = state.now,
      dt = Math.max(0.02, t - state.seen);
    if (old) state.rush = Math.max((state.rush || 0) * 0.6, Math.hypot((at.x - old.x) * asp, at.y - old.y) / W / dt);
    state.now = { x: at.x, y: at.y, w: body.wide, ears, span, neck, hx: hips ? hip.x : null };
    state.hands = hand;
    state.seen = t;
    const high = hand.map((h) => h.ok && h.n < 1.15 && h.y > -0.28),
      low = hand.map((h) => h.ok && h.y < -0.22 && h.y > -1.5 && Math.abs(h.x) < 0.8);
    state.up = high[0] && high[1];
    state.guard = state.up ? 1 : low[0] && low[1] ? 2 : 0;
    // which shoulder leads, from how the body stands in guard
    if (state.up && !busy && (state.rush || 0) < 0.8) {
      const F = past[past.length - 1],
        q = (i, k) => F.p[i * 2 + k],
        S = F.s,
        v = [
          q(0, 0) - sx,
          q(0, 1) - sy,
          q(0, 0) - (q(3, 0) + q(4, 0)) / 2,
          q(0, 1) - (q(3, 1) + q(4, 1)) / 2,
          sx - (q(15, 0) + q(16, 0)) / 2,
          sy - (q(15, 1) + q(16, 1)) / 2,
          q(7, 0) - q(8, 0),
          q(7, 1) - q(8, 1),
          q(15, 0) - q(16, 0),
          q(15, 1) - q(16, 1),
          q(11, 0) - q(7, 0),
          q(11, 1) - q(7, 1),
          q(12, 0) - q(8, 0),
          q(12, 1) - q(8, 1),
          q(9, 0) - q(7, 0),
          q(9, 1) - q(7, 1),
          q(10, 0) - q(8, 0),
          q(10, 1) - q(8, 1),
        ];
      let s = stance.b;
      v.forEach((x, i) => {
        s += ((x / S - stance.m[i]) / stance.d[i]) * stance.w[i];
      });
      lean.push(s);
      if (lean.length > 45) lean.shift();
      if (lean.length > 9) {
        const g = lean.slice().sort((x, y) => x - y)[lean.length >> 1];
        state.lead = g < -stance.sure ? 0 : g > stance.sure ? 1 : state.lead;
      }
    }
    if (home) {
      state.x = ((at.x - home.x) * asp) / W;
      state.duck = (at.y - home.y) / W;
      state.step = hips && home.hx !== null ? ((hip.x - home.hx) * asp) / W : 0;
      const away = 1 - span / home.span + (1 - ears / home.ears) * 0.7 + (home.neck - neck) * 1.2;
      state.back =
        !busy && Math.abs(state.x) < 0.36 && state.duck < 0.4 && away > 0.165
          ? Math.min(1, state.back + 0.5)
          : Math.max(0, state.back - 0.4);
      if (Math.abs(state.x) < 0.3 && Math.abs(state.duck) < 0.25) {
        home.x += (at.x - home.x) * 0.012;
        home.y += (at.y - home.y) * 0.008;
        for (const k of ['ears', 'span', 'neck']) home[k] += (state.now[k] - home[k]) * 0.01;
        if (hips) home.hx = home.hx === null ? hip.x : home.hx + (hip.x - home.hx) * 0.012;
      } else if (Math.abs(state.step) > 0.45 && Math.abs(state.x - state.step) < 0.25) {
        home.x += (at.x - home.x) * 0.05;
        home.hx += (hip.x - home.hx) * 0.05;
      } // walked to a new place
    }
    return state;
  };
  return r;
}
// A slip leans the head off the line; when the hips go along it is a step to the side, which also gets you out of the way.
export const dodge = (s) => {
  const d = s.duck > 0.4,
    side = Math.abs(s.x) > 0.34,
    walk = side && !d && Math.abs(s.x - (s.step || 0)) < 0.15 && Math.abs(s.step) > 0.25;
  return d && side ? 'roll' : d ? 'duck' : walk ? 'step' : side ? 'slip' : s.back >= 1 ? 'back' : '';
};
