---
name: make-body-game
description: Makes a browser game played with the whole body in front of a camera (lean to steer, point with a hand, box, kick), also playable by touch, with only the parts that kind of game needs. Use when someone asks for a camera, motion, body-tracking or Kinect-style game, a game like Snowbody, or a new game in the style of the sleigh, Santa, boxing or soccer ones. Works with requests in Spanish or English.
---

# Make a body game

Everything lives in this plugin: `brinca.py` (generator), `kit/` (modules), `templates/` (four working games) and `tools/` (tests). The plugin root is two folders above this file; below it is `$BRINCA`.

Reply in the language of the request. Write code and comments in English.

## 1. Choose the kind of game

| The player...                   | `--type` | Good for                                              |
| ------------------------------- | -------- | ----------------------------------------------------- |
| leans, steps aside, raises arms | `lean`   | runners, flying, sleighs, racing. 1 to 3 players      |
| points with one hand and waits  | `hand`   | dressing up, quizzes, painting, menus, small children |
| punches, dodges, guards         | `punch`  | boxing, rhythm, breaking things                       |
| kicks, lifts knees, heads       | `kick`   | soccer, juggling, martial arts                        |

If the idea fits none, start from the nearest one and read `add-body-move`. If two fit, choose the one that needs less precision.

Ask at most one question, and only when the answer changes the type or the number of players. Otherwise choose and say what you chose.

## 2. Generate

```
python3 $BRINCA/brinca.py new my-game --type lean --players 3 --name "My game"
```

| Option                                | When                                                                                                            |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `--players 1..3`                      | only `lean` takes more than one                                                                                 |
| `--music rock\|stadium\|carols\|none` | each type has a sensible default                                                                                |
| `--host web`                          | any ordinary host: 1.9 MB lighter. The default works on claude.ai artifacts too, which do not serve model files |
| `--no-camera`                         | touch and keys only: under 1 MB instead of 18 MB                                                                |

The first run downloads three.js and MediaPipe from their official homes and checks their fingerprints.

## 3. Turn the template into the game

Edit `my-game/main.js` only. It already plays, so change one thing at a time and keep it playing. Files in `kit/` are shared: if one needs a change that only this game wants, wrap it in `main.js` instead.

- **Bring in a part**: `python3 $BRINCA/brinca.py add my-game dinos snow`, then import it. `types` lists them all.
- **Words**: every text sits in `text`, in English and Spanish.
- **Look**: five colours and two fonts at the top of `kit/ui.css`. Choose them for this game; do not ship the default palette.
- **Own characters**: `shapes.js` joins small coloured shapes into one mesh. Draw original characters, never a known one.

Read `references/modules.md` for what each module gives and `references/feel.md` before tuning controls.

## 4. Check and slim down

```
python3 $BRINCA/brinca.py trim my-game     # removes modules nobody imports any more
python3 $BRINCA/tools/check_game.py my-game    # see the skill check-body-game
```

Look at the pictures it leaves. "All good" means nothing broke, not that it looks good.

## 5. Deliver

- **claude.ai artifact**: send every file in the folder with its path, and declare the `camera` capability.
- **Web host**: upload the folder as it is. The camera needs HTTPS.
- Keep `NOTICE.txt`: it credits the libraries that are in the game.

Tell the person that the camera needs a browser such as Chrome or Safari (many apps cannot share theirs), that pictures never leave the device, and what was only tested with a made-up player.
