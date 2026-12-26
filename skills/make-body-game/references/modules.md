# Modules

A game imports what it uses and nothing else; `motion_arcade.py` follows the imports.

| Module                              | Gives                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------- |
| `ui.js` + `ui.css`                  | title, camera, "raise your arms", game, end, sound button, no-camera answers                |
| `sound.js`, `band.js`, `songs.js`   | effects, a voice, and a song written as numbers                                             |
| `pose.js`                           | camera, lenses, and tracking on its own thread. Brings 17 MB: the engine and Google's model |
| `track.js`                          | steady bodies, `steer(body, middle, reach)`                                                 |
| `seats.js`                          | `assign(people, seats)`: who is who with 2 or 3 players                                     |
| `moves.js`                          | `moves(want, on, begin)`: any movement, by rule or taught. `train()`                        |
| `coach.js`                          | asks people to show moves and learns them                                                   |
| `pointer.js`                        | one steady hand, `chooser()` that sticks to the nearest target                              |
| `combo.js`                          | `combos(list, won)`: moves read as sequences                                                |
| `stage.js`                          | three.js scene, loop, resolution that adapts                                                |
| `graphics.js`                       | the chosen look: `look.js` and, except in `light`, `finish.js`                              |
| `surface.js`                        | what things are made of                                                                     |
| `bake.js`                           | shadows painted in once                                                                     |
| `person.js`                         | an articulated figure, `mimic()`                                                            |
| `land.js`                           | endless ground with trees, stones and mountains                                             |
| `shapes.js`, `sparks.js`, `snow.js` | joined shapes, sparks or dust, falling snow                                                 |

## ui(game)

`text`, `players`, `pose`, `touch`, `bodies`, `ready(all)`, `start(count, byTouch)`, `stop()`, `body(all)`, `step(dt)`, `idle(dt)`, `mark(ctx, w, h, people)`. Returns `app`: `place`, `count`, `byTouch`, `words`, `hud(...cells)`, `call(text)`, `finish(headline, text)`, `title()`, `step(dt)`.

`all` is `{ people, raw, asp, t, dt }`. `people` are steadied bodies: `{ id, x, lean, up, wide, points }`, with `x` as in a mirror, 0 left to 1 right. `raw` are the 33 MediaPipe points as they come: give those to `moves.js`, and use `people` for everything else.

`text` is `{ en: {...} }`. Another language is another key with all the words of `WORDS.en` in `ui.js`; a button to change it appears by itself.
