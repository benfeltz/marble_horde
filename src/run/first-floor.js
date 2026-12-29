// Reads the floor a run should start on from the address.

const DEEPEST = 99;

/** @param {string | null} asked what the address says, if anything @returns {number} a whole number from 1 */
export function firstFloor(asked) {
  const floor = Math.floor(Number(asked));
  return floor >= 1 ? Math.min(floor, DEEPEST) : 1;
}
