// What a bounce lets you do next: flick away from vines for a harder throw, or boost right after one for a bank shot.
// Leaning away from vines early also counts, but costs you speed on the way in.

const FLICK = 0.25; // seconds after hitting vines
const BANK = 0.4; // seconds after any bounce
const LEAN = 0.4; // of full push, away from the vines
const NEVER = -9;

let bouncedAt = NEVER;
/** The vines that just threw you. @type {{nx: number, nz: number, left: number} | null} */
let vines = null;

/** @param {number} time */
export function bounced(time) {
  bouncedAt = time;
}
/** Vines threw you `off` them; you can still make it harder. @param {{nx: number, nz: number}} off */
export function thrown({ nx, nz }) {
  vines = { nx, nz, left: FLICK };
}
export function forget() {
  bouncedAt = NEVER;
  vines = null;
}

/** @param {number} time */
export function isBank(time) {
  const since = time - bouncedAt;
  return since >= 0 && since < BANK;
}

/** Which way is off the vines, on the step you flick away from them. Counts once. @param {number} dt @param {{x: number, z: number}} push over the floor, 1 for full */
export function flickAway(dt, push) {
  if (!vines) return null;
  const { nx, nz } = vines;
  vines.left -= dt;
  if (vines.left >= 0 && push.x * nx + push.z * nz < LEAN) return null;
  const inTime = vines.left >= 0;
  vines = null;
  return inTime ? { nx, nz } : null;
}
