// Which part of the dungeon each floor of a run is in, and what that looks like. A new part after each boss, and not in the same order every run.
import { bossTier } from '../world/boss-floors.js';
import { DEPTHS, MINES, SEWERS, STONES } from '../world/looks.js';

/** `stone`: what the upper dungeon is made of. `look`: the same all the way, for a game in one place. @typedef {{kind: 'dungeon' | 'sewers' | 'mine' | 'depths', stone?: string, look?: Look}} Part */
/** @typedef {{tex: string, pal?: readonly string[], dark?: boolean, deep?: boolean}} Look */

const [PLANKS, EARTH] = MINES;
const [OBSIDIAN, FLAGSTONE] = DEPTHS;

/** In order, the last one to the end of the run. None: the whole run is the dungeon as it was. @type {Part[]} */
let parts = [];

const pick = list => list[(Math.random() * list.length) | 0];

/** No plan: the run is over, or it doesn't have one. */
export const forgetPlan = () => void (parts = []);

/** Which kinds a run may have, 0 for no. @typedef {{upper: number, mines: number, dark: number, depths: number}} Wanted */

/** For a new run: the upper dungeon, then the mines and the sewers in either order, then the depths. What isn't wanted is left out, and the rest moves up. @param {Wanted} wanted */
export function planBiomes(wanted) {
  const upper = pick(STONES);
  /** @type {Part[]} */
  const middle = [];
  if (wanted.mines) middle.push({ kind: 'mine' });
  if (wanted.dark) middle.push({ kind: 'sewers' });
  if (Math.random() < 0.5) middle.reverse();
  parts = middle;
  if (wanted.upper) parts.unshift({ kind: 'dungeon', stone: upper });
  if (wanted.depths) parts.push({ kind: 'depths' });
  if (parts.length === 1 && parts[0].stone) parts = STONES.map(stone => ({ ...parts[0], stone })); // nothing else to see, so all its stones
}

/** For a game of the arena mode, which stays in one place: the arena as it always was, the mines or the sewers. @param {Wanted} wanted */
export function planArena(wanted) {
  /** @type {Part[]} */
  const places = [];
  if (wanted.mines) places.push({ kind: 'mine', look: pick(MINES) });
  if (wanted.dark) places.push({ kind: 'sewers', look: pick(SEWERS) });
  const place = (Math.random() * (places.length + (wanted.upper ? 1 : 0))) | 0;
  parts = places.slice(place, place + 1); // none: the usual arena
}

/** @param {number} floor 0 in the arena mode */
const partOf = floor => parts[Math.max(1, Math.min(parts.length, Math.ceil(bossTier(floor)))) - 1];

/** The part a floor is in, and which of its floors it is, from 1. Null without a plan. @param {number} floor @param {number} [deeper] floors to count on top: the arena's waves @returns {{kind: Part['kind'], nth: number} | null} */
export function partAt(floor, deeper = 0) {
  const part = partOf(floor);
  if (!part) return null;
  let first = floor;
  while (first > 1 && partOf(first - 1).kind === part.kind) first--;
  return { kind: part.kind, nth: floor - first + 1 + deeper };
}

/** Mines have tracks. @param {number} floor */
export const isMineFloor = floor => partOf(floor)?.kind === 'mine';

/** The depths are platforms over lava. @param {number} floor */
export const isDepthsFloor = floor => partOf(floor)?.kind === 'depths';

/** What to change on a floor's level, its arena and its downhill, if anything. @param {number} floor @returns {Look | null} */
export function lookOf(floor) {
  const part = partOf(floor);
  if (!part) return null;
  if (part.look) return part.look;
  if (part.kind === 'dungeon') return { tex: part.stone };
  if (part.kind === 'sewers') return SEWERS[(floor - 1) % SEWERS.length];
  if (part.kind === 'depths') return floor % 2 ? FLAGSTONE : OBSIDIAN;
  return floor % 2 ? EARTH : PLANKS;
}
