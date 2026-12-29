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

/** For a new run: the upper dungeon, then the mines and the lower dungeon in either order, then the deep mines. */
export function planBiomes() {
  const upper = pick(STONES);
  const lower = pick(STONES.filter(stone => stone !== upper));
  /** @type {Part[]} */
  const middle = [{ kind: 'mine' }, { kind: 'lower dungeon', stone: lower }];
  if (Math.random() < 0.5) middle.reverse();
  parts = [{ kind: 'dungeon', stone: upper }, ...middle, { kind: 'deep mine' }];
}

/** Mines from the first floor, for trying them out. */
export const planOnlyMines = () => void (parts = [{ kind: 'mine' }, { kind: 'mine' }, { kind: 'mine' }, { kind: 'deep mine' }]); // prettier-ignore

/** The lower dungeon from the first floor, in each stone in turn, for trying it out. */
export const planOnlyDark = () => void (parts = STONES.map(stone => ({ kind: 'lower dungeon', stone })));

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
