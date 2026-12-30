// The shape of the floor: checkered slabs, ramps in their own colours, and the shafts of the holes.
import * as THREE from 'three';
import { corner, ground, isFloor, isOverLava, isRamp, pits, size } from '../world/level.js';
import { STOREY } from '../world/physics.js';
import { Triangles } from './triangles.js';

const SHAFT = 6; // metres the walls of a hole go down
const [SLAB, SEEN] = [1.6, 6]; // metres: how thick a platform is, and how much of the one below it lies further back than the hole
const GAP = 6; // metres you see of the rock at either end of a bridge
const colour = c => new THREE.Color(c);
const [LIGHT_SIDE, DARK_SIDE] = [colour('#3a2f74'), colour('#2f2663')];
const [EXIT_GLOW, BOTTOM] = [colour('#ff7a1a'), colour('#1f1a45')];
/** A hole that is a way down is lit from the platform below: brighter than white, because the platforms are dark. */
const [LIT_SIDE, SHADED_SIDE, PLATFORM] = [colour('#9d92f0'), colour('#6c60c4'), colour('#c9c2ff')].map(c => c.multiplyScalar(2.6)); // prettier-ignore
const LAVA = colour('#ff3d12');
const COLD_GLOW = colour('#7fe3ff'); // over lava, the way out must look nothing like it

/** Through a hole you can take you see the platform below. @param {Triangles} faces @param {import('../../types/world').Pit} pit */
function addWayDown(faces, { x0, x1, z0, z1, y, below: [x, z] }) {
  const lower = ground(x, z).h;
  const wall = (a, b, c, d, shade) => faces.quad([a, y, b], [c, y, d], [c, y - SLAB, d], [a, y - SLAB, b], shade);
  wall(x0, z0, x1, z0, LIT_SIDE);
  wall(x1, z0, x1, z1, SHADED_SIDE);
  wall(x1, z1, x0, z1, LIT_SIDE);
  wall(x0, z1, x0, z0, SHADED_SIDE);
  const [a, c] = [x0 - SEEN, z0 - SEEN]; // the camera looks that way, and from the front it would show under the platform
  faces.quad([a, lower, c], [a, lower, z1], [x1, lower, z1], [x1, lower, c], PLATFORM);
}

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
  const [below, wayOut] = isOverLava() ? [LAVA, COLD_GLOW] : [BOTTOM, EXIT_GLOW];
  const glow = exit ? wayOut : below;
  faces.quad(bottom(a), bottom(d), bottom(c), bottom(b), glow);
}

/** A corridor's missing floor: the cut ends of the corridor on either side, and nothing in between. @param {Triangles} faces @param {import('../../types/world').Pit} pit @param {THREE.Color} shade */
function addGap(faces, { x0, x1, z0, z1, flat }, shade) {
  const half = size() / 2;
  /** @returns {import('./triangles.js').Point} */
  const edge = (x, z, down) => [x, corner(x + half, z + half) - down, z];
  const cut = (a, b, c, d) => faces.quad(edge(a, b, 0), edge(c, d, 0), edge(c, d, GAP), edge(a, b, GAP), shade);
  if (flat) for (const x of [x0, x1]) for (let z = z0; z < z1; z++) cut(x, z, x, z + 1);
  else for (const z of [z0, z1]) for (let x = x0; x < x1; x++) cut(x, z, x + 1, z);
}

/** Its corners' heights. Where one platform of the depths ends above the next the ground drops within a cell; you see the lower one go on, because the upper one floats. @param {number} i @param {number} j */
function heightsOf(i, j) {
  const heights = [corner(i, j), corner(i, j + 1), corner(i + 1, j + 1), corner(i + 1, j)];
  const low = Math.min(...heights);
  return Math.max(...heights) - low > STOREY ? heights.map(() => low) : heights;
}

/** The floor of the level you are on. @param {{slabs: string[], ramps: string[]}} colours two of each, by turns */
export function floorShape(colours) {
  const N = size();
  const HALF = N / 2;
  const slabs = colours.slabs.map(colour);
  const ramps = colours.ramps.map(colour);
  const rock = colour(colours.slabs[1]).multiplyScalar(0.45);
  const faces = new Triangles();
  const isOverHole = (x, z) => pits().some(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const [x, z] = [i - HALF + 0.5, j - HALF + 0.5];
      if (!isFloor(x, z) || isOverHole(x, z)) continue;
      const odd = (Math.floor((i - HALF) / 2) + Math.floor((j - HALF) / 2)) & 1; // counted from the world's centre, like the texture, so a slab is one colour
      const shade = (isRamp(x, z) ? ramps : slabs)[odd ? 0 : 1];
      const [a, b, c, d] = heightsOf(i, j);
      const [x0, z0] = [i - HALF, j - HALF];
      faces.quad([x0, a, z0], [x0, b, z0 + 1], [x0 + 1, c, z0 + 1], [x0 + 1, d, z0], shade);
    }
  }
  for (const p of pits().filter(pit => !pit.overLava))
    p.gap ? addGap(faces, p, rock) : p.below ? addWayDown(faces, p) : addHole(faces, p);
  return faces.geometry();
}
