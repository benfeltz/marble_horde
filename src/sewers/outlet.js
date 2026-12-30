// The shape of the outlet in the wall: a stone arch as wide as its stream, and the water that comes over its lip and becomes the stream.
import { TALL } from '../world/walls.js';
import { HALF } from './route.js';
import { shapeOf } from './water-shapes.js';

/** @typedef {import('../../types/world').Source} Source */
/** @typedef {(x: number, z: number) => number} GroundY */

const OPENING = 0.745; // of the picture's width is its opening
const WIDE = (2 * HALF + 0.15) / OPENING; // metres
const PROUD = 0.04; // metres it stands out from the wall
/** The water from the lip to where the stream takes over: metres out from the wall, and above the floor there. */
const FALLS = [[0.05, 0.42], [0.25, 0.5], [0.42, 0.45], [0.58, 0.3], [0.7, 0.11]]; // prettier-ignore

/** From a place on the wall to one in the level: metres along the wall to the right as you face it, above the floor, and out into the room. @param {Source} source @param {GroundY} groundY @returns {(along: number, up: number, out: number) => number[]} */
const onWall =
  ({ x, z, left }, groundY) =>
  (along, up, out) => {
    const off = Math.max(out, 0.05); // on the wall itself there is no ground
    return left ? [x + out, groundY(x + off, z) + up, z - along] : [x + along, groundY(x, z + off) + up, z + out];
  };

/** @param {Source} source @param {GroundY} groundY */
export function archShape(source, groundY) {
  const at = onWall(source, groundY);
  const half = WIDE / 2;
  const points = [at(-half, 0, PROUD), at(half, 0, PROUD), at(half, TALL, PROUD), at(-half, TALL, PROUD)].flat();
  return shapeOf({ position: [points, 3], uv: [[0, 0, 1, 0, 1, 1, 0, 1], 2] }, [0, 1, 2, 0, 2, 3]);
}

/** It has the stream's own flow, counted back from where it lands. @param {Source} source @param {GroundY} groundY */
export function fallShape(source, groundY) {
  const at = onWall(source, groundY);
  const [points, flow, index] = [[], [], []];
  const lands = FALLS.length - 1;
  let along = FALLS[lands][0]; // metres: there the stream is this far on
  for (let i = lands; i >= 0; i--) {
    const [out, up] = FALLS[i];
    if (i < lands) along -= Math.hypot(FALLS[i + 1][0] - out, FALLS[i + 1][1] - up);
    const churn = i ? 0.25 + (0.35 * i) / lands : 0;
    points.push(...at(-HALF, up, out), ...at(HALF, up, out));
    flow.push(HALF, along, churn, 1, -HALF, along, churn, 1); // a stream counts from the other side
    const n = (lands - i) * 2;
    if (n) index.push(n - 2, n - 1, n + 1, n - 2, n + 1, n);
  }
  const dry = Array((points.length / 3) * 3).fill(0);
  return shapeOf({ position: [points, 3], flow: [flow, 4], whirl: [dry, 3] }, index);
}
