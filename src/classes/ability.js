// Your ability's charges and cooldown, the guardian's shield, and the echo from the relic. What the abilities do is in cast.js.
import { skill } from '../skills/levels.js';
import { clamp } from '../util.js';
import { CLS } from './table.js';

const ECHO = 0.5; // seconds until it fires again
const FRESH = { charges: 1, cooldown: 0, shield: 0, echo: 0 }; // the last three in seconds
const now = { ...FRESH };

/** For a new run. */
export function resetAbility() {
  Object.assign(now, FRESH);
}

/* ---------- Charges ---------- */

/** One, or two with Double tap. */
export const mostCharges = () => 1 + skill.twin;
export const charges = () => now.charges;
export const isFull = () => now.charges >= mostCharges();
const cooldownOf = cls => CLS[cls].cd * (1 - 0.12 * skill.power);
/** How far the next charge is, 0 to 1. */
export const readiness = cls => (isFull() ? 1 : clamp(1 - now.cooldown / cooldownOf(cls), 0, 1));

/** Uses up a charge. False if there is none. The cooldown starts with the first one you use. */
export function spend(cls) {
  if (now.charges < 1) return false;
  if (now.charges === mostCharges()) now.cooldown = cooldownOf(cls);
  now.charges--;
  return true;
}

/** True when a charge came back. */
export function recharge(dt, cls) {
  if (isFull()) return false;
  now.cooldown -= dt;
  if (now.cooldown > 0) return false;
  now.charges++;
  now.cooldown = isFull() ? 0 : cooldownOf(cls);
  return true;
}

/** The Recharge skill: takes seconds off, if there is anything to wait for. */
export function hurry(seconds) {
  if (!isFull()) now.cooldown -= seconds;
}

export function addCharge() {
  now.charges++;
}

/** Never more than you can hold. */
export function matchSkill() {
  now.charges = Math.min(now.charges, mostCharges());
}

/* ---------- Shield and echo ---------- */

export const isShielded = () => now.shield > 0;
export const shieldLeft = () => now.shield;

/** Adds to what is left of it. */
export function raiseShield(seconds) {
  now.shield += seconds;
}

export function wearShield(dt) {
  now.shield = Math.max(0, now.shield - dt);
}

export function startEcho() {
  now.echo = ECHO;
}

/** True once, when the echo is due. */
export function stepEcho(dt) {
  if (now.echo <= 0) return false;
  now.echo -= dt;
  return now.echo <= 0;
}

export const forTests = now;
