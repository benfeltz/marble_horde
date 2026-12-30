// Where walls stand round the floor, how tall each is, and what can hang on them. They stand outside the floor and change no physics.
// Tall on the two far sides; low wherever they would stand between the camera and the floor.
import { exitRoom, hangDoor, isFloor, isGap, nearPit, nearWater, isOverLava, roomAt, rooms, size } from './level.js';
import { stripAt } from './surfaces.js';

export const LOW = 0.55; // metres
export const TALL = 1.7;
/** The eight cells next to one. */
export const AROUND = [-1, 0, 1].flatMap(b => [-1, 0, 1].map(a => [a, b])).filter(([a, b]) => a || b);

/** A cell-wide piece of tall wall by the floor, where something can hang. `left`: it faces along x, so it is the wall on the left of the screen. @typedef {{i: number, j: number, left: boolean}} Piece */

/** By cell, not metres. */
export const isFloorCell = (i, j) => isFloor(i - size() / 2 + 0.5, j - size() / 2 + 0.5);

/** Floor to build a wall by: a bridge has none beside it. */
const isSolidCell = (i, j) => isFloorCell(i, j) && !isGap(i - size() / 2 + 0.5, j - size() / 2 + 0.5);

/** How tall the wall is on each cell that has one. @returns {Map<string, number>} by 'i,j' */
export function wallHeights() {
  const N = size();
  const heights = new Map();
  if (isOverLava()) return heights; // low rims instead: src/depths/
  for (let j = -1; j <= N; j++) {
    for (let i = -1; i <= N; i++) {
      if (isFloorCell(i, j)) continue;
      const beside = AROUND.filter(([a, b]) => isSolidCell(i + a, j + b));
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

const BESIDE_GATE = [-3, -2, -1, 1, 2, 3]; // the pieces of wall it needs next to it

/** The middle of a piece, on the wall's face: x and z, metres. @param {Piece} piece */
export function middleOf({ i, j, left }) {
  const half = size() / 2;
  return left ? [i - half + 1, j - half + 0.5] : [i - half + 0.5, j - half + 1];
}

/** Where a gate can hang: a wide stretch of tall wall in a side room, with no hole in front. @param {Piece[]} pieces */
export function gateSpots(pieces) {
  const has = neighbours(pieces);
  const spots = [];
  for (const piece of pieces) {
    const { left } = piece;
    const [x, z] = middleOf(piece);
    const [inX, inZ] = left ? [1, 0] : [0, 1]; // into the room
    const room = rooms()[roomAt(x + inX / 2, z + inZ / 2)];
    if (!room || !room.id || room === exitRoom()) continue;
    if (nearWater(x + 3 * inX, z + 3 * inZ, 1)) continue; // it would sweep you past
    if (has(piece, BESIDE_GATE) && !nearPit(x + 3 * inX, z + 3 * inZ, 1.5)) spots.push({ x, z, left, id: room.id });
  }
  return spots;
}

/** Hangs the arena's gate on one of them, if there is a place. @param {Piece[]} pieces @param {number} look which picture. True if it hangs. */
export function placeGate(pieces, look) {
  const spots = gateSpots(pieces);
  if (spots.length) hangDoor(spots[(Math.random() * spots.length) | 0], look);
  return spots.length > 0;
}
