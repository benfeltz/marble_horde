// Where the fire bowls of a dark floor go: in every room but the first, on level ground, where you can roll over them at speed.
import { nearBox } from '../world/plan.js';
import { feature } from '../world/rooms.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Room} Room */
/** @typedef {import('../../types/world').Bowl} Bowl */

export const RADIUS = 1.25; // metres
const APART = 9; // metres, so each lights a part of its own
const [FEWEST, MOST] = [2, 3];
const TRIES = 600;
/** Metres from its lowest to its highest edge. Rooms without level ground get theirs on the gentlest slope: the longer it looks, the less it asks. */
const steepest = tries => 0.2 + (1 * tries) / TRIES;

/** @param {Room} room @param {number} x @param {number} z */
function steepness(room, x, z) {
  const heights = [];
  for (let a = 0; a < 6.28; a += 0.785) heights.push(feature(room, x - room.cx + Math.cos(a) * RADIUS, z - room.cz + Math.sin(a) * RADIUS)); // prettier-ignore
  return Math.max(...heights) - Math.min(...heights);
}

/** Clear of holes, columns, corridors, mud and ice, and with room to get up to speed. @param {World} world @param {Room} room @param {number} x @param {number} z */
function isFree({ PITS, PILLARS = [], muds = [], ices = [], streams = [], drains = [], D }, room, x, z) {
  if (PITS.some(pit => nearBox(pit, x, z, RADIUS + 1.5))) return false;
  if (streams.some(({ points, reach }) => points.some(p => Math.hypot(p[0] - x, p[1] - z) < reach + RADIUS + 0.6))) return false; // prettier-ignore
  if (drains.some(o => Math.hypot(o.x - x, o.z - z) < 2 * RADIUS + 1)) return false;
  if (D.halls.some(hall => nearBox(hall, x, z, RADIUS + 1.5))) return false;
  return ![...PILLARS, ...muds, ...ices].some(o => Math.hypot(o.x - x, o.z - z) < o.r + RADIUS + 1.2);
}

/** @param {World} world a floor with rooms @returns {Bowl[]} */
export function placeBowls(world) {
  const [, ...rooms] = world.D.rooms; // the one you arrive in is always plain
  return rooms.flatMap(room => {
    const mine = [];
    const want = FEWEST + Math.floor(Math.random() * (MOST - FEWEST + 1));
    for (let tries = 0; tries < TRIES && mine.length < want; tries++) {
      const x = room.cx + (Math.random() * 2 - 1) * (room.hx - 4.5);
      const z = room.cz + (Math.random() * 2 - 1) * (room.hz - 4.5);
      if (mine.some(o => Math.hypot(o.x - x, o.z - z) < APART)) continue;
      if (isFree(world, room, x, z) && steepness(room, x, z) <= steepest(tries))
        mine.push({ x, z, r: RADIUS, rm: room.id });
    }
    return mine;
  });
}
