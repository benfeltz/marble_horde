// Your save: what lasts between runs. It lives in the browser, with a copy in the iPhone app, because iOS may clear a web view's storage.
import { dropSave, mirrorSave, restoreSave } from './native.js';
import { readOnly } from './util.js';

const KEY = 'marble-save';
const SOON = 600; // ms

/**
 * `pts`: points to spend in the skill tree. `own`: skills bought there. `cls`: your class. `have`, `wear`: cosmetics, and which you chose per slot.
 * `hand`: the side of the ability button. `music`, `fx`: on unless false. `taught`: had the first lesson. `daily`: today's downhill. `stats`: for the character sheet.
 * @typedef {{pts: number, gold: number, own: string[], cls: string, have: string[], wear: Record<string, string>, stats: Record<string, number>,
 *   hand?: string, music?: boolean, fx?: boolean, taught?: boolean, daily?: any}} Save
 */

/** @type {Save} */
const book = { pts: 0, gold: 0, own: [], cls: 'archer', have: [], wear: {}, stats: {} };
let isWiped = false;
/** @type {ReturnType<typeof setTimeout>} */
let waiting;

/** Old or damaged saves: make sure the lists are there and hold nothing odd. */
function tidy() {
  if (!Array.isArray(book.have)) book.have = [];
  if (!book.wear || typeof book.wear !== 'object' || Array.isArray(book.wear)) book.wear = {};
  if (!book.stats || typeof book.stats !== 'object') book.stats = {};
  if (!(book.gold >= 0)) book.gold = 0;
}

/** @param {string | null} text */
function read(text) {
  try {
    Object.assign(book, JSON.parse(text || '{}'));
  } catch {
    // damaged: start afresh
  }
  tidy();
}

function stored() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // storage is switched off
  }
}

const found = stored();
read(found);
/** With nothing in the browser, the app may still have a copy. Until `bringBack` has looked, writing would put a blank save over it. */
let mayWrite = found !== null;

/** The save, to read. */
export const save = readOnly(book);
/** The save, for those who keep a page of their own in it: the wardrobe (`have`, `wear`, `gold`), the skill tree (`own`, `pts`), the settings (`hand`, `music`, `fx`) and the daily downhill (`daily`). They call `store` after writing. */
export const pages = book;

export function store() {
  clearTimeout(waiting);
  if (isWiped || !mayWrite) return;
  const text = JSON.stringify(book);
  try {
    localStorage.setItem(KEY, text);
  } catch {
    // storage is full or switched off
  }
  mirrorSave(KEY, text);
}

/** Once, at the start. Nothing in the browser: look for the app's own copy. True if it brought one back. */
export async function bringBack() {
  if (mayWrite) return false;
  const copy = await restoreSave(KEY);
  if (copy) read(copy);
  mayWrite = true;
  store();
  return !!copy;
}

/** Forget everything, here and in the app. Nothing is saved again until the page has loaded anew. */
export async function wipe() {
  isWiped = true;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing to forget
  }
  await dropSave(KEY);
}

/* ---------- What a run gives you ---------- */

/** Yours at once, however the run ends. Coins come in a stream, so it is written a moment later. @param {number} n */
export function earnGold(n) {
  book.gold += n;
  clearTimeout(waiting);
  waiting = setTimeout(store, SOON);
}

/** @param {number} n */
export function earnPoints(n) {
  book.pts += n;
}

/** Add a run to the character sheet. A race isn't counted as a run. @param {{ko: number, combo: number, floor?: number, bosses?: number, isRace?: boolean}} run */
export function tally({ ko, combo, floor = 0, bosses = 0, isRace = false }) {
  const { stats } = book;
  stats.ko = (stats.ko || 0) + ko;
  stats.combo = Math.max(stats.combo || 0, combo);
  if (isRace) return;
  stats.floor = Math.max(stats.floor || 0, floor);
  stats.bosses = (stats.bosses || 0) + bosses;
  stats.runs = (stats.runs || 0) + 1;
}

/** @param {string} cls */
export function chooseClass(cls) {
  book.cls = cls;
  store();
}

/** The first lesson never comes back. */
export function rememberLesson() {
  if (book.taught) return;
  book.taught = true;
  store();
}
