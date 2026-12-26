// How the game looks: "light", for old laptops and cheap phones: no extra pass over the picture. Change it with `add <game> graphics-light`, `-balanced` or `-rich`.
// Whatever you choose, a computer that cannot keep up gives things up by itself, one at a time (see `less` in look.js).
import { look } from './look.js';
export const LOOK = 'light';
export function graphics(st, options = {}) {
  st.most(1.25); // dots per point on sharp screens
  const l = look(st, { shadows: 512, ...options }); // sky light, sun, soft shadows, contact shadows, haze
  return l;
}
