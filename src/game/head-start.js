// Starts a run deeper down, for trying out later floors: `?debug&floor=7`. You get about what you'd have won on the way.
import * as ability from '../classes/ability.js';
import { addRelic, pickThree } from '../pickups/relics.js';
import { addHeart, giveLevel, setFloor } from '../run/run.js';
import { save } from '../save.js';
import { offers, raise } from '../skills/levels.js';
import { isBossFloor } from '../world/boss-floors.js';
import { assets } from './stage.js';

const LEVELS = 2; // a floor

function winLevel() {
  giveLevel();
  const left = offers(save);
  if (!left.length) return;
  const k = left[(Math.random() * left.length) | 0];
  raise(k);
  if (k === 'tough') addHeart();
  if (k === 'twin') ability.addCharge();
}

/** As if you had just finished the floor above this one. @param {number} floor */
export function skipTo(floor) {
  for (let done = 1; done < floor; done++) {
    assets.preload(assets.group('floor.' + done));
    for (let i = 0; i < LEVELS; i++) winLevel();
    if (isBossFloor(done)) for (const k of pickThree().slice(0, 1)) addRelic(k);
  }
  setFloor(floor - 1);
}
