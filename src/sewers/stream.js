// One stream of running water, from the corners it goes through.
import { layTrack } from '../rails/track.js';
import { HALF } from './route.js';

/** @typedef {import('../../types/world').Stream} Stream */

const ROUND = 3; // metres of straight water a bend takes up on either side

/** @param {number[][]} corners @param {Partial<Stream>} ends @returns {Stream} */
export function streamOf(corners, ends) {
  const track = layTrack(corners, { radius: ROUND, reach: HALF });
  const [xs, zs] = [0, 1].map(k => track.points.map(point => point[k]));
  const box = { x0: Math.min(...xs) - HALF, x1: Math.max(...xs) + HALF, z0: Math.min(...zs) - HALF, z1: Math.max(...zs) + HALF }; // prettier-ignore
  return Object.freeze({ ...track, ...box, ...ends });
}
