// How each kind of enemy moves in its pictures. Bosses have their own in ../boss/art.js. Looks only.
import { hop, stride } from '../../sprites.js';
import { SHOOTERS, isFixed, isSpecial } from './index.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** `dt`: since the last picture. @typedef {{time: number, dt: number, frozen: boolean, marble: {x: number, z: number}}} Now */
/** What to show: which walking frame (0 to 2), how far off the floor, and how far it leans in radians. @typedef {[number, number, number]} Pose */

/** Up as the legs pass, rocking from foot to foot. `length`: of a step, against its size. @returns {Pose} */
function walk(e, dt, length, fast = false) {
  const frame = stride(e, dt, length * e.s);
  const a = (Math.PI / 2) * ((e.wk ?? 0) - 0.5);
  if (e.still >= 0.1) return [0, 0, 0];
  const lift = Math.abs(Math.sin(a)) * (fast ? 0.22 : 0.1);
  return [fast ? 1 + (Math.floor(e.wk) & 1) : frame, lift, Math.cos(a) * 0.06];
}

/** Squash, stretch, land: slimes have no feet. @returns {Pose} */
function wobble(e, dt, frozen) {
  stride(e, dt, 1.9 * e.s);
  if (isIdle(e, frozen) || e.still >= 0.1) return [0, 0, 0];
  const [frame, up] = hop(e.wk);
  return [frame, up * 0.6, 0];
}

/** Hops along on its jaw, teeth going all the time. @returns {Pose} */
function chatter(e, time, dt, frozen) {
  stride(e, dt, 1.8 * e.s);
  if (isIdle(e, frozen)) return [0, 0, 0];
  const jaw = Math.floor(time * 14 + e.ph * 3) & 1;
  return e.still >= 0.1 ? [jaw, 0, 0] : [jaw, Math.abs(Math.sin((e.wk ?? 0) * (Math.PI / 2))) * 0.4, 0];
}

const reel = (e, time) => Math.sin(time * 9 + e.ph) * 0.13;
const isReeling = e => e.stun > 0 && e.awake;

const isIdle = (e, frozen) => !!e.mode || frozen || !e.awake || e.stays || isFixed(e) || e.stun > 0;

/** @type {Record<string, (e: Enemy, now: Now) => Pose>} */
const POSE = {
  knight(e, { dt, time }) {
    if (e.mode) return [1, 0, 0];
    return isReeling(e) ? [0, 0, reel(e, time)] : walk(e, dt, 1.5);
  },
  minotaur(e, { dt, time }) {
    const isCharging = e.st === 'run';
    const [, lift, sway] = walk(e, dt, isCharging ? 2.4 : 1.6, true);
    const isStriding = isCharging || (e.still < 0.1 && Math.floor(e.wk) & 1);
    if (e.mode) return [1, 0, 0];
    if (isReeling(e)) return [0, 0, reel(e, time)];
    return e.wind > 0 ? [2, 0, Math.sin(time * 40) * 0.05] : [isStriding ? 1 : 0, lift, sway]; // shakes before it charges
  },
  spider(e, { dt }) {
    const [, lift] = walk(e, dt, 0.8);
    if (e.mode || e.st === 'leap') return [2, 0, 0];
    return e.st === 'crouch' || isReeling(e) ? [1, 0, 0] : [0, lift * 0.8, 0];
  },
  mole(e, { time }) {
    const isFresh = e.st === 'up' && e.tm > 1.9;
    return e.mode || isFresh ? [1, 0, 0] : [2, 0, reel(e, time) * 0.5];
  },
  snake(e, { dt }) {
    stride(e, dt, 1.8 * e.s);
    if (e.mode) return [2, 0, 0];
    return [e.still < 0.1 ? 1 + (Math.floor(e.wk / 2) & 1) : 0, 0, 0];
  },
  caller(e, { dt, time }) {
    stride(e, dt, 2);
    const casting = e.st === 'cast' || e.mode;
    return [casting ? 2 : e.still < 0.1 ? 1 : 0, 0.12 + Math.sin(time * 3 + e.ph) * 0.08, 0]; // floats
  },
  gong(e, { dt, time }) {
    if (e.mode) return [1, 0, 0];
    return isReeling(e) ? [0, 0, reel(e, time)] : walk(e, dt, 1.5);
  },
  hookhand(e, { dt, time }) {
    if (e.mode || e.st === 'throw' || e.st === 'reel') return [2, 0, 0]; // his hand is empty
    if (isReeling(e)) return [0, 0, reel(e, time)];
    const [frame, lift, sway] = walk(e, dt, 1.5);
    return e.wind > 0 ? [0, 0, Math.sin(time * 40) * 0.05] : [frame ? 1 : 0, lift, sway];
  },
  wheelback(e, { dt, time }) {
    const [frame, lift, sway] = walk(e, dt, 1.4);
    if (e.mode || e.st === 'run') return [2, 0, 0]; // a ball
    if (isReeling(e)) return [0, 0, reel(e, time)];
    return e.wind > 0 ? [2, Math.abs(Math.sin(time * 20)) * 0.08, 0] : [frame ? 1 : 0, lift, sway];
  },
  goblin(e, { dt, time }) {
    if (e.mode) return [1, 0, 0];
    return isReeling(e) ? [0, 0, reel(e, time)] : walk(e, dt, 1.4);
  },
  leech(e, { dt, time }) {
    stride(e, dt, 1.5 * e.s);
    return [e.mode ? 0 : Math.floor(time * 2.5 + e.ph) % 3, 0, 0];
  },
  plugfish(e, { time }) {
    if (e.mode) return [0, 0, 0];
    if (e.st === 'plug') return [1, 0, Math.sin(time * 40) * 0.05];
    const bob = 0.06 + Math.sin(time * 3 + e.ph) * 0.05;
    return e.st === 'whirl' ? [2, 0, Math.sin(time * 25) * 0.1] : [0, bob, isReeling(e) ? reel(e, time) : 0];
  },
  grunt(e, { time, dt, frozen }) {
    if (e.mode) return [e.ph > 3 || e.body === 'skull' ? 2 : 1, 0, 0];
    if (e.body === 'slime') return wobble(e, dt, frozen);
    if (e.body === 'skull') return chatter(e, time, dt, frozen);
    const frame = stride(e, dt, 1.5 * e.s);
    if (isIdle(e, frozen) || e.still >= 0.1) return [0, 0, 0];
    const a = (Math.PI / 2) * (e.wk - 0.5);
    return [frame, Math.abs(Math.sin(a)) * 0.1, Math.cos(a) * (e.big ? 0.09 : 0.07)];
  },
  toad(e, { dt, frozen, marble }) {
    if (e.mode) return [2, 0, 0];
    stride(e, dt, 2.1 * e.s);
    const near = Math.hypot(e.x - marble.x, e.z - marble.z) < SHOOTERS.toad.stats.range;
    if (e.awake && e.atk < 0.4 && !frozen && near) return [1, 0, 0]; // cheeks fill before it spits
    if (isIdle(e, frozen) || e.still >= 0.1) return [0, 0, 0];
    const [frame, up] = hop(e.wk);
    return [frame, up, 0];
  },
  turret(e, { time }) {
    if (e.mode) return [0, 0, 0];
    return [e.wind > 0 ? 1 : time - (e.shot ?? -9) < 0.45 ? 2 : 0, 0, 0];
  },
};

/** For a picture. @param {Enemy} e @param {Now} now @returns {Pose} */
export function poseOf(e, now) {
  if (isSpecial(e) && !e.mode) stride(e, now.dt, 1.5 * e.s); // so its own step length below never counts; kept, because changing it changes how they walk
  return POSE[e.kind](e, now);
}

/** Radians one that rolls has turned on the screen: to the right it goes clockwise. @param {Enemy} e */
export const rolledBy = e => -Math.sign(Math.sin(e.face) - Math.cos(e.face)) * (e.wk ?? 0) * 0.6;

/** For a built-in shape, which can only hop: metres off the floor. @param {Enemy} e @param {{time: number, frozen: boolean}} now */
export const hopOf = (e, { time, frozen }) =>
  isIdle(e, frozen) ? 0 : Math.abs(Math.sin(time * 9 * e.sp + e.ph)) * 0.16;
