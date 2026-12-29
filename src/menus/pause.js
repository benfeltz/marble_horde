// The pause menu: resting, going on, starting over and quitting, and the list of what you have found this run.
import { RELIC, relic } from '../pickups/relics.js';
import { skill } from '../skills/levels.js';
import { UP } from '../skills/table.js';
import { relicIcon, skillIcon } from './icons.js';
import * as settings from './settings.js';

/**
 * What the menu asks of the game. `canPause`: a run is going on and no cards are up. `letGo`: forget fingers and keys.
 * @typedef {{isPlaying: () => boolean, canPause: () => boolean, canStartOver: () => boolean, isTilting: () => boolean,
 *   letGo: () => void, resumed: () => void, startOver: () => void, recenter: () => void, quit: () => void}} Doing
 */

const $ = id => document.getElementById(id);
const SURE_FOR = 3000; // milliseconds in which a second tap quits

const state = { resting: false };
/** @type {Doing} */
let doing;
let sureTimer;

export const isResting = () => state.resting;

function askAgain() {
  clearTimeout(sureTimer);
  $('quitRun').textContent = 'Quit run';
  $('quitRun').className = '';
}

/** Pause, or go on. Does nothing when there is no run to pause. */
export function rest(on) {
  if (on && (state.resting || !doing.canPause())) return;
  state.resting = on;
  $('rest').hidden = !on;
  $('again').hidden = !doing.canStartOver();
  askAgain();
  if (!on) return doing.resumed();
  doing.letGo();
  $('center').hidden = $('centerSay').hidden = !doing.isTilting();
  $('center').textContent = 'Recenter tilt';
  $('resume').focus({ preventScroll: true });
}

/** A new run is never paused. */
export function resetPause() {
  state.resting = false;
  $('rest').hidden = true;
}

/** Your relics and skills, listed here and not on the board. */
export function listFound() {
  const relics = Object.keys(relic).map(k => `<li>${relicIcon(k)}<span>${RELIC[k].name}</span></li>`);
  const skills = Object.keys(UP)
    .filter(k => skill[k])
    .map(k => `<li>${skillIcon(k)}<span>${UP[k].name}${skill[k] > 1 ? ` <b>${skill[k]}</b>` : ''}</span></li>`);
  $('ups').innerHTML = [...relics, ...skills].join('');
}

/** One stray tap can't end a run. */
function quit() {
  if ($('quitRun').className !== 'sure') {
    $('quitRun').className = 'sure';
    $('quitRun').textContent = 'Tap again to quit';
    sureTimer = setTimeout(askAgain, SURE_FOR);
    return;
  }
  rest(false);
  doing.quit();
}

/** @param {KeyboardEvent} e */
function onKey(e) {
  if (e.code === 'Escape' && settings.isOpen()) {
    e.preventDefault();
    settings.close();
    return;
  }
  if (settings.isOpen()) return; // they lie over the pause menu: going on would play behind them
  if ((e.code === 'Escape' || e.code === 'KeyP') && doing.isPlaying() && !e.repeat) {
    e.preventDefault();
    rest(!state.resting);
  }
}

/** Once, at the start. @param {Doing} game */
export function connectPause(game) {
  doing = game;
  $('pause').onclick = () => rest(true);
  $('resume').onclick = () => rest(false);
  $('again').onclick = () => {
    rest(false);
    doing.startOver();
  };
  $('center').onclick = () => {
    doing.recenter();
    $('center').textContent = 'Centered';
  };
  $('quitRun').onclick = quit;
  addEventListener('keydown', onKey);
}

export const forTests = state;
