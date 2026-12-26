---
name: check-body-game
description: Tests a body game before people play it - opens it in the Chrome and Safari engines at computer and phone sizes, puts a made-up person in front of a pretend camera, and reports errors, outside requests, buttons out of reach and weight. Use before publishing or sharing a camera game, or when one does not start, is slow, shows no camera or does not react. Works with requests in Spanish or English.
---

# Check a body game

The plugin root is two folders above this file (`$ARCADE`). Reply in the language of the request.

```
pip install playwright && playwright install chromium webkit     # once
python3 $ARCADE/motion_arcade.py check my-game        # imports, leftovers, outside addresses, weight. No browser
python3 $ARCADE/tools/check_game.py my-game        # the real thing, with a made-up player
```

Then **look at the pictures** in `my-game-check/`: text cut off, a character hidden by a button, an empty scene. The tool cannot see those.

To play it frame by frame, open it with `?still` on localhost and use `test.step(1 / 60)`, `test.render()` and `test.app`.

## When something is wrong

| What people say                  | Look at                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| "No camera here" on a phone      | They opened it inside an app. Chrome or Safari works. Touch play is the way out                              |
| The camera is on, nothing reacts | Too close or too dark. For kicks, the feet must show                                                         |
| Tracking did not load            | A file is missing on the host. claude.ai needs the default `--host artifact`; other hosts must serve `.wasm` |
| Moves are missed                 | `tools/measure.py <moves>`, then the skill `teach-moves`                                                     |
| Slow                             | `test.stage.R.info.render`: under 150 calls and 300,000 triangles. Join meshes, use `InstancedMesh`          |
| Slow only with the camera        | Normal on old phones: tracking slows down, the game should not. Check that nothing waits for it              |
| No sound                         | Browsers keep quiet until a click. `sound.wake()` belongs inside one                                         |

Report what was tested and what was not: a made-up player, not a person.
