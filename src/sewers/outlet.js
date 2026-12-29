// The shape of the outlet in the wall: a stone arch as wide as its stream, and the water that comes over its lip and becomes the stream.
import * as THREE from 'three';
import { TALL } from '../world/walls.js';
import { HALF } from './route.js';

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

/** @param {number[]} points @param {number[]} uv @param {number[]} index */
function shapeOf(points, uv, index) {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/** @param {Source} source @param {GroundY} groundY */
export function archShape(source, groundY) {
  const at = onWall(source, groundY);
  const half = WIDE / 2;
  const points = [at(-half, 0, PROUD), at(half, 0, PROUD), at(half, TALL, PROUD), at(-half, TALL, PROUD)].flat();
  return shapeOf(points, [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3]);
}

/** `wide`: how much of the water's picture lies across it, `picture`: metres to a copy, both as for the stream, so the two run on. @param {Source} source @param {GroundY} groundY @param {{wide: number, picture: number}} how */
export function fallShape(source, groundY, { wide, picture }) {
  const at = onWall(source, groundY);
  const [points, uv, index] = [[], [], []];
  let run = 0; // metres back up from the floor
  for (let i = FALLS.length - 1; i >= 0; i--) {
    const [out, up] = FALLS[i];
    if (i < FALLS.length - 1) run += Math.hypot(FALLS[i + 1][0] - out, FALLS[i + 1][1] - up);
    points.push(...at(-HALF, up, out), ...at(HALF, up, out));
    const v = (FALLS[FALLS.length - 1][0] - run) / picture; // at the floor, what the stream has there
    uv.push(wide, v, 0, v); // the stream counts from the other side
    const n = (FALLS.length - 1 - i) * 2;
    if (n) index.push(n - 2, n - 1, n + 1, n - 2, n + 1, n);
  }
  return shapeOf(points, uv, index);
}
