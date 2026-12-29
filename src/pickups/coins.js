// Gold coins: spilled by big enemies, bosses and chests, and laid along the fast way downhill. What one is worth is up to the game.
import * as den from '../den/visit.js';
import { isRacing } from '../downhill/race.js';
import { coinSpots } from '../downhill/layout.js';
import { readOnly } from '../util.js';
import { LIFE, REACH, clearAway, fly, isCaught, toss } from './flight.js';

/** @typedef {import('../../types/pickups').Loose} Loose */

export const MAX_COINS = 160;
const LYING_REACH = 1.1; // you have to roll over the ones downhill
const STREAK = 0.6; // seconds between two that still ring higher and higher
/** @type {Loose[]} */
const coins = [];
let chime = 0; // how many in a row, 9 at most
let lastAt = -9; // game time

/** Not downhill or in the arena, which pay in their own way. @param {import('../../types/pickups').Spot} at @param {number} count @param {number} out metres a second at most */
export function spill(at, count, out = 4) {
  if (isRacing() || den.isInside()) return;
  for (let i = 0; i < count && coins.length < MAX_COINS; i++) coins.push(toss(at, [1, out], [5, 10]));
}

/** Down the hill. They wait for you. @param {(x: number, z: number) => number} groundY */
export function layCoins(groundY) {
  for (const [x, z] of coinSpots())
    if (coins.length < MAX_COINS) coins.push({ x, y: groundY(x, z) + 0.75, z, vx: 0, vy: 0, vz: 0, t: 0, go: 0, lie: true }); // prettier-ignore
}

/** @param {number} dt @param {import('../../types/enemies').Game} game @param {(chime: number) => void} caught for each one you catch */
export function stepCoins(dt, game, caught) {
  for (const c of coins) {
    if (!fly(c, dt, c.lie ? LYING_REACH : REACH, game)) continue;
    chime = game.time() - lastAt < STREAK ? Math.min(9, chime + 1) : 0;
    lastAt = game.time();
    caught(chime);
  }
  clearAway(coins, c => isCaught(c) || (!c.lie && c.t > LIFE));
}

/** To look at, not to change. */
export const views = () => coins.map(readOnly);

export const keepCoins = () => [...coins];
/** @param {Loose[]} kept */
export function restoreCoins(kept) {
  coins.push(...kept);
}
export function clearCoins() {
  coins.length = 0;
}
/** For a new run. */
export function resetCoins() {
  clearCoins();
  chime = 0;
  lastAt = -9;
}

export const forTests = coins;
