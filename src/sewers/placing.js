// Where water runs on a sewer floor: down every corridor, which becomes a tunnel, and across some rooms, from a pipe in the wall to a drain.
import { nearBox } from '../world/plan.js';
import { feature } from '../world/rooms.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Room} Room */
/** @typedef {import('../../types/world').Box} Box */
/** @typedef {import('../../types/world').Gutter} Gutter */

export const HALF = 1.5; // metres from the middle of the water to its edge
const RUN_OUT = 6; // metres it goes on into the room below, at most
const RIM = 3; // metres of bank along a room's edge
const CLEAR = 1.2; // metres to anything else
const TRIES = 40;
const SHORTEST = 9; // metres from the wall to the drain
const UPHILL = 0.12; // metres in one, at most: water doesn't climb
const PATCHY = 0.7; // of the rooms have some of their own

/** Along x or along z, from one end to the other. @param {boolean} flat @param {number} across @param {number} from @param {number} to @returns {Gutter} */
function gutter(flat, across, from, to) {
  const [lo, hi] = [Math.min(from, to), Math.max(from, to)];
  const way = Math.sign(to - from);
  return flat
    ? { x0: lo, x1: hi, z0: across - HALF, z1: across + HALF, dx: way, dz: 0 }
    : { x0: across - HALF, x1: across + HALF, z0: lo, z1: hi, dx: 0, dz: way };
}

/** Nothing stands or gapes there. @param {World} world @param {Box} box */
function isFree({ PITS, PILLARS = [], muds = [], ices = [], tracks = [] }, box) {
  const overlaps = (o, gap) => o.x0 < box.x1 + gap && o.x1 > box.x0 - gap && o.z0 < box.z1 + gap && o.z1 > box.z0 - gap;
  if (tracks.length || PITS.some(pit => overlaps(pit, CLEAR))) return false;
  return ![...PILLARS, ...muds, ...ices].some(o => nearBox(box, o.x, o.z, o.r + CLEAR));
}

/** Whether water would run that way over what the room is built round. @param {Room} room @param {Gutter} g */
function runsDown(room, g) {
  const [x, z] = [(g.x0 + g.x1) / 2, (g.z0 + g.z1) / 2];
  const long = g.dx ? g.x1 - g.x0 : g.z1 - g.z0;
  const height = (t, side) => {
    const along = (t - 0.5) * long;
    return feature(room, x + g.dx * along + g.dz * side - room.cx, z + g.dz * along + g.dx * side - room.cz);
  };
  const steps = Math.ceil(long);
  for (let i = 0; i < steps; i++) {
    const [a, b] = [height(i / steps, 0), height((i + 1) / steps, 0)];
    if (b - a > UPHILL || Math.abs(height(i / steps, HALF) - height(i / steps, -HALF)) > 0.3) return false;
  }
  return height(1, 0) <= height(0, 0) + UPHILL;
}

/** Down a corridor and on into the lower room, as far as there is space. @param {World} world @param {import('../../types/world').Hall} hall @returns {Gutter} */
function downHall(world, { x0, x1, z0, z1, flat, a, b }) {
  const isForward = a.y > b.y || (a.y === b.y && a.id < b.id);
  const across = flat ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const [lo, hi] = flat ? [x0, x1] : [z0, z1];
  const [from, mouth, way] = isForward ? [lo, hi, 1] : [hi, lo, -1];
  const room = isForward ? b : a;
  let to = mouth;
  for (let out = 1; out <= RUN_OUT; out++) {
    const more = gutter(flat, across, mouth, mouth + way * out);
    if (!isFree(world, more) || !runsDown(room, more)) break;
    to = mouth + way * out;
  }
  return gutter(flat, across, from, to);
}

/** From a pipe in one of the tall walls to a drain: right across if it can, or as far as there is space. @param {World} world @param {Room} room @param {Gutter[]} others @returns {Gutter | null} */
function acrossRoom(world, room, others) {
  const { D, strips = [] } = world;
  const taken = [...others, ...D.halls];
  const isCrossed = g => taken.some(o => o.x0 < g.x1 + 2 && o.x1 > g.x0 - 2 && o.z0 < g.z1 + 2 && o.z1 > g.z0 - 2);
  for (let i = 0; i < TRIES; i++) {
    const flat = Math.random() < 0.5;
    const [middle, half, at, reach] = flat
      ? [room.cz, room.hz, room.cx, room.hx]
      : [room.cx, room.hx, room.cz, room.hz];
    const across = Math.round(middle + (Math.random() * 2 - 1) * (half - RIM - 3)) + 0.5; // the middle of a piece of wall
    if (strips.some(s => s.rm === room.id && s.in === 1 && (s.a === 'x') === flat)) continue; // something hangs there
    const wall = at - reach;
    for (let end = at + reach - RIM - 1; end >= wall + SHORTEST; end--) {
      const g = { ...gutter(flat, across, wall, end), pipe: true };
      if (!isCrossed(g) && isFree(world, g) && runsDown(room, gutter(flat, across, wall + RIM, end))) return g;
    }
  }
  return null;
}

/** @param {World} world a floor with rooms @returns {{gutters: Gutter[], tunnels: import('../../types/world').Tunnel[]}} */
export function digSewers(world) {
  const { rooms, halls, exit } = world.D;
  const gutters = halls.map(hall => downHall(world, hall));
  for (const room of rooms) {
    if (!room.id || room === exit || Math.random() > PATCHY) continue;
    const own = acrossRoom(world, room, gutters);
    if (own) gutters.push(own);
  }
  return { gutters, tunnels: halls.map(({ x0, x1, z0, z1, flat }) => ({ x0, x1, z0, z1, flat })) };
}
