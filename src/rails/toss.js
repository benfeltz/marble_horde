// A fast minecart that runs into you throws you off the track, to the side, into the room. It never hurts you and never costs you speed.
import { ground, hasRooms, inCol, inPit, isFloor, roomAt } from '../world/level.js';
import { liftFor } from './breaks.js';

const FAST = 8; // metres a second: a slower cart only shoves you
const ALONG = 0.5; // how much of the throw goes the cart's way, against 1 to the side
const LEAST = 0.6; // of the cart's speed, if you were slower than that
const CLEAR = 3; // metres it needs
const FLIES = 0.8; // seconds, about: how far along the way it looks

/** Is it fast, and coming at you? @param {number} v its speed along the track @param {number} toCart 1 if it is further along the track than you, or -1 */
export const isTossing = (v, toCart) => v * toCart <= -FAST;

/** Metres you can fly that way before a wall or a column, 0 if there is a hole. @param {{x: number, z: number}} from @param {{vx: number, vz: number}} way @param {number} radius */
function roomFor({ x, z }, { vx, vz }, radius) {
  const v = Math.hypot(vx, vz);
  const reach = Math.max(CLEAR, v * FLIES);
  let m = 0.5;
  for (; m < reach; m += 0.5) {
    const [px, pz] = [x + (vx / v) * m, z + (vz / v) * m];
    if (inPit(px, pz)) return 0;
    if (!isFloor(px, pz) || inCol(px, pz, radius)) break;
  }
  return m;
}

/**
 * How it throws you: to the side with the most room. Null where neither has enough, and in a corridor, where there is only a hole or a wall.
 * @param {{x: number, z: number, vx: number, vz: number}} M @param {{x: number, z: number, tx: number, tz: number, v: number}} cart @param {number} radius yours
 */
export function tossedBy(M, { tx, tz, v }, radius) {
  if (hasRooms() && roomAt(M.x, M.z) < 0) return null;
  const speed = Math.max(Math.hypot(M.vx, M.vz), Math.abs(v) * LEAST);
  const l = Math.hypot(1, ALONG);
  const go = Math.sign(v) * ALONG;
  const [one, other] = [1, -1].map(side => {
    const way = { vx: ((-tz * side + tx * go) / l) * speed, vz: ((tx * side + tz * go) / l) * speed };
    return { way, room: roomFor(M, way, radius) };
  });
  const { way, room } = other.room > one.room ? other : one;
  if (room < CLEAR) return null;
  return { ...way, vy: liftFor(M, way, (x, z) => ground(x, z).h) };
}
