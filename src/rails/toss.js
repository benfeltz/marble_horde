// A fast minecart that runs into you throws you off the track, to the side, into the room. It never hurts you and never costs you speed.
import { hasRooms, inCol, inPit, isFloor, roomAt } from '../world/level.js';

const FAST = 8; // metres a second: a slower cart only shoves you
const UP = 6.5; // metres a second
const ALONG = 0.5; // how much of the throw goes the cart's way, against 1 to the side
const LEAST = 0.6; // of the cart's speed, if you were slower than that
const CLEAR = 3; // metres of floor beside the track
const FLIES = 0.8; // seconds, about: no hole that far along the way

/** Is it fast, and coming at you? @param {number} v its speed along the track @param {number} toCart 1 if it is further along the track than you, or -1 */
export const isTossing = (v, toCart) => v * toCart <= -FAST;

/** Floor beside you, and nothing to fall into or hit on the way. @param {{x: number, z: number}} from @param {{vx: number, vz: number}} way @param {number} radius */
function isSafe({ x, z }, { vx, vz }, radius) {
  const v = Math.hypot(vx, vz);
  for (let m = 0.5; m < Math.max(CLEAR, v * FLIES); m += 0.5) {
    const [px, pz] = [x + (vx / v) * m, z + (vz / v) * m];
    if (inPit(px, pz) || (m <= CLEAR && (!isFloor(px, pz) || inCol(px, pz, radius)))) return false;
  }
  return true;
}

/**
 * How it throws you: to the side you are on or were going, else to the other. Null where neither is safe, as on a bridge.
 * @param {{x: number, z: number, vx: number, vz: number}} M @param {{x: number, z: number, tx: number, tz: number, v: number}} cart @param {number} radius yours
 */
export function tossedBy(M, { x, z, tx, tz, v }, radius) {
  if (hasRooms() && roomAt(M.x, M.z) < 0) return null;
  const speed = Math.max(Math.hypot(M.vx, M.vz), Math.abs(v) * LEAST);
  const lean = (M.x - x) * -tz + (M.z - z) * tx + (M.vx * -tz + M.vz * tx) * 0.2;
  const first = lean < 0 ? -1 : 1;
  const l = Math.hypot(1, ALONG);
  const go = Math.sign(v) * ALONG;
  for (const side of [first, -first]) {
    const way = { vx: ((-tz * side + tx * go) / l) * speed, vz: ((tx * side + tz * go) / l) * speed };
    if (isSafe(M, way, radius)) return { ...way, vy: UP };
  }
  return null;
}
