// The button for your class's ability: its picture, how soon it is ready, and how many are waiting.
import { charges, mostCharges, readiness } from '../classes/ability.js';
import { CLS } from '../classes/table.js';
import { classIcon } from '../menus/icons.js';

const $ = id => document.getElementById(id);

/** @param {string} cls */
export function dressAbility(cls) {
  $('act').style.setProperty('--c', CLS[cls].col);
  $('actI').innerHTML = classIcon(cls);
  $('act').ariaLabel = CLS[cls].act;
}

/** @param {string} cls */
export function drawAbility(cls) {
  $('act').style.setProperty('--k', readiness(cls) * 360 + 'deg');
  $('act').classList.toggle('ready', charges() > 0);
  $('chg').textContent = mostCharges() > 1 ? String(charges()) : '';
}

/** Make it glow, to teach a new player. @param {boolean} isOn */
export const hintAbility = isOn => void $('act').classList.toggle('hint', isOn);

/** It fires as soon as you touch it, or on Space. @param {{use: () => void, isPlaying: () => boolean}} game */
export function connectAbility({ use, isPlaying }) {
  $('act').addEventListener('pointerdown', e => {
    e.preventDefault();
    use();
  });
  addEventListener('keydown', e => {
    if (e.code !== 'Space' || !isPlaying()) return;
    if (/** @type {HTMLElement} */ (e.target).tagName === 'INPUT') return; // it ticks a box in Tune
    e.preventDefault();
    if (!e.repeat) use();
  });
}
