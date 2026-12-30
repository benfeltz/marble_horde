// Where you land on another platform of the depths: in the middle of the next one, among the horde, when you fall through a hole, and near the middle of the last one when a fire bowl throws you up.
import { nearBox } from '../world/plan.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Room} Room */

const CLEAR = 2; // metres between you and a hole or a column
const [APART, FARTHEST] = [2, 8]; // metres from one place to try to the next, and from the middle to the last

/** Places round the middle of a platform, nearest first. */
const SPOTS = (() => {
  const line = [];
  for (let by = -FARTHEST; by <= FARTHEST; by += APART) line.push(by);
  return line.flatMap(x => line.map(z => [x, z])).sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
})();

/** @param {World} world @param {number} x @param {number} z */
const isClear = ({ PITS, PILLARS = [], bowls = [] }, x, z) =>
  !PITS.some(pit => nearBox(pit, x, z, CLEAR)) &&
  ![...PILLARS, ...bowls].some(o => Math.hypot(o.x - x, o.z - z) < o.r + CLEAR);

/** @param {World} world @param {Room} room @returns {number[]} x and z */
function landing(world, { cx, cz }) {
  const [x, z] = SPOTS.find(([a, b]) => isClear(world, cx + a, cz + b)) ?? SPOTS[0];
  return [cx + x, cz + z];
}

/** The world's pits, each with the place below it. The way out leads to the next floor, as everywhere. @param {World} world */
export const joinPits = world =>
  world.PITS.map(pit => {
    if (pit.exit) return pit;
    const { rooms } = world.D;
    const [x, z] = [(pit.x0 + pit.x1) / 2, (pit.z0 + pit.z1) / 2];
    const room = rooms.find(m => Math.abs(m.cx - x) < m.hx && Math.abs(m.cz - z) < m.hz);
    return { ...pit, below: landing(world, rooms[room.id + 1]) };
  });

const ROLLS_OUT = [2, 4, 6, 8]; // metres past where a fire bowl drops you: you arrive with speed

/** Clear, and clear beyond too, for whoever comes from that bowl. @param {World} world @param {Room} room @param {{x: number, z: number}} bowl @returns {number[]} x and z */
function landingFrom(world, room, bowl) {
  const spots = SPOTS.map(([a, b]) => [room.cx + a, room.cz + b]).filter(([x, z]) => isClear(world, x, z));
  const isLong = ([x, z]) => {
    const l = Math.hypot(x - bowl.x, z - bowl.z);
    return ROLLS_OUT.every(by => isClear(world, x + ((x - bowl.x) / l) * by, z + ((z - bowl.z) / l) * by));
  };
  return spots.find(isLong) ?? landing(world, room);
}

/** The world's fire bowls, each with the place above it. @param {World} world */
export const joinBowls = world =>
  world.bowls.map(bowl => ({ ...bowl, above: landingFrom(world, world.D.rooms[bowl.rm - 1], bowl) }));
