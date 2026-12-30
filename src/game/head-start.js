// Starts a run the way Tune says: deeper down, and with the skills and relics you chose, or else about what you'd have won on the way. Such a run isn't counted.
import { addRelic, pickThree } from '../pickups/relics.js';
import { dontCount, giveLevel, startAt } from '../run/run.js';
import { startsWith, tuning } from '../tuning.js';
import { isBossFloor } from '../world/boss-floors.js';
import { assets } from './stage.js';
import { learn, skillsLeft } from './upgrades.js';

const LEVELS = 2; // a floor

function winSkill() {
  const left = skillsLeft();
  if (left.length) learn(left[(Math.random() * left.length) | 0]);
}

/** As if you had just finished the floor above this one. @param {number} floor @param {boolean} isGiven you chose what to have */
function skipTo(floor, isGiven) {
  for (let done = 1; done < floor; done++) {
    assets.preload(assets.group('floor.' + done));
    for (let i = 0; i < LEVELS; i++) {
      giveLevel();
      if (!isGiven) winSkill();
    }
    if (!isGiven && isBossFloor(done)) for (const k of pickThree().slice(0, 1)) addRelic(k);
  }
  startAt(floor);
}

/** Before the first floor. */
export function startAsTuned() {
  const { skills, relics } = startsWith();
  const isGiven = skills.length + relics.length > 0;
  if (isGiven || tuning.monsters) dontCount();
  if (tuning.floor > 1) skipTo(tuning.floor, isGiven);
  for (const { id, levels } of skills) for (let i = 0; i < levels; i++) learn(id);
  relics.forEach(addRelic);
}
