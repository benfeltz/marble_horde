// Your save: what lasts between runs. It lives in the browser, with a copy in the iPhone app, because iOS may clear a web view's storage.
import { keyFor } from './edition.js';
import { dropSave, mirrorSave, restoreSave } from './native.js';
import { readOnlyDeep } from './util.js';

const KEY = keyFor('marble-save');
const SOON = 600; // ms

/** A day of the daily downhill. `best`: seconds, by class. `paid`: gold for medals. `coins`: how many you picked up. @typedef {{day: number, best: Record<string, number>, paid: number, coins: number}} Book */
/**
 * A marble that won a run, as it was: a champion. `skills`: levels, by id. `relics`: ids. `wear`: what it had on, by slot. `rival`: whom it beat.
 * `name`: you can change it. `seconds`: how long the run took. `best`: the longest combo. `lost`: hearts.
 * @typedef {{day: string, cls: string, skills: Record<string, number>, relics: string[], wear: Record<string, string>, level: number, floor: number, ko: number, rival: string,
 *   name: string, title: string, seconds: number, best: number, lost: number, gold: number}} Win */
/**
 * `pts`: points to spend in the skill tree. `own`: skills bought there. `cls`: your class. `have`, `wear`: cosmetics, and which you chose per slot.
 * `hand`: the side of the ability button. `music`, `fx`: on unless false. `taught`: had the first lesson. `hinted`: was told once how to steer without tilt. `daily`: today's downhill. `stats`: for the character sheet. `wins`: every marble that won, oldest first.
 * @typedef {{pts: number, gold: number, own: string[], cls: string, have: string[], wear: Record<string, string>, stats: Record<string, number>,
 *   hand?: string, music?: boolean, fx?: boolean, taught?: boolean, hinted?: boolean, daily?: Book, wins?: Win[]}} Save
 */

/** @type {Save} */
const data = { pts: 0, gold: 0, own: [], cls: 'archer', have: [], wear: {}, stats: {} };
let isWiped = false;
/** @type {ReturnType<typeof setTimeout>} */
let waiting;

/** Old or damaged saves: make sure the lists are there and hold nothing odd. */
function tidy() {
  if (!Array.isArray(data.own)) data.own = [];
  if (!Array.isArray(data.have)) data.have = [];
  if (!data.wear || typeof data.wear !== 'object' || Array.isArray(data.wear)) data.wear = {};
  if (!data.stats || typeof data.stats !== 'object') data.stats = {};
  if (data.wins && !Array.isArray(data.wins)) delete data.wins;
  if (!(data.pts >= 0)) data.pts = 0;
  if (!(data.gold >= 0)) data.gold = 0;
}

/** False if there was nothing in it to use: start afresh, then. @param {string | null} text */
function read(text) {
  let old = null;
  try {
    old = JSON.parse(text || 'null');
  } catch {
    // damaged
  }
  const isSave = !!old && typeof old === 'object' && !Array.isArray(old);
  if (isSave) Object.assign(data, old);
  tidy();
  return isSave;
}

function stored() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // storage is switched off
  }
}

/** Without a save in the browser, the app may still have a copy. Until `bringBack` has looked, writing would put a blank save over it. */
let mayWrite = read(stored());

/** The save, to read. */
export const save = readOnlyDeep(data);

export function store() {
  clearTimeout(waiting);
  if (isWiped || !mayWrite) return;
  const text = JSON.stringify(data);
  try {
    localStorage.setItem(KEY, text);
  } catch {
    // storage is full or switched off
  }
  mirrorSave(KEY, text);
}

/** Once, at the start. Nothing readable in the browser: look for the app's own copy. True if it brought one back. */
export async function bringBack() {
  if (mayWrite) return false;
  const isBack = read(await restoreSave(KEY));
  mayWrite = true;
  store();
  return isBack;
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
  data.gold += n;
  clearTimeout(waiting);
  waiting = setTimeout(store, SOON);
}

/** Not written until you call `store`. @param {number} n */
export function earnPoints(n) {
  data.pts += n;
}

/** Add a run to the character sheet. A race isn't counted as a run. Not written until you call `store`. @param {{ko: number, combo: number, floor?: number, bosses?: number, isRace?: boolean}} run */
export function tally({ ko, combo, floor = 0, bosses = 0, isRace = false }) {
  const { stats } = data;
  stats.ko = (stats.ko || 0) + ko;
  stats.combo = Math.max(stats.combo || 0, combo);
  if (isRace) return;
  stats.floor = Math.max(stats.floor || 0, floor);
  stats.bosses = (stats.bosses || 0) + bosses;
  stats.runs = (stats.runs || 0) + 1;
}

/** This marble won a run. @param {Win} win */
export function rememberWin(win) {
  data.wins = [...(data.wins ?? []), win];
  store();
}

/** The latest one. @param {string} name */
export function renameWin(name) {
  data.wins = data.wins.map((win, i) => (i === data.wins.length - 1 ? { ...win, name } : win));
  store();
}

/** @param {string} cls */
export function chooseClass(cls) {
  data.cls = cls;
  store();
}

/** The first lesson never comes back. */
export function rememberLesson() {
  if (data.taught) return;
  data.taught = true;
  store();
}

/** How to steer without tilt was said once. True the first time. */
export function rememberHint() {
  if (data.hinted) return false;
  data.hinted = true;
  store();
  return true;
}

/* ---------- What you buy and choose ---------- */

/** A skill in the tree. The tree says whether you may. @param {string} id @param {number} cost points */
export function buySkill(id, cost) {
  data.pts -= cost;
  data.own.push(id);
  store();
}

/** Something to wear. The shop says whether you may. @param {string} id @param {number} cost gold */
export function buyItem(id, cost) {
  data.gold -= cost;
  data.have.push(id);
  store();
}

/** Things to wear that you won. @param {string[]} ids */
export function winItems(ids) {
  data.have.push(...ids);
  store();
}

/** `id`: null for no choice made, which gives the default. @param {string} slot @param {string | null} id */
export function wearItem(slot, id) {
  if (id === null) delete data.wear[slot];
  else data.wear[slot] = id;
  store();
}

/** @template {'hand' | 'music' | 'fx'} K @param {K} name @param {Save[K]} value */
export function chooseSetting(name, value) {
  data[name] = value;
  store();
}

/** The book of the day you race on. Kept as a copy, because what you hand in may hold parts of the read-only save. Not written until you call `store`. @param {Readonly<Book>} book */
export function keepDay({ day, best, paid, coins }) {
  data.daily = { day, best: { ...best }, paid, coins };
}

export const forTests = { data };
