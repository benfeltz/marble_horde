// What the menus and buttons do to the game. The menus themselves are in src/menus/.
import { CLS } from '../classes/table.js';
import * as den from '../den/visit.js';
import * as race from '../downhill/race.js';
import { DEBUG } from '../flags.js';
import { findTilt } from '../input/sensor.js';
import * as steering from '../input/steering.js';
import * as tilt from '../input/tilt.js';
import * as cards from '../menus/cards.js';
import * as opening from '../menus/opening.js';
import * as pause from '../menus/pause.js';
import { connectSaveTools, showTotal } from '../menus/save-tools.js';
import { connectSettings, showSettings } from '../menus/settings.js';
import { connectTree } from '../menus/skill-tree.js';
import { chooseMode, isDuel, keepSafe, run, setBoss } from '../run/run.js';
import { bringBack, buySkill, chooseClass, chooseSetting, earnGold, save, store, wipe } from '../save.js';
import { connectAbility, dressAbility } from '../screen/ability-button.js';
import { say } from '../screen/message.js';
import { setSound, sfx, startSound, thump } from '../sound/play.js';
import { forgetTuning, isTuning, openTuning } from '../tuning.js';
import { connectWinPage } from '../win/page.js';
import { loadDailyArt } from './downhill.js';
import { endRun } from './ending.js';
import { artOrTimeout, paintBall } from './loading.js';
import { showMode, showPoints, showPurse } from './report.js';
import { useAbility } from './rolling.js';
import { assets, wardrobe, winStage } from './stage.js';
import { begin } from './starting.js';

const $ = id => document.getElementById(id);

/** @param {string} name */
export function setClass(name) {
  const known = CLS[name] ? name : 'archer';
  chooseClass(known);
  paintBall();
  dressAbility(known);
  opening.showClass(known);
  showMode();
}

/** @param {string} mode */
export function setMode(mode) {
  chooseMode(mode);
  if (mode === 'daily' && assets.ready) loadDailyArt();
  showMode();
}

/** What you have, on the opening page. */
export function showSaved() {
  setClass(save.cls);
  showPoints();
  showPurse();
}

/* ---------- The Play button ---------- */

let isBusy = false;

/** What the sensor said: true, false, or words to show. */
async function askForTilt() {
  try {
    return await findTilt({ said: steering.tilted, note: opening.note });
  } catch (e) {
    return false;
  }
}

/** Only in your first run. Not in a duel: and it would hide who you are up against. */
function hintSteering() {
  if (run.on && !save.stats.runs && !isDuel(run.mode) && !steering.isTilting())
    say(navigator.maxTouchPoints ? 'Drag to steer' : 'Arrow keys to steer', 2);
}

/** One button. We use the sensor if it's there; if not, the game starts anyway and dragging or keys steer. The iPhone wants to be asked straight from the tap. */
async function play() {
  if (isBusy) return;
  isBusy = true;
  startSound();
  const answer = await askForTilt();
  if (typeof answer === 'string') {
    isBusy = false;
    return opening.note(answer);
  }
  const wait = artOrTimeout();
  if (wait) await wait;
  steering.setTilting(!!answer);
  opening.clearNote();
  isBusy = false;
  begin();
  if (!answer) setTimeout(hintSteering, 1500);
}

/* ---------- Everything with buttons ---------- */

function connectOpeningPage() {
  connectTree(save, {
    buy(id, cost) {
      buySkill(id, cost);
      showPoints();
      sfx('level', 0.5) || thump(620, 0.3, 0.3);
    },
    play: () => begin(),
    closed() {
      if (!run.on) opening.open();
    },
  });
  connectWinPage(winStage);
  $('sheetGo').onclick = () => wardrobe.open();
  $('shopGo').onclick = () => wardrobe.open(true);
  $('play').onclick = play;
  opening.connectOpening({ setMode, setClass, hasLab: DEBUG });
}

function connectPauseMenu() {
  pause.connectPause({
    isPlaying: () => run.on,
    canPause: () => run.on && !cards.isChoosing(),
    canStartOver: () => run.mode === 'daily',
    isTilting: steering.isTilting,
    letGo: steering.letGo,
    resumed: () => keepSafe(1),
    startOver: () => begin(),
    recenter: tilt.recenter,
    quit() {
      race.resetRace();
      den.resetVisit();
      setBoss(null);
      endRun('Run over', 350);
    },
  });
  // a call or a swipe home shouldn't cost you the run
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    store();
    if (!window.__manual) pause.rest(true);
  });
}

/** @param {boolean} isOpen */
function tune(isOpen) {
  openTuning(isOpen);
  showTotal(save.gold);
  if (!isOpen) keepSafe(1);
}

/** The Tune panel, Recenter, free gold and a clean start. Hidden without the debug flag. */
function connectDebugTools() {
  for (const id of ['recenter', 'tuneBtn', 'level', 'dbg']) $(id).hidden = !DEBUG;
  document.body.classList.toggle('debug', DEBUG);
  $('recenter').onclick = () => {
    tilt.recenter();
    say('Centered', 0.6);
  };
  $('tuneBtn').onclick = $('tuneGo').onclick = () => tune(!isTuning());
  $('tuneX').onclick = () => tune(false);
  if (!DEBUG) return;
  connectSaveTools({
    giveGold() {
      earnGold(1000);
      store();
      showPurse();
      showTotal(save.gold);
    },
    async wipe() {
      forgetTuning();
      await wipe();
      location.reload();
    },
  });
}

/** Any press may be the first, or the first since a phone call cut the sound. */
function connectPresses() {
  for (const kind of ['click', 'keydown']) addEventListener(kind, () => startSound(), true);
  addEventListener('click', ({ target }) => {
    if (target instanceof Element && target.closest('button:not(#buy):not(#cards button)')) sfx('tap', 0.4);
  });
}

/** The iPhone app may have a copy of a save the browser lost. */
async function restoreSave() {
  if (!(await bringBack())) return;
  showSaved();
  showSettings(save, setSound);
}

/** Once, at the start. */
export function connectMenus() {
  connectAbility({ use: useAbility, isPlaying: () => run.on && !pause.isResting() });
  connectOpeningPage();
  setMode(run.mode);
  connectPauseMenu();
  connectSettings(save, { choose: chooseSetting, setSound });
  connectDebugTools();
  connectPresses();
  showSaved();
  restoreSave();
}
