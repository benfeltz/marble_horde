// A floor of the mines: the dungeon's rooms with one long track through all of them, over corridors that have lost their floor, and carts on it.
import { clamp } from '../util.js';
import { breakTrack } from './broken-track.js';
import { dungeonWorld } from './dungeon.js';
import { layPerimeter } from './mine-track.js';
import { putCarts } from './put-carts.js';
import { withoutThrowers } from './terrain.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Track} Track */
/** @typedef {import('../../types/world').LiveRoom} Room */
/** @typedef {import('../../types/world').Hall<Room>} Hall */

const LANDING = 2; // metres of floor left at either end of a bridge
const CELL = 52; // metres from room to room: 14 more than in the dungeon, all of it bridge
const BRIDGES = 0.6; // chance of one in a corridor that needn't have one
const CLEAR = 1.4; // metres between a track and a column
const FROM_WALL = 5.7; // metres: columns stand inside the track

/** A corridor without its floor. @param {Hall} hall */
const gapIn = ({ x0, x1, z0, z1, flat, a, b }) => ({
  ...(flat ? { x0: x0 + LANDING, x1: x1 - LANDING, z0, z1 } : { x0, x1, z0: z0 + LANDING, z1: z1 - LANDING }),
  y: Math.min(a.y, b.y),
  gap: true,
  flat,
});

/** The way into the exit room, so there is always one you have to cross, and many of the others. Never the first corridor you see. @param {World['D']} plan */
function pickGaps({ halls, exit }) {
  const isWayOut = h => h.a === exit || h.b === exit;
  return halls.filter(h => isWayOut(h) || (h.a.id && h.b.id && Math.random() < BRIDGES)).map(gapIn);
}

/** In side rooms: never in a corridor, where you couldn't get past. @param {Room[]} rooms */
const inSideRoom =
  rooms =>
  ({ x, z }) =>
    rooms.some(m => m.id && Math.abs(x - m.cx) < m.hx && Math.abs(z - m.cz) < m.hz);

/** @param {number} floor @returns {World} */
export function mineWorld(floor) {
  const world = dungeonWorld(floor, { hasShortcut: false, cell: CELL }); // the track can only go round a tree
  const whole = layPerimeter(world.D);
  const { PILLARS, strips } = withoutThrowers(world); // the rails are what makes you fast here
  const inside = column => {
    const m = world.D.rooms[column.rm];
    const x = m.cx + clamp(column.x - m.cx, FROM_WALL - m.hx, m.hx - FROM_WALL);
    const z = m.cz + clamp(column.z - m.cz, FROM_WALL - m.hz, m.hz - FROM_WALL);
    return { ...column, x, z };
  };
  const isClear = ({ x, z, r }) => whole.points.every(([a, b]) => Math.hypot(a - x, b - z) > r + CLEAR);
  const columns = PILLARS.map(inside).filter(isClear);
  const track = breakTrack({ ...world, PILLARS: columns }, whole);
  return {
    ...world,
    PITS: [...world.PITS, ...pickGaps(world.D)],
    PILLARS: columns,
    strips,
    tracks: [track],
    carts: putCarts(track, 2 + (floor % 2), inSideRoom(world.D.rooms)),
  };
}
