// What every kind of level is built with.
import { clamp } from '../util.js';

export const GRAVITY = 26; // metres a second, every second
export const COLUMN_HEIGHT = 3.6; // metres

export const cos = (d, r) => (d < r ? 1 + Math.cos((Math.PI * d) / r) : 0);
export const STONE = ['floor.cracked', 'floor.flagstone', 'floor.mossy']; // a new stone after each boss, then round again
export const PAL = [
  ['#ffc531', '#d9f5f0', '#a6e0d8', '#1c8f8a', '#5b7bff', '#7d97ff'],
  ['#ff9e80', '#fff1dc', '#ffd9a8', '#c2553f', '#5b7bff', '#7d97ff'],
  ['#8fb8ff', '#eaf0ff', '#bccfff', '#3f5fc0', '#ffab2e', '#ffc661'],
  ['#c9a6ff', '#f5ecff', '#dcc6ff', '#6b46b8', '#ffab2e', '#ffc661'],
].map(p => Object.freeze(p)); // background, tile, tile, side, ramp, ramp
/* How much of the bank is left near unbanked stretches of edge: none in front of them, easing back to full over the next five metres. */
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
export const spin = (k, x, z) => (k === 0 ? [x, z] : k === 1 ? [z, x] : k === 2 ? [-x, -z] : [-z, -x]);
