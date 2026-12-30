// The downhill run in progress: its clock, what pits add and combos take off, and how it ended.
// The daily is timed. In a run with parts there is no clock: there the medal goes by how many you smash.
// Ask `isRacing()` first: only `countCombo` may be called when there is no race.
import { medalOf, placeFor, placeForCount, timesFrom } from './medals.js';

/** Smashing this many in a row takes a second off. */
const STREAK = 5;
const PIT = 2; // seconds

/**
 * `clock`: seconds rolled. `rolling`: the clock waits until you do. `count`: enemies or scarecrows on the track.
 * `before`: how many you had smashed when it began. `pits` and `combos`: seconds added and taken off.
 * `goals`: how many to smash for each medal, null when the clock decides. `gold`: seconds a gold medal takes. `time` and `place` are there once it is over.
 * @typedef {{goals: readonly number[] | null, clock: number, rolling: boolean, count: number, before: number, pits: number, combos: number, gold: number, time: number, place: number}} Race
 */

/** @type {Race | null} */
let race = null;

/** @param {{length: number, count: number, smashed: number, goals?: readonly number[] | null}} track its length in metres, how many stand on it, and all you have smashed so far */
export function startRace({ length, count, smashed, goals = null }) {
  race = {
    goals,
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
export const isTimed = () => !!race && !race.goals;
export const goals = () => race.goals;
/** The next medal, and how many to smash for it. Null with the best one, or when the clock decides. @param {number} smashed all you have smashed so far */
export function nextMedal(smashed) {
  if (!race?.goals) return null;
  const won = placeForCount(smashedOf(smashed).smashed, race.goals);
  if (!won) return null;
  const place = (won < 0 ? race.goals.length : won) - 1;
  return { name: medalOf(place).name, at: race.goals[place] };
}

/** Runs the clock. False until you start to roll. @param {number} dt @param {{vx: number, vz: number, air: boolean}} marble */
export function stepRace(dt, { vx, vz, air }) {
  if (!race.rolling && (Math.hypot(vx, vz) <= 1.5 || air)) return false;
  race.rolling = true;
  race.clock += dt;
  return true;
}

/** Gives the seconds it costs. */
export function hitPit() {
  race.pits += PIT;
  return PIT;
}

/** A smash that makes a combo this long. True if it takes a second off. */
export function countCombo(combo) {
  if (!isTimed() || combo % STREAK) return false;
  race.combos++;
  return true;
}

/** Seconds added by pits and taken off by combos. */
export const adjustments = () => ({ pits: race.pits, combos: race.combos });
export const timeNow = () => Math.max(0, race.clock + race.pits - race.combos);
export const medalTimes = () => timesFrom(race.gold);
/** Of those on the track, from all you have smashed. */
export const smashedOf = smashed => ({ smashed: Math.min(race.count, smashed - race.before), count: race.count });

/** You are down. Gives your time, and the place of your medal. @param {number} [smashed] all you have smashed so far */
export function endRace(smashed = 0) {
  race.time = timeNow();
  race.place = race.goals ? placeForCount(smashedOf(smashed).smashed, race.goals) : placeFor(race.time, medalTimes());
  return { time: race.time, place: race.place };
}
export const placeWon = () => race.place;

export const forTests = {
  get race() {
    return race;
  },
};
