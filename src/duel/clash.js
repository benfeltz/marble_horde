// Two marbles meet. Both are thrown, the light one further; whoever came in clearly faster hurts the other.

/** @typedef {import('../../types/duel').Roller} Roller */
/** From a to b, length 1. `a`, `b`: how fast each came at the other, metres a second. @typedef {{nx: number, nz: number, a: number, b: number, closing: number}} Clash */

const BOUNCE = 1.1; // over 1: a hit throws harder than real glass would
const CLEARLY = 1.15; // times as fast as the other

/** Moves them apart and throws them. Null if they don't touch, or are leaving. @param {Roller} A @param {Roller} B @returns {Clash | null} */
export function clash(A, B) {
  const dx = B.x - A.x;
  const dz = B.z - A.z;
  const reach = A.radius + B.radius;
  const far = Math.hypot(dx, dz, B.y - A.y);
  if (far >= reach) return null;
  const flat = Math.hypot(dx, dz) || 0.01;
  const [nx, nz] = [dx / flat, dz / flat];
  const all = A.mass + B.mass;
  const overlap = reach - far;
  A.x -= (nx * overlap * B.mass) / all;
  A.z -= (nz * overlap * B.mass) / all;
  B.x += (nx * overlap * A.mass) / all;
  B.z += (nz * overlap * A.mass) / all;
  const a = A.vx * nx + A.vz * nz;
  const b = -(B.vx * nx + B.vz * nz);
  const closing = a + b;
  if (closing <= 0) return null;
  const push = ((1 + BOUNCE) * closing * A.mass * B.mass) / all;
  A.vx -= (push / A.mass) * nx;
  A.vz -= (push / A.mass) * nz;
  B.vx += (push / B.mass) * nx;
  B.vz += (push / B.mass) * nz;
  return { nx, nz, a, b, closing };
}

/** Who hurt whom. Null when both were slow, or about as fast. @param {{a: number, b: number}} speeds @param {number} least metres a second */
export function winnerOf({ a, b }, least) {
  if (a >= least && a > b * CLEARLY) return 'a';
  if (b >= least && b > a * CLEARLY) return 'b';
  return null;
}
