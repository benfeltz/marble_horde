// Which part of the dungeon each floor of a run is in, and what that looks like. A new part after each boss, and not in the same order every run.
import { bossTier } from '../world/boss-floors.js';
import { LOWER, MINES, STONES } from '../world/looks.js';

/** `stone`: what a part that isn't a mine is made of. @typedef {{kind: 'dungeon' | 'lower dungeon' | 'mine' | 'deep mine', stone?: string}} Part */
/** @typedef {{tex: string, pal?: readonly string[], dark?: boolean}} Look */

const [PLANKS, EARTH, BASALT] = MINES;

/** In order, the last one to the end of the run. None: the whole run is the dungeon as it was. @type {Part[]} */
let parts = [];

const pick = list => list[(Math.random() * list.length) | 0];

/** No plan: the run is over, or it doesn't have one. */
export const forgetPlan = () => void (parts = []);

/** Which kinds a run may have, 0 for no. @typedef {{upper: number, mines: number, lower: number, depths: number}} Wanted */

/** For a new run: the upper dungeon, then the mines and the lower dungeon in either order, then the deep mines. What isn't wanted is left out, and the rest moves up. @param {Wanted} wanted */
export function planBiomes(wanted) {
  const upper = pick(STONES);
  const lower = pick(STONES.filter(stone => stone !== upper));
  /** @type {Part[]} */
  const middle = [];
  if (wanted.mines) middle.push({ kind: 'mine' });
  if (wanted.lower) middle.push({ kind: 'lower dungeon', stone: lower });
  if (Math.random() < 0.5) middle.reverse();
  parts = middle;
  if (wanted.upper) parts.unshift({ kind: 'dungeon', stone: upper });
  if (wanted.depths) parts.push({ kind: 'deep mine' });
}

/** @param {number} floor */
const partOf = floor => parts[Math.min(parts.length, Math.ceil(bossTier(floor))) - 1];

/** Mines have tracks. @param {number} floor */
export const isMineFloor = floor => !!partOf(floor)?.kind.endsWith('mine');

/** What to change on a floor's level, its arena and its downhill, if anything. @param {number} floor @returns {Look | null} */
export function lookOf(floor) {
  const part = partOf(floor);
  if (!part) return null;
  if (part.kind === 'dungeon') return { tex: part.stone };
  if (part.kind === 'lower dungeon') return { tex: part.stone, pal: LOWER, dark: true };
  if (part.kind === 'deep mine') return BASALT;
  return floor % 2 ? EARTH : PLANKS;
}
