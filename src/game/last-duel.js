// How a run is won: after the last downhill you drop onto the platform, beat the rival, and take the Heart of the Mountain.
import { HEART, bringHeart, heart, stepHeart } from '../duel/heart.js';
import * as race from '../downhill/race.js';
import * as roster from '../enemies/roster.js';
import { HAS_ENDING } from '../flags.js';
import * as boosting from '../marble/boost.js';
import { marble } from '../marble/marble.js';
import { haptic } from '../native.js';
import { relic } from '../pickups/relics.js';
import { isLastFloor } from '../run/last.js';
import { addHeart, countBoss, healAll, isCounted, run, winRun } from '../run/run.js';
import { rememberWin, save, wearItem } from '../save.js';
import { dressBoard } from '../screen/board.js';
import { say } from '../screen/message.js';
import { shakeTo } from '../screen/shake.js';
import { skill } from '../skills/levels.js';
import { sfx, thump } from '../sound/play.js';
import { worn } from '../wardrobe/owning.js';
import { SLOTS } from '../wardrobe/packs.js';
import { award } from './award.js';
import { meetRival, prepareDuel, rivalNow } from './duel.js';
import { endRun } from './ending.js';
import { clearAttacks, lookAtStart, sweep } from './place.js';
import { refreshBoard } from './report.js';
import { duelArt, ring } from './stage.js';

const SKILLS = 5; // of the rival: you bring a whole run's worth
const EXTRA = 2; // hearts it has more than you, for the same reason

/** After this floor's boss comes the end. */
export const isNearEnd = () => HAS_ENDING && run.mode === 'dungeon' && isLastFloor(run.floor);

/** While you roll down the last downhill. */
export function prepareLastDuel() {
  prepareDuel();
  duelArt.loadHeart();
}

/** @param {boolean} hasExtra the downhill won you a heart: one more than you had, since you get those back anyway */
export function startLastDuel(hasExtra) {
  race.resetRace();
  roster.clear();
  sweep();
  boosting.refill();
  healAll();
  const who = meetRival({ skills: SKILLS, hearts: run.max + EXTRA }, won);
  if (hasExtra) addHeart();
  lookAtStart();
  dressBoard(false);
  refreshBoard();
  say(who.name, 2.2);
}

/** This marble as it was when it won, for the champions to come. */
function writeDown() {
  const levels = Object.entries(skill).filter(([, level]) => level > 0);
  const wear = Object.keys(SLOTS).map(slot => [slot, worn(save, slot)]);
  rememberWin({
    day: new Date().toISOString().slice(0, 10),
    cls: save.cls,
    skills: Object.fromEntries(levels),
    relics: Object.keys(relic),
    wear: Object.fromEntries(wear.filter(([, id]) => id)),
    level: run.level,
    floor: run.floor,
    ko: run.ko,
    rival: rivalNow().who.name,
  });
}

/** Its last heart is gone. The win and the prize are yours from here on, even if you quit before you pick it up. */
function won() {
  winRun(isCounted() ? award('ending').join() : '');
  if (isCounted()) writeDown();
  countBoss();
  clearAttacks();
  roster.clear();
  bringHeart();
  sfx('hatch', 0.8, 0.8, 0.4) || thump(330, 0.35, 0.5);
}

/** Every step on the platform. @param {number} dt */
export function stepPrize(dt) {
  if (!heart.isOut || !stepHeart(dt, marble)) return;
  if (isCounted()) wearItem('inside', HEART);
  ring.start(marble, 12, '#ff7a1e');
  shakeTo(0.7);
  haptic('HEAVY');
  sfx('flare', 0.9) || thump(520, 0.4, 0.5);
  endRun('You win!', 2800);
}
