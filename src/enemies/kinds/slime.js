// The slime a snake leaves behind: it saps your speed and never hurts.
import { readOnly, rnd } from '../../util.js';

/** @typedef {import('../../../types/enemies').Puddle} Puddle */

const MOST = 150;
export const SLIME_LIFE = 5; // seconds
const SETTLES = 0.25; // seconds before it sticks, so a snake crossing you doesn't stop you dead

/** Oldest first. @type {Puddle[]} */
const puddles = [];

export function layPuddle(x, z) {
  puddles.push({ x, z, t: 0, r: rnd(0.7, 0.95) });
  if (puddles.length > MOST) puddles.shift();
}

/** Ages it all, and says whether a marble at x, z is in it. */
export function stepSlime(dt, x, z) {
  let touched = false;
  for (const p of puddles) {
    p.t += dt;
    touched ||= p.t > SETTLES && Math.hypot(p.x - x, p.z - z) < p.r + 0.2;
  }
  while (puddles.length && puddles[0].t > SLIME_LIFE) puddles.shift();
  return touched;
}

/** What to draw. */
export const views = () => puddles.map(readOnly);

export function resetSlime() {
  puddles.length = 0;
}

/** For leaving a floor and coming back: take what `keepSlime` gave you and hand it to `restoreSlime`. */
export const keepSlime = () => [...puddles];
export function restoreSlime(kept) {
  resetSlime();
  puddles.push(...kept);
}

/** The raw list, for `window.proto` and unit tests only; lint fails if the game uses it. */
export const forTests = puddles;
