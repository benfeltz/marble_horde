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
  floor: 0, wave: 0, sx: 0, sz: 0,
  hp: 5, max: 5, xp: 0, lvl: 1,
  ko: 0, bosses: 0, boss: null, combo: 0, best: 0, comboT: 0,
  gold: 0, won: 0,
  safe: 0, slow: 0, dbl: 0, quakeT: 0, stop: 0,
  queue: 0, spawnT: 0, gap: 0,
}); // prettier-ignore

const data = fresh();

/** What it is like now, to read. */
export const run = readOnly(data);

/* ---------- Starting and ending ---------- */

/** @param {string} mode `dungeon`, `arena`, `daily` or `lab`, the test room */
export const chooseMode = mode => void (data.mode = mode);

/** Everything back to the start, except the mode, where you stand and how long you are safe. */
export function startRun() {
  const { mode, sx, sz, safe } = data;
  Object.assign(data, fresh(), { mode, sx, sz, safe, hat: '', on: true });
}

/** It has just ended: the game goes on in slow motion behind the last words. */
export const stopRun = () => void Object.assign(data, { on: false, dead: true });

/** Back in the menus. */
export const leaveRun = () => void Object.assign(data, { on: false, dead: false });

/** In the menus time still passes, for the crowd behind the title. @param {number} dt */
export const passTime = dt => void (data.time += dt);

/** The points a run earns for the skill tree. None in the test room or the daily downhill. */
export function pointsEarned() {
  if (data.mode === 'lab' || data.mode === 'daily') return 0;
  const far = data.mode === 'dungeon' ? (data.floor - 1) * 2 : data.wave - 1;
  return far + Math.floor(data.ko / 40) + 3 * data.bosses;
}

/** What you take home, for the screen after the run. @param {{points: number, hat: string}} prize */
export const takeHome = ({ points, hat }) => void Object.assign(data, { won: points, hat });

/** @param {number} n */
export const countGold = n => void (data.gold += n);

/* ---------- Hearts ---------- */

export const heal = (n = 1) => void (data.hp = Math.min(data.max, data.hp + n));
export const healAll = () => void (data.hp = data.max);

/** True if it was the last one. */
export const loseHeart = () => --data.hp <= 0;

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
  data.comboT = COMBO_LASTS;
  data.best = Math.max(data.best, data.combo);
}

/** As if you had just smashed one. */
export const stretchCombo = () => void (data.comboT > 0 && (data.comboT = COMBO_LASTS));
export const endCombo = () => void (data.combo = 0);

/** The one with its name on the screen. @param {Run['boss']} boss */
export const setBoss = boss => void (data.boss = boss);

export function countBoss() {
  data.boss = null;
  data.bosses++;
}

/** Your next hit counts double. */
export const readyDouble = () => void (data.dbl = DOUBLE_LASTS);

/** Was it ready? Asking uses it up. */
export function useDouble() {
  const wasReady = data.dbl > 0;
  data.dbl = 0;
  return wasReady;
}

/** False if the last quake was only just now. */
export function startQuake() {
  if (data.quakeT > 0) return false;
  data.quakeT = QUAKE_REST;
  return true;
}

/* ---------- XP and levels ---------- */

/** What the next level takes. */
export const xpNeed = () => 15 + 7 * (data.lvl - 1);

/** What this many levels take from here, each more than the last. @param {number} levels */
export const xpFor = levels => levels * xpNeed() + (7 * levels * (levels - 1)) / 2;

/** @param {number} n */
export const addXp = n => void (data.xp += n);

/** Up a level if you have the XP, with a heart every level early on, then every other. */
export function levelUp() {
  if (data.xp < xpNeed()) return false;
  data.xp -= xpNeed();
  data.lvl++;
  if (data.lvl % 2 === 0 || data.floor < 4) heal();
  return true;
}

/** A level as a prize. */
export const giveLevel = () => void data.lvl++;

/* ---------- Where you are ---------- */

export const nextFloor = () => ++data.floor;

/** @param {number} floor */
export const setFloor = floor => void (data.floor = floor);

/** Where you come back after a fall. @param {number} x @param {number} z */
export const setStart = (x, z) => void Object.assign(data, { sx: x, sz: z });

/** Slow motion and a double hit don't carry over to a new floor. The combo does, unless you `endCombo`. */
export const clearTimers = () => void (data.slow = data.dbl = 0);

/** Slow motion for everyone but you. @param {number} seconds */
export const slowOthers = seconds => void (data.slow = seconds);

/** A moment of standstill, after a big hit. @param {number} seconds */
export const standStill = seconds => void (data.stop = seconds);

/** True while the game stands still. @param {number} dt */
export function stepStandstill(dt) {
  if (data.stop <= 0) return false;
  data.stop -= dt;
  return true;
}

/** Before the marble rolls, so that a hit in this step finds the combo and your safety as they are now. @param {number} dt */
export function stepRun(dt) {
  data.time += dt;
  data.safe = Math.max(0, data.safe - dt);
  if (data.comboT > 0 && (data.comboT -= dt) <= 0) endCombo();
}

/** Slow motion, the double hit and the quake. After the marble has rolled: a bounce or a quake in this step counts from here. @param {number} dt */
export function stepTimers(dt) {
  data.quakeT -= dt;
  data.slow = Math.max(0, data.slow - dt);
  data.dbl = Math.max(0, data.dbl - dt);
}

/* ---------- The waves of the arena mode ---------- */

/** @param {number} first how many come in the first one @param {number} most */
export function startWave(first, most) {
  data.wave++;
  data.queue = Math.min(most, Math.round(first + (data.wave - 1) * 12));
  data.spawnT = 0;
}

/**
 * Lets in those still to come. True once, a moment after the last one fell.
 * @param {number} dt
 * @param {{letIn: () => void, isEmpty: () => boolean}} arena
 */
export function stepWave(dt, { letIn, isEmpty }) {
  if (data.queue > 0) {
    data.spawnT -= dt;
    while (data.spawnT <= 0 && data.queue > 0) {
      letIn();
      data.queue--;
      data.spawnT += SPAWN_EVERY;
    }
    return false;
  }
  if (!isEmpty()) return false;
  data.gap += dt;
  if (data.gap <= WAVE_REST) return false;
  data.gap = 0;
  return true;
}

export const forTests = { data };
