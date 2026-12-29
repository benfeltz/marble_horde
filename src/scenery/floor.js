// The shape of the floor: checkered slabs, ramps in their own colours, and the shafts of the holes.
import * as THREE from 'three';
import { corner, isFloor, isRamp, pits, size } from '../world/level.js';
import { Triangles } from './triangles.js';

const SHAFT = 6; // metres the walls of a hole go down
const GAP = 7; // the same, under a bridge
const colour = c => new THREE.Color(c);
const [LIGHT_SIDE, DARK_SIDE] = [colour('#3a2f74'), colour('#2f2663')];
const [EXIT_GLOW, BOTTOM] = [colour('#ff7a1a'), colour('#1f1a45')];

/** @param {Triangles} faces @param {import('../../types/world').Pit} pit */
function addHole(faces, { x0, x1, z0, z1, y, exit }) {
  /** @type {import('./triangles.js').Point[]} */
  const [a, b, c, d] = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]; // prettier-ignore
  const side = (p, q, shade) => faces.quad(p, q, [q[0], y - SHAFT, q[2]], [p[0], y - SHAFT, p[2]], shade);
  side(a, b, LIGHT_SIDE);
  side(b, c, DARK_SIDE);
  side(c, d, LIGHT_SIDE);
  side(d, a, DARK_SIDE);
  /** @returns {import('./triangles.js').Point} */
  const bottom = ([x, , z]) => [x, y - SHAFT + 0.1, z];
  faces.quad(bottom(a), bottom(d), bottom(c), bottom(b), exit ? EXIT_GLOW : BOTTOM);
}

/** A corridor's missing floor. Its edge goes up and down with the banks. @param {Triangles} faces @param {import('../../types/world').Pit} pit */
function addGap(faces, { x0, x1, z0, z1, y }) {
  const half = size() / 2;
  /** @returns {import('./triangles.js').Point} */
  const edge = (x, z) => [x, corner(x + half, z + half), z];
  /** @returns {import('./triangles.js').Point} */
  const deep = (x, z) => [x, y - GAP, z];
  const side = (a, b, c, d, shade) => faces.quad(edge(a, b), edge(c, d), deep(c, d), deep(a, b), shade);
  for (let x = x0; x < x1; x++) for (const z of [z0, z1]) side(x, z, x + 1, z, LIGHT_SIDE);
  for (let z = z0; z < z1; z++) for (const x of [x0, x1]) side(x, z, x, z + 1, DARK_SIDE);
  faces.quad(deep(x0, z0), deep(x0, z1), deep(x1, z1), deep(x1, z0), BOTTOM);
}

/** The floor of the level you are on. @param {{slabs: string[], ramps: string[]}} colours two of each, by turns */
export function floorShape(colours) {
  const N = size();
  const HALF = N / 2;
  const slabs = colours.slabs.map(colour);
  const ramps = colours.ramps.map(colour);
  const faces = new Triangles();
  const isOverHole = (x, z) => pits().some(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1);
  /** @returns {import('./triangles.js').Point} */
  const at = (i, j) => [i - HALF, corner(i, j), j - HALF];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const [x, z] = [i - HALF + 0.5, j - HALF + 0.5];
      if (!isFloor(x, z) || isOverHole(x, z)) continue;
      const odd = (Math.floor((i - HALF) / 2) + Math.floor((j - HALF) / 2)) & 1; // counted from the world's centre, like the texture, so a slab is one colour
      const shade = (isRamp(x, z) ? ramps : slabs)[odd ? 0 : 1];
      faces.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), shade);
    }
  }
  for (const p of pits()) (p.gap ? addGap : addHole)(faces, p);
  return faces.geometry();
}
