// How a run ends: out of hearts, or because you quit. The points you earned are kept either way.
import * as den from '../den/visit.js';
import * as race from '../downhill/race.js';
import { rival } from '../duel/rival.js';
import * as finger from '../input/finger.js';
import { marble } from '../marble/marble.js';
import * as cards from '../menus/cards.js';
import * as opening from '../menus/opening.js';
import { openTree } from '../menus/skill-tree.js';
import { haptic } from '../native.js';
import { spendSecondWind } from '../pickups/relics.js';
import { isCounted, isDuel, keepSafe, leaveRun, pointsEarned, run, setHearts, stopRun, takeHome } from '../run/run.js';
import { earnPoints, save, store, tally } from '../save.js';
import { hideGame } from '../screen/board.js';
import { hideMessage, say } from '../screen/message.js';
import { sfx } from '../sound/play.js';
import { openWinPage } from '../win/page.js';
import { fadeBack } from '../win/white.js';
import { award } from './award.js';
import { leaveDen } from './den.js';
import { burst } from './game.js';
import { gainGold } from './gold.js';
import { refreshBoard, showMode, showPoints, showPurse } from './report.js';
import { playAs } from './you.js';

const WORDS_STAY = 9; // seconds, longer than the wait
const BEAT = 1100; // milliseconds of slow motion on the board before the menu

/** @type {ReturnType<typeof setTimeout>} */
let waiting;
/** A new run doesn't wait for the end of the last one. */
export function stopWaiting() {
  clearTimeout(waiting);
  fadeBack();
}

export function toMenu() {
  leaveRun();
  playAs(null);
  cards.closeCards();
  race.resetRace();
  hideGame();
  hideMessage();
  opening.open();
  showPurse();
  showMode();
}

/** Your last heart is gone. */
export function runOut() {
  if (den.isInside()) return leaveDen(false);
  if (spendSecondWind()) {
    setHearts(3);
    keepSafe(3);
    refreshBoard();
    say('Second wind!', 1.6);
    burst(marble, { radius: 9, kill: 3, colour: '#ffc531' });
    return;
  }
  endRun(rival.isHere ? 'Beaten!' : run.boss ? 'Flattened!' : 'Swarmed!');
}

/** What the run was worth goes into your save. */
function bankRun() {
  const points = pointsEarned();
  earnPoints(points);
  showPoints();
  if (run.mode === 'arena') gainGold(5 * Math.max(0, run.wave - 1));
  const isDungeon = run.mode === 'dungeon';
  const hat = isDungeon && isCounted() && run.floor > 1 ? award('run_' + save.cls).join() : ''; // a real run earns your class's hat, to wear with any class
  takeHome({ points, hat });
  if (isCounted()) tally({ ko: run.ko, combo: run.best, bosses: run.bosses, floor: isDungeon ? run.floor : 0 });
  store();
}

function toTree() {
  leaveRun();
  hideGame();
  hideMessage();
  const reached = run.mode === 'dungeon' ? 'Floor ' + run.floor : 'Wave ' + run.wave;
  const { points, gold, hat, prize } = run;
  openTree({ reached: run.isWon ? 'You win!' : reached, points, gold, hat, prize });
}

/** The run is won: first your marble, then what every run ends with. */
function toWinPage() {
  leaveRun();
  hideGame();
  hideMessage();
  openWinPage(toTree);
  fadeBack();
}

/** Also how you quit. A race you stop counts for nothing, but its coins are yours. @param {string} why '' for no words @param {number} [wait] milliseconds */
export function endRun(why, wait = BEAT) {
  if (run.dead || !run.on) return;
  stopRun();
  finger.drop();
  haptic('HEAVY');
  if (run.isWon) sfx('level', 1);
  else sfx('over', 0.8);
  const isForFun = run.mode === 'daily' || isDuel(run.mode);
  if (!isForFun) bankRun();
  if (why) say(why, WORDS_STAY, !isForFun && !run.isWon && why !== 'Run over');
  clearTimeout(waiting);
  const next = isForFun ? toMenu : run.isWon ? toWinPage : toTree;
  waiting = setTimeout(() => {
    if (run.dead) next();
  }, wait);
}
