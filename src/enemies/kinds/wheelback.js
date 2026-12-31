// The wheelback: curls up and rolls along a marked line. Smash it and it is your bowling ball.
import { chargeAt } from './charge.js';
import { rollOff } from './shared.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Game} Game */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({
  from: Infinity,
  sheet: 'locals',
  row: 2,
  s: 1.3,
  hp: 0.8,
  sp: 0.8,
  h: 1.75,
  middle: 0.35,
});
/** @type {import('./charge.js').Charge} */
const CHARGE = Object.freeze({ sound: 'wheel', warning: 0.85, run: 1.4, speed: 13, slowed: 6 });

/** @param {Enemy} e @param {Look} look */
export const think = (e, look) => chargeAt(e, look, CHARGE);

/** Fire and blasts give it no way to roll. @param {Enemy} e @param {{isStruck: boolean, game: Game}} how */
export function onSmashed(e, { isStruck, game }) {
  if (!isStruck) return;
  rollOff(e, { speed: 20, seconds: 2.6 });
  game.effect('rollsOff');
}
