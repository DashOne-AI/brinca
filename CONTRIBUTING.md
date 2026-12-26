# Contributing to Motion Arcade

Everything here is plain JavaScript modules and one Python file, with nothing to build.

| To add         | Do this                                                                                                    |
| -------------- | ---------------------------------------------------------------------------------------------------------- |
| a simple move  | one line in `MOVES` in `kit/moves.js`, one in `ACTS` in `tools/measure.js`                                 |
| a taught move  | nothing in the kit: teach it in the studio and share the recordings                                        |
| a material     | one function in `HOW` and one row in `TUNE` in `kit/surface.js`, and its name in `MADE` in `kit/shapes.js` |
| a landscape    | one row in `LANDS` in `kit/land.js`, and its name in `motion_arcade.py`                                    |
| a kind of game | a folder in `templates/` with `main.js` and `game.json`                                                    |

Before a pull request:

```
python3 -m unittest discover -s tests
python3 tools/check_game.py <a game made with your change>
python3 tools/measure.py <the moves you touched>
```

Rules: a module imports only what it needs. No requests to other sites. No recordings of people without their permission, and never pictures of them. No known characters, logos, teams or songs. Everything is written in English; a game can add other languages.
