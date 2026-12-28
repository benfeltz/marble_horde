// The downhill run in progress: its clock, what pits add and combos take off, and how it ended.
// Ask `isRacing()` first: only `countCombo` may be called when there is no race.
import { placeFor, timesFrom } from './medals.js';

/** Smashing this many in a row takes a second off. */
const STREAK = 5;
const PIT = 2; // seconds

/**
 * `clock`: seconds rolled. `rolling`: the clock waits until you do. `count`: scarecrows on the track.
 * `before`: how many you had smashed when it began. `pits` and `combos`: seconds added and taken off.
 * `gold`: seconds a gold medal takes. `time` and `place` are there once it is over.
 * @typedef {{clock: number, rolling: boolean, count: number, before: number, pits: number, combos: number, gold: number, time: number, place: number}} Race
 */

/** @type {Race | null} */
let race = null;

/** @param {{length: number, count: number, smashed: number}} track its length in metres, its scarecrows, and all you have smashed so far */
export function startRace({ length, count, smashed }) {
  race = {
    clock: 0,
    rolling: false,
    count,
    before: smashed,
    pits: 0,
    combos: 0,
    gold: 0.05 * length,
    time: 0,
    place: -1,
  };
}

/** For a new run, a new floor, or giving up. */
export function resetRace() {
  race = null;
}

export const isRacing = () => !!race;

/** Runs the clock. False until you start to roll. @param {number} dt @param {{vx: number, vz: number, air: boolean}} marble */
export function stepRace(dt, { vx, vz, air }) {
  if (!race.rolling && (Math.hypot(vx, vz) <= 1.5 || air)) return false;
  race.rolling = true;
  race.clock += dt;
  return true;
}

export function hitPit() {
  race.pits += PIT;
}

/** A smash that makes a combo this long. True if it takes a second off. */
export function countCombo(combo) {
  if (!race || combo % STREAK) return false;
  race.combos++;
  return true;
}

/** Seconds added by pits and taken off by combos. */
export const adjustments = () => ({ pits: race.pits, combos: race.combos });
export const timeNow = () => Math.max(0, race.clock + race.pits - race.combos);
export const medalTimes = () => timesFrom(race.gold);
/** Of the track's scarecrows, from all you have smashed. */
export const smashedOf = smashed => ({ smashed: Math.min(race.count, smashed - race.before), count: race.count });

/** You are down. Gives your time, and the place of your medal. */
export function endRace() {
  race.time = timeNow();
  race.place = placeFor(race.time, medalTimes());
  return { time: race.time, place: race.place };
}
export const placeWon = () => race.place;

export const forTests = {
  get race() {
    return race;
  },
};
