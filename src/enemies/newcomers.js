// Makes enemies: health, armor and elites grow with depth.
import { rnd } from '../util.js';
import { ground } from '../world/level.js';
import { bodiesOf } from './homes.js';
import { SHOOTERS, SPECIALS } from './kinds/index.js';
import * as roster from './roster.js';
import { BIG, GRUNTS, TINT } from './tints.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** @typedef {import('./homes.js').Home} Home */
/** `plain`: no armor and not an elite. `skull`: one of a swarm. @typedef {{x: number, z: number, rm: number, big?: boolean, kind?: string, plain?: boolean, skull?: boolean}} Wish */

const ELITES = ['quick', 'bomb', 'split'];
export const TOUGH_FROM = 4; // elites, armor and skeletons start here

/** @param {Wish} wish */
function eliteOf({ kind, big, plain }, depth) {
  if (plain || kind !== 'grunt' || big || depth < TOUGH_FROM) return null;
  if (Math.random() >= Math.min(0.22, 0.05 * (depth - 3))) return null;
  return ELITES[(Math.random() * 3) | 0];
}

/** @param {Wish} wish */
function armorOf({ kind, plain }, el, depth) {
  if (plain || kind in SPECIALS || el || SHOOTERS[kind]?.stats.armored === false || depth < TOUGH_FROM) return 0;
  return Math.random() < Math.min(0.5, 0.12 * (depth - 3)) ? Math.min(1.3, 0.4 + 0.12 * (depth - 4)) : 0;
}

/** @param {Wish} wish */
function healthOf({ kind, big }, depth) {
  const grown = 1 + 0.28 * Math.max(0, depth - 2);
  if (kind in SPECIALS) return SPECIALS[kind].hp * grown;
  if (big) return 2 + 0.5 * (depth - 1);
  return SHOOTERS[kind]?.healthAt?.(depth) ?? grown;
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

/** What it is made of: who lives there says, or without parts the floor. @param {Wish} wish @param {number} floorOrWave @param {Home | null} home @returns {Enemy['body']} */
function bodyOf({ kind }, floorOrWave, home) {
  if (!home) return !(kind in SPECIALS) && floorOrWave >= TOUGH_FROM && Math.random() < 0.5 ? 'bones' : 'imp';
  const bodies = bodiesOf(home);
  return kind === 'grunt' ? bodies[(Math.random() * bodies.length) | 0] : 'imp';
}

/** Small, quick and weak: they are dangerous together, and only to a slow marble. @param {Enemy} e */
function makeSkull(e) {
  Object.assign(e, { body: 'skull', s: e.s * 0.7, hp: e.hp * 0.5, mhp: e.mhp * 0.5, sp: e.sp * 1.4 });
}

/**
 * Puts one on the level. `depth` sets how tough it is, `floorOrWave` when skeletons turn up, unless `home` says who lives there.
 * The order of the random draws matters to the recorded runs.
 * @param {Wish} wish @param {{depth: number, floorOrWave: number, home?: Home | null}} where
 * @returns {Enemy}
 */
export function addEnemy(wish, { depth, floorOrWave, home = null }) {
  const { x, z, rm, big = false, kind = 'grunt', skull = false, plain = skull } = wish;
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
  e.body = bodyOf(like, floorOrWave, home);
  if (skull) makeSkull(e);
  if (!el) e.c = TINT[e.body] ?? e.c;
  return roster.add(e);
}
