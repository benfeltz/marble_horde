// Which fire bowls burn. Roll over one fast enough and it lights, for good. Once its platform is clear, a burning one throws you to the platform above. Rules only: what that does to enemies is in src/game/bowls.js.
import { bowls, isClear } from '../world/level.js';

/** @typedef {Readonly<import('../../types/world').Bowl>} Bowl */

/** When each was lit, seconds of the run. Kept by bowl, so a floor you come back to is as you left it, and a new floor has new ones. @type {WeakMap<Bowl, number>} */
const lit = new WeakMap();

/** @param {Bowl} bowl */
export const isLit = bowl => lit.has(bowl);
/** Seconds it has burned, 0 if it doesn't. @param {Bowl} bowl @param {number} time */
export const burnedFor = (bowl, time) => (lit.has(bowl) ? Math.max(0, time - lit.get(bowl)) : 0);
/** Whether every bowl of a room burns. False without bowls. @param {number} room */
export const isRoomLit = room => {
  const mine = bowls().filter(bowl => bowl.rm === room);
  return mine.length > 0 && mine.every(isLit);
};

const SETTLES = 1; // seconds between lighting one and its throwing you, so you don't go up by lighting it

/** Whether it would throw you up: never in the middle of a fight. @param {Bowl} bowl @param {number} time */
export const canThrow = (bowl, time) => !!bowl.above && burnedFor(bowl, time) > SETTLES && isClear(bowl.rm);

/** @param {Bowl} bowl @param {{x: number, z: number, air?: boolean, fall?: unknown}} marble */
const isOver = ({ x, z, r }, marble) => !marble.air && !marble.fall && Math.hypot(x - marble.x, z - marble.z) < r;

/** The bowl that throws you up now, if any. @param {{x: number, z: number, air?: boolean, fall?: unknown}} marble @param {{isFast: boolean, time: number}} now @returns {Bowl | undefined} */
export const launch = (marble, { isFast, time }) =>
  isFast ? bowls().find(bowl => isOver(bowl, marble) && canThrow(bowl, time)) : undefined;

/** The bowl you light now, if any. Too slow or in the air: nothing happens. @param {{x: number, z: number, air?: boolean, fall?: unknown}} marble @param {{isFast: boolean, time: number}} now @returns {Bowl | undefined} */
export function strike(marble, { isFast, time }) {
  if (!isFast) return undefined;
  const bowl = bowls().find(b => !isLit(b) && isOver(b, marble));
  if (bowl) lit.set(bowl, time);
  return bowl;
}
