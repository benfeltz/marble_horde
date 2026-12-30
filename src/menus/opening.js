// The opening page: which mode, which class, and your gold.
import { CLS } from '../classes/table.js';
import { clock } from '../downhill/medals.js';
import { classIcon } from './icons.js';

/** @param {string} id @returns {any} */
const $ = id => document.getElementById(id);

const MODES = {
  dungeon: { button: 'mDungeon', say: 'Hit them fast, then drop down the hole.' },
  arena: { button: 'mArena', say: 'How many waves can you last?' },
  daily: { button: 'mDaily', say: 'Combos take time off the clock.' },
  lab: { button: 'mLab', say: 'Try out boosts, vines, webs, mud and ice.' },
  mine: { button: 'mMine', say: 'Ride the rails, ram the carts.' },
  duel: { button: 'mDuel', say: 'Your champion against an evil rival.' },
};

/** `best`: your best time on today's track, seconds, if you have one. */
export const modeText = (mode, best) =>
  mode === 'daily' && best ? `A new track every day. Your best: ${clock(best)}` : MODES[mode].say;

export function open() {
  $('start').hidden = false;
}
export function close() {
  $('start').hidden = true;
}

/** @param {string} mode @param {number} [best] seconds */
export function showMode(mode, best) {
  for (const [k, { button }] of Object.entries(MODES)) $(button).ariaPressed = k === mode;
  $('modeSay').textContent = modeText(mode, best);
}

export function showClass(cls) {
  for (const k in CLS) $('c-' + k).ariaPressed = k === cls;
  $('clsSay').textContent = CLS[cls].say;
}

/** `always`: also when there is none. */
export function showGold(gold, always) {
  $('purse').hidden = !gold && !always;
  $('purseN').textContent = gold.toLocaleString();
}

/** The skill tree's button says when there is something to spend points on. */
export function showPoints(points, canSpend) {
  $('treeA').textContent = canSpend ? `Skill tree: ${points} to spend` : 'Skill tree';
}

export function note(text) {
  $('note').textContent = text;
  $('note').hidden = false;
}
export function clearNote() {
  $('note').hidden = true;
}

/** Swap a class's icon for its portrait. @param {string} cls @param {HTMLImageElement} picture */
export function showPortrait(cls, picture) {
  $('c-' + cls).firstChild.replaceChildren(picture);
}

/** Once, at the start. `hasLab`: whether the test room has its button. @param {{setMode: (mode: string) => void, setClass: (cls: string) => void, hasLab: boolean}} doing */
export function connectOpening({ setMode, setClass, hasLab }) {
  for (const [k, { button }] of Object.entries(MODES)) $(button).onclick = () => setMode(k);
  $('mLab').hidden = $('mMine').hidden = !hasLab;
  $('classes').innerHTML = Object.keys(CLS)
    .map(k => `<button id="c-${k}"><span>${classIcon(k)}</span>${CLS[k].name}</button>`)
    .join('');
  for (const k in CLS) $('c-' + k).onclick = () => setClass(k);
}
