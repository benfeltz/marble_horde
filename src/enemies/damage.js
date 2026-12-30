// Everything that hurts an enemy goes through `hit`, and `smash` is what happens when its health runs out.
import { clamp, rnd } from '../util.js';
import { areApart, enemyJoined, enemyLeft, hasRooms, inPit, isFloor, isUpLedge } from '../world/level.js';
import { dropBomb } from './attacks/bombs.js';
import { takeHit } from './boss/boss.js';
import { bury } from './kinds/graves.js';
import { isFixed, isSpecial, livesAt, whenSmashed } from './kinds/index.js';
import { block } from './kinds/knight.js';
import { quit } from './kinds/shared.js';
import { addEnemy } from './newcomers.js';
import * as roster from './roster.js';
import { TINT } from './tints.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../types/enemies').Boss} Boss */
/** @typedef {import('../../types/enemies').Game} Game */
/** Which way it is thrown, metres a second. @typedef {{vx: number, vy: number, vz: number}} Push */

/** How a hit came about. 0: the marble itself. 1 and up: knocked over by a body, or a shot. ALONE: fire, blasts and pits, which set off nothing further. */
export const ALONE = 9;

/**
 * Armor takes a flat bite out of each hit, so one fast hit beats three weak ones. True if that smashed it.
 * @param {Enemy} e @param {number} damage before your level counts @param {Push} push @param {number} gen @param {Game} game
 */
export function hit(e, damage, push, gen, game) {
  if (e.mode || e.gone) return false;
  if (e.kind === 'knight' && isBlocked(e, damage, push, gen, game)) return false;
  if (isSpecial(e)) quit(e);
  let force = damage * game.power();
  if (e.kind === 'boss') {
    const share = takeHit(/** @type {Boss} */ (e), game.marble, game.isFast());
    if (!share) return shrugOff(/** @type {Boss} */ (e), push, game);
    force *= share;
  }
  const through = Math.max(force - e.arm, force * 0.12);
  e.hp -= through;
  e.awake = true;
  if (e.hp <= 0.001) {
    smash(e, push, gen, game);
    return true;
  }
  if (e.kind === 'boss') shedHeart(/** @type {Boss} */ (e), game);
  if (gen === 0) game.clang(e, push, e.kind === 'boss');
  e.flash = 0.12;
  e.stun = Math.max(e.stun, 0.45);
  if (!isFixed(e) && e.kind !== 'boss') {
    e.kx += push.vx * 0.7;
    e.kz += push.vz * 0.7;
  }
  game.effect(soundOf(e, through / damage / game.power()));
  return false;
}

/** What you hear tells you whether it hurt. `share`: how much of the hit got through. @param {Enemy} e @param {number} share */
function soundOf(e, share) {
  if (e.kind === 'boss') return share < 1 ? 'armor' : 'sore';
  return e.arm && share < 0.5 ? 'armor' : 'hit';
}

/** A rush, a freeze or your shield goes straight through a knight's guard. @param {Enemy} e @param {number} dmg @param {Push} push @param {number} gen @param {Game} game */
function isBlocked(e, dmg, { vx, vz }, gen, game) {
  if (game.isFrozen() || game.isRushing() || game.isShielded()) return false;
  const how = block(e, { dmg, vx, vz, gen }, game.time());
  if (how) game.effect(how);
  return how !== '';
}

/** A boss's shield took all of it. @param {Boss} e @param {Push} push @param {Game} game */
function shrugOff(e, push, game) {
  game.effect(e.shieldHp <= 0 ? 'shieldDown' : 'shield');
  e.flash = 0.12;
  e.awake = true;
  game.clang(e, push, false);
  return false;
}

/** Bosses drop two as they wear down. @param {Boss} e @param {Game} game */
function shedHeart(e, game) {
  const left = e.hp / e.mhp;
  e.hearts = e.hearts || 0;
  if (e.half || e.hearts >= 2 || left >= (e.hearts ? 0.33 : 0.67)) return;
  e.hearts++;
  const a = rnd(0, 7);
  const { cx, cz } = e.m;
  game.dropHeart(clamp(e.x + Math.cos(a) * 5, cx - 12, cx + 12), clamp(e.z + Math.sin(a) * 5, cz - 12, cz + 12));
}

/**
 * Throws it off the level. The order matters: what it leaves behind, what you get, then whether its room is clear.
 * @param {Enemy} e @param {Push} push @param {number} gen @param {Game} game
 */
export function smash(e, push, gen, game) {
  let { vx, vy, vz } = push;
  if (e.kind === 'boss') {
    vx *= 0.3;
    vz *= 0.3;
    vy = 11;
    gen = ALONE;
    e.mode = 1;
    game.bossDown(/** @type {Boss} */ (e));
  }
  game.breakUp(e, { vx, vz }, gen);
  leaveBehind(e, game);
  game.reward(e, gen);
  if (enemyLeft(e.rm)) game.roomEmpty(e.rm);
  Object.assign(e, { mode: 1, t: 0, gen, vx, vy, vz, spin: rnd(6, 14) });
  game.score(e);
  if (!inPit(e.x, e.z)) whenSmashed(e, { isHitByYou: gen === 0, isStruck: gen < ALONE, game });
  if (e.kind !== 'caller') return;
  for (const o of [...roster.all()])
    // its bones fall apart with it
    if (o.raised === e && !o.mode) smash(o, { vx: rnd(-3, 3), vy: 7, vz: rnd(-3, 3) }, ALONE, game);
}

/** A grave for the caller, a bomb, or two halves. @param {Enemy} e @param {Game} game */
function leaveBehind(e, game) {
  if (isSpecial(e)) quit(e);
  if (inPit(e.x, e.z)) return;
  if (e.kind === 'grunt' && !e.raised && hasRooms() && livesAt('caller', game.floorOrWave(), game.home())) bury(e);
  if (e.el === 'bomb') dropBomb(e);
  if (e.el === 'split') splitUp(e, game);
}

/** Two small ones, quicker and half as tough. @param {Enemy} e @param {Game} game */
function splitUp(e, game) {
  if (roster.all().length >= roster.MOST - 4) return;
  for (const side of [-1, 1]) {
    const x = e.x + side * 0.7;
    if (!isFloor(x, e.z) || isUpLedge(e, x, e.z, e.y)) continue;
    const half = addEnemy(
      { x, z: e.z, rm: e.rm, plain: true },
      { depth: game.depth(), floorOrWave: game.floorOrWave(), home: game.home() },
    );
    Object.assign(half, { body: e.body, s: 0.75, hp: e.mhp * 0.5, mhp: e.mhp * 0.5, awake: true, c: TINT.split });
    half.sp *= 1.25;
    enemyJoined(e.rm);
  }
}

/**
 * Throws everyone in a circle, and hits those near the middle.
 * @param {{x: number, z: number}} at @param {{radius: number, kill: number, damage: number}} how `kill`: how near the middle it hits @param {Game} game
 */
export function blast({ x, z }, { radius, kill, damage }, game) {
  for (const e of roster.all()) {
    if (e.mode || e.gone || areApart({ x, z }, e)) continue;
    const dx = e.x - x;
    const dz = e.z - z;
    const d = Math.hypot(dx, dz) || 0.01;
    if (d > radius + 0.4 * e.s) continue;
    e.awake = true;
    const near = d < kill + 0.4 * e.s;
    if (near && hit(e, damage, { vx: (dx / d) * 14, vy: rnd(6, 10), vz: (dz / d) * 14 }, ALONE, game)) continue;
    const shove = isFixed(e) ? 4 : 30;
    e.kx = (dx / d) * shove;
    e.kz = (dz / d) * shove;
    e.stun = Math.max(e.stun, 0.5);
  }
}
