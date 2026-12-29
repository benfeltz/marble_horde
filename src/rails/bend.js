// Is this part of a track a bend? There your push can't tell leaning from holding on, so you stay on.
import { placeAt } from './track.js';

const LOOK = 1.5; // metres either side
const STRAIGHT = 0.985; // how alike the two directions are

/** @param {import('../../types/world').Track} track @param {number} s */
export function isInBend(track, s) {
  const a = placeAt(track, s - LOOK);
  const b = placeAt(track, s + LOOK);
  return a.tx * b.tx + a.tz * b.tz < STRAIGHT;
}
