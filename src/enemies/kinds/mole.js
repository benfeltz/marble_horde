// The mole: out of reach underground, until it comes up at a mark and stays up for a while.
import { rnd } from '../../util.js';
import * as attacks from '../attacks/attacks.js';
import { aimAhead, quit } from './shared.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Game} Game */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({ from: 7, row: 3, s: 1.3, hp: 1.8, sp: 1.35, h: 1.6 });
const DIG = { rise: 0.95, up: 2.3, reach: 2 }; // seconds, seconds, metres

/** @param {Enemy} e @param {Look} look */
export function think(e, look) {
  const { at, d, dt, spotted, speed, game } = look;
  if (e.st === 'rise') return comeUp(e, at, dt, game);
  if (e.st === 'up') {
    if (e.tm <= 0) {
      quit(e);
      e.gone = true;
      e.tm = rnd(1.2, 2.4);
    }
    return 0;
  }
  e.gone = true;
  e.face = at;
  if (!spotted || e.tm > 0 || d >= 7) return speed;
  if (!aimAhead(e, 0.55, look)) {
    e.tm = 0.3;
    return speed;
  }
  e.st = 'rise';
  e.tm = DIG.rise;
  e.mk = attacks.mark(e.x1, e.z1, DIG.reach, DIG.rise);
  game.effect('dig');
  return 0;
}

/** @param {Enemy} e @param {number} at @param {number} dt @param {Game} game */
function comeUp(e, at, dt, game) {
  e.x += (e.x1 - e.x) * Math.min(1, dt * 7);
  e.z += (e.z1 - e.z) * Math.min(1, dt * 7);
  if (e.tm > 0) return 0;
  quit(e);
  Object.assign(e, { x: e.x1, z: e.z1, st: 'up', tm: DIG.up, face: at });
  game.pound(e, DIG.reach);
  return 0;
}
