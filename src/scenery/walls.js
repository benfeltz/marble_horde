// Stone walls round every edge, so you can see what you bounce off. They stand outside the floor and change no physics.
// Tall on the two far sides; low wherever they would stand between the camera and the floor.
import * as THREE from 'three';
import { corner, isFloor, size } from '../world/level.js';
import { stripAt } from '../world/surfaces.js';
import { Triangles } from './triangles.js';

const LOW = 0.55; // metres
export const TALL = 1.7;
const INTO_THE_VOID = -6;
const AROUND = [-1, 0, 1].flatMap(b => [-1, 0, 1].map(a => [a, b])).filter(([a, b]) => a || b);

/** A cell-wide piece of tall wall by the floor, where something can hang. `left`: it faces along x, so it is the wall on the left of the screen. @typedef {{i: number, j: number, left: boolean}} Piece */

const isFloorCell = (i, j) => isFloor(i - size() / 2 + 0.5, j - size() / 2 + 0.5);

/** How tall the wall is on each cell that has one. @returns {Map<string, number>} by 'i,j' */
export function wallHeights() {
  const N = size();
  const heights = new Map();
  for (let j = -1; j <= N; j++) {
    for (let i = -1; i <= N; i++) {
      if (isFloorCell(i, j)) continue;
      const beside = AROUND.filter(([a, b]) => isFloorCell(i + a, j + b));
      if (!beside.length) continue;
      const hides =
        beside.some(([a, b]) => a < 1 && b < 1) ||
        isFloorCell(i - 2, j) ||
        isFloorCell(i, j - 2) ||
        isFloorCell(i - 2, j - 2);
      heights.set(i + ',' + j, hides ? LOW : TALL);
    }
  }
  return heights;
}

/** The pieces of tall wall where a torch or a gate can hang: straight, and not behind vines or a web. @param {Map<string, number>} heights */
export function tallPieces(heights) {
  const HALF = size() / 2;
  /** @type {Piece[]} */
  const pieces = [];
  for (const [key, height] of heights) {
    if (height !== TALL) continue;
    const [i, j] = key.split(',').map(Number);
    const left = isFloorCell(i + 1, j);
    if (left === isFloorCell(i, j + 1)) continue; // a corner, or not by the floor
    const strip = left ? stripAt('x', i + 1 - HALF, j - HALF + 0.5) : stripAt('z', j + 1 - HALF, i - HALF + 0.5);
    if (!strip?.vine && !strip?.web) pieces.push({ i, j, left });
  }
  return pieces;
}

/** Whether a piece has others this many cells along the same wall. @param {Piece[]} pieces @returns {(piece: Piece, steps: number[]) => boolean} */
export function neighbours(pieces) {
  const key = (i, j, left) => `${i},${j},${left}`;
  const all = new Set(pieces.map(p => key(p.i, p.j, p.left)));
  return ({ i, j, left }, steps) => steps.every(k => all.has(left ? key(i, j + k, left) : key(i + k, j, left)));
}

/** The height the wall stands on: the floor beside it, or beside its neighbour. */
function footAt(i, j) {
  const N = size();
  const touches = (a, b) =>
    a >= 0 && b >= 0 && a <= N && b <= N &&
    (isFloorCell(a, b) || isFloorCell(a - 1, b) || isFloorCell(a, b - 1) || isFloorCell(a - 1, b - 1)); // prettier-ignore
  if (touches(i, j)) return corner(i, j);
  let y = -1e9;
  for (const [a, b] of AROUND) if (touches(i + a, j + b)) y = Math.max(y, corner(i + a, j + b));
  return y;
}

/** @param {Map<string, number>} heights @param {{side: string, slab: string}} colours of this level */
export function wallShape(heights, { side, slab }) {
  const HALF = size() / 2;
  const dark = new THREE.Color(side).lerp(new THREE.Color('#77718c'), 0.55);
  const cap = dark.clone().lerp(new THREE.Color(slab), 0.5);
  const faces = new Triangles();
  /** @returns {import('./triangles.js').Point} */
  const at = (i, j, up) => [i - HALF, footAt(i, j) + up, j - HALF];
  for (const [key, h] of heights) {
    const [i, j] = key.split(',').map(Number);
    faces.quad(at(i, j, h), at(i, j + 1, h), at(i + 1, j + 1, h), at(i + 1, j, h), cap);
    const sides = [
      [i, j, i + 1, j, i, j - 1],
      [i, j + 1, i + 1, j + 1, i, j + 1],
      [i, j, i, j + 1, i - 1, j],
      [i + 1, j, i + 1, j + 1, i + 1, j],
    ]; // from corner, to corner, and the cell on that side
    for (const [a, b, c, d, ni, nj] of sides) {
      const next = heights.get(ni + ',' + nj);
      if (next >= h) continue;
      const down = next ?? (isFloorCell(ni, nj) ? 0 : INTO_THE_VOID);
      faces.quad(at(a, b, h), at(c, d, h), at(c, d, down), at(a, b, down), dark);
    }
  }
  return faces.geometry();
}
