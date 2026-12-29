// Makes enemies: health, armor and elites grow with depth.
import { rnd } from '../util.js';
import { ground } from '../world/level.js';
import { SHOOTERS, SPECIALS } from './kinds/index.js';
import { healthAt } from './kinds/turret.js';
import * as roster from './roster.js';
import { BIG, GRUNTS, TINT } from './tints.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** `plain`: no armor and not an elite. @typedef {{x: number, z: number, rm: number, big?: boolean, kind?: string, plain?: boolean}} Wish */

const ELITES = ['quick', 'bomb', 'split'];
const TOUGH_FROM = 4; // elites, armor and skeletons start here

/** @param {Wish} wish */
function eliteOf({ kind, big, plain }, depth) {
  if (plain || kind !== 'grunt' || big || depth < TOUGH_FROM) return null;
  if (Math.random() >= Math.min(0.22, 0.05 * (depth - 3))) return null;
  return ELITES[(Math.random() * 3) | 0];
}

/** @param {Wish} wish */
function armorOf({ kind, plain }, el, depth) {
  if (plain || kind in SPECIALS || el || kind === 'toad' || depth < TOUGH_FROM) return 0;
  return Math.random() < Math.min(0.5, 0.12 * (depth - 3)) ? Math.min(1.3, 0.4 + 0.12 * (depth - 4)) : 0;
}

/** @param {Wish} wish */
function healthOf({ kind, big }, depth) {
  const grown = 1 + 0.28 * Math.max(0, depth - 2);
  if (kind in SPECIALS) return SPECIALS[kind].hp * grown;
  if (big) return 2 + 0.5 * (depth - 1);
  return kind === 'turret' ? healthAt(depth) : grown;
}

/** @param {Wish} wish */
function sizeOf({ kind, big }) {
  if (kind in SPECIALS) return SPECIALS[kind].s;
  if (big) return 1.7;
  return kind in SHOOTERS ? SHOOTERS[kind].stats.s : rnd(0.95, 1.15);
}

/** @param {Wish} wish */
function colourOf({ kind, big }, el) {
  if (el) return TINT[el];
  return TINT[kind] || (big ? BIG : GRUNTS[roster.all().length % 3]);
}

/**
 * Puts one on the level. `depth` sets how tough it is, `stage` (the floor, or the wave) when skeletons turn up.
 * The order of the random draws matters to the recorded runs.
 * @param {Wish} wish @param {{depth: number, stage: number}} where
 * @returns {Enemy}
 */
export function addEnemy(wish, { depth, stage }) {
  const { x, z, rm, big = false, kind = 'grunt', plain = false } = wish;
  const like = { x, z, rm, big, kind, plain };
  const el = eliteOf(like, depth);
  const arm = armorOf(like, el, depth);
  const hp = healthOf(like, depth);
  const pace = big ? 0.75 : el === 'quick' ? 1.75 : 1;
  /** @type {Enemy} */
  const e = {
    x, z, rm, kind, el, arm, hp, mhp: hp, awake: rm < 0, y: ground(x, z).h, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, s: sizeOf(like), big,
    mode: 0, t: 0, gen: 0, stun: 0, hitT: 0, flash: 0, atk: rnd(1, 2.6), sp: rnd(0.8, 1.2) * pace, ph: rnd(0, 6), face: rnd(0, 6), spin: 0, c: colourOf(like, el),
  }; // prettier-ignore
  const special = SPECIALS[kind];
  if (special) Object.assign(e, { st: null, tm: rnd(0.5, 2), yo: 0, sp: special.sp * rnd(0.92, 1.08), gone: kind === 'mole', guard: 3 }); // prettier-ignore
  e.sk = !special && stage >= TOUGH_FROM && Math.random() < 0.5; // a skeleton; looks only
  return roster.add(e);
}
