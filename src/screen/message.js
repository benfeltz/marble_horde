// The big words in the middle of the screen: "Floor 3", "Raging Bull of Thunder". One at a time; a new one takes the place of the last.

import { coinIcon, prizeIcon } from '../menus/icons.js';

const box = () => document.getElementById('pop');
let left = 0; // seconds
/** @type {{text: string, seconds: number} | null} */
let next = null;

/** `isBad`: in red, for the end of a run. @param {string} text @param {number} [seconds] @param {boolean} [isBad] */
export function say(text, seconds = 0.9, isBad = false) {
  box().textContent = text;
  box().classList.toggle('lost', isBad);
  box().style.opacity = '1';
  left = seconds;
  next = null;
}

/** As soon as the one that is up now is gone. @param {string} text @param {number} seconds */
export function sayNext(text, seconds) {
  if (left > 0) next = { text, seconds };
  else say(text, seconds);
}

/** What you have won, in pictures. `words`: the same for a screen reader. @param {readonly string[]} prizes @param {{words: string, gold: number, seconds: number}} more */
export function showPrizes(prizes, { words, gold, seconds }) {
  say('', seconds);
  box().innerHTML =
    `<span class="won" role="img" aria-label="${words}, ${gold} gold">` +
    `${prizes.map(prizeIcon).join('')}${coinIcon}<b>+${gold}</b></span>`;
}

export function hideMessage() {
  box().style.opacity = '0';
  left = 0;
  next = null;
}

/** @param {number} dt */
export function stepMessage(dt) {
  if (left <= 0 || (left -= dt) > 0) return;
  if (next) say(next.text, next.seconds);
  else hideMessage();
}
