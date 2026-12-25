// A small rock band made of numbers: two guitars, bass, drums, a lead, and bells. Each part of a song is played once into memory,
// away from the game's own thread, and then just repeated, so during the game the music costs next to nothing.
//
// A song is { bpm, parts: { name: part } }. In a part everything is counted in sixteenths, 16 to a bar:
//   bars   how many bars                               gtr    per bar, a list of [step, length, midi note, muted]
//   lead   per bar, a list of [step, length, note]     chime  true: bells play the lead too, an octave up
//   kick, snare, toms   per bar (repeats), steps       hat, ride   every how many steps
//   last   steps of the drum fill in the last bar      crash  bars that open with a crash
//   samba, sleigh   0 to 1, how loud                   soft   true: a quiet part
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
// a plucked string: a short burst of noise going round and round, a little duller each time
export function string(sr, n, len, mute, seed) {
  let r = seed;
  const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647) * 2 - 1,
    N = Math.ceil(sr * len),
    y = new Float32Array(N),
    p = sr / hz(n) - (mute ? 0.5 : 0.32),
    i0 = Math.floor(p),
    fr = p - i0,
    P = Math.ceil(p) + 1,
    loss = mute ? 0.955 : 0.9985,
    dull = mute ? 0.5 : 0.32;
  let a = 0,
    dl = 0,
    top = 0;
  for (let i = 0; i < P; i++) {
    a += (rnd() - a) * (mute ? 0.35 : 0.6);
    y[i] = a;
  }
  const cut = Math.floor(P * 0.17);
  for (let i = P - 1; i >= cut; i--) y[i] -= y[i - cut] * 0.8;
  for (let i = P; i < N; i++) {
    const d = y[i - i0] * (1 - fr) + y[i - i0 - 1] * fr;
    y[i] = (d * (1 - dull) + dl * dull) * loss;
    dl = d;
  }
  for (let i = 0; i < N; i++) top = Math.max(top, Math.abs(y[i]));
  const off = Math.min(N, Math.floor(sr * 0.012));
  for (let i = 0; i < N; i++) y[i] *= (0.8 / top) * Math.min(1, (N - i) / off);
  return y;
}
async function part(s, bpm, sr) {
  const BAR = 240 / bpm,
    S16 = BAR / 16,
    bars = s.bars,
    total = bars * BAR + 1.6,
    ac = new OfflineAudioContext(2, Math.ceil(total * sr), sr),
    master = ac.createGain(),
    at = (b, k) => b * BAR + k * S16;
  {
    const w = ac.createWaveShaper(),
      c = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) c[i] = Math.tanh((i / 1024 - 1) * 2.4) * 0.92;
    w.curve = c;
    master.gain.value = s.soft ? 0.3 : 0.34;
    master.connect(w);
    w.connect(ac.destination);
  }
  const gain = (v, to) => {
      const g = ac.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    },
    eq = (type, f, q, db, to) => {
      const b = ac.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      b.gain.value = db;
      b.connect(to);
      return b;
    },
    pan = (v, to) => {
      if (!ac.createStereoPanner) return to;
      const p = ac.createStereoPanner();
      p.pan.value = v;
      p.connect(to);
      return p;
    };
  const amp = (drive, dark, to) => {
    const w = ac.createWaveShaper(),
      c = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) {
      const x = i / 1024 - 1;
      c[i] = Math.tanh(x * drive + 0.12) - 0.119;
    }
    w.curve = c;
    w.oversample = '2x';
    w.connect(
      eq(
        'highpass',
        85,
        0.7,
        0,
        eq(
          'peaking',
          420,
          0.9,
          -4,
          eq('peaking', 2300, 1, 5, eq('lowpass', dark, 0.8, 0, eq('lowpass', dark * 1.25, 0.6, 0, to))),
        ),
      ),
    );
    return eq('highpass', 70, 0.6, 0, w);
  };
  const cache = {},
    buf = (n, len, mute, v) => {
      const k = `${n} ${len} ${mute} ${v}`;
      if (cache[k]) return cache[k];
      const d = string(sr, n, len, mute, 91 + n * 131 + v * 7717),
        b = ac.createBuffer(1, d.length, sr);
      b.copyToChannel(d, 0);
      return (cache[k] = b);
    };
  const play = (b, t, v, to, bend) => {
    const q = ac.createBufferSource(),
      g = gain(v, to);
    q.buffer = b;
    q.connect(g);
    if (bend) bend(q.playbackRate);
    q.start(Math.max(0, t));
  };
  // two guitars, one on each side, never quite the same
  [-0.85, 0.85].forEach((side, v) => {
    const a = amp(s.soft ? 9 : 16, s.soft ? 3000 : 4300, gain(s.soft ? 0.15 : s.lead ? 0.2 : 0.24, pan(side, master)));
    (s.gtr || []).forEach((bar, b) => {
      for (const [k, len, n, mute] of bar)
        for (const [j, up] of [0, 7, 12].entries())
          play(buf(n + up, +(len * S16).toFixed(3), mute, v), at(b, k) + (v ? 0.009 : 0) + j * 0.002, j === 2 ? 0.2 : 0.32, a);
    });
  });
  const low = amp(3, 1500, gain(0.42, master));
  (s.gtr || []).forEach((bar, b) => {
    for (const [k, len, n, mute] of bar)
      play(buf(n > 46 ? n - 24 : n - 12, +(len * S16).toFixed(3), mute && 2, 3), at(b, k), 0.6, low);
  });
  if (s.lead) {
    const g = gain(0.21, master),
      echo = ac.createDelay(1),
      back = gain(0.28, echo);
    echo.delayTime.value = S16 * 6;
    echo.connect(back);
    echo.connect(gain(0.3, master));
    g.connect(echo);
    const a = amp(20, 3800, g);
    s.lead.forEach((bar, b) => {
      for (const [k, len, n] of bar)
        play(
          buf(n, +(len * S16 * 0.97).toFixed(3), 0, 5),
          at(b, k),
          0.5,
          a,
          len > 3
            ? (r) => {
                r.setValueAtTime(0.965, at(b, k));
                r.linearRampToValueAtTime(1, at(b, k) + 0.07);
                for (let i = 1; i < len * S16 * 11; i++)
                  r.linearRampToValueAtTime(1 + (i & 1 ? 0.007 : -0.007), at(b, k) + 0.1 + i / 11);
              }
            : null,
        );
    });
  }
  if (s.lead && s.chime) {
    const g = gain(0.32, master);
    s.lead.forEach((bar, b) => {
      for (const [k, , n] of bar)
        for (const [m, w, l] of [
          [2, 1, 0.9],
          [5.52, 0.28, 0.32],
          [10.8, 0.1, 0.14],
          [1, 0.5, 0.7],
        ]) {
          const o = ac.createOscillator(),
            v = ac.createGain(),
            t = at(b, k);
          o.frequency.value = hz(n) * m;
          v.gain.setValueAtTime(0, t);
          v.gain.linearRampToValueAtTime(0.55 * w, t + 0.004);
          v.gain.exponentialRampToValueAtTime(0.001, t + l);
          o.connect(v).connect(g);
          o.start(t);
          o.stop(t + l);
        }
    });
  }
  // drums, in a small room
  const room = ac.createConvolver(),
    ir = ac.createBuffer(2, (sr * 0.5) | 0, sr),
    noise = ac.createBuffer(1, sr * 2, sr),
    nd = noise.getChannelData(0);
  let r = 7;
  const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < nd.length; i++) nd[i] = rnd();
  for (const c of [0, 1]) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * Math.exp((-i / sr) * 11);
  }
  room.buffer = ir;
  room.connect(gain(0.22, master));
  const kit = gain(1, master);
  kit.connect(room);
  const hiss = (t, len, f, v, type, to = kit) => {
      const q = ac.createBufferSource(),
        g = ac.createGain();
      q.buffer = noise;
      g.gain.setValueAtTime(v * 1.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      q.connect(eq(type, f, 0.7, 0, g));
      g.connect(to);
      q.start(t, ((t * 7.3) % 1.4) / 4);
      q.stop(t + len);
    },
    thump = (t, a, b, len, v, to = kit) => {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.frequency.setValueAtTime(a, t);
      o.frequency.exponentialRampToValueAtTime(b, t + len * 0.35);
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g).connect(to);
      o.start(t);
      o.stop(t + len);
    };
  const bell = (t, f, v) => {
    for (const [m_, w] of [
      [1, 1],
      [2.42, 0.5],
    ]) {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.type = 'triangle';
      o.frequency.value = f * m_;
      g.gain.setValueAtTime(v * w, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      o.connect(g).connect(kit);
      o.start(t);
      o.stop(t + 0.14);
    }
  };
  const soft = s.soft ? 0.6 : 1,
    kick = (t) => {
      thump(t, 190, 48, 0.26, 0.95 * soft);
      hiss(t, 0.012, 3200, 0.5 * soft, 'highpass');
    },
    snare = (t, v = 1) => {
      thump(t, 260, 175, 0.13, 0.45 * v);
      hiss(t, 0.19, 1500, 0.62 * v, 'highpass');
      hiss(t, 0.06, 900, 0.5 * v, 'bandpass');
    },
    tom = (t, n) => thump(t, [230, 180, 140, 105][n] * 1.3, [230, 180, 140, 105][n] * 0.7, 0.32, 0.8),
    crash = (t) => {
      hiss(t, 1.5, 5200, 0.26, 'highpass');
      hiss(t, 0.5, 8800, 0.2, 'highpass');
    };
  for (let b = 0; b < bars; b++) {
    const fill = b === bars - 1 && s.last ? s.last : [];
    for (let k = 0; k < 16; k++) {
      const t = at(b, k),
        f = fill.length && k >= fill[0];
      if ((s.kick || [[]])[b % (s.kick?.length || 1)].includes(k) && !(f && k % 4)) kick(t);
      if (f) {
        if (fill.includes(k)) k < 12 ? snare(t, 0.6 + k * 0.03) : tom(t, k - 12);
      } else if ((s.snare || [[]])[b % (s.snare?.length || 1)].includes(k)) snare(t);
      if (s.samba && !f) {
        const v = s.samba;
        hiss(t, 0.045, 7400, (k % 4 === 0 ? 0.2 : k % 2 ? 0.09 : 0.13) * v, 'highpass');
        if (k === 4 || k === 12) thump(t, k === 12 ? 92 : 118, k === 12 ? 58 : 82, 0.42, 0.62 * v);
        if (k === 15) thump(t, 118, 82, 0.2, 0.35 * v);
        if ([2, 5, 7, 10, 13].includes(k) || k === 15) hiss(t, 0.07, 2100, 0.16 * v, 'bandpass');
        if ((b % 2 ? [0, 3, 6, 10, 12] : [2, 4, 7, 10, 14]).includes(k)) bell(t, (b % 2 ? k < 6 : k > 6) ? 1180 : 890, 0.1 * v);
      }
      if (s.toms?.includes(k)) tom(t, k % 4 === 3 ? 3 : 2);
      if (s.sleigh && k % 2 === 0) {
        hiss(t, 0.1, 6200, (k % 4 ? 0.08 : 0.16) * s.sleigh, 'bandpass');
        hiss(t + 0.012, 0.08, 9400, (k % 4 ? 0.07 : 0.14) * s.sleigh, 'bandpass');
      }
      if (s.hat && !f && k % s.hat === 0) hiss(t, k % 4 === 2 ? 0.09 : 0.035, 8200, k % 4 ? 0.13 : 0.2, 'highpass');
      if (s.ride && !f && k % s.ride === 0) hiss(t, 0.16, 6800, k % 4 ? 0.1 : 0.16, 'highpass');
      if (k === 0 && s.crash?.includes(b)) crash(t);
    }
  }
  return ac.startRendering();
}
// Plays every part in order and hands each one over as soon as it is ready. Older phones refuse 32 kHz, hence the second try
export async function band(song, ready) {
  for (const [name, s] of Object.entries(song.parts)) {
    let b;
    try {
      b = await part(s, song.bpm, 32000);
    } catch {
      b = await part(s, song.bpm, 44100);
    }
    ready(name, b);
  }
}
// Helper: an old tune written as 'E5 1,G5 .5,...' (note, beats) and one chord letter per bar, turned into a full part
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 },
  ROOT = { C: 48, D: 50, E: 40, F: 41, G: 43, A: 45, B: 47 };
export function tune(melody, chords) {
  const lead = Array.from(chords, () => []);
  let t = 0;
  for (const s of melody.split(',')) {
    const [n, l] = s.trim().split(' '),
      q = /^([A-G])(#?)(\d)$/.exec(n),
      k = Math.round(t * 4);
    lead[k >> 4].push([k % 16, l * 4, 12 + NOTE[q[1]] + (q[2] ? 1 : 0) + q[3] * 12]);
    t += +l;
  }
  const gtr = Array.from(chords, (c, b) =>
    (b % 4 === 3
      ? [
          [0, 3.6, 0],
          [4, 1.7, 0],
          [6, 3.6, 0],
          [10, 1.7, 0],
          [12, 1.7, 0],
          [14, 1.7, 0],
        ]
      : [
          [0, 3.6, 0],
          [4, 1.4, 1],
          [6, 3.6, 0],
          [10, 1.4, 1],
          [12, 1.7, 0],
          [14, 1.4, 1],
        ]
    ).map(([k, l, m]) => [k, l, ROOT[c], m]),
  );
  return {
    bars: chords.length,
    gtr,
    lead,
    chime: true,
    kick: [
      [0, 8, 10],
      [0, 6, 8, 10],
    ],
    snare: [[4, 12]],
    hat: 2,
    last: [8, 9, 10, 11, 12, 13, 14, 15],
    crash: [0, 8],
  };
}
