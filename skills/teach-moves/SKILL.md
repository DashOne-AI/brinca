---
name: teach-moves
description: Makes a camera game understand any movement - a jump, a jab, a kick, a serve, a dance step, a wave - with a one-line rule or by learning it from people who show it, and measures how often it is right. Use when a game needs a new gesture, when a move is missed or confused, or to train moves for a sport or activity. Works with requests in Spanish or English.
---

# Teach moves

The plugin root is two folders above this file (`$ARCADE`). Reply in the language of the request. Code and comments in English. `kit/moves.js` knows nothing about sports; keep it that way.

## Choose how

| The move                                            | Use                                                                           |
| --------------------------------------------------- | ----------------------------------------------------------------------------- |
| is about where the body is (jump, squat, arms up)   | a **rule**. No examples needed, works for everyone                            |
| is one stroke of a hand or foot (jab, kick, swipe)  | **taught, quick**. Named when the hand arrives, about 0.2 s after it sets off |
| has a shape in time (circle, wave, swimming stroke) | **taught, flowing**. Named when it ends                                       |

Rules that exist: `jump squat up wide clap left right leanLeft leanRight kneeLeft kneeRight`.

```js
import { moves } from './kit/moves.js';
import trained from './trained.js';
const eyes = moves(
  ['jump', { duck: { on: (s) => s.head.y < 0.2, off: (s) => s.head.y > 0.35 } }, trained],
  (m) => {
    /* m.name, m.sure, m.power. name is null for a stroke like nothing it was taught */
  },
  (b) => {
    /* b.limb set off: start the swing and the sound now, before its name is known */
  },
);
// in ui({ body({ raw, asp, t }) { ... } })
if (raw[0]) eyes.see(raw[0], asp, t);
```

`eyes.s` has the numbers a rule can use, in torsos: `side lean rise vy head hands[2] feet_[2] gap energy`. Left is 0. Up is positive.

## Train with people

1. List the moves the game really needs. Fewer and more different is better. Say in plain words how each is done.
2. `python3 $ARCADE/motion_arcade.py new studio --type studio`, and set `QUICK` and `FLOWING` in its `main.js`.
3. Have each person play it. Three people or more, of different heights, who do the move their own way. Left-handed people too: a stroke is learned for the hand that showed it.
4. Read the table. Each count is honest: a person's moves are recognized only from what the others showed. When two moves are taken for each other, make them more different, or add people.
5. Put `trained.js` in the game. For `--type moves` that is all: the game calls the new moves by name.

A game can learn from its own player with `kit/coach.js`: `coach([{ name: 'jab', ask: 'Show me your jab', quick: true }], tell)`, feed it with `see(raw, asp, t)`, and pass `learn().moves` to `moves()`. Two or three examples of each are enough for one person.

Recordings are positions of joints, never pictures. They still belong to the person: ask before keeping or sharing them, and never publish recordings of children.

## Measure

`python3 $ARCADE/tools/measure.py jump clap --count 40` films a made-up person through the real tracker. To measure a move of your own, describe it in `ACTS` in `tools/measure.js`; add `--teach name` (and `--quick`) to have two made-up people teach it to a third.

Aim for 95% right and nothing that nobody made. Made-up people are the best case: say so, and ask for a try with a real person.
