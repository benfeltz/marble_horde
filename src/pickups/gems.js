// XP gems: they burst out of smashed enemies, bosses and chests.
import { readOnly } from '../util.js';
import { LIFE, REACH, clearAway, fly, toss } from './flight.js';

/** @typedef {import('../../types/pickups').Loose} Loose */

export const MAX_GEMS = 260;
/** @type {Loose[]} */
const gems = [];

/** What a smashed enemy leaves. With too many about, the oldest go. @param {import('../../types/enemies').Enemy} e */
export function dropGems(e) {
  burstOfGems({ x: e.x, y: e.y + 0.6, z: e.z }, { count: e.big ? 4 : 1, out: [1, e.big ? 5 : 3], up: [4, 7] });
  if (gems.length > MAX_GEMS) gems.splice(0, gems.length - MAX_GEMS);
}

/** Speeds in metres a second, least and most. @param {import('../../types/pickups').Spot} at @param {{count: number, out: number[], up: number[]}} how */
export function burstOfGems(at, { count, out, up }) {
  for (let i = 0; i < count; i++) gems.push(toss(at, out, up));
}

/** @param {number} dt @param {import('../../types/enemies').Game} game @param {() => void} caught for each one you catch */
export function stepGems(dt, game, caught) {
  for (const b of gems) if (fly(b, dt, REACH, game)) caught();
  clearAway(gems, b => b.t > LIFE);
}

/** To look at, not to change. */
export const views = () => gems.map(readOnly);

export const keepGems = () => [...gems];
/** @param {Loose[]} kept */
export function restoreGems(kept) {
  gems.push(...kept);
}
export function clearGems() {
  gems.length = 0;
}

export const forTests = gems;
