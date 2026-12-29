// The arena mode, the original game: one level and ever bigger waves, with a skill after each. Also the test room.
import { FULL, openSpot } from '../enemies/placing.js';
import * as roster from '../enemies/roster.js';
import { marble } from '../marble/marble.js';
import * as cards from '../menus/cards.js';
import { heal, healAll, run, startWave, stepWave } from '../run/run.js';
import { say } from '../screen/message.js';
import { tuning } from '../tuning.js';
import { arenaWorld } from '../world/arena.js';
import { isLab } from '../world/level.js';
import { mineRoom } from '../world/mine-room.js';
import { labWorld } from '../world/test-room.js';
import { newEnemy } from './game.js';
import { putDown } from './place.js';
import { refreshBoard } from './report.js';
import { assets, enterLevel, scenery } from './stage.js';
import { offerSkills } from './upgrades.js';

/** The test rooms, by mode. */
const ROOMS = { lab: labWorld, mine: mineRoom };

export function nextWave() {
  startWave(tuning.horde, FULL);
  say('Wave ' + run.wave, 1.3);
  refreshBoard();
}

const comers = {
  letIn() {
    const at = openSpot(marble);
    if (at) newEnemy({ ...at, rm: -1, big: roster.all().length % 9 === 8 });
  },
  isEmpty: () => !roster.all().some(e => !e.mode),
};

/** True when the game must wait, because you have cards to choose from. @param {number} dt */
export function stepWaves(dt) {
  if (!stepWave(dt, comers)) return false;
  heal();
  refreshBoard();
  offerSkills(nextWave);
  return cards.isChoosing();
}

export function startArenaMode() {
  enterLevel((ROOMS[run.mode] ?? arenaWorld)());
  putDown();
  nextWave();
  if (!isLab()) return;
  assets.preload(['floor.mossy', 'back.ruins', 'floor.flagstone', 'back.forge']).then(() => {
    if (isLab()) scenery.dressFloor();
  });
}

/** A test room never ends a run. */
export function keepAlive() {
  if (!isLab() || run.hp >= 3) return;
  healAll();
  refreshBoard();
}
