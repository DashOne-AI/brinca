// From a whole body in front of the camera to football. Everything is measured in torsos, so it works the same for tall and small people.
// Screen sides are as in a mirror: your right is on the right. Leg 0 is your left, leg 1 your right.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function reader(on) {
  let T = 0,
    last = 0,
    home = null,
    low = [0, 0],
    lowK = [0, 0],
    base = 0;
  const legs = [0, 1].map(() => ({ y: 0, k: 0, x: 0, vy: 0, vk: 0, vx: 0, up: null, armed: true, at: -9 }));
  const s = {
    ready: false,
    feet: false,
    hands: [
      { x: -0.6, y: -0.5 },
      { x: 0.6, y: -0.5 },
    ],
    foot: [
      { x: -0.2, y: 0 },
      { x: 0.2, y: 0 },
    ],
    knee: [0, 0],
    shift: 0,
    lean: 0,
    duck: 0,
    up: false,
    head: { x: 0, y: 0, v: 0 },
    seen: -9,
  };
  const r = {
    state: s,
    reset() {
      T = 0;
      home = null;
      low = [0, 0];
      lowK = [0, 0];
      s.ready = false;
      for (const l of legs) Object.assign(l, { up: null, armed: true, at: -9 });
    },
    center() {
      home = null;
    },
  };
  // raw: the points as they come, for speed. body: the steadied ones, for where you stand
  r.see = (raw, body, asp, t) => {
    const dt = clamp(t - last, 0.01, 0.3);
    last = t;
    const p = raw,
      vis = (i) => p[i].visibility ?? 1,
      m = (q, a, b) => ({ x: (1 - (q[a].x + q[b].x) / 2) * asp, y: (q[a].y + q[b].y) / 2 }),
      sh = m(p, 11, 12),
      hip = m(p, 23, 24),
      tor = Math.hypot(sh.x - hip.x, sh.y - hip.y);
    if (!T || t - s.seen > 1.5) {
      T = tor;
    }
    T += (tor - T) * Math.min(1, dt * (tor > T ? 2 : 0.25));
    s.seen = t;
    s.feet = Math.min(vis(27), vis(28)) > 0.45 && Math.max(p[27].y, p[28].y) < 1.02 && p[23].y < 0.95;
    const b = body?.points || p,
      bs = m(b, 11, 12),
      bh = m(b, 23, 24),
      nose = { x: (1 - b[0].x) * asp, y: b[0].y };
    if (!home) home = { x: bh.x, y: bh.y, nose: nose.y };
    const calm = legs.every((l) => l.y < 0.1);
    if (calm) {
      const k = Math.min(1, dt * 0.25);
      if (Math.abs(bh.x - home.x) < T * 0.3) home.x += (bh.x - home.x) * k;
      home.y += (bh.y - home.y) * k * 2;
      home.nose += (nose.y - home.nose) * k * 2;
    }
    s.shift = (bh.x - home.x) / T;
    s.lean = (bs.x - bh.x) / T;
    s.duck = (bs.y - bh.y + T) / T;
    const hy = (home.nose - nose.y) / T;
    s.head.v = (hy - s.head.y) / dt;
    s.head.y = hy;
    s.head.x = (nose.x - bh.x) / T;
    s.hands = [15, 16].map((i, a) => ({
      x: ((1 - b[i].x) * asp - bs.x) / T,
      y: (bs.y - b[i].y) / T,
      ok: (b[i].visibility ?? 1) > 0.3,
    }));
    s.up = s.hands.every((h) => h.ok && h.y > 0.12);
    // how high each foot and knee is above where it stands. Bending both knees is not a kick, so what both share is taken away
    const raise = [],
      kn = [];
    for (const a of [0, 1]) {
      const f = (p[27 + a].y * 0.6 + p[31 + a].y * 0.4 - hip.y) / T,
        k = (p[25 + a].y - hip.y) / T;
      if (!low[a]) {
        low[a] = f;
        lowK[a] = k;
      }
      low[a] = f > low[a] ? low[a] + (f - low[a]) * Math.min(1, dt * 4) : low[a] + (f - low[a]) * dt * 0.12;
      lowK[a] = k > lowK[a] ? lowK[a] + (k - lowK[a]) * Math.min(1, dt * 4) : lowK[a] + (k - lowK[a]) * dt * 0.12;
      raise.push(Math.max(0, low[a] - f));
      kn.push(Math.max(0, lowK[a] - k));
    }
    const both = Math.min(...raise),
      bothK = Math.min(...kn);
    for (const a of [0, 1]) {
      const l = legs[a],
        y = raise[a] - both,
        k = kn[a] - bothK,
        x = ((1 - (p[27 + a].x * 0.5 + p[31 + a].x * 0.5)) * asp - hip.x) / T - (a ? 0.16 : -0.16);
      l.vy = (y - l.y) / dt;
      l.vk = (k - l.k) / dt;
      l.vx = (x - l.x) / dt;
      l.y = y;
      l.k = k;
      l.x = x;
      s.foot[a] = { x: x + (a ? 0.16 : -0.16), y };
      s.knee[a] = k;
      // a leg going back for the swing lifts the foot too. What tells the kick itself is the knee coming up and the foot coming toward the camera
      const ok = vis(27 + a) > 0.35,
        z = (p[27 + a].z - (p[23].z + p[24].z) / 2) / T;
      if (y < 0.06 && k < 0.06) l.z = l.z === undefined ? z : l.z + (z - l.z) * Math.min(1, dt * 1.5);
      const near = clamp(((l.z ?? z) - z) * 0.13, -0.3, 0.4),
        go = k + near,
        vg = (go - (l.go || 0)) / dt;
      l.go = go;
      if (!l.armed && ((go < 0.12 && t - l.at > 0.18) || t - l.at > 1)) l.armed = true;
      if (!l.up && l.armed && ok && go > 0.17 && y > 0.04 && vg > 0.4) {
        l.up = { t, x, y, k, go, v: 0 };
        l.armed = false;
        l.at = t;
        on('lift', { leg: a, knee: k > 0.3 && y < k * 1.35, t });
      }
      if (l.up) {
        const u = l.up,
          v = Math.hypot(l.vy, l.vx, vg * 0.8);
        u.v = Math.max(u.v, v);
        const e = t - u.t;
        if (go >= u.go) {
          u.go = go;
          u.x = x;
          u.y = y;
          u.k = k;
        }
        if (e > 0.04 && (vg < u.v * 0.12 || e > 0.26)) {
          on('kick', { leg: a, x: u.x, lift: u.y, knee: u.k, power: clamp((u.v - 1.5) / 6, 0, 1), v: u.v, t });
          l.up = null;
        }
      }
    }
    s.ready = s.feet;
    return s;
  };
  return r;
}
// where a kick goes: side to side by where the foot swings, height by how high it ends
export const aimOf = (k) => ({
  x: clamp(k.x * 3.5, -3.6, 3.6),
  y: clamp(0.18 + (k.lift - 0.32) * 3.2, 0.14, 2.9),
  power: clamp((k.v - 4) / 12, 0, 1),
});
