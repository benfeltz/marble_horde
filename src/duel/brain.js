// How the rival thinks: it circles you, marks a line, charges along it, and is tired for a moment. It keeps off the edge, except in a charge:
// step aside in front of a gap and it goes over.
import { RADIUS, isGap } from './rim.js';

/** @typedef {import('../../types/duel').Mind} Mind */
/** @typedef {{x: number, z: number, vx: number, vz: number}} Mover */

const NEAR = 7; // metres it likes to keep while circling
const AIMS = 0.7; // seconds of warning
const LOCKS = 0.35; // the last of them, when its line no longer follows you
const CHARGES = 0.85;
const TIRED = 0.8;
const LEADS = 0.25; // seconds ahead of you it aims
const EDGE = 3.5; // metres from the rim where it starts to care

/** @returns {Mind} */
export const newMind = () => ({ doing: 'stalk', left: 1.6, side: 1, ax: 0, az: 1 });

/** Rest for a while, whatever it was doing. @param {Mind} mind @param {number} seconds */
export function tire(mind, seconds) {
  mind.doing = 'tired';
  mind.left = seconds;
}

/** Hit hard: it can't even save itself from a gap. @param {Mind} mind @param {number} seconds */
export function daze(mind, seconds) {
  mind.doing = 'dazed';
  mind.left = seconds;
}

/** @param {Mind} mind @param {Mover} me @param {Mover} you */
function aimAt(mind, me, you) {
  const dx = you.x + you.vx * LEADS - me.x;
  const dz = you.z + you.vz * LEADS - me.z;
  const l = Math.hypot(dx, dz) || 1;
  mind.ax = dx / l;
  mind.az = dz / l;
}

/** What comes after what it was doing. @param {Mind} mind @param {Mover} me @param {Mover} you */
function goOn(mind, me, you) {
  if (mind.doing === 'stalk') {
    aimAt(mind, me, you);
    Object.assign(mind, { doing: 'aim', left: AIMS });
  } else if (mind.doing === 'aim') Object.assign(mind, { doing: 'charge', left: CHARGES });
  else if (mind.doing === 'charge') tire(mind, TIRED);
  else Object.assign(mind, { doing: 'stalk', left: 0.7 + Math.random() * 1.2, side: Math.random() < 0.5 ? 1 : -1 });
}

/** Stands still to take aim. @param {Mover} me */
function brake({ vx, vz }) {
  const l = Math.max(2, Math.hypot(vx, vz));
  return { x: -vx / l, z: -vz / l };
}

/** Round you, at a distance. @param {Mind} mind @param {Mover} me @param {Mover} you */
function circle({ side }, me, you) {
  const dx = you.x - me.x;
  const dz = you.z - me.z;
  const d = Math.hypot(dx, dz) || 1;
  const closer = Math.max(-1, Math.min(1, (d - NEAR) / 3));
  const x = (dx / d) * closer - (dz / d) * side * 0.8;
  const z = (dz / d) * closer + (dx / d) * side * 0.8;
  const l = Math.max(1, Math.hypot(x, z));
  return { x: x / l, z: z / l };
}

/** Back to the middle when it would leave through a gap, or nears one. @param {Mover} me @param {{x: number, z: number}} push */
function mindEdge(me, push) {
  const x = me.x + me.vx * 0.5;
  const z = me.z + me.vz * 0.5;
  const out = Math.hypot(x, z);
  if (out < RADIUS - EDGE || !(isGap(x, z) || isGap(me.x, me.z))) return push;
  return { x: -x / out, z: -z / out };
}

/**
 * One step. Which way it pushes, 0 to 1 long, and `began`: what it has just started to do, if anything.
 * @param {Mind} mind @param {Mover} me @param {Mover} you @param {number} dt
 * @returns {{push: {x: number, z: number}, began: Mind['doing'] | null}}
 */
export function think(mind, me, you, dt) {
  mind.left -= dt;
  const began = mind.left <= 0;
  if (began) goOn(mind, me, you);
  const started = began ? mind.doing : null;
  if (mind.doing === 'charge') return { push: { x: mind.ax, z: mind.az }, began: started };
  const still = { x: 0, z: 0 };
  if (mind.doing === 'dazed') return { push: still, began: started };
  if (mind.doing === 'aim') {
    if (mind.left > LOCKS) aimAt(mind, me, you);
    return { push: brake(me), began: started };
  }
  return { push: mindEdge(me, mind.doing === 'stalk' ? circle(mind, me, you) : still), began: started };
}
