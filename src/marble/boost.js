// The boost: flick the screen and the marble shoots that way, just above top speed, however it was rolling.
// Smashing fills it, one at a time, and every floor starts with a full one. Right after a bounce it goes further.
import { loosen } from './grip.js';
import * as afterBounce from './after-bounce.js';
import { overFloor } from './over-floor.js';

const BANKED = 1.2; // times as fast, right after a bounce

const HITS_FOR = 0.9; // seconds after a flick in which a hit is still the boost's

const tank = { full: 1 };
let since = -HITS_FOR; // when you last boosted

/** Whether what you hit now is hit by a boost. It counts once. @param {number} time */
export function spendHit(time) {
  const isIt = time >= since && time - since < HITS_FOR;
  since = -HITS_FOR;
  return isIt;
}

/** 0 to 1. */
export const howFull = () => tank.full;
export const isReady = () => tank.full >= 1;
export function refill() {
  since = -HITS_FOR;
  tank.full = 1;
}

/** Thrown by someone else's boost: what you hit next, you hit as hard. @param {number} time */
export const carryHit = time => void (since = time);

/** Smashed something worth `part` of a boost. True if that filled it. @param {number} part */
export function fill(part) {
  if (isReady()) return false;
  tank.full = Math.min(1, tank.full + part);
  if (tank.full <= 0.999) return false;
  tank.full = 1;
  return true;
}

/** Off you go, if it is full: right and up on the screen, length 1. @param {import('../../types/run').Marble} M @param {number} sx @param {number} sy @param {import('./roll.js').Rolling} now */
export function fire(M, sx, sy, { settings, time, feel }) {
  if (!isReady()) return false;
  const way = overFloor(sx, sy);
  const isBank = afterBounce.isBank(time());
  const v = Math.max(Math.hypot(M.vx, M.vy, M.vz), settings.top * settings.boost * (isBank ? BANKED : 1));
  tank.full = 0;
  since = time();
  afterBounce.forget();
  loosen(0.4);
  M.vx = way.x * v;
  M.vz = way.z * v;
  feel.boost(M, way, isBank);
  return true;
}

export const forTests = { tank, boosted: time => void (since = time) };
