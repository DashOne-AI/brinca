---
name: game-graphics
description: Makes a browser game look richer or run faster - sky light, soft shadows, baked shadows, contact shadows, materials with relief, light post-processing, articulated figures, and detail that adapts to slow computers. Use when a 3D game looks flat or plastic, needs a new landscape, material or character, or is slow. Works with requests in Spanish or English.
---

# Game graphics

The plugin root is two folders above this file (`$ARCADE`). Reply in the language of the request. Everything is made of code: no pictures or models to download.

## Presets

`--look` when making a game, or later `python3 $ARCADE/motion_arcade.py add my-game graphics-rich`.

| What                                            | light | balanced | rich | Module              |
| ----------------------------------------------- | ----- | -------- | ---- | ------------------- |
| Light from the sky and the ground, and a sun    | yes   | yes      | yes  | `look.js`           |
| Soft shadows that follow the player (map size)  | 512   | 1024     | 2048 | `look.js`           |
| Contact shadows where feet touch                | yes   | yes      | yes  | `look.js` `under()` |
| Materials that answer to light, with relief     | yes   | yes      | yes  | `surface.js`        |
| Baked shadows for what never moves              | yes   | yes      | yes  | `bake.js`           |
| Haze the colour of the sun                      | yes   | yes      | yes  | `look.js`           |
| Glow, colour and dark corners                   | no    | some     | more | `finish.js`         |
| Skeleton with moves that speed up and slow down | yes   | yes      | yes  | `person.js`         |

A computer that cannot keep up gives up, in this order: resolution, glow, shadow size, shadow rate, half the relief, moving shadows, all relief.

## Use it

```js
const st = stage(canvas),
  light = graphics(st, { time: 'gold', reach: 15 }),
  paint = surface();
const crate = new T.Mesh(
  merge([
    [box(1, 1, 1), '#8a5a2e wood'],
    [box(1.04, 0.1, 1.04), '#555b66 leather'],
  ]),
  paint,
);
// every frame
light.under([[x, groundY, z, 1.2]]); // contact shadow
light.step(dt, x, y, z); // where shadows should be sharp
```

- **Materials**: say what a shape is made of after its colour: `plain snow cloth knit wood rock needles leather grass ice`. One `surface()` is enough for the whole scene. `surface({ cap: 0.8 })` puts snow on whatever faces up.
- **Baked shadows**: `bake([geometry, ...], { sun })` after `merge()`, for rooms and props. It needs enough points where the shade falls: split large flat faces.
- **Figures**: `person({ coat, legs, skin, hat, ... })`. Say where hands and feet are and the joints follow: `pose({ duck: 0.2, hands: [[x, y, z], [x, y, z]] }, dt)`. `mimic(body, asp, { s, mirror })` gives the player's own pose.
- **Ground**: `land(S, { kind, wide, steep })`, `world.step(metres)`, `world.at(x, z)` for its height.

## What makes it look real

1. Light before detail. One warm sun, cool shade, and nothing fully black.
2. Everything touches the ground: a contact shadow under whatever moves.
3. Three sizes of shape: large forms, trims and seams, and the relief of the material.
4. Moves with weight: knees give, the trunk turns before the arms, something loose follows late.
5. Few strong colours, and the brightest where the player should look.

## Keep it fast

Check `test.stage.R.info.render`: under 60 draw calls and 200,000 triangles. Join what does not move with `merge()`, repeat with `InstancedMesh`, use one material, and make `reach` as small as the game allows: shadows get sharper and cheaper. Try `--look light` on the slowest computer you care about. Speed in a test machine without a graphics card says little; say what you measured.

Do not copy characters, logos or scenes from other games. A style is fine; somebody's design is not.
