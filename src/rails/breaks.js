// Where a mine track is broken: a few metres of it are gone, and whoever rides up to that is thrown off, into the room.

/** @typedef {import('../../types/world').Track} Track */
/** @typedef {import('../../types/world').Break} Break */

const INWARD = 0.8; // how much of your way turns into the room, for each part that goes on along the rails
const UP = 6.5; // metres a second
const AHEAD = 0.25; // seconds: how far ahead it looks for a slope

/** The break this spot is in, if any. `by`: metres round it that count too. @param {Track} track @param {number} s @param {number} [by] @returns {Break | undefined} */
export const breakAt = ({ breaks = [] }, s, by = 0) => breaks.find(({ s0, s1 }) => s >= s0 - by && s <= s1 + by);

/**
 * How you fly: as fast as you came, on along the rails and into the room. Higher up a slope, or you would only roll up it.
 * @param {Break} gone @param {{x: number, z: number, tx: number, tz: number}} from where, and the way you ride @param {number} v metres a second @param {(x: number, z: number) => number} heightAt of the floor
 */
export function thrownFrom({ inX, inZ }, { x, z, tx, tz }, v, heightAt) {
  const l = Math.hypot(1, INWARD);
  const [vx, vz] = [((tx + inX * INWARD) / l) * v, ((tz + inZ * INWARD) / l) * v];
  const climb = heightAt(x + vx * AHEAD, z + vz * AHEAD) - heightAt(x, z);
  return { vx, vz, vy: UP + Math.max(0, climb / AHEAD) };
}
