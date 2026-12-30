// Playing the downhill: after a boss, and the daily. The clock, medals and cards are in src/downhill/.
import * as daily from '../downhill/daily.js';
import { goalsFrom, medalOf } from '../downhill/medals.js';
import { resetPads } from '../downhill/pads.js';
import * as race from '../downhill/race.js';
import { dailyCards, prizeCard, prizeFor, titleOf } from '../downhill/result.js';
import { standLocals, standScarecrows } from '../downhill/layout.js';
import { themedSlope } from '../downhill/themes.js';
import * as roster from '../enemies/roster.js';
import * as boosting from '../marble/boost.js';
import { groundY } from '../marble/marble.js';
import * as cards from '../menus/cards.js';
import { HOUSE, medal } from '../menus/icons.js';
import { haptic } from '../native.js';
import * as coins from '../pickups/coins.js';
import { unowned } from '../pickups/relics.js';
import { lookOf, partAt } from '../run/biomes.js';
import { giveLevel, heal, run, setFloor, setStart } from '../run/run.js';
import { keepDay, save, store, tally } from '../save.js';
import { say } from '../screen/message.js';
import { sfx, thump } from '../sound/play.js';
import { seeded } from '../util.js';
import * as level from '../world/level.js';
import { slopeWorld } from '../world/slope.js';
import { toMenu } from './ending.js';
import { descend } from './floors.js';
import { newEnemy } from './game.js';
import { lookAtStart, putDown, sweep } from './place.js';
import { gainGold } from './gold.js';
import { offer } from './offer.js';
import { refreshBoard } from './report.js';
import { assets, enterLevel, lesson, scenery } from './stage.js';
import { offerRelics, offerSkills, skillsLeft } from './upgrades.js';

/** @type {import('../downhill/layout.js').Add} */
const put = (x, z, big, rm, kind) => newEnemy({ x, z, big, rm, kind, plain: true });
const putScarecrows = () => standScarecrows(put);

/** A seed gives everyone the same track and the same scarecrows, and a clock. So does a run without parts; with them you meet those who live there. @param {number} [seed] */
export function startDownhill(seed = 0) {
  const home = seed ? null : partAt(run.floor);
  const build = () => (home ? themedSlope(run.floor, home.kind) : slopeWorld(run.floor));
  enterLevel(seed ? seeded(seed, build) : { ...build(), ...lookOf(run.floor) });
  roster.clear();
  sweep();
  scenery.hatch.open();
  const track = level.stretches();
  setStart(track[0].x, track[0].z);
  putDown();
  lookAtStart();
  if (seed) seeded(seed + 1, putScarecrows);
  else if (home) standLocals(put, home);
  else putScarecrows();
  const length = track.reduce((sum, stretch) => sum + stretch.L, 0);
  const count = roster.all().length;
  race.startRace({ length, count, smashed: run.ko, goals: home && goalsFrom(count, home.kind) });
  resetPads();
  boosting.refill();
  coins.layCoins(groundY);
  say(home ? 'Downhill!' : 'Downhill! Combos cut your time', 2.4);
  refreshBoard();
}

const prizeNow = () => prizeFor(race.placeWon(), { relics: unowned().length, skills: skillsLeft().length });

/** The stone and the view load themselves. */
export const loadDailyArt = () => assets.preload(['sprite.scarecrows', 'music.boss']);

export function startDaily() {
  const { floor, seed } = daily.openDay();
  setFloor(floor);
  lesson.end();
  startDownhill(seed);
  loadDailyArt();
}

/** Into today's book, which knows what it still pays. @param {{time: number, place: number}} ended */
function writeDown(ended) {
  const day = daily.writeDown(save, { cls: save.cls, ...ended }, keepDay);
  gainGold(day.pay);
  tally({ ko: run.ko, combo: run.best, isRace: true });
  store();
  return day;
}

/** You rolled into the hole at the bottom. @param {() => void} again starts the daily once more */
export function finishRace(again) {
  const ended = race.endRace(run.ko);
  const how = {
    ...ended,
    goals: race.goals(),
    times: race.medalTimes(),
    ...race.smashedOf(run.ko),
    ...race.adjustments(),
  };
  const { col, gold } = medalOf(ended.place);
  const day = run.mode === 'daily' ? writeDown(ended) : null;
  if (!day) gainGold(gold);
  sfx('level', 0.6) || thump(700, 0.3, 0.4);
  haptic('HEAVY');
  if (!day)
    return offer(titleOf(how), [cards.starCard('runGo', col, { ...prizeCard(how, prizeNow()), go: takePrize })]);
  const words = dailyCards(how, day);
  const menu = { id: 'dayX', icon: medal('#5a4bb0', HOUSE), ...words.menu, go: toMenu };
  offer(titleOf(how), [cards.starCard('dayGo', col, { ...words.again, go: again }), menu]);
}

function takePrize() {
  const prize = prizeNow();
  cards.closeCards();
  if (prize === 'relic') return offerRelics('Gold! Take one relic.', descend);
  if (prize === 'level') {
    giveLevel();
    return offerSkills(descend);
  }
  if (prize === 'heart') heal();
  descend();
}
