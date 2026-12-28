// How each kind of enemy moves in its pictures. Bosses have their own in ../boss/art.js. Looks only.
import { hop, stride } from '../../sprites.js';
import { SHOOTERS, isSpecial } from './index.js';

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

const reel = (e, time) => Math.sin(time * 9 + e.ph) * 0.13;
const isReeling = e => e.stun > 0 && e.awake;

const isIdle = (e, frozen) => !!e.mode || frozen || !e.awake || e.kind === 'turret' || e.stun > 0;

/** @type {Record<string, (e: Enemy, now: Now) => Pose>} */
const POSE = {
  knight(e, { dt, time }) {
    if (e.mode) return [1, 0, 0];
    return isReeling(e) ? [0, 0, reel(e, time)] : walk(e, dt, 1.5);
  },
  ram(e, { dt, time }) {
    const walking = walk(e, dt, e.st === 'run' ? 2.4 : 1.6, true);
    if (e.mode) return [1, 0, 0];
    if (isReeling(e)) return [0, 0, reel(e, time)];
    return e.wind > 0 ? [2, 0, Math.sin(time * 40) * 0.05] : walking; // shakes before it charges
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
  grunt(e, { dt, frozen }) {
    if (e.mode) return [e.ph > 3 ? 2 : 1, 0, 0];
    const frame = stride(e, dt, 1.5 * e.s);
    if (isIdle(e, frozen) || e.still >= 0.1) return [0, 0, 0];
    const a = (Math.PI / 2) * (e.wk - 0.5);
    return [frame, Math.abs(Math.sin(a)) * 0.1, Math.cos(a) * (e.big ? 0.09 : 0.07)];
  },
  spit(e, { dt, frozen, marble }) {
    if (e.mode) return [2, 0, 0];
    stride(e, dt, 2.1 * e.s);
    const near = Math.hypot(e.x - marble.x, e.z - marble.z) < SHOOTERS.spit.stats.range;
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
  return (POSE[e.kind] ?? POSE.grunt)(e, now);
}

/** For a built-in shape, which can only hop: metres off the floor. @param {Enemy} e @param {{time: number, frozen: boolean}} now */
export const hopOf = (e, { time, frozen }) =>
  isIdle(e, frozen) ? 0 : Math.abs(Math.sin(time * 9 * e.sp + e.ph)) * 0.16;
