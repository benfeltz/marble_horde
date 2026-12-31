// Where the minecarts of a level stand when you come in.
import { breakAt } from '../rails/breaks.js';
import { placeAt } from '../rails/track.js';

/** @typedef {import('../../types/world').Track} Track */

const APART = 40; // metres along the track
const FROM_BREAK = 4; // metres

/** By chance, well apart and not at a break. @param {Track} track the level's first @param {number} count @param {(place: {x: number, z: number}) => boolean} [isGood] @returns {import('../../types/world').LaidCart[]} */
export function putCarts(track, count, isGood = () => true) {
  const carts = [];
  for (let tries = 0; tries < 60 && carts.length < count; tries++) {
    const s = Math.random() * track.length;
    const isApart = carts.every(c => Math.abs(c.s - s) > APART);
    if (isApart && !breakAt(track, s, FROM_BREAK) && isGood(placeAt(track, s))) carts.push({ track: 0, s });
  }
  return carts;
}
