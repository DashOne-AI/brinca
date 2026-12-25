import { player, stand, FIRST } from '../kit/footballer.js';
export { stand };
export const footballer = (look) => {
  const p = player();
  p.dress({ ...FIRST, ...look });
  return p;
};
