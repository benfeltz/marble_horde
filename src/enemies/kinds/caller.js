// The caller: keeps its distance and raises the fallen (graves.js) until you smash it.
import * as graves from './graves.js';
import { orbit } from './shared.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({ from: 8, row: 5, s: 1.3, hp: 1.7, sp: 0.7, h: 1.85 });
const MOST_RAISED = 6;

/** @param {Enemy} e @param {Look} look */
export function think(e, { at, d, dir, spotted, speed, game }) {
  e.face = at;
  if (e.st === 'cast') {
    if (e.tm <= 0) Object.assign(e, { st: null, tm: Math.max(3, 5 - 0.15 * game.depth()) });
    return 0;
  }
  if (spotted && e.tm <= 0) {
    const raised = game.enemies().filter(o => o.raised === e && !o.mode).length;
    if (raised < MOST_RAISED && graves.call(e)) {
      e.st = 'cast';
      e.tm = graves.SPELL;
      game.effect('raise');
      return 0;
    }
    e.tm = 0.5;
  }
  if (spotted) orbit(dir, d, [8, 13], Math.sign(Math.sin(game.time() * 0.5 + e.ph)));
  return speed;
}
