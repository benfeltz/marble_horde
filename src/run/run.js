// The run you are playing: hearts, combo, level, floor or wave, and what is timed. Rules only: nothing here draws or makes a sound.
import { readOnly } from '../util.js';

/** @typedef {import('../../types/run').Run} Run */

const COMBO_LASTS = 1.3; // seconds to smash the next one
const SAFE = { hurt: 1.6, placed: 2 }; // seconds nothing can hurt you
const DOUBLE_LASTS = 2.5;
const QUAKE_REST = 0.5;
const SPAWN_EVERY = 0.04;
const WAVE_REST = 1; // seconds between the last one falling and your prize

/** @returns {Run} */
const fresh = () => ({
  mode: 'dungeon', on: false, dead: false, time: 0,
  floor: 0, wave: 0, startX: 0, startZ: 0,
  hp: 5, max: 5, xp: 0, level: 1,
  ko: 0, bosses: 0, boss: null, combo: 0, best: 0, comboLeft: 0,
  gold: 0, points: 0, skipped: false, isWon: false, prize: '',
  lost: 0, safe: 0, slow: 0, doubleLeft: 0, quakeLeft: 0, stillLeft: 0,
  queue: 0, toNext: 0, quiet: 0,
}); // prettier-ignore

const data = fresh();

/** What it is like now, to read. */
export const run = readOnly(data);

/* ---------- Starting and ending ---------- */

/** @param {string} mode `dungeon`, `arena`, `daily`, `duel`, or the test rooms `lab` and `mine` */
export const chooseMode = mode => void (data.mode = mode);

/** Everything back to the start, except the mode, where you stand and how long you are safe. */
export function startRun() {
  const { mode, startX, startZ, safe } = data;
  Object.assign(data, fresh(), { mode, startX, startZ, safe, hat: '', on: true });
}

/** It has just ended: the game goes on in slow motion behind the last words. */
export const stopRun = () => void Object.assign(data, { on: false, dead: true });

/** You beat your rival: whatever happens now, this run is won. @param {string} [prize] what you won that you didn't have yet */
export const winRun = (prize = '') => void Object.assign(data, { isWon: true, prize });

/** Back in the menus. */
export const leaveRun = () => void Object.assign(data, { on: false, dead: false });

/** In the menus time still passes, for the crowd behind the title. @param {number} dt */
export const passTime = dt => void (data.time += dt);

/** Against one rival, on a platform over lava. @param {string} mode */
export const isDuel = mode => mode === 'duel';

/** A test room. @param {string} mode */
const isTest = mode => mode === 'lab' || mode === 'mine';

/** Is this a run to remember: for points, gold, records and hats? Not a test room, nor one that skipped floors or was made easier. */
export const isCounted = () => !isTest(data.mode) && !data.skipped;

/** The points a run earns for the skill tree. None in the test room, a duel or the daily downhill. */
export function pointsEarned() {
  if (!isCounted() || data.mode === 'daily' || isDuel(data.mode)) return 0;
  const far = data.mode === 'dungeon' ? (data.floor - 1) * 2 : data.wave - 1;
  return far + Math.floor(data.ko / 40) + 3 * data.bosses;
}

/** What you take home, for the screen after the run. @param {{points: number, hat: string}} prize */
export const takeHome = ({ points, hat }) => void Object.assign(data, { points, hat });

/** @param {number} n */
export const countGold = n => void (data.gold += n);

/* ---------- Hearts ---------- */

export const heal = (n = 1) => void (data.hp = Math.min(data.max, data.hp + n));
export const healAll = () => void (data.hp = data.max);

/** True if it was the last one. */
export function loseHeart() {
  data.lost++;
  return --data.hp <= 0;
}

/** Never more than you can have. @param {number} hp */
export const setHearts = hp => void (data.hp = Math.min(data.max, hp));

/** How many you can have. @param {number} max */
export function setMostHearts(max) {
  data.max = max;
  setHearts(data.hp);
}

/** Room for one more, and it is full. */
export function addHeart() {
  data.max++;
  data.hp++;
}

/** Hurt or just put down: nothing can hurt you for a moment. @param {keyof typeof SAFE} why */
export const makeSafe = why => void (data.safe = SAFE[why]);

/** Safe for at least this long. @param {number} seconds */
export const keepSafe = seconds => void (data.safe = Math.max(data.safe, seconds));

/* ---------- Smashing ---------- */

export function countSmash() {
  data.ko++;
  data.combo++;
  data.comboLeft = COMBO_LASTS;
  data.best = Math.max(data.best, data.combo);
}

/** As if you had just smashed one. */
export const stretchCombo = () => void (data.comboLeft > 0 && (data.comboLeft = COMBO_LASTS));
export const endCombo = () => void (data.combo = 0);

/** The one with its name on the screen. @param {Run['boss']} boss */
export const setBoss = boss => void (data.boss = boss);

export function countBoss() {
  data.boss = null;
  data.bosses++;
}

/** Your next hit counts double. */
export const readyDouble = () => void (data.doubleLeft = DOUBLE_LASTS);

/** Was it ready? Asking uses it up. */
export function useDouble() {
  const wasReady = data.doubleLeft > 0;
  data.doubleLeft = 0;
  return wasReady;
}

/** False if the last quake was only just now. */
export function startQuake() {
  if (data.quakeLeft > 0) return false;
  data.quakeLeft = QUAKE_REST;
  return true;
}

/* ---------- XP and levels ---------- */

/** What the next level takes. */
export const xpNeed = () => 15 + 7 * (data.level - 1);

/** What this many levels take from here, each more than the last. @param {number} levels */
export const xpFor = levels => levels * xpNeed() + (7 * levels * (levels - 1)) / 2;

/** @param {number} n */
export const addXp = n => void (data.xp += n);

/** Up a level if you have the XP, with a heart every level early on, then every other. */
export function levelUp() {
  if (data.xp < xpNeed()) return false;
  data.xp -= xpNeed();
  data.level++;
  if (data.level % 2 === 0 || data.floor < 4) heal();
  return true;
}

/** A level as a prize. */
export const giveLevel = () => void data.level++;

/* ---------- Where you are ---------- */

export const nextFloor = () => ++data.floor;

/** @param {number} floor */
export const setFloor = floor => void (data.floor = floor);

/** The next floor will be this one, without playing those above it. @param {number} floor */
export const startAt = floor => void Object.assign(data, { floor: floor - 1, skipped: true });
/** You were helped, or the monsters were changed: it isn't one to remember. */
export const dontCount = () => void (data.skipped = true);

/** Where you come back after a fall. @param {number} x @param {number} z */
export const setStart = (x, z) => void Object.assign(data, { startX: x, startZ: z });

/** Slow motion and a double hit don't carry over to a new floor. The combo does, unless you `endCombo`. */
export const clearTimers = () => void (data.slow = data.doubleLeft = 0);

/** Slow motion for everyone but you. @param {number} seconds */
export const slowOthers = seconds => void (data.slow = seconds);

/** A moment of standstill, after a big hit. @param {number} seconds */
export const standStill = seconds => void (data.stillLeft = seconds);

/** True while the game stands still. @param {number} dt */
export function stepStandstill(dt) {
  if (data.stillLeft <= 0) return false;
  data.stillLeft -= dt;
  return true;
}

/** Before the marble rolls, so that a hit in this step finds the combo and your safety as they are now. @param {number} dt */
export function stepRun(dt) {
  data.time += dt;
  data.safe = Math.max(0, data.safe - dt);
  if (data.comboLeft > 0 && (data.comboLeft -= dt) <= 0) endCombo();
}

/** Slow motion, the double hit and the quake. After the marble has rolled: a bounce or a quake in this step counts from here. @param {number} dt */
export function stepTimers(dt) {
  data.quakeLeft -= dt;
  data.slow = Math.max(0, data.slow - dt);
  data.doubleLeft = Math.max(0, data.doubleLeft - dt);
}

/* ---------- The waves of the arena mode ---------- */

/** @param {number} first how many come in the first one @param {number} most */
export function startWave(first, most) {
  data.wave++;
  data.queue = Math.min(most, Math.round(first + (data.wave - 1) * 12));
  data.toNext = 0;
}

/**
 * Lets in those still to come. True once, a moment after the last one fell.
 * @param {number} dt
 * @param {{letIn: () => void, isEmpty: () => boolean}} arena
 */
export function stepWave(dt, { letIn, isEmpty }) {
  if (data.queue > 0) {
    data.toNext -= dt;
    while (data.toNext <= 0 && data.queue > 0) {
      letIn();
      data.queue--;
      data.toNext += SPAWN_EVERY;
    }
    return false;
  }
  if (!isEmpty()) return false;
  data.quiet += dt;
  if (data.quiet <= WAVE_REST) return false;
  data.quiet = 0;
  return true;
}

export const forTests = { data };
