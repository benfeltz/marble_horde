// Tells the screen and the menus what you have now: the board, your points and gold, and the cards you may choose from.
import * as den from '../den/visit.js';
import * as daily from '../downhill/daily.js';
import * as race from '../downhill/race.js';
import { DEBUG } from '../flags.js';
import * as finger from '../input/finger.js';
import * as cards from '../menus/cards.js';
import * as opening from '../menus/opening.js';
import { countGold, run } from '../run/run.js';
import { earnGold, save, writableSave } from '../save.js';
import { showBoard, showRunGold } from '../screen/board.js';
import { canSpend } from '../skills/levels.js';

export function refreshBoard() {
  const raced = race.isRacing() ? race.smashedOf(run.ko) : null;
  const place = {
    hasFloors: run.mode === 'dungeon',
    floor: run.floor,
    level: run.lvl,
    wave: run.wave,
    race: raced ? { time: race.timeNow() } : undefined,
    arenaWave: den.isInside() ? den.waveNow() : undefined,
  };
  const smashed = raced ? `${raced.smashed} of ${raced.count}` : run.ko;
  showBoard(place, { hp: run.hp, max: run.max, smashed });
}

export const showPoints = () => opening.showPoints(save.pts, canSpend(save));
export const showPurse = () => opening.showGold(save.gold, DEBUG);
export const showMode = () =>
  opening.showMode(run.mode, run.mode === 'daily' ? daily.bookOf(writableSave).best[save.cls] : 0);

/** Buys looks, never strength. It is yours the moment you touch it, whatever happens to the run after. None in the test room. @param {number} n */
export function gainGold(n) {
  if (run.mode === 'lab' || !n) return;
  earnGold(n);
  countGold(n);
  showRunGold(run.gold);
  showPurse();
}

/** Cards to choose from; the game waits. @param {string} title @param {any[]} list */
export function offer(title, list) {
  finger.drop();
  cards.showCards(title, list);
}
