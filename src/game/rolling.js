// What rolling, boosting and your ability mean for the game: falling into a hole, being thrown, and what a tap or a flick does.
import { isFlying } from '../bowls/flight.js';
import { hasBoss } from '../enemies/placing.js';
import * as ability from '../classes/ability.js';
import * as classes from '../classes/cast.js';
import * as den from '../den/visit.js';
import * as race from '../downhill/race.js';
import { stick } from '../input/steering.js';
import * as boosting from '../marble/boost.js';
import { groundY, marble, radiusNow } from '../marble/marble.js';
import * as cards from '../menus/cards.js';
import * as pause from '../menus/pause.js';
import { relic } from '../pickups/relics.js';
import {
  endCombo,
  heal,
  loseHeart,
  readyDouble,
  run,
  setStart,
  slowOthers,
  startQuake,
  stretchCombo,
} from '../run/run.js';
import { save } from '../save.js';
import { showClockChange } from '../screen/board.js';
import { shakeTo } from '../screen/shake.js';
import { skill } from '../skills/levels.js';
import { sfx, thump } from '../sound/play.js';
import { isTuning, tuning } from '../tuning.js';
import { isOverLava } from '../world/level.js';
import * as sling from '../world/sling.js';
import { gainLevels } from './collecting.js';
import { commit, leaveDen } from './den.js';
import * as duel from './duel.js';
import { finishRace, startDownhill } from './downhill.js';
import { dropTo, landFromDrop } from './drop.js';
import { runOut } from './ending.js';
import { descend } from './floors.js';
import { burst, game } from './game.js';
import { isNearEnd, startLastDuel } from './last-duel.js';
import { putDown } from './place.js';
import { refreshBoard } from './report.js';
import { begin } from './starting.js';
import { feel, scenery } from './stage.js';

/** The way down. */
function throughExit() {
  if (race.isRacing()) return finishRace(begin);
  if (den.isInside()) return leaveDen(true);
  heal();
  refreshBoard();
  if (isNearEnd())
    gainLevels(startLastDuel); // XP can still reach you as you fall
  else if (hasBoss(run.floor)) gainLevels(startDownhill);
  else descend();
}

const fallSound = () => sfx('fall', 0.7) || thump(240, 0.4, 0.5);

/** @param {{exit?: boolean, out?: readonly number[], below?: readonly number[]}} pit */
function fellThrough(pit) {
  if (duel.isOn()) return duel.fellInLava();
  if (pit.exit) return throughExit();
  if (pit.below) return dropTo(pit.below);
  if (race.isRacing()) {
    const late = race.hitPit();
    setStart(pit.out[0], pit.out[1]);
    fallSound();
    if (race.isTimed()) showClockChange(late);
    else endCombo();
    return putDown();
  }
  const isLava = isOverLava();
  if (isLava) sfx('sizzle', 0.9) || thump(180, 0.5, 0.6);
  else fallSound();
  putDown();
  if (isTuning()) return;
  const isLast = loseHeart();
  commit();
  shakeTo(0.6);
  refreshBoard();
  if (isLast) runOut();
}

/** @param {{vx: number, vy: number, vz: number}} before */
function landedHard(before) {
  landFromDrop(before);
  if (skill.quake && startQuake()) burst(marble, { radius: 7, kill: 5, colour: '#2447e0' });
}

/** What `stepRoll` needs to know, and what it makes happen. */
export const rolling = {
  get radius() {
    return radiusNow();
  },
  push: stick,
  settings: tuning,
  time: () => run.time,
  groundY,
  feel,
  doing: {
    fellThrough,
    lost: putDown,
    landedHard,
    flickedAway: stretchCombo,
    readyDouble,
    rimHit: (i, end) => scenery.hitRim(i, end, run.time),
  },
};

/** Paused, or choosing a card: then nothing you press may play the game. */
const standsStill = () => cards.isChoosing() || pause.isResting();

/** A flick. Caught in a web it launches you, like a tap, and costs nothing. @param {number} sx @param {number} sy */
export function boost(sx, sy) {
  if (standsStill() || sling.letFly()) return false;
  if (!run.on || marble.fall || isFlying()) return false;
  return boosting.fire(marble, sx, sy, rolling);
}

/** A tap. */
export function useAbility() {
  if (standsStill() || sling.letFly()) return false;
  if (!run.on || marble.fall || !ability.charges()) return false;
  if (relic.clock) slowOthers(2);
  return classes.useAbility(save.cls, !!relic.echo, game);
}
