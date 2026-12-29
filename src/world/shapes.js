// Sums for the shape of the ground.
import { clamp } from '../util.js';

/** A smooth hill of width `r` round its middle: 2 at the top, 0 from `r` on. @param {number} d how far from the middle @param {number} r */
export const hill = (d, r) => (d < r ? 1 + Math.cos((Math.PI * d) / r) : 0);

/** How much of the bank is left near unbanked stretches of edge: none in front of them, easing back to full over the next five metres. */
export function bankLeft(strips, x, z) {
  let k = 1;
  for (const s of strips) {
    const d = ((s.a === 'x' ? x : z) - s.at) * s.in,
      t = s.a === 'x' ? z : x;
    if (d < -0.5 || d > 3.5) continue;
    k = Math.min(k, clamp((Math.max(s.from - t, t - s.to) - 0.5) / 4.5, 0, 1));
  }
  return k * k * (3 - 2 * k);
}

/** A place turned by `k` quarter turns. @param {number} k @param {number} x @param {number} z */
export const spin = (k, x, z) => (k === 0 ? [x, z] : k === 1 ? [z, x] : k === 2 ? [-x, -z] : [-z, -x]);
