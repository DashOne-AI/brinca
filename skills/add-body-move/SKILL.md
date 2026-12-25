---
name: add-body-move
description: Teaches a body game a movement it does not know yet (jump, clap, squat, swim, throw, wave...) and measures how often it is understood before anyone plays. Use when a camera game needs a new gesture, or when an existing one is missed, confused with another or fires by itself. Works with requests in Spanish or English.
---

# Add a body move

The plugin root is two folders above this file (`$BRINCA`). Reply in the language of the request.

## Before writing one

`kit/` already knows: leaning, stepping, both arms up (`track.js`); pointing (`pointer.js`); six punches, slip, duck, roll, back, high and low guard, where the head looks (`punch.js`); kicks with aim, knees (`kick.js`). Prefer one of these.

## 1. Write down what tells it apart

Points are MediaPipe's 33: 0 nose, 11/12 shoulders, 13/14 elbows, 15/16 wrists, 23/24 hips, 25/26 knees, 27/28 ankles, 31/32 toes. Odd is the person's left. `y` grows downward.

- **Measure in body sizes**, never in pixels: divide by the shoulder width or the torso, averaged over seconds.
- **Compare with how the person stands**: keep a slow average while nothing happens.
- **Find the look-alike.** Write what else moves the same points, and what is different. A kick and its backswing both lift the foot; only the kick raises the knee and brings the foot closer (`z`). Bending both knees lifts both feet: subtract what both sides share.
- Depth (`z`) is good for legs and useless for shoulders.

## 2. Write the reader

Copy the shape of `kit/kick.js`: `reader(on)` gives `see(raw, body, asp, t)`, `state`, `reset()`. Start when it is clear, report at the peak, and do not listen again until the limb is back at rest. Put it in the game's `kit/`, or in the plugin's if other games will want it.

## 3. Measure

Teach the made-up person the move in `tools/actor.js` (`acts` in `pose`), add an entry to `TESTS` in `tools/measure.js` with **the move and its look-alikes** (mark those `ignore: true`), and run:

```
python3 $BRINCA/tools/measure.py my-move --count 20
```

It films three setups (person, distance, camera height, pictures per second) through the real tracker.

| Read                 | Aim for    |
| -------------------- | ---------- |
| right / asked        | above 95%  |
| that nobody made     | none in 40 |
| secondsLate          | under 0.1  |
| aim, when it has one | above 0.9  |

Change one threshold at a time and keep the look-alikes in the test. When `wrong` lists always the same kind, the feature is missing, not the threshold.

## 4. Say what was measured

Made-up people are cleaner than real ones. Say so, and ask for one real try. Trying it with a person usually finds something that no number shows.

Do not record or upload anybody's camera to improve a move.
