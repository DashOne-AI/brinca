// Steady bodies out of trembling points, and what a body is doing. Pure: no camera, no drawing.

// ---- steady bodies. The raw points tremble, jump and trade places, so each person gets a track of their own:
// slow points are smoothed a lot and fast ones a little, single wild jumps are dropped, and a blink of the tracker changes nothing.
export function tracker(most = () => 1) {
  let tracks = [],
    order = [];
  const near = (a, b, asp) => Math.hypot((a.x - b.x) * asp, a.y - b.y);
  const mid = (p) => ({ x: (p[11].x + p[12].x) / 2, y: (p[11].y + p[12].y) / 2 });
  const span = (p, asp) => {
    const w = near(p[11], p[12], asp),
      v = Math.min(p[23].visibility ?? 1, p[24].visibility ?? 1),
      h = { x: (p[23].x + p[24].x) / 2, y: (p[23].y + p[24].y) / 2 };
    return Math.max(0.06, w, v > 0.5 && h.y < 1.05 ? near(mid(p), h, asp) * 0.72 : 0);
  }; // shoulders look narrow from the side, the back does not
  const ease = (hz, dt) => 1 / (1 + 1 / (6.283 * hz * dt));
  return (list, asp, now) => {
    let found = list
      .filter((p) => Math.max(p[11].visibility ?? 1, p[12].visibility ?? 1) >= 0.4)
      .map((p) => ({ p, c: mid(p), w: span(p, asp) }));
    found = found.filter((f, i) => !found.some((g, j) => j < i && near(f.c, g.c, asp) < Math.max(f.w, g.w) * 0.6)); // one person seen twice
    const pairs = [];
    for (const t of tracks)
      for (const f of found) {
        const d = near(t.c, f.c, asp) / t.wide;
        if (d < 2.2) pairs.push([d, t, f]);
      }
    pairs.sort((a, b) => a[0] - b[0]);
    const used = new Set();
    for (const [, t, f] of pairs)
      if (!used.has(t) && !used.has(f)) {
        used.add(t);
        used.add(f);
        t.new = f;
      }
    for (const f of found)
      if (!used.has(f) && tracks.length < most())
        tracks.push({
          id: [0, 1, 2, 3].find((k) => !tracks.some((t) => t.id === k)),
          new: f,
          pts: null,
          wide: f.w,
          c: f.c,
          hits: 0,
          at: now,
          seen: now,
          up: false,
          flip: now,
          hips: 0,
          air: 0,
        });
    for (const t of tracks) {
      const f = t.new;
      if (!f) continue;
      t.new = null;
      t.hits++;
      const dt = Math.min(0.25, Math.max(0.01, (now - t.at) / 1000));
      t.at = t.seen = now;
      t.wide += (f.w - t.wide) * (t.hits < 6 ? 0.4 : ease(0.35, dt));
      if (!t.pts) t.pts = f.p.map((q) => ({ x: q.x, y: q.y, visibility: q.visibility ?? 1, dx: 0, dy: 0, bad: 0 }));
      else
        f.p.forEach((q, i) => {
          const o = t.pts[i],
            arm = i > 12 && i < 23,
            v = q.visibility ?? 1;
          o.visibility += (v - o.visibility) * ease(2.2, dt);
          if (near(q, o, asp) > t.wide * (arm ? 2.3 : 0.8) && o.bad < 1) {
            o.bad++;
            return;
          }
          o.bad = 0; // too far for one step: wait until it is seen there again
          const k = ease(1.2, dt),
            sx = (q.x - o.x) / dt,
            sy = (q.y - o.y) / dt;
          o.dx += (sx - o.dx) * k;
          o.dy += (sy - o.dy) * k;
          const a = ease(
            ((arm ? 1.1 : 0.8) + ((arm ? 2.4 : 1.4) * Math.hypot(o.dx * asp, o.dy)) / t.wide) * (v < 0.35 ? 0.3 : 1),
            dt,
          );
          o.x += (q.x - o.x) * a;
          o.y += (q.y - o.y) * a;
        });
      t.c = mid(t.pts);
      Object.assign(t, { body: body(t.pts, asp, t, dt, now) });
    }
    tracks = tracks.filter((t) => now - t.seen < (t.hits < 4 ? 150 : 650));
    const out = tracks.filter((t) => t.hits >= 2 && t.body).map((t) => t.body); // a ghost seen once or twice is nobody
    out.sort((a, b) => a.x - b.x);
    if (out.length === 2 && order[0] === out[1].id && out[1].x - out[0].x < 0.07) out.reverse();
    order = out.map((b) => b.id);
    return out;
  };
}

// From 33 points on a body to: where they stand, how they lean, whether both arms are up. x is mirrored, as in a mirror.
// t is what is remembered of this child; without it the answer is for this one picture.
export function body(p, asp, t, dt = 0.05, now = 0) {
  const m = (a, b) => ({ x: 1 - (p[a].x + p[b].x) / 2, y: (p[a].y + p[b].y) / 2 }),
    see = (i) => p[i].visibility ?? 1,
    ramp = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  if (see(11) < 0.3 && see(12) < 0.3) return null;
  const sh = m(11, 12),
    hip = m(23, 24),
    nose = p[0],
    wide = t?.wide ?? Math.max(0.06, Math.hypot((p[11].x - p[12].x) * asp, p[11].y - p[12].y)),
    size = wide * 1.35;
  // hips when they are in the picture, the head when they are not, and a gentle change between the two
  const seen = Math.min(ramp(Math.min(see(23), see(24)), 0.35, 0.65), ramp(hip.y, 1.08, 0.98)),
    hips = t ? (t.hips += (seen - t.hips) * Math.min(1, dt * 3)) : seen;
  let lean = (hips * (sh.x - hip.x) * asp) / size + (((1 - hips) * (1 - nose.x - sh.x) * asp) / size) * 0.7;
  // close to the camera the hands leave the picture, so raised elbows count too. Easier to keep up than to put up.
  const k = t?.up ? 0.02 : 0.22,
    e_ = t?.up ? -0.02 : 0.13,
    raised = (e, w) =>
      (see(w) > 0.25 && p[w].y < sh.y - size * k) || (see(e) > 0.4 && p[e].y < sh.y - size * e_ && p[w].y < p[e].y);
  let up = raised(13, 15) && raised(14, 16);
  if (t) {
    if (up === t.up) t.flip = now;
    else if (now - t.flip > (up ? 90 : 200)) {
      t.up = up;
      t.flip = now;
    }
    up = t.up;
  }
  // arms out like an aeroplane also steer
  const [l, r] = p[15].x > p[16].x ? [p[15], p[16]] : [p[16], p[15]],
    open = up ? 0 : ramp(Math.min(see(15), see(16)), 0.4, 0.6) * ramp(((l.x - r.x) * asp) / size, 1.3, 1.7),
    air = t ? (t.air += (open - t.air) * Math.min(1, dt * 4)) : open;
  lean += air * Math.max(-0.5, Math.min(0.5, ((r.y - l.y) / size) * 0.3));
  return { x: sh.x, lean, up, points: p, wide, id: t?.id ?? 0 };
}
// standing nearly still in the middle means straight ahead
export const steer = (b, mid, half) => {
  const v = ((b.x - mid) / half) * 1.15 + b.lean * 1.5,
    q = Math.max(0, Math.abs(v) - 0.07) / 0.93;
  return Math.sign(v) * Math.min(1, q);
};
