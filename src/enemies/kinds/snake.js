// The snake: winds round you and leaves slime that saps your speed (slime.js).
import { inPit } from '../../world/level.js';
import { orbit, turnTo } from './shared.js';
import { layPuddle } from './slime.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({ from: 7, row: 4, s: 1.25, hp: 1.3, sp: 1.55, h: 1.6 });

/** Circles you, winding from side to side. @param {Enemy} e @param {Look} look */
export function think(e, { d, dir, dt, spotted, speed, game }) {
  if (spotted) orbit(dir, d, [4, 8], Math.sin(e.ph) > 0 ? 1 : -1);
  const w = Math.sin(game.time() * 4.5 + e.ph) * 0.85;
  const l = Math.hypot(1, w);
  const [a, b] = dir;
  dir[0] = (a - b * w) / l;
  dir[1] = (b + a * w) / l;
  turnTo(e, Math.atan2(dir[0], dir[1]), 7 * dt);
  if (e.tm <= 0) {
    e.tm = 0.16;
    if (!inPit(e.x, e.z)) layPuddle(e.x, e.z);
  }
  return speed;
}
