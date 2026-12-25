// Everything you hear, made on the spot: no audio files. Sounds, a crowd, a voice, and the band following the mood of the game.
import song, { band } from './songs.js';

let ac,
  out,
  music,
  tone,
  noise,
  crowd,
  muted = false,
  making = null;
const LOUD = 0.6,
  parts = {};
let want = null,
  now = null,
  turns = 0;
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// ---- three building blocks for your own sounds. `at` is seconds from now
export function note(midi, { at = 0, vol = 0.2, len = 0.2, type = 'triangle', cut } = {}) {
  if (!ac) return;
  const t = ac.currentTime + at,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.value = hz(midi);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  if (cut) {
    const f = ac.createBiquadFilter();
    f.frequency.value = cut;
    f.Q.value = 4;
    o.connect(f).connect(g);
  } else o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}
export function thump(from, to, { at = 0, vol = 0.7, len = 0.15 } = {}) {
  if (!ac) return;
  const t = ac.currentTime + at,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len * 0.6);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}
export function hiss(freq, { at = 0, vol = 0.3, len = 0.1, type = 'bandpass' } = {}) {
  if (!ac) return;
  const t = ac.currentTime + at,
    s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = noise;
  f.type = type;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random());
  s.stop(t + len + 0.02);
}

export const sound = {
  // Call inside a click: browsers keep quiet until then
  wake() {
    if (ac) return void ac.resume();
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return;
    }
    out = ac.createGain();
    out.gain.value = muted ? 0 : 0.9;
    const c = ac.createDynamicsCompressor();
    c.threshold.value = -16;
    out.connect(c).connect(ac.destination);
    music = ac.createGain();
    music.gain.value = LOUD;
    tone = ac.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 750;
    music.connect(tone).connect(out);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (song) {
      this.prepare();
      setInterval(tick, 50);
    }
  },
  // Plays the song into memory. Call it on the title screen and the music is there the moment the game starts
  prepare() {
    if (song)
      making ||= band(song, (name, b) => {
        parts[name] = b;
      }).catch((e) => console.warn('no music:', e.message));
  },
  mood(name) {
    if (song?.parts[name]) want = name;
  },
  near(v) {
    if (tone) tone.frequency.setTargetAtTime(v ? 16000 : 750, ac.currentTime, v ? 0.2 : 0.5);
  }, // muffled while waiting, open while playing
  pause(v) {
    if (ac) v ? ac.suspend() : ac.resume();
  },
  mute(v) {
    muted = v;
    if (out) out.gain.setTargetAtTime(v ? 0 : 0.9, ac.currentTime, 0.04);
    if (v) window.speechSynthesis?.cancel();
  },
  say(text, code) {
    if (muted || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text),
      v = speechSynthesis.getVoices().find((q) => q.lang.replace('_', '-').startsWith(code.slice(0, 2)));
    if (v) u.voice = v;
    u.lang = code;
    u.rate = 1.1;
    const duck = (k) => {
      if (ac) music.gain.setTargetAtTime(LOUD * k, ac.currentTime, 0.08);
    };
    u.onstart = () => duck(0.4);
    u.onend = u.onerror = () => duck(1);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  },
  click() {
    note(81, { vol: 0.1, len: 0.1 });
  },
  tick() {
    note(69, { vol: 0.16, len: 0.12 });
  },
  good(n = 0) {
    [0, 4, 7].forEach((k, i) => note(72 + k + (n % 8), { at: i * 0.05, vol: 0.16, len: 0.3 }));
  },
  bad() {
    note(44, { vol: 0.12, len: 0.25, type: 'sawtooth', cut: 500 });
  },
  hit(p = 0.5) {
    thump(150 + p * 80, 48, { vol: 0.6 + p * 0.4, len: 0.16 });
    hiss(1800, { vol: 0.35 + p * 0.2, len: 0.05, type: 'lowpass' });
  },
  whoosh() {
    hiss(900, { vol: 0.22, len: 0.18 });
  },
  whistle() {
    for (const [at, len] of [
      [0, 0.18],
      [0.28, 0.45],
    ]) {
      note(98, { at, len, vol: 0.05, type: 'square' });
      note(98.4, { at, len, vol: 0.05, type: 'square' });
    }
  },
  fanfare() {
    [60, 64, 67, 72, 67, 72, 76].forEach((n, i) =>
      note(n, { at: i * 0.11, vol: 0.2, len: i === 6 ? 0.9 : 0.25, type: 'sawtooth', cut: 2200 }),
    );
  },
  // a stand full of people, only for games that ask for one. v: 0 to 1
  cheer(v = 0.5) {
    if (!ac) return;
    if (!crowd) {
      const s = ac.createBufferSource(),
        f = ac.createBiquadFilter();
      s.buffer = noise;
      s.loop = true;
      f.type = 'bandpass';
      f.frequency.value = 620;
      f.Q.value = 0.6;
      crowd = ac.createGain();
      crowd.gain.value = 0.02;
      s.connect(f).connect(crowd).connect(out);
      s.start();
    }
    const g = crowd.gain,
      t = ac.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.05 + v * 0.28, t, 0.08);
    g.setTargetAtTime(0.03, t + 0.5 + v, 0.7);
  },
};

// ---- the band. Changes always fall on a bar. song.turns: after two rounds of one part comes another ({ fight: 'hot' })
const first = () => Object.keys(parts)[0],
  bar = song ? 240 / song.bpm : 1;
function play(name, t) {
  const s = ac.createBufferSource(),
    g = ac.createGain();
  s.buffer = parts[name];
  s.connect(g).connect(music);
  s.start(t);
  turns = now?.name === name ? turns + 1 : 1;
  now = { name, t, end: t + song.parts[name].bars * bar, g, s };
}
function tick() {
  if (ac.state !== 'running' || !first()) return;
  const T = ac.currentTime,
    turn = now && song.turns?.[now.name],
    long = now && song.parts[now.name].bars > 8;
  const next = () => {
    const n = turn && (turns > 1 || long) && (want === now.name || !want) ? turn : (want ?? now?.name);
    return parts[n] ? n : now && parts[now.name] ? now.name : first();
  };
  if (!now || now.end < T - 0.1) return play(next(), T + 0.08);
  if (now.end < T + 0.2) return play(next(), now.end);
  if (!want || want === now.name || !parts[want] || song.turns?.[want] === now.name) return;
  const t = now.t + Math.ceil((T + 0.08 - now.t) / bar) * bar;
  if (t > now.t && t < T + 0.25 && t < now.end - 0.1) {
    const old = now;
    old.g.gain.setValueAtTime(1, t);
    old.g.gain.linearRampToValueAtTime(0, t + 0.06);
    old.s.stop(t + 0.1);
    play(want, t);
  }
}
