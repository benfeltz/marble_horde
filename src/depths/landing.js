// Where you land when you fall through a pit of the depths: on the platform below, at the foot of its ramp.
import { nearBox } from '../world/plan.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Room} Room */

const INSIDE = 6; // metres in from the edge
const CLEAR = 2; // metres between you and a hole or a column
const LOOK = [0, 3, -3, 6, -6, 9, -9]; // metres to either side, nearest first

/** @param {World} world @param {number} x @param {number} z */
const isClear = ({ PITS, PILLARS = [] }, x, z) =>
  !PITS.some(pit => nearBox(pit, x, z, CLEAR)) && !PILLARS.some(c => Math.hypot(c.x - x, c.z - z) < c.r + CLEAR);

/** @param {World} world @param {Room} from @param {Room} to @returns {number[]} x and z */
function landing(world, from, to) {
  const isAlongX = Math.abs(to.cx - from.cx) > Math.abs(to.cz - from.cz);
  const spots = LOOK.map(by => (isAlongX ? [to.cx - to.hx + INSIDE, to.cz + by] : [to.cx + by, to.cz - to.hz + INSIDE])); // prettier-ignore
  return spots.find(([x, z]) => isClear(world, x, z)) ?? spots[0];
}

/** The world's pits, each with the place below it. The way out leads to the next floor, as everywhere. @param {World} world */
export const joinPits = world =>
  world.PITS.map(pit => {
    if (pit.exit) return pit;
    const { rooms } = world.D;
    const room = rooms.find(m => nearBox(pit, m.cx, m.cz, Math.max(m.hx, m.hz)));
    return { ...pit, below: landing(world, room, rooms[room.id + 1]) };
  });
