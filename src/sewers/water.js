// Running water: it carries you along and never holds you back for long. Rules only; drawing it is in water-art.js.
import { gutters } from '../world/level.js';

/** @typedef {import('../../types/world').Gutter} Gutter */

const FLOW = 0.55; // of the push you have yourself, so you can always go up against it
const FASTEST = 1.2; // of top speed: from there on it only keeps you there
const SHALLOW = 0.3; // metres above the ground where it still reaches you
const AGAIN = 0.4; // seconds out of it before you splash again
export const DRIFT = 1.3; // metres a second it moves an enemy

/** The water here, if any. @param {number} x @param {number} z @returns {Readonly<Gutter> | undefined} */
export const waterAt = (x, z) => gutters().find(g => x > g.x0 && x < g.x1 && z > g.z0 && z < g.z1);

let wetAt = -9;
/** For a new level. */
export const resetWater = () => void (wetAt = -9);

/** One step of the marble in it. @param {import('../../types/run').Marble} M @param {number} dt @param {import('../marble/roll.js').Rolling} now */
export function stepWater(M, dt, { radius, time, groundY, settings, feel }) {
  const water = waterAt(M.x, M.z);
  if (!water || M.y > groundY(M.x, M.z) + radius + SHALLOW) return;
  const { dx, dz } = water;
  const along = M.vx * dx + M.vz * dz;
  const more = Math.min(settings.accel * FLOW * dt, settings.top * FASTEST - along);
  if (more > 0) {
    M.vx += dx * more;
    M.vz += dz * more;
  }
  const at = time();
  const isNew = at - wetAt > AGAIN || at < wetAt;
  wetAt = at;
  if (isNew) feel.intoWater(M, Math.hypot(M.vx, M.vz));
}
