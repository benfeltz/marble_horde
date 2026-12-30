// The rival: a marble like yours, but bigger. It rolls, falls and has hearts by the same rules; what it wants to do is in brain.js.
import { swing } from '../marble/grip.js';
import { START_RADIUS } from '../marble/marble.js';
import { readOnly } from '../util.js';
import { ground } from '../world/level.js';
import { GRAVITY } from '../world/physics.js';
import * as brain from './brain.js';
import { clash } from './clash.js';
import { LAVA_DEPTH } from './platform.js';
import { isOver, strikeRim } from './rim.js';

/** @typedef {import('../../types/duel').Roller} Roller */
/** @typedef {import('../../types/duel').Character} Character */
/** Metres a second, and what they change by. @typedef {{top: number, accel: number, turn: number, smash: number}} Settings */

const HEARTS = 5; // unless you ask for more
const SIZE = 1.85; // against yours
const MASS = 1.5;
const SAFE = 1.2; // seconds after it is hurt
const WORN = 3; // damage that costs it a heart
const CLEAN_HIT = 1; // damage of running into it faster than it came at you, without relics
const DAZED = 0.8; // seconds after that
const FASTEST = 32; // metres a second, whatever hit it
const PACE = 0.8; // of your top speed while it circles you
const CHARGE = 1.25; // of your top speed
const CARRIES = 0.9; // seconds after your boost hits it: the rim it is thrown into breaks
const HEAVY = { size: 1.12, mass: 1.4 };
const BACK = { far: 6, up: 6 }; // metres: where it comes back after a fall

const fresh = () => ({
  isHere: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, radius: 1, mass: 1,
  hearts: HEARTS, most: HEARTS, worn: 0, safe: 0, shield: 0, falling: 0, flash: 0, carries: 0,
  /** @type {Character | null} */ who: null, mind: brain.newMind(),
}); // prettier-ignore
const data = fresh();

/** What it is like now, to read. */
export const rival = readOnly(data);
export const has = skill => !!data.who?.skills.includes(skill);

/** @param {Character} who @param {number} [hearts] */
export function arrive(who, hearts = HEARTS) {
  Object.assign(data, fresh(), { isHere: true, who, x: -8.5, z: -8.5, y: BACK.up });
  const heavy = has('heavy');
  data.radius = START_RADIUS * SIZE * (heavy ? HEAVY.size : 1);
  data.mass = MASS * (heavy ? HEAVY.mass : 1);
  data.hearts = data.most = hearts + (has('tough') ? 1 : 0);
}
export function leave() {
  Object.assign(data, fresh());
}

/* ---------- Being hit ---------- */

/** Something can hurt it now. */
export const canBeHurt = () => data.isHere && !data.falling && data.safe <= 0 && data.shield <= 0;
/** @param {number} seconds */
export const raiseShield = seconds => void (data.shield = seconds);

/** Its last heart is gone. */
export const isBeaten = () => data.isHere && data.hearts === 0;

/** Hearts lost. True if that was the last one. @param {number} hearts */
export function loseHearts(hearts) {
  data.hearts = Math.max(0, data.hearts - hearts);
  data.safe = SAFE;
  data.flash = 0.25;
  data.worn = 0;
  return data.hearts === 0;
}

/** Damage from arrows, fire and blasts adds up. True when it has cost a heart, which is yours to take with `loseHearts`. @param {number} damage */
export function wear(damage) {
  if (!canBeHurt()) return false;
  data.worn += damage;
  data.flash = 0.12;
  return data.worn >= WORN;
}

/** You ran into it, and it lost. True when that has cost a heart. @param {number} [force] what your relics make of the hit, 1 without */
export function takeHit(force = 1) {
  brain.daze(data.mind, DAZED);
  return wear(CLEAN_HIT * force);
}

/** @param {number} vx metres a second @param {number} vz */
export function shove(vx, vz) {
  if (data.shield > 0) return;
  data.vx += vx / data.mass;
  data.vz += vz / data.mass;
}

/** Your boost threw it. */
export const carryBoost = () => void (data.carries = CARRIES);
/** Whether what it hits now is hit by a boost: yours that threw it, or its own charge. */
export const isBoosted = () => data.carries > 0 || data.mind.doing === 'charge';

/** You and it, if you touch. Both are thrown. @param {Roller} you */
export const meet = you => (data.falling ? null : clash(you, data));

/** It lets you find your marble again. @param {number} seconds */
export const rest = seconds => brain.tire(data.mind, seconds);

/* ---------- Rolling ---------- */

/** @param {{x: number, z: number}} push 0 to 1 long @param {Settings} settings @param {number} dt */
function roll(push, { top, accel, turn }, dt) {
  const isCharging = data.mind.doing === 'charge';
  const most = top * (isCharging ? CHARGE * (has('after') ? 1.12 : 1) : PACE);
  const force = accel * (isCharging ? 2.6 : 1);
  const v = Math.hypot(data.vx, data.vz);
  const way = { x: push.x * force, z: push.z * force };
  if (v > FASTEST) {
    data.vx *= FASTEST / v;
    data.vz *= FASTEST / v;
  }
  const on = data.y <= ground(data.x, data.z).h + data.radius + 0.05 ? 1 : 0.3;
  if (on === 1 && !isCharging && v > 0.5 && (push.x || push.z)) swing(data, way, turn * dt);
  data.vx += (way.x * on - (data.vx * force * on) / most) * dt;
  data.vz += (way.z * on - (data.vz * force * on) / most) * dt;
  data.vy -= GRAVITY * dt;
  data.x += data.vx * dt;
  data.y += data.vy * dt;
  data.z += data.vz * dt;
}

/** Stands on the floor, which may lean. @param {number} dt */
function land(dt) {
  const g = ground(data.x, data.z);
  if (data.y > g.h + data.radius) return;
  data.y = g.h + data.radius;
  data.vy = 0;
  data.vx -= GRAVITY * g.gx * dt;
  data.vz -= GRAVITY * g.gz * dt;
}

/** Back on the platform, away from you. @param {{x: number, z: number}} you */
function comeBack(you) {
  const l = Math.hypot(you.x, you.z);
  const [x, z] = l > 1 ? [-you.x / l, -you.z / l] : [1, 0];
  Object.assign(data, { x: x * BACK.far, z: z * BACK.far, y: BACK.up, vx: 0, vy: 0, vz: 0, falling: 0, safe: 2 });
  brain.tire(data.mind, 1.5);
}

/** @param {number} dt @param {{x: number, z: number}} you */
function fall(dt, you, inLava) {
  data.falling += dt;
  data.vy -= GRAVITY * dt;
  data.x += data.vx * dt;
  data.y += data.vy * dt;
  data.z += data.vz * dt;
  if (data.y > -LAVA_DEPTH) return;
  inLava();
  if (data.hearts > 0) comeBack(you);
}

/**
 * One step.
 * @param {number} dt
 * @param {{you: {x: number, z: number, vx: number, vz: number}, settings: Settings, time: number, isStill: boolean}} now `isStill`: it can't do anything
 * @param {{began: (what: string) => void, hitRim: (hit: NonNullable<ReturnType<typeof strikeRim>>) => void, wentOver: () => void, inLava: () => void}} doing
 */
export function stepRival(dt, { you, settings, time, isStill }, doing) {
  if (!data.isHere) return;
  data.safe = Math.max(0, data.safe - dt);
  data.shield = Math.max(0, data.shield - dt);
  data.flash = Math.max(0, data.flash - dt);
  data.carries = Math.max(0, data.carries - dt);
  if (data.falling) return fall(dt, you, doing.inLava);
  const { push, began } = isStill ? { push: { x: 0, z: 0 }, began: null } : brain.think(data.mind, data, you, dt);
  if (began) doing.began(began);
  roll(push, settings, dt);
  const hit = strikeRim(data, time, { smash: settings.smash, spendBoost: isBoosted });
  if (hit) doing.hitRim(hit);
  if (hit && hit.into > 9) brain.tire(data.mind, 0.9);
  if (isOver(data)) {
    data.falling = dt;
    doing.wentOver();
  } else land(dt);
}

export const forTests = data;
