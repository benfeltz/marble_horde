// How the platforms of the depths lie: one way down, every bridge a ramp steep enough to smash at the bottom of it.
import { isBossFloor } from '../world/boss-floors.js';
import { BOSS_ROOM, nameKinds } from '../world/dungeon.js';

/** @typedef {import('../../types/world').LiveRoom} LiveRoom */

const PLATFORMS = 6;
const CELL = 48; // metres from platform to platform: far enough that what you fall into beside one never touches the next
export const STEP = 6; // metres down each ramp
const SMALLEST = 14; // metres from the middle of a platform to its edge, and up to two more

const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

/**
 * Always along x or z and never back, so down the screen to the left or right, like the downhill:
 * a high platform would hide a lower one behind it, and never two platforms lie side by side.
 */
function turns() {
  const alongX = int(2, 3);
  const ways = Array.from({ length: PLATFORMS - 1 }, (_, i) => i < alongX);
  for (let i = ways.length - 1; i > 0; i--) {
    const k = int(0, i);
    [ways[i], ways[k]] = [ways[k], ways[i]];
  }
  return ways;
}

/** Rooms and links for `dungeonWorld`. `across`: metres the level needs each way. @param {number} floor */
export function staircase(floor) {
  const ways = turns();
  const steps = ways.filter(Boolean).length;
  const side = Math.max(steps, ways.length - steps) + 1;
  const middle = k => (k - (side - 1) / 2) * CELL;
  /** @type {LiveRoom[]} */
  const rooms = [];
  let [gx, gz] = [0, 0];
  for (let id = 0; id < PLATFORMS; id++) {
    if (id) ways[id - 1] ? gx++ : gz++;
    rooms.push({
      id, gx, gz, depth: id, y: -STEP * id, rot: int(0, 3), kind: 'start', seen: !id, awake: false, alive: 0,
      cx: middle(gx) + int(-2, 2), cz: middle(gz) + int(-2, 2), hx: int(SMALLEST, SMALLEST + 2), hz: int(SMALLEST, SMALLEST + 2),
    }); // prettier-ignore
  }
  const exit = rooms[PLATFORMS - 1];
  if (isBossFloor(floor)) exit.hx = exit.hz = BOSS_ROOM;
  nameKinds(rooms, exit);
  return { rooms, links: rooms.slice(1).map((room, i) => [rooms[i], room]), exit, across: side * CELL };
}
