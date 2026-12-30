// The floors of the depths: level platforms of obsidian over lava, each lower than the last and joined by steep stone bridges, with fire bowls to light.
import { placeBowls } from '../bowls/placing.js';
import { isBossFloor } from '../world/boss-floors.js';
import { dungeonWorld } from '../world/dungeon.js';
import { DEPTHS } from '../world/looks.js';
import { joinPits } from './landing.js';
import { layRims } from './rims.js';
import { staircase } from './staircase.js';

/** Nothing grows down here, and nothing hangs on a rim this low. @param {number} floor @returns {import('../../types/world').World} */
export function depthsWorld(floor) {
  const plan = dungeonWorld(floor, { layout: staircase(floor), isOpen: true });
  const world = {
    ...plan,
    ...DEPTHS,
    PITS: joinPits(plan),
    PILLARS: plan.PILLARS.map(column => ({ ...column, vine: false })),
    strips: [],
    muds: [],
    ices: [],
    rims: layRims(plan.D, isBossFloor(floor) ? plan.D.exit : null), // a boss can't be dropped into the lava
  };
  return { ...world, bowls: placeBowls(world) };
}
