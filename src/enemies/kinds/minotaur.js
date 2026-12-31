// The minotaur: marks a line and charges along it. Step aside, or bait it through its own kind and into a wall.
import { chargeAt } from './charge.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({ from: 5, row: 1, s: 1.35, hp: 1.5, sp: 0.8, h: 1.9 });
/** @type {import('./charge.js').Charge} */
const CHARGE = Object.freeze({ sound: 'bellow', warning: 0.85, run: 1.25, speed: 17, slowed: 8 });

/** @param {Enemy} e @param {Look} look */
export const think = (e, look) => chargeAt(e, look, CHARGE);
