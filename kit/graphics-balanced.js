// How the game looks: "balanced", for most computers and phones with a few years. Change it with `add <game> graphics-light`, `-balanced` or `-rich`.
// Whatever you choose, a computer that cannot keep up gives things up by itself, one at a time (see `less` in look.js).
import { look } from './look.js';
import { finish } from './finish.js';
export const LOOK = 'balanced';
export function graphics(st, options = {}) {
  st.most(1.75); // dots per point on sharp screens
  const l = look(st, { shadows: 1024, ...options }); // sky light, sun, soft shadows, contact shadows, haze
  finish(st, { glow: 0.35, ...options.finish }); // glow around bright things, colour, corners
  return l;
}
