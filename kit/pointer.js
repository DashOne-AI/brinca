// One hand as a pointer, made to be steady. The body tells where the hand is; everything that trembles (how wide the shoulders look,
// where the chest is) is averaged over a long time, so only the hand itself moves the pointer.
const ease = (hz, dt) => 1 / (1 + 1 / (6.283 * hz * dt)),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function pointer() {
  const h = { side: null, who: null, x: 0.5, y: 0.5, live: false, seen: 9, up: [0, 0], turn: 0 };
  let wide = 0,
    cx = 0,
    cy = 0,
    fx = 0,
    fy = 0,
    vx = 0,
    vy = 0,
    last = 0,
    fresh = true,
    other = 0;
  const raise = (p, a) => {
    const w = p[15 + a];
    return (w.visibility ?? 1) > 0.45 && w.y < 1.02;
  };
  h.reset = () => {
    Object.assign(h, { side: null, who: null, live: false, seen: 9, up: [0, 0], turn: 0 });
    fresh = true;
    other = 0;
    wide = 0;
  };
  // raised: the hand is at least as high as the chest
  const high = (b, a, k = 0.45) => {
    const p = b.points;
    return raise(p, a) && p[15 + a].y < (p[11].y + p[12].y) / 2 + b.wide * k;
  };
  // before starting: which person lifts which hand. Answers how long it has been up
  h.choose = (people, dt) => {
    let best = 0;
    for (const b of people)
      for (const a of [0, 1])
        if (high(b, a, -0.05)) {
          const same = h.who === b.id && h.side === a;
          if (same) {
            h.turn += dt;
            return h.turn;
          }
          best = best || [b, a];
        }
    if (best) {
      h.who = best[0].id;
      h.side = best[1];
      h.turn = 0;
      fresh = true;
      wide = 0;
    } else h.turn = Math.max(0, h.turn - dt);
    return h.turn;
  };
  h.see = (people, asp, t) => {
    const dt = clamp(t - last, 0.005, 0.25);
    last = t;
    let b = people.find((q) => q.id === h.who);
    h.seen += dt;
    // somebody else, or the other hand, only when the one in use has clearly come down for a while
    const using = b && h.side !== null && high(b, h.side, 1.25);
    if (using) other = 0;
    else {
      let next = null;
      for (const q of people) for (const a of [0, 1]) if (high(q, a, 0.1)) next ||= [q, a];
      other = next ? other + dt : 0;
      if (next && other > 0.7) {
        h.who = next[0].id;
        h.side = next[1];
        b = next[0];
        fresh = true;
        wide = 0;
        other = 0;
      }
    }
    if (!b || h.side === null || !high(b, h.side, 1.6)) {
      h.live = h.seen < 0.8;
      return h;
    }
    const p = b.points,
      a = h.side,
      w = p[15 + a],
      f = p[19 + a],
      hx = 1 - (w.x * 0.7 + f.x * 0.3),
      hy = w.y * 0.7 + f.y * 0.3,
      sx = 1 - (p[11].x + p[12].x) / 2,
      sy = (p[11].y + p[12].y) / 2;
    if (!wide) {
      wide = b.wide;
      cx = sx;
      cy = sy;
    }
    wide += (b.wide - wide) * ease(0.12, dt);
    cx += (sx - cx) * ease(0.35, dt);
    cy += (sy - cy) * ease(0.35, dt);
    // from beside the other shoulder to a comfortable reach outside; from the forehead to the belly
    const s = a ? 1 : -1,
      u = ((((hx - cx) * asp) / wide) * s + 0.55) / 2.6,
      v = ((hy - cy) / wide + 1.2) / 2.15,
      x = clamp(s > 0 ? u : 1 - u, 0, 1),
      y = clamp(v, 0, 1);
    if (fresh) {
      fx = x;
      fy = y;
      vx = vy = 0;
      fresh = false;
    } else {
      const k = ease(1.2, dt);
      vx += ((x - fx) / dt - vx) * k;
      vy += ((y - fy) / dt - vy) * k;
      const g = ease(0.7 + 3.2 * Math.hypot(vx, vy), dt);
      fx += (x - fx) * g;
      fy += (y - fy) * g;
    }
    h.x = fx;
    h.y = fy;
    h.live = true;
    h.seen = 0;
    return h;
  };
  return h;
}
// Chooses the nearest target and stays with it: another one has to be clearly nearer, and for a moment, before the hand moves on.
// list: [{ x, y, w, h, el }] in pixels. far: how many target sizes away still counts
export function chooser(stay = 0.13, pull = 0.3, far = 0.5) {
  const c = { on: null, next: null, t: 0 };
  const off = (r, x, y) =>
      Math.hypot(Math.max(0, Math.abs(x - r.x - r.w / 2) - r.w / 2), Math.max(0, Math.abs(y - r.y - r.h / 2) - r.h / 2)) /
      Math.max(r.w, r.h),
    mid = (r, x, y) => Math.hypot(x - r.x - r.w / 2, y - r.y - r.h / 2) / Math.max(r.w, r.h);
  c.step = (list, x, y, dt) => {
    const cur = c.on && list.find((r) => r.el === c.on);
    let best = null,
      d = 9;
    for (const r of list) {
      const q = mid(r, x, y);
      if (q < d && off(r, x, y) < far) {
        d = q;
        best = r;
      }
    }
    if (cur && best !== cur) {
      const m = mid(cur, x, y);
      if (best ? m < d + pull : off(cur, x, y) < far + 0.25) best = cur;
    }
    const el = best?.el ?? null;
    if (!cur) c.on = null;
    if (el === c.on) {
      c.next = el;
      c.t = 0;
    } else if (el !== c.next) {
      c.next = el;
      c.t = 0;
    } else if ((c.t += dt) > stay) {
      c.on = el;
      c.t = 0;
    }
    return c.on;
  };
  c.clear = () => {
    c.on = c.next = null;
    c.t = 0;
  };
  return c;
}
