// One step of the game while you play. The order matters, to the game and to the recorded runs.
import * as classes from '../classes/cast.js';
import * as den from '../den/visit.js';
import { stepPads } from '../downhill/pads.js';
import * as race from '../downhill/race.js';
import { hearSkulls } from '../enemies/chatter.js';
import { stepCrowd } from '../enemies/crowd.js';
import * as roster from '../enemies/roster.js';
import * as steering from '../input/steering.js';
import { marble, radiusNow, speed } from '../marble/marble.js';
import { stepRoll } from '../marble/roll.js';
import * as cards from '../menus/cards.js';
import * as pause from '../menus/pause.js';
import * as chests from '../pickups/chests.js';
import * as powerups from '../pickups/powerups.js';
import { run, stepRun, stepStandstill, stepTimers } from '../run/run.js';
import { save } from '../save.js';
import { stepMessage } from '../screen/message.js';
import { stepShake } from '../screen/shake.js';
import * as skillSteps from '../skills/step.js';
import { tuning } from '../tuning.js';
import { hasRooms } from '../world/level.js';
import { stepBowls } from './bowls.js';
import { stepMinecarts } from './carts.js';
import { denDoes, stepGate } from './den.js';
import { keepAlive, stepWaves } from './arena-mode.js';
import { powerupDoes, stepXp } from './collecting.js';
import { chestOpened, stepFloor } from './floors.js';
import * as duel from './duel.js';
import { game } from './game.js';
import { stepHazards } from './hazards.js';
import { stepPrize } from './last-duel.js';
import { rolling } from './rolling.js';
import { ball, bits, hotStone } from './stage.js';

const ROLL = 1 / 120; // seconds: the marble always takes steps of the same size
let unrolled = 0;

/** @param {number} dt */
function roll(dt) {
  unrolled += dt;
  while (unrolled >= ROLL && run.on && !cards.isChoosing()) {
    unrolled -= ROLL;
    stepRoll(marble, ROLL, rolling);
  }
}

/** The level you are on. True when the rest has to wait: there are cards to choose from, or you left for a level without rooms. @param {number} dt */
function stepLevel(dt) {
  stepFloor(dt);
  if (race.isRacing() && race.stepRace(dt, marble)) stepPads(dt, game);
  if (den.isInside()) den.stepVisit(dt, marble, denDoes);
  else stepGate();
  if (!hasRooms()) return true;
  stepXp(dt);
  if (cards.isChoosing()) return true;
  chests.stepChests(dt, game, chestOpened);
  return cards.isChoosing();
}

/** You, and where you are. True when the rest has to wait. @param {number} dt */
function stepYou(dt) {
  stepRun(dt);
  if (!hasRooms() && !duel.isOn() && stepWaves(dt)) return true;
  roll(dt);
  if (duel.isOn()) duel.stepDuel(dt);
  stepPrize(dt);
  if (cards.isChoosing()) return true;
  return hasRooms() && stepLevel(dt);
}

/** Skills, abilities, what enemies threw and power-ups. @param {number} dt */
function stepEffects(dt) {
  skillSteps.stepSkills(dt, game);
  stepTimers(dt);
  classes.stepClass(dt, save.cls, game);
  stepHazards(dt);
  stepMinecarts(dt);
  stepBowls();
  powerups.stepPowerups(dt, game, powerupDoes);
}

/** @param {number} dt seconds */
export function step(dt) {
  if (cards.isChoosing() || pause.isResting()) return;
  steering.stepSteering(dt);
  stepMessage(dt);
  stepShake(dt);
  if (stepStandstill(dt)) return;
  bits()?.step(dt);
  keepAlive();
  if (run.on && stepYou(dt)) return;
  if (run.on) stepEffects(dt);
  stepCrowd(dt, game);
  if (run.on && !powerups.isFrozen()) hearSkulls(roster.all(), marble);
  ball.roll(marble, radiusNow(), dt);
  hotStone.lay(marble, {
    radius: radiusNow(),
    time: run.time,
    isFast: run.on && !marble.fall && speed() >= tuning.smash,
  });
}
