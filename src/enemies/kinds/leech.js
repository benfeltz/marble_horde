// The bloated leech: slow and full to bursting, it drifts along with the water. Smash it and it rolls off down the stream, over everyone in it.
import { rollOff } from './shared.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Game} Game */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({
  from: Infinity,
  sheet: 'locals',
  row: 4,
  s: 1.4,
  hp: 0.7,
  sp: 0.4,
  h: 1.6,
  middle: 0.42,
  isWet: true,
});

/** @param {Enemy} e @param {Look} look */
export function think(e, { at, speed }) {
  e.face = at;
  return speed;
}

/** Fire and blasts give it no way to roll. @param {Enemy} e @param {{isStruck: boolean, game: Game}} how */
export function onSmashed(e, { isStruck, game }) {
  if (!isStruck) return;
  rollOff(e, { speed: 15, seconds: 3 });
  game.effect('bursts');
}
