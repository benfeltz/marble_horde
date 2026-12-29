// Starts a run deeper down, for trying out later floors: `Start on floor` in Tune. You get about what you'd have won on the way, and the run isn't counted.
import { addRelic, pickThree } from '../pickups/relics.js';
import { giveLevel, startAt } from '../run/run.js';
import { isBossFloor } from '../world/boss-floors.js';
import { assets } from './stage.js';
import { learn, skillsLeft } from './upgrades.js';

const LEVELS = 2; // a floor

function winLevel() {
  giveLevel();
  const left = skillsLeft();
  if (left.length) learn(left[(Math.random() * left.length) | 0]);
}

/** As if you had just finished the floor above this one. @param {number} floor */
export function skipTo(floor) {
  for (let done = 1; done < floor; done++) {
    assets.preload(assets.group('floor.' + done));
    for (let i = 0; i < LEVELS; i++) winLevel();
    if (isBossFloor(done)) for (const k of pickThree().slice(0, 1)) addRelic(k);
  }
  startAt(floor);
}
