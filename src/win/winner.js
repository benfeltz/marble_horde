// The marble that has just won the run, as it was: for the page about it, and written down for the champions to come.
import { rememberWin, renameWin } from '../save.js';

/** @typedef {import('../save.js').Win} Win */

export const LONGEST = 14; // letters in a name

/** @type {Readonly<Win> | null} */
let winner = null;
let isKept = false;

export const winnerNow = () => winner;

/** @param {Win} win @param {boolean} keep not for a run that was helped */
export function crown(win, keep) {
  winner = Object.freeze({ ...win });
  isKept = keep;
  if (keep) rememberWin(win);
}

/** Returns the name it has now: an empty one changes nothing. @param {string} text */
export function rename(text) {
  const name = [...text.replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('').trim();
  if (name && name !== winner.name) {
    winner = Object.freeze({ ...winner, name });
    if (isKept) renameWin(name);
  }
  return winner.name;
}
