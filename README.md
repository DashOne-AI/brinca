# Brinca

_Brinca_ is Spanish for "jump". It makes browser games you play with your whole body: lean to fly, point to choose, box, kick. The camera stays on the player's device. Every game also works by touch.

A game gets only the parts it uses:

|                                   | Files | Size    | Compressed |
| --------------------------------- | ----- | ------- | ---------- |
| Point and choose, touch only      | 6     | 28 KB   | 11 KB      |
| 3D runner, touch only             | 13    | 0.8 MB  | 0.2 MB     |
| Point and choose, with camera     | 17    | 17.7 MB | 8.3 MB     |
| 3D runner, 3 players, with camera | 24    | 18.4 MB | 8.5 MB     |

Nine tenths of a camera game is Google's body tracker, which loads only when someone chooses to play with the camera.

## Start

With Claude Code:

```
/plugin marketplace add DashOne-AI/brinca
/plugin install brinca@brinca
```

Then ask: _make a game where two kids lean to steer a submarine_.

Without Claude, all you need is Python 3.9 or later:

```
python3 brinca.py types
python3 brinca.py new my-game --type lean --players 3
python3 brinca.py serve my-game
```

## Skills

| Skill                | What it does                                                                   |
| -------------------- | ------------------------------------------------------------------------------ |
| `make-body-game`     | From an idea to a working game: chooses the kind, generates, adapts, delivers  |
| `add-body-move`      | Teaches a new movement and measures how often it is understood                 |
| `compose-game-music` | Writes original music and sounds as numbers, with parts that follow the action |
| `check-body-game`    | Tries the game in the Chrome and Safari engines with a made-up player          |

## Kinds of game

| Type    | The player                                          | Players | Understood*                      |
| ------- | --------------------------------------------------- | ------- | -------------------------------- |
| `lean`  | leans, steps, raises arms                           | 1 to 3  | 30 of 30 leans, 30 of 30 arms up |
| `hand`  | points and waits                                    | 1       |                                  |
| `punch` | six punches with either hand, dodges, guard, combos | 1       | 72 of 72                         |
| `kick`  | kicks with aim and power, knees                     | 1       | 42 of 43                         |

\* Made-up people filmed through the real tracker with `tools/measure.py`, one move at a time and no false alarms. Real people are messier, and several moves in a row are harder than one.

## What is inside

```
brinca.py       the generator: new, add, trim, check, serve. Standard library only
kit/            independent modules, plain JavaScript, no build step
templates/      four small games that already play
tools/          a made-up player, measuring, browser checks, listening to the music
skills/         how Claude uses all of it
```

## Privacy

Pictures are read on the player's own device, on a separate thread, and are never saved or sent. A finished game asks no other site for anything.

## License

MIT. See [THIRD_PARTY.md](THIRD_PARTY.md) for three.js and MediaPipe.
