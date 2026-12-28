// What enemies throw at you and mark on the ground: spit, bolts, fire, rings and warnings. How each moves and when it hits.
import { exitRoom, inCol, isFloor, roomAt } from '../../world/level.js';
import { readOnly } from '../../util.js';

/** @typedef {import('../../../types/attacks').Attack} Attack */
/** @typedef {import('../../../types/attacks').Point} Point */
/** @typedef {import('../../../types/attacks').ShotTarget} ShotTarget */

const BOLT = { speed: 15, returned: 22, life: 1.7, every: 0.13 }; // metres a second, seconds
const ARC = 4; // metres a lob rises above the straight line
const RING = { speed: 9, reach: 26, every: 0.75, halfWidth: 0.55, gap: 0.72 }; // `gap`: cosine of half the opening

/** @type {Attack[]} */
const attacks = [];
let nextId = 1;

/** @param {Attack} a */
function add(a) {
  a.id = nextId++;
  attacks.push(a);
  return a.id;
}

/* ---------- Starting one ---------- */

/** Warn that something lands here in `time` seconds. Only a picture: whoever lands does the harm. Returns an id for `cancel`. */
export const mark = (x, z, r, time) => add({ k: 'mark', x, z, r, t: 0, T: time });

/** Spit or a shell, from a point in the air to a spot on the floor. */
export const lob = (from, to, { r, time }) =>
  add({ k: 'lob', x0: from.x, y0: from.y, z0: from.z, ...from, tx: to.x, tz: to.z, t: 0, T: time, r });

/** Three bolts in a row along `ax`,`az` (length 1). `by` is who fires. */
export function bolts(by, ax, az) {
  const start = { x: by.x + ax * 0.9, z: by.z + az * 0.9, y: by.y + 0.7 };
  for (let i = 0; i < 3; i++)
    add({ k: 'bolt', ...start, vx: ax * BOLT.speed, vz: az * BOLT.speed, t: -i * BOLT.every, by });
}

/** The floor burns here, after a warning. */
export const fire = (x, z) => add({ k: 'zone', x, z, r: 1.9, t: 0, T: 1.1, life: 3 });

/** The `i`th ring of a slam. Jump it, or go through the opening at angle `gap`. */
export const ring = (x, z, i, gap) => add({ k: 'ring', x, z, t: -i * RING.every, gap, v: RING.speed });
/** Seconds between one ring and the next. */
export const RING_EVERY = RING.every;

/* ---------- Ending them ---------- */

/** Take back one that was announced, by its id. Fine if it's already over. */
export function cancel(id) {
  const a = attacks.find(other => other.id === id);
  if (a) a.dead = true;
}

/** Swat whatever is in the air within `r` metres. */
export function clearNear(x, z, r) {
  for (const a of attacks) if ((a.k === 'lob' || a.k === 'bolt') && Math.hypot(a.x - x, a.z - z) < r) a.dead = true;
}

/** For a new level, or when the boss who sent them is gone. */
export function resetAttacks() {
  attacks.length = 0;
}

/* ---------- Every frame ---------- */

/** Each moves its attack on and says whether it hits you. */
const MOVE = { mark: moveMark, zone: burn, ring: spread, lob: fall, bolt: fly };

/** @param {Attack} a */
function moveMark(a) {
  if (a.t >= a.T) a.dead = true;
  return false;
}

/** @param {Attack} a @param {number} dt @param {ShotTarget} you */
function burn(a, dt, you) {
  if (a.t > a.T + a.life) {
    a.dead = true;
    return false;
  }
  const { x, z } = you.marble;
  return a.t > a.T && Math.hypot(x - a.x, z - a.z) < a.r && you.isLow(a.x, a.z, 0.8) && you.canHurt();
}

/** @param {Attack} a @param {number} dt @param {ShotTarget} you */
function spread(a, dt, you) {
  const reached = a.t * a.v;
  if (reached > RING.reach) {
    a.dead = true;
    return false;
  }
  const { x, z, air } = you.marble;
  const touches = reached > 1.5 && Math.abs(Math.hypot(x - a.x, z - a.z) - reached) < RING.halfWidth;
  if (!touches || air) return false;
  const inGap = Math.cos(Math.atan2(x - a.x, z - a.z) - a.gap) >= RING.gap;
  return !inGap && roomAt(x, z) === exitRoom().id && you.canHurt();
}

/** @param {Attack} a @param {number} dt @param {ShotTarget} you */
function fall(a, dt, you) {
  const u = Math.min(1, a.t / a.T);
  a.x = a.x0 + (a.tx - a.x0) * u;
  a.z = a.z0 + (a.tz - a.z0) * u;
  a.y = a.y0 + (you.groundY(a.tx, a.tz) - a.y0) * u + Math.sin(Math.PI * u) * ARC;
  if (u < 1) return false;
  a.dead = true;
  you.onSplash();
  const near = Math.hypot(you.marble.x - a.tx, you.marble.z - a.tz) < a.r + you.radius * 0.4;
  return near && you.isLow(a.tx, a.tz, 1) && you.canHurt() && !you.isShotproof();
}

/** @param {Attack} a @param {number} dt @param {ShotTarget} you */
function fly(a, dt, you) {
  a.x += a.vx * dt;
  a.z += a.vz * dt;
  if (a.t > BOLT.life || !isFloor(a.x, a.z) || inCol(a.x, a.z, 0.1)) {
    a.dead = true;
    return false;
  }
  a.y += (you.groundY(a.x, a.z) + 0.6 - a.y) * Math.min(1, dt * 20);
  if (a.back) {
    if (you.hitEnemy(readOnly(a))) a.dead = true;
    return false;
  }
  if (!touchesMarble(a, you)) return false;
  if (you.isShielded()) {
    sendBack(a);
    you.onReflect();
    return false;
  }
  a.dead = true;
  return you.canHurt() && !you.isShotproof();
}

/** @param {Attack} a @param {ShotTarget} you */
function touchesMarble(a, you) {
  const { x, y, z, fall: falling } = you.marble;
  const reach = you.radius + 0.28 + (you.isShielded() ? 0.5 : 0);
  return !falling && Math.hypot(x - a.x, z - a.z) < reach && Math.abs(y - a.y) < you.radius + 0.6;
}

/** To whoever fired it, or just the other way if it is gone. @param {Attack} a */
function sendBack(a) {
  const dx = a.by.x - a.x;
  const dz = a.by.z - a.z;
  const l = Math.hypot(dx, dz) || 1;
  a.vx = a.by.mode ? -a.vx : (dx / l) * BOLT.returned;
  a.vz = a.by.mode ? -a.vz : (dz / l) * BOLT.returned;
  a.back = true;
  a.t = 0;
}

/** Returns false when one of them ended the run. @param {number} dt @param {ShotTarget} you */
export function stepAttacks(dt, you) {
  for (const a of attacks) {
    a.t += dt;
    if (a.t < 0 || a.dead) continue;
    if (MOVE[a.k](a, dt, you) && !you.hurt()) return false; // the run is over: leave everything where it is
  }
  for (let i = attacks.length; i--;) if (attacks[i].dead) attacks.splice(i, 1);
  return true;
}

/** What to draw. Each view stays the same object for as long as its attack lasts. */
export const views = () => attacks.map(readOnly);

/** The raw list, for `window.proto` and unit tests only; lint fails if the game uses it. */
export const forTests = attacks;
