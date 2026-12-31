// Where a mine track is broken: a few metres of it are gone, and whoever rides up to that is thrown off, into the room.

/** @typedef {import('../../types/world').Track} Track */
/** @typedef {import('../../types/world').Break} Break */

const UP = 6.5; // metres a second
const AHEAD = 0.25; // seconds: how far ahead it looks for a slope

/** The break this spot is in, if any. `by`: metres round it that count too. @param {Track} track @param {number} s @param {number} [by] @returns {Break | undefined} */
export const breakAt = ({ breaks = [] }, s, by = 0) => breaks.find(({ s0, s1 }) => s >= s0 - by && s <= s1 + by);

/** How fast up it takes to fly that way: more up a slope, or you would only roll up it. @param {{x: number, z: number}} from @param {{vx: number, vz: number}} way @param {(x: number, z: number) => number} heightAt of the floor */
export function liftFor({ x, z }, { vx, vz }, heightAt) {
  const climb = heightAt(x + vx * AHEAD, z + vz * AHEAD) - heightAt(x, z);
  return UP + Math.max(0, climb / AHEAD);
}

/**
 * How you fly: as fast as you came, on along the rails and into the room.
 * @param {Break} gone @param {{x: number, z: number, tx: number, tz: number}} from where, and the way you ride @param {number} v metres a second @param {(x: number, z: number) => number} heightAt of the floor
 */
export function thrownFrom({ inX, inZ }, { x, z, tx, tz }, v, heightAt) {
  const l = Math.hypot(tx + inX, tz + inZ);
  const [vx, vz] = [((tx + inX) / l) * v, ((tz + inZ) / l) * v];
  return { vx, vz, vy: liftFor({ x, z }, { vx, vz }, heightAt) };
}
