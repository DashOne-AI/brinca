# Modules

A game imports what it uses and nothing else; `body_games.py` follows the imports. Sizes are before compression.

| Module                                  | Gives                                                                                           | Brings along                                        | Size        |
| --------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------- | ----------- |
| `ui.js` + `ui.css`                      | title, camera, "raise your arms", game, end, two languages, sound button, no-camera answers     | `sound`                                             | 16 KB       |
| `sound.js`                              | `click tick good bad hit whoosh whistle fanfare cheer`, a voice, `note thump hiss` to make more | `songs`                                             | 7 KB        |
| `band.js`                               | plays a song written as numbers                                                                 |                                                     | 12 KB       |
| `pose.js`                               | camera, lenses, tracking on its own thread                                                      | engine 9.6 MB, model 7.7 MB (5.8 with `--host web`) | 18 MB       |
| `track.js`                              | steady bodies, `steer(body, middle, reach)`                                                     |                                                     | 6 KB        |
| `seats.js`                              | `assign(people, seats)`: who is who with 2 or 3 players                                         |                                                     | 1 KB        |
| `pointer.js`                            | `pointer()` one steady hand, `chooser()` sticks to the nearest target                           |                                                     | 5 KB        |
| `punch.js`                              | `reader(onPunch, onSettle)`: 6 punches, dodges, guard, head, stance                             | `brain` 98 KB                                       | 110 KB      |
| `kick.js`                               | `reader(on)` with `kick` and `lift`, `aimOf(kick)`                                              |                                                     | 5 KB        |
| `combo.js`                              | `combos(list, won)`: moves read as sequences, each combo counted once                           |                                                     | 3 KB        |
| `stage.js`                              | three.js scene, lights, loop, resolution that adapts to slow phones                             | three.js 720 KB, `quality`                          | 3 KB        |
| `shapes.js`                             | `merge box ball cyl cap tube ex`, `rng`, `glowMap`                                              | three.js                                            | 3 KB        |
| `sparks.js`, `snow.js`                  | one pool of sparks, falling snow                                                                | `shapes`                                            | 3 KB        |
| `boxer.js`, `footballer.js`, `dinos.js` | characters to pose                                                                              | `shapes`                                            | 10 to 19 KB |

## ui(game)

`text`, `players`, `pose`, `bodies`, `ready(all)`, `start(count, byTouch)`, `stop()`, `body(all)`, `step(dt)`, `idle(dt)`, `mark(ctx, w, h, people)`. Returns `app`: `place`, `count`, `byTouch`, `words`, `hud(...cells)`, `call(text)`, `finish(headline, text)`, `title()`, `step(dt)`.

`all` is `{ people, raw, asp, t, dt }`. `people` are steadied bodies: `{ id, x, lean, up, wide, points }`, with `x` as in a mirror, 0 left to 1 right. `raw` are the 33 MediaPipe points as they come: use them for fast moves, `people` for everything else.

## punch.js

`reader(onPunch, onSettle)`. `onPunch({ id, hand, kind, snap })` comes the moment the punch leaves: make the hit there. `onSettle({ id, hand, kind, odds, sure })` comes 0.1 s later with the final answer: correct the name and feed the combo there. `hand` 0 is the left. `dodge(state)` gives `slip`, `step`, `duck`, `roll`, `back` or nothing; set `reader.home = reader.state.now` first, while the player stands in guard.

## kick.js

`reader(on)`. `on('lift', { leg, knee })` at once, for juggling. `on('kick', { leg, x, lift, power })` when the foot arrives. `aimOf(kick)` turns it into metres on a goal: `x` -3.6 to 3.6, `y` up to 2.9.
