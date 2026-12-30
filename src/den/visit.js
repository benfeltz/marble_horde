// Your visit to the arena behind the gates: which wave you are on, whether the way out is open, and what you have won.
// Ask `isInside()` first: apart from the questions, nothing here may be called when you are outside.
import { all } from '../enemies/roster.js';
import { openExit, shutExit } from '../world/level.js';
import { keptFrom, prizesOf } from './prizes.js';

const FIRST_REST = 1.6; // seconds before the first wave
const REST = 3.5; // and between waves
const APART = 0.05; // seconds between two enemies landing
const ROOM = 4.5; // metres from the middle, where the hole is

/**
 * `queue`: how many of this wave are still to land, `kinds`: those that aren't grunts, `toNext`: seconds to the next.
 * `rest`: seconds to the next wave. `willOpen`: the way out opens as soon as you are off it. `done`: waves cleared.
 * `bank`: prizes won, `keep`: those you got out with, `trophy`: something to wear. `back`: the floor you came from, for whoever put you here.
 * @typedef {{wave: number, done: number, boss: boolean, queue: number, kinds: string[], toNext: number, rest: number, open: boolean, willOpen: boolean, bank: string[], keep: string[], trophy: string, back: Back}} Visit
 */

/** The floor you came from: your health there, the level, and everything that was on it. @typedef {{hp: number, world: object, enemies: any[], pickups: import('../../types/pickups').Kept, graves: any[], slime: any[], tethers: any[]}} Back */

/** @type {Visit | null} */
let visit = null;

/** You have to roll into the gate on purpose: a bounce off the wall isn't enough. `push`: which way you push, in the level's own directions. @param {{x: number, y: number, z: number, left?: boolean}} gate @param {{x: number, y: number, z: number}} marble @param {{radius: number, push: {x: number, z: number}}} you */
export function isGoingIn(gate, marble, { radius, push }) {
  const [into, along] = gate.left ? ['x', 'z'] : ['z', 'x'];
  const isAtIt = marble[into] - gate[into] < radius + 0.35 && Math.abs(marble[along] - gate[along]) < 1.6;
  return isAtIt && -push[into] > 0.35 && marble.y < gate.y + 3;
}

/** @param {Back} back what you need to put the floor back, handed to you again by `leave` */
export function enter(back) {
  const empty = { bank: [], keep: [], kinds: [], trophy: '' };
  visit = { ...empty, wave: 0, done: 0, boss: false, queue: 0, toNext: 0, rest: FIRST_REST, open: false, willOpen: false, back }; // prettier-ignore
}

/** For a new run, a new floor, or giving up. */
export function resetVisit() {
  visit = null;
}

export const isInside = () => !!visit;
/** 0 before the first, and outside. */
export const waveNow = () => (visit ? visit.wave : 0);
/** Each wave after the first plays one floor deeper. */
export const floorsDeeper = () => Math.max(0, waveNow() - 1);

/* ---------- The way out ---------- */

export const isWayOutOpen = () => !!visit && visit.open;

/** False if it already was. */
export function setWayOut(open) {
  if (visit.open === open) return false;
  visit.open = open;
  visit.willOpen = false;
  if (open) openExit();
  else shutExit();
  return true;
}

/** You smashed something or got hurt: no leaving until the next wave is done. */
export function commit() {
  visit.willOpen = false;
}

/* ---------- Waves ---------- */

/** What the game does when the time comes. @typedef {{openWayOut(): void, startWave(wave: number): import('./waves.js').Wave, land(kind: () => string): void, clearWave(): void}} Doing */

/** @param {number} dt @param {{x: number, z: number}} marble @param {Doing} doing */
export function stepVisit(dt, marble, doing) {
  if (visit.willOpen && Math.hypot(marble.x, marble.z) > ROOM) doing.openWayOut(); // never under you
  if (visit.rest > 0) {
    visit.rest -= dt;
    if (visit.rest <= 0) nextWave(doing);
  } else if (visit.queue > 0) landMore(dt, doing);
  else if (!all().some(e => !e.mode)) doing.clearWave();
}

function nextWave(doing) {
  visit.wave++;
  visit.rest = 0;
  const { kinds, count, boss } = doing.startWave(visit.wave);
  Object.assign(visit, { kinds, boss, queue: count });
}

function landMore(dt, doing) {
  visit.toNext -= dt;
  while (visit.toNext <= 0 && visit.queue > 0) {
    doing.land(() => visit.kinds.pop() || 'grunt');
    visit.queue--;
    visit.toNext += APART;
  }
}

/** Everyone is down. Gives what you won. */
export function winWave() {
  const won = prizesOf(visit.wave, visit.boss);
  visit.bank.push(...won);
  visit.done++;
  visit.rest = REST;
  visit.willOpen = true;
  return Object.freeze({ wave: visit.wave, boss: visit.boss, won: Object.freeze(won) });
}

export function winTrophy(name) {
  visit.trophy = name;
}

/* ---------- The end ---------- */

/** You are out, but the card is still up. @param {boolean} alive */
export function endVisit(alive) {
  visit.keep = keptFrom(visit.bank, alive);
  const { wave, done, keep, trophy } = visit;
  return Object.freeze({ alive, wave, done, keep: Object.freeze([...keep]), trophy });
}

/** Back to the floor you came from, with what you keep. */
export function leave() {
  const { back, keep } = visit;
  visit = null;
  return { back, keep };
}

export const forTests = {
  get visit() {
    return visit;
  },
};
