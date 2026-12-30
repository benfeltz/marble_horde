// The Heart of the Mountain: once the rival is beaten it sinks down to the middle of the platform, and is yours when you roll into it.
import { readOnly } from '../util.js';
import { ground } from '../world/level.js';

export const HEART = 'heart'; // the item it becomes, by id
const FALLS = 1.8; // seconds
const FROM = 9; // metres above the floor
const FLOATS = 1.55; // to its middle: its tip just clears the floor
const REACH = 1.5; // metres from its middle to yours

/** `age`: seconds since it appeared. */
const fresh = () => ({ isOut: false, isTaken: false, age: 0, x: 0, y: 0, z: 0 });
const data = fresh();

/** What it is like now, to read. */
export const heart = readOnly(data);

export const resetHeart = () => void Object.assign(data, fresh());
export const bringHeart = () => void Object.assign(data, fresh(), { isOut: true, y: FROM });

/** True once: you have it. @param {number} dt @param {{x: number, z: number, fall: number}} you */
export function stepHeart(dt, you) {
  if (!data.isOut) return false;
  data.age += dt;
  const left = Math.max(0, 1 - data.age / FALLS);
  data.y = ground(data.x, data.z).h + FLOATS + (FROM - FLOATS) * left ** 2;
  if (left > 0 || you.fall || Math.hypot(you.x - data.x, you.z - data.z) > REACH) return false;
  Object.assign(data, { isOut: false, isTaken: true });
  return true;
}
