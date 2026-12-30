// The numbers worth playing with, what a new run is made of, and the Tune panel that changes them. Only the debug build shows the panel and remembers what you changed.
import { keyFor } from './edition.js';
import { RELIC } from './pickups/relics.js';
import { UP } from './skills/table.js';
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
  straw: ['Downhill, a smash fills the boost by', 0.1, 1, 0.1, 0.4, ' of an enemy'],
  accel: ['Acceleration', 6, 40, 1, 20, ''],
  turn: ['Turn grip', 0, 8, 0.5, 3, ''],
  top: ['Top speed', 8, 26, 1, 16, ''],
  smash: ['Speed needed to smash', 2, 12, 0.5, 5.5, ''],
  flow: ['Water pushes, against your own push', 0.2, 2, 0.05, 1, 'x'],
  swept: ['Water takes you to, against top speed', 1, 2, 0.05, 1.5, 'x'],
  horde: ['Enemies in first wave', 10, 150, 5, 50, ''],
  espeed: ['Enemy speed', 1, 7, 0.25, 3, ''],
};

/** About the next dungeon run. In the same order as TUNE's. @type {typeof TUNE} */
const RUN = {
  floor: ['Start on floor', 1, 15, 1, 1, ''],
  monsters: ['Monsters as tough as on floor, 0 for this one', 0, 30, 1, 0, ''],
};

/** On or off, 1 or 0, also about the next dungeon run: what it is called, how it starts. @type {Record<string, [string, number]>} */
const SWITCHES = {
  upper: ['Upper dungeon', 1],
  mines: ['Mines', 1],
  dark: ['Sewers', 1],
  depths: ['Depths', 1],
  downhill: ['Start on the downhill after that floor', 0],
  lesson: ['Lesson on floor 1', 0],
};

/** What you start it with: what it is called, and its most levels. The ids are the skill's and the relic's own, with this in front. */
const [SKILL, BOSS] = ['skill-', 'relic-'];
/** @type {Record<string, [string, number]>} */
const SKILLS = Object.fromEntries(Object.entries(UP).map(([k, { name, max }]) => [SKILL + k, [name, max]]));
/** @type {Record<string, [string, number]>} */
const RELICS = Object.fromEntries(Object.entries(RELIC).map(([k, { name }]) => [BOSS + k, [name, 1]]));

/** @typedef {import('./input/steering.js').Settings & import('./marble/roll.js').Settings & import('./run/biomes.js').Wanted & Record<string, number>} Tuning */
const START = Object.fromEntries([
  ...Object.entries({ ...TUNE, ...RUN }).map(([id, row]) => [id, row[4]]),
  ...Object.entries(SWITCHES).map(([id, row]) => [id, row[1]]),
  ...Object.keys({ ...SKILLS, ...RELICS }).map(id => [id, 0]),
]);
const values = /** @type {Tuning} */ ({ ...START });

/** Always up to date: they change while you play. */
export const tuning = readOnly(values);

const chosen = front =>
  Object.keys(values)
    .filter(id => id.startsWith(front) && values[id])
    .map(id => ({ id: id.slice(front.length), levels: values[id] }));
/** What the next dungeon run starts with, if you chose anything. */
export const startsWith = () => ({ skills: chosen(SKILL), relics: chosen(BOSS).map(({ id }) => id) });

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

const inputOf = e => /** @type {HTMLInputElement} */ (e.target);

function drawSwitches() {
  $('switches').innerHTML = Object.entries(SWITCHES)
    .map(
      ([id, [name]]) =>
        `<label for="t-${id}"><input type="checkbox" id="t-${id}"${values[id] ? ' checked' : ''}>${name}</label>`,
    ) // prettier-ignore
    .join('');
  for (const id in SWITCHES) {
    $('t-' + id).onchange = e => {
      values[id] = Number(inputOf(e).checked);
      remember();
    };
  }
}

/** @param {string} place the id of what they go in @param {typeof TUNE} rows */
function drawSliders(place, rows) {
  $(place).innerHTML = Object.entries(rows)
    .map(([id, [name, least, most, step, , unit]]) => {
      const now = values[id];
      return `<label for="t-${id}">${name}<output id="o-${id}">${now}${unit}</output><input type="range" id="t-${id}" min="${least}" max="${most}" step="${step}" value="${now}"></label>`;
    })
    .join('');
  for (const [id, row] of Object.entries(rows)) {
    $('t-' + id).oninput = e => {
      values[id] = Number(inputOf(e).value);
      $('o-' + id).textContent = values[id] + row[5];
      remember();
    };
  }
}

/** Each tap is a level more, and after the most it is none again. @param {string} place @param {Record<string, [string, number]>} gifts */
function drawGifts(place, gifts) {
  const label = id => gifts[id][0] + (gifts[id][1] > 1 ? ` ${values[id]}/${gifts[id][1]}` : '');
  $(place).innerHTML = Object.keys(gifts)
    .map(id => `<button id="t-${id}" aria-pressed="${values[id] > 0}">${label(id)}</button>`)
    .join('');
  for (const id in gifts) {
    const button = $('t-' + id);
    button.onclick = () => {
      values[id] = (values[id] + 1) % (gifts[id][1] + 1);
      button.textContent = label(id);
      button.ariaPressed = String(values[id] > 0);
      remember();
    };
  }
}

/** What was remembered may be from another version, or edited by hand: only what the panel itself could set. @param {string} id @param {number} value */
function allowed(id, value) {
  if (SWITCHES[id]) return value ? 1 : 0;
  const gift = SKILLS[id] ?? RELICS[id];
  const [, least, most, step] = gift ? ['', 0, gift[1], 1] : (TUNE[id] ?? RUN[id]);
  const steps = Math.round((Math.min(most, Math.max(least, value)) - least) / step);
  return Number((least + steps * step).toFixed(3));
}

function drawPanel() {
  drawSwitches();
  drawSliders('runSliders', RUN);
  drawGifts('giveSkills', SKILLS);
  drawGifts('giveRelics', RELICS);
  drawSliders('sliders', TUNE);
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
  for (const id in START) if (Number.isFinite(old[id])) values[id] = allowed(id, old[id]);
  drawPanel();
  $('reset').onclick = () => {
    Object.assign(values, START);
    forgetTuning();
    drawPanel();
  };
}

export const forTests = { values };
