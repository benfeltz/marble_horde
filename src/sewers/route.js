// The cheapest way for water through one room, a metre at a time: downhill rather than up, round what is in the way, with few bends.
import { nearBox } from '../world/plan.js';
import { feature } from '../world/rooms.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Room} Room */
/** A place and which of `WAYS` it is headed. @typedef {{x: number, z: number, way: number}} Spot */
/** `cost`: of getting there. @typedef {Spot & {cost: number, from: Reached | null}} Reached */

export const HALF = 1.2; // metres from the middle of the water to its edge
export const WAYS = Object.freeze([[1, 0], [0, 1], [-1, 0], [0, -1]]); // prettier-ignore
const RIM = 3; // metres of bank along a room's edge
const BANK = 1.8; // metres it rises
const INSET = 2; // metres the water keeps from the edge, except where it comes in or goes out
const [BEND, CLIMB, TILT] = [3, 12, 1.5]; // what a bend costs, a metre up, and a metre from side to side; a metre along is 1
const WASH = 5; // and a metre through mud or ice, which it washes away
const ARRIVE = 3; // metres round the middle of the first room, where you land

const insetOf = ({ cx, cz, hx, hz }, x, z) => Math.min(hx - Math.abs(x - cx), hz - Math.abs(z - cz));

/** @param {Room} room */
export function heightIn(room, x, z) {
  const up = Math.max(0, RIM - insetOf(room, x, z)) / RIM;
  return feature(room, x - room.cx, z - room.cz) + up * up * BANK;
}

/** Nothing stands, lies or gapes within `gap` metres. @param {World} world */
export function isClear({ PITS, PILLARS = [], muds = [], ices = [] }, x, z, gap) {
  if (PITS.some(pit => nearBox(pit, x, z, gap))) return false;
  return ![...PILLARS, ...muds, ...ices].some(o => Math.hypot(o.x - x, o.z - z) < o.r + gap);
}

/** One number for each place: water goes by whole and half metres. */
const keyOf = (x, z) => (x * 2 + 2048) * 4096 + z * 2 + 2048;

/** Works something out once for each place: the same metre is looked at from every side. @template T @param {(x: number, z: number) => T} find @returns {(x: number, z: number) => T} */
function remembered(find) {
  /** @type {Map<number, T>} */
  const known = new Map();
  return (x, z) => {
    const key = keyOf(x, z);
    let found = known.get(key);
    if (found === undefined) known.set(key, (found = find(x, z)));
    return found;
  };
}

/** What a metre of water costs, headed `way` into a place; Infinity where it can't be. `doors`: where it may cross the room's edge, headed inwards. @param {World} world @param {Room} room @param {Spot[]} doors */
export function costsIn(world, room, doors) {
  const isInDoor = (x, z) =>
    doors.some(door => {
      const [dx, dz] = WAYS[door.way];
      const deep = (x - door.x) * dx + (z - door.z) * dz;
      return deep >= 0 && deep <= INSET && Math.abs((x - door.x) * dz) + Math.abs((z - door.z) * dx) < 0.1;
    });
  const solid = { ...world, muds: [], ices: [] };
  const isOpen = remembered((x, z) => isClear(solid, x, z, HALF + 0.5));
  const isDry = remembered((x, z) => isClear(world, x, z, HALF + 0.5));
  const height = remembered((x, z) => heightIn(room, x, z));
  return (x, z, way) => {
    if (insetOf(room, x, z) < INSET && !isInDoor(x, z)) return Infinity;
    if (!isOpen(x, z)) return Infinity;
    if (!room.id && Math.hypot(x - room.cx, z - room.cz) < ARRIVE) return Infinity;
    const [dx, dz] = WAYS[way];
    const climb = height(x, z) - height(x - dx, z - dz);
    const tilt = Math.abs(height(x + dz, z + dx) - height(x - dz, z - dx));
    const washed = isDry(x, z) ? 0 : WASH;
    return 1 + Math.max(0, climb) * CLIMB + tilt * TILT + washed;
  };
}

/** Everywhere water can get to from any of `starts`, and what it costs. @param {Spot[]} starts @param {(x: number, z: number, way: number) => number} costOf @returns {Reached[]} */
export function explore(starts, costOf) {
  const key = ({ x, z, way }) => keyOf(x, z) * 4 + way;
  /** @type {Map<number, Reached>} */
  const reached = new Map();
  /** @type {Reached[]} */
  const queue = starts.map(start => ({ ...start, cost: 0, from: null }));
  for (const spot of queue) reached.set(key(spot), spot);
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i];
    if (reached.get(key(at)) !== at) continue; // a cheaper way there was found since
    for (const turn of [0, 1, 3]) {
      const way = (at.way + turn) % 4;
      const next = { x: at.x + WAYS[way][0], z: at.z + WAYS[way][1], way };
      const cost = at.cost + costOf(next.x, next.z, way) + (turn ? BEND : 0);
      if (cost < (reached.get(key(next))?.cost ?? Infinity)) {
        const spot = { ...next, cost, from: at };
        reached.set(key(next), spot);
        queue.push(spot);
      }
    }
  }
  return [...reached.values()];
}

/** @param {Reached[]} spots @param {(spot: Reached) => boolean} [isWanted] @returns {Reached | undefined} */
export function cheapest(spots, isWanted = () => true) {
  let best;
  for (const spot of spots) if (isWanted(spot) && spot.cost < (best?.cost ?? Infinity)) best = spot;
  return best;
}

/** Every metre of the way there. @param {Reached | null} end @returns {Reached[]} */
export function wayTo(end) {
  const way = [];
  for (let at = end; at; at = at.from) way.unshift(at);
  return way;
}
