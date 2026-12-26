# Motion Arcade

A toolkit for browser games you play with your whole body in front of a camera. It is not tied to any sport: the same engine reads a jump, a jab, a dance step or a swimming stroke, and learns new moves from people who show them.

![A figure on a board in three landscapes, and a stage game](docs/looks.jpg)

- **Any movement.** Eleven simple moves work out of the box. Teach the rest by example: the studio asks people to show each move, learns it, and tells you how well it can tell them apart.
- **Real light and texture, with no picture files.** Snow, cloth, wood, sun, shadows and an articulated figure that copies the player are all made of code.
- **Light.** Each game gets only the modules it imports. Slow computers give up details one at a time.
- **Private.** Pictures are read on the player's own device and are never saved or sent. Every game except the studio also works by touch.

## Start

With [Claude Code](https://code.claude.com):

```
/plugin marketplace add DashOne-AI/motion-arcade
/plugin install motion-arcade@motion-arcade
```

Then ask: _make a game where two kids lean to steer through a desert_, or _teach my game to recognize a tennis serve_.

Without Claude, all you need is Python 3.9 or later:

```
python3 motion_arcade.py types
python3 motion_arcade.py new my-game --type steer --players 3 --land desert --time gold
python3 motion_arcade.py serve my-game
```

## Kinds of game

| Type     | The player                                                    | Players | With camera | Touch only |
| -------- | ------------------------------------------------------------- | ------- | ----------- | ---------- |
| `steer`  | leans or steps to steer, arms up to jump                      | 1 to 3  | 8.5 MB      | 0.22 MB    |
| `moves`  | does the move the game calls, simple or taught                | 1       | 8.5 MB      | 0.22 MB    |
| `point`  | points with one hand and waits                                | 1       | 8.3 MB      | 0.01 MB    |
| `studio` | shows moves so your games can learn them (a tool, not a game) | any     | 8.3 MB      |            |

Sizes are compressed downloads. Nearly all of it is Google's body tracker, which loads only when someone chooses the camera. To add a kind of game, add a folder with a `game.json` to `templates/`.

## Teach it a move

1. `python3 motion_arcade.py new studio --type studio`, open it, and write the names of the moves: `jab, cross, kick`.
2. It says "Show me your jab. Now!" and listens four times for each move. Then the next person does the same. Three people or more is a good start.
3. It shows how many it recognized without having seen that person, and what it confused.
4. Save `trained.js` and put it in your game. Recordings hold only positions of joints, and can be saved and combined. To share what you taught, share the recordings: `trained.js` is code, so use one only from somebody you trust.

A game can also use `kit/coach.js` to ask its own player the same questions, and learn the way they move.

## How well it understands

| What                                                                         | Right      | Moves nobody made |
| ---------------------------------------------------------------------------- | ---------- | ----------------- |
| Eleven simple moves, mixed                                                   | 97 of 99   | 0                 |
| Eight punches taught by two people, done by a third                          | 231 of 240 | 4                 |
| Five longer moves (kick, circle, wave...) taught by two, done by a third     | 60 of 60   | 12                |
| Twelve punches that look alike, thrown fast from a guard close to the camera | 317 of 360 | 55                |

**These are simulated people**, filmed through the real tracker with `tools/measure.py`. They move more cleanly than real ones, so read this as the best case and always try your game with people.

## How it looks

| Setting  | Choices                                                        |
| -------- | -------------------------------------------------------------- |
| `--look` | `light` for old laptops, `balanced`, `rich` for graphics cards |
| `--time` | `morning`, `gold`, `dusk`, `night`                             |
| `--land` | `snow`, `meadow`, `desert`                                     |

What each look does is in [skills/game-graphics](skills/game-graphics/SKILL.md).

## What is inside

```
motion_arcade.py   the generator: new, add, trim, check, serve. Standard library only
kit/               independent modules, plain JavaScript, no build step
templates/         games that already play, and the studio
tools/             a made-up player, measuring, browser checks, listening to the music
skills/            how Claude uses all of it
```

| Skill                                                    | What it does                                            |
| -------------------------------------------------------- | ------------------------------------------------------- |
| [make-body-game](skills/make-body-game/SKILL.md)         | From an idea to a working game                          |
| [teach-moves](skills/teach-moves/SKILL.md)               | Rules or examples for any movement, and measuring them  |
| [game-graphics](skills/game-graphics/SKILL.md)           | Light, shadows, materials, figures, and keeping it fast |
| [compose-game-music](skills/compose-game-music/SKILL.md) | Original music and sounds written as numbers            |
| [check-body-game](skills/check-body-game/SKILL.md)       | Tries a game in the Chrome and Safari engines           |

## Contributing

New moves, landscapes, materials and kinds of game are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

See [SECURITY.md](SECURITY.md) for how to report a problem in private.

## License

MIT. [THIRD_PARTY.md](THIRD_PARTY.md) covers [three.js](https://threejs.org) and [MediaPipe](https://ai.google.dev/edge/mediapipe).
