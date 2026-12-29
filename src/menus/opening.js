// The opening page: which mode, which class, your gold, and the two buttons only the debug flag shows.
import { CLS } from '../classes/table.js';
import { clock } from '../downhill/medals.js';
import { classIcon } from './icons.js';

/** @param {string} id @returns {any} */
const $ = id => document.getElementById(id);
const SURE_FOR = 3000; // milliseconds in which a second tap wipes

const MODES = {
  dungeon: { button: 'mDungeon', say: 'Hit them fast, then drop down the hole.' },
  arena: { button: 'mArena', say: 'One arena, endless waves.' },
  daily: { button: 'mDaily', say: 'Combos take time off the clock.' },
  lab: { button: 'mLab', say: 'Try out boosts, vines, webs, mud and ice.' },
  duel: { button: 'mDuel', say: 'One rival. Break the edge, knock them into the lava.' },
  chains: { button: 'mChains', say: 'One rival. Break a chain and the platform tips.' },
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

/** Once, at the start. `hasLab`, `hasDuel`: whether what we are trying out has its buttons. @param {{setMode: (mode: string) => void, setClass: (cls: string) => void, hasLab: boolean, hasDuel: boolean}} doing */
export function connectOpening({ setMode, setClass, hasLab, hasDuel }) {
  for (const [k, { button }] of Object.entries(MODES)) $(button).onclick = () => setMode(k);
  $('mLab').hidden = !hasLab;
  $('mDuel').hidden = $('mChains').hidden = !hasDuel;
  $('classes').innerHTML = Object.keys(CLS)
    .map(k => `<button id="c-${k}"><span>${classIcon(k)}</span>${CLS[k].name}</button>`)
    .join('');
  for (const k in CLS) $('c-' + k).onclick = () => setClass(k);
}

/** Gold for trying things on, and a fresh start. Only with the debug flag. @param {{giveGold: () => void, wipe: () => void}} doing */
export function connectDebug({ giveGold, wipe }) {
  let timer;
  const button = $('wipe');
  $('purse').onclick = $('moreGold').onclick = giveGold;
  button.onclick = () => {
    clearTimeout(timer);
    if (button.className === 'sure') return wipe();
    button.className = 'sure';
    button.textContent = 'Tap again to wipe';
    timer = setTimeout(() => {
      button.className = '';
      button.textContent = 'Wipe data';
    }, SURE_FOR);
  };
}
