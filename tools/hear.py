#!/usr/bin/env python3
"""Plays a game's song into .wav files, one per part, and measures them.

  hear.py my-game          the song in my-game/kit/songs.js
  hear.py rock             one of the kit's own: rock, stadium, carols
"""
import argparse, base64, math, sys, wave
from pathlib import Path
from common import bg, browsers, serve

JS = """async (at) => { const m = await import(at); if (!m.default) return []; const out = [];
  await m.band(m.default, (name, b) => { const l = b.getChannelData(0), r = b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), n = new Int16Array(l.length * 2); let peak = 0, sum = 0;
    for (let i = 0; i < l.length; i++) { peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i])); sum += l[i] * l[i] + r[i] * r[i]; n[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767; n[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; }
    let s = ''; const u = new Uint8Array(n.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
    out.push({ name, rate: b.sampleRate, peak, rms: Math.sqrt(sum / l.length / 2), data: btoa(s) }); }); return out; }"""


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("what")
    a = p.parse_args()
    own = a.what in bg.SONGS
    game = Path(a.what)
    if not own and not (game / "kit" / "songs.js").exists():
        sys.exit(f"{game} has no kit/songs.js")
    home, out = serve(None if own else game), Path(".") if own else Path(str(game).rstrip("/") + "-check")
    out.mkdir(exist_ok=True)
    with browsers() as pw:
        b = pw.chromium.launch()
        page = b.new_page()
        page.set_default_timeout(0)
        page.goto(home + "/_blank")
        parts = page.evaluate(JS, f"/_bg/kit/songs-{a.what}.js" if own else "/kit/songs.js")
        b.close()
    if not parts:
        print("this game has no music")
    for q in parts:
        f = out / f"music-{q['name']}.wav"
        with wave.open(str(f), "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(int(q["rate"]))
            w.writeframes(base64.b64decode(q["data"]))
        print(f"{q['name']:9} level {20 * math.log10(q['rms'] or 1e-9):.1f} dB, peak {q['peak']:.2f}  {f}")


if __name__ == "__main__":
    main()
