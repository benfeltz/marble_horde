// The arena mode, the original game: one level and ever bigger waves, with a skill after each. Also the test room.
import { openArena } from '../den/places.js';
import { FULL, openSpot } from '../enemies/placing.js';
import * as roster from '../enemies/roster.js';
import { marble } from '../marble/marble.js';
import * as cards from '../menus/cards.js';
import { lookOf, partAt, planArena } from '../run/biomes.js';
import { heal, healAll, run, startWave, stepWave } from '../run/run.js';
import { say } from '../screen/message.js';
import { tuning } from '../tuning.js';
import { isLab } from '../world/level.js';
import { mineRoom } from '../world/mine-room.js';
import { labWorld } from '../world/test-room.js';
import { preloadPart } from './floors.js';
import { newEnemy } from './game.js';
import { putDown } from './place.js';
import { refreshBoard } from './report.js';
import { enterLevel } from './stage.js';
import { offerSkills } from './upgrades.js';

/** The test rooms, by mode. */
const ROOMS = { lab: labWorld, mine: () => mineRoom(visits++) };
let visits = 0; // to the mine: it shows its floors by turns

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

/** In another place each game. */
function newArena() {
  planArena(tuning);
  preloadPart(run.floor);
  return { ...openArena(partAt(run.floor)?.kind), ...lookOf(run.floor) };
}

export function startArenaMode() {
  enterLevel((ROOMS[run.mode] ?? newArena)());
  putDown();
  nextWave();
}

/** A test room never ends a run. */
export function keepAlive() {
  if (!isLab() || run.hp >= 3) return;
  healAll();
  refreshBoard();
}
