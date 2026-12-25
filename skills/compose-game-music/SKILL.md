---
name: compose-game-music
description: Writes original game music as numbers for the Brinca band (guitars, bass, drums, lead, bells) with parts that follow the action, and new sound effects, with no audio files. Use when a body game needs a song, a different style, more or less energy, faster music or a new sound. Works with requests in Spanish or English.
---

# Compose game music

The plugin root is two folders above this file (`$BRINCA`). Reply in the language of the request.

A song is a small module that replaces the game's `kit/songs.js`. Copy the nearest of `$BRINCA/kit/songs-rock.js` (152 bpm, heavy), `songs-stadium.js` (134, percussion) or `songs-carols.js` (200, old tunes) and change it. The format is explained at the top of `$BRINCA/kit/band.js`.

```js
export { band } from './band.js';
export default { bpm: 140, turns: { fight: 'hot' }, parts: { calm: {...}, fight: {...}, hot: {...} } };
```

- Templates call `sound.mood('calm' | 'fight' | 'hot')`. Keep those names, or change both sides. A mood without a part changes nothing.
- Changes fall on the next bar by themselves. `turns` brings a second part after two rounds.
- `calm` 4 bars, `soft: true`, no snare. `fight` 8 bars, a riff that leaves gaps. `hot` 8 bars, long chords and the `lead`.
- Guitars sound best with notes from 36 to 50 (they play a fifth and an octave on top). Leads from 64 to 81.
- An old tune is quicker with `tune('E5 1,E5 1,E5 2', 'C')`: notes with their beats, one chord per bar.

**Only original music or tunes in the public domain.** Do not write a riff that is recognisable as a known song, even changed a little.

## Listen

```
python3 $BRINCA/tools/hear.py my-game
```

Writes one `.wav` per part and reports level and balance. Aim for a level between -12 and -18 dB (`soft` parts between -18 and -24), a peak under 1, and the lead inside the chords. You cannot hear it: send the file to the person and ask.

## Sound effects

In `main.js`, from three blocks: `note(midi, {...})`, `thump(from, to, {...})` for anything that hits, `hiss(freq, {...})` for air, snow or cloth. Layer two or three with small `at` delays.
