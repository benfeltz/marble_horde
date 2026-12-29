// The numbers worth playing with, and the Tune panel that changes them. Only the debug build shows the panel and remembers what you changed.
import { keyFor } from './edition.js';
import { readOnly } from './util.js';

const KEY = keyFor('marble-tune');

/** What it is called, least, most, step, how it starts, unit. @type {Record<string, [string, number, number, number, number, string]>} */
const TUNE = {
  full: ['Tilt for full power', 8, 40, 1, 18, '°'],
  dead: ['Dead zone', 0, 6, 0.5, 1.5, '°'],
  smooth: ['Tilt smoothing', 0, 200, 10, 50, ' ms'],
  reach: ['Drag for full power', 40, 200, 5, 110, ' px'],
  curve: ['Drag softness', 1, 3, 0.1, 1.5, ''],
  ease: ['Drag build-up', 0, 500, 10, 160, ' ms'],
  flick: ['Flick needed to boost', 200, 2000, 50, 700, ' px/s'],
  boost: ['Boost, against top speed', 1, 2, 0.05, 1.35, 'x'],
  fill: ['Smashes to fill a boost', 1, 30, 1, 8, ''],
  straw: ['A scarecrow fills the boost by', 0.1, 1, 0.1, 0.4, ' of an enemy'],
  accel: ['Acceleration', 6, 40, 1, 20, ''],
  turn: ['Turn grip', 0, 8, 0.5, 3, ''],
  top: ['Top speed', 8, 26, 1, 16, ''],
  smash: ['Speed needed to smash', 2, 12, 0.5, 5.5, ''],
  horde: ['Enemies in first wave', 10, 150, 5, 50, ''],
  espeed: ['Enemy speed', 1, 7, 0.25, 3, ''],
};

/** @typedef {import('./input/steering.js').Settings & import('./marble/roll.js').Settings & Record<string, number>} Tuning */
const START = Object.fromEntries(Object.entries(TUNE).map(([id, row]) => [id, row[4]]));
const values = /** @type {Tuning} */ ({ ...START });

/** Always up to date: they change while you play. */
export const tuning = readOnly(values);

const $ = id => document.getElementById(id);

function remembered() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') ?? {};
  } catch {
    return {};
  }
}

function remember() {
  try {
    localStorage.setItem(KEY, JSON.stringify(values));
  } catch {
    // it lasts until the page closes, then
  }
}

export function forgetTuning() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing to forget
  }
}

function drawSliders() {
  $('sliders').innerHTML = Object.entries(TUNE)
    .map(([id, [name, least, most, step, , unit]]) => {
      const now = values[id];
      return `<label for="t-${id}">${name}<output id="o-${id}">${now}${unit}</output><input type="range" id="t-${id}" min="${least}" max="${most}" step="${step}" value="${now}"></label>`;
    })
    .join('');
  for (const [id, row] of Object.entries(TUNE)) {
    $('t-' + id).oninput = e => {
      values[id] = Number(/** @type {HTMLInputElement} */ (e.target).value);
      $('o-' + id).textContent = values[id] + row[5];
      remember();
    };
  }
}

/** The panel is open: nothing can hurt you, so you can try things. */
export const isTuning = () => !$('tune').hidden;
/** @param {boolean} isOpen */
export const openTuning = isOpen => void ($('tune').hidden = !isOpen);
/** What the tilt sensor says, at the bottom of the panel. @param {string} text */
export const showSensor = text => void ($('sensor').textContent = text);

/** Once, at the start. @param {boolean} isDebug */
export function connectTuning(isDebug) {
  const old = isDebug ? remembered() : {};
  for (const id in START) if (typeof old[id] === 'number') values[id] = old[id];
  drawSliders();
  $('reset').onclick = () => {
    Object.assign(values, START);
    forgetTuning();
    drawSliders();
  };
}

export const forTests = { values };
