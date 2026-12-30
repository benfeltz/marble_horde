// Thrown up by a fire bowl: the way through the air to the platform above. Nothing stops you on the way.
import { GRAVITY } from '../world/physics.js';
import { ground } from '../world/level.js';

/** @typedef {import('../../types/run').Marble} Marble */

const OVER = 4.5; // metres above where you land, at the top
const KEEPS = 0.45; // of your speed across, when you land: enough to roll on, not off the other side

/** @type {{x: number, y: number, z: number, vx: number, vz: number} | null} where you land, and how fast you go there */
let flight = null;

export const isFlying = () => flight !== null;
/** For a new level, or when you are put somewhere else. */
export const resetFlight = () => void (flight = null);

/** Up, and over the edge of the platform above. Gives the seconds it takes. @param {Marble} M @param {readonly number[]} above x and z of where you land @param {number} radius the marble's */
export function throwUp(M, [x, z], radius) {
  const y = ground(x, z).h + radius;
  const rise = Math.max(OVER, y + OVER - M.y);
  const vy = Math.sqrt(2 * GRAVITY * rise);
  const seconds = vy / GRAVITY + Math.sqrt((2 * OVER) / GRAVITY);
  flight = { x, y, z, vx: (x - M.x) / seconds, vz: (z - M.z) / seconds };
  Object.assign(M, { vx: flight.vx, vz: flight.vz, vy, air: true });
  return seconds;
}

/** One step. True while you are up there. Then you fall onto the platform like after any drop. @param {Marble} M @param {number} dt */
export function stepFlight(M, dt) {
  if (!flight) return false;
  const { x, y, z, vx, vz } = flight;
  M.vy -= GRAVITY * dt;
  M.x += vx * dt;
  M.y += M.vy * dt;
  M.z += vz * dt;
  M.air = true;
  if (M.vy > 0 || M.y > y + 0.3) return true;
  Object.assign(M, { x, z, vx: vx * KEEPS, vz: vz * KEEPS });
  flight = null;
  return true;
}
