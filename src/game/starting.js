// A new run: everything back to the start, and off you go.
import * as ability from '../classes/ability.js';
import * as shots from '../classes/shots.js';
import * as den from '../den/visit.js';
import * as race from '../downhill/race.js';
import * as roster from '../enemies/roster.js';
import { DEBUG } from '../flags.js';
import { forgetPlan, isDepthsFloor, planBiomes } from '../run/biomes.js';
import * as tilt from '../input/tilt.js';
import * as boosting from '../marble/boost.js';
import * as cards from '../menus/cards.js';
import * as opening from '../menus/opening.js';
import * as pause from '../menus/pause.js';
import { closeTree } from '../menus/skill-tree.js';
import { resetPickups } from '../pickups/all.js';
import { isDuel, run, startRun } from '../run/run.js';
import { dressBoard, hideClockChange, hideRunGold, showGame } from '../screen/board.js';
import { hideMessage } from '../screen/message.js';
import { shakeTo } from '../screen/shake.js';
import * as skillSteps from '../skills/step.js';
import { startSound } from '../sound/play.js';
import { tuning } from '../tuning.js';
import { closeWinPage } from '../win/page.js';
import { startArenaMode } from './arena-mode.js';
import { startDaily, startDownhill } from './downhill.js';
import { readyForDuel, resetDuel, startDuel } from './duel.js';
import { stopWaiting } from './ending.js';
import { descend } from './floors.js';
import { startAsTuned } from './head-start.js';
import { clearAttacks } from './place.js';
import { refreshBoard } from './report.js';
import { bossArt, ring } from './stage.js';
import { applyUpgrades } from './upgrades.js';

function resetAll() {
  forgetPlan();
  hideRunGold();
  hideClockChange();
  boosting.refill();
  pause.resetPause();
  race.resetRace();
  den.resetVisit();
  resetDuel();
  stopWaiting();
  closeWinPage();
  hideMessage();
  roster.clear();
  bossArt.forget();
  resetPickups();
  shots.resetShots();
  clearAttacks();
  skillSteps.resetSkills();
  ability.resetAbility();
  startRun();
  shakeTo(0);
  ring.stop();
  cards.closeCards();
}

/** The screen stays on while you play, where that can be asked for. */
function stayAwake() {
  navigator.wakeLock?.request('screen').catch(() => {});
}

function startDungeon() {
  if (DEBUG) planBiomes(tuning); // players don't get the biomes until they are finished
  startAsTuned();
  descend();
  if (tuning.downhill && !isDepthsFloor(run.floor)) startDownhill(); // the depths have none
}

export function begin() {
  startSound();
  resetAll();
  const { mode } = run;
  dressBoard(mode === 'dungeon' || mode === 'daily');
  if (mode === 'dungeon') startDungeon();
  else if (mode === 'daily') startDaily();
  else if (isDuel(mode)) startDuel();
  else startArenaMode();
  applyUpgrades();
  if (isDuel(mode)) {
    readyForDuel();
    refreshBoard();
  }
  tilt.recenter();
  opening.close();
  closeTree();
  showGame();
  stayAwake();
}
