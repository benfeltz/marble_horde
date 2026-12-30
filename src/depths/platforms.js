// The floors of the depths: level platforms of obsidian over lava, joined by stone bridges, with fire bowls to light.
import { placeBowls } from '../bowls/placing.js';
import { isBossFloor } from '../world/boss-floors.js';
import { dungeonWorld } from '../world/dungeon.js';
import { DEPTHS } from '../world/looks.js';
import { layRims } from './rims.js';

const CELL = 42; // metres from room to room: far enough that what you fall into beside one platform never touches the next

/** Nothing grows down here, and nothing hangs on a rim this low. @param {number} floor @returns {import('../../types/world').World} */
export function depthsWorld(floor) {
  const plan = dungeonWorld(floor, { cell: CELL, isOpen: true });
  const world = {
    ...plan,
    ...DEPTHS,
    PILLARS: plan.PILLARS.map(column => ({ ...column, vine: false })),
    strips: [],
    muds: [],
    ices: [],
    rims: layRims(plan.D, isBossFloor(floor) ? plan.D.exit : null), // a boss can't be dropped into the lava
  };
  return { ...world, bowls: placeBowls(world) };
}
