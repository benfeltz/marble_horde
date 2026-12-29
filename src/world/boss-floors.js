// Which floors end with a boss, and the stone that changes after each one.
import { STONES } from './looks.js';

const EVERY = 3; // floors

export const isBossFloor = floor => floor % EVERY === 0;

/** The first boss is 1, the next 2. In between it grows by a third a floor. */
export const bossTier = floor => floor / EVERY;

/** What floor and walls are made of. */
export const stoneOf = floor => STONES[Math.floor((floor - 1) / EVERY) % STONES.length];
