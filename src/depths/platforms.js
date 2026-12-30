// The floors of the depths: level platforms of obsidian over lava, each a storey below the last, with fire bowls to light.
import { placeBowls } from '../bowls/placing.js';
import { dungeonWorld } from '../world/dungeon.js';
import { DEPTHS } from '../world/looks.js';
import { hangRims, layChains } from './chains.js';
import { joinBowls, joinPits } from './landing.js';
import { layRims } from './rims.js';
import { staircase } from './staircase.js';

/** Nothing grows down here, and nothing hangs on a rim this low. @param {number} floor @returns {import('../../types/world').World} */
export function depthsWorld(floor) {
  const plan = dungeonWorld(floor, { layout: staircase() });
  const rims = layRims(plan.D);
  const chains = layChains(plan.D.rooms, rims);
  const world = {
    ...plan,
    ...DEPTHS,
    PITS: joinPits(plan),
    PILLARS: plan.PILLARS.map(column => ({ ...column, vine: false })),
    strips: [],
    muds: [],
    ices: [],
    chains,
    rims: hangRims(rims, chains),
  };
  const lit = { ...world, bowls: placeBowls(world) };
  return { ...lit, bowls: joinBowls(lit) };
}
