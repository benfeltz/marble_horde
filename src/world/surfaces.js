// Vines, webs, mud and ice: where they are and how they behave. Drawing them is in src/scenery/terrain-art.js.
// Times are the run's clock in seconds, speeds are metres a second.
import { ices, inCol, muds, strips } from './level.js';

/** @typedef {import('../../types/world').Strip} Strip */
/** @typedef {import('../../types/world').Column} Column */
/** @typedef {import('../../types/world').Patch} Patch */

/* ---------- What is where ---------- */

/** The unbanked stretch of edge at `t` along the line `at`, if any. `dir` is the way you are going, when that matters. */
export const stripAt = (a, at, t, dir = 0) =>
  strips().find(s => s.a === a && (!dir || s.in === -dir) && Math.abs(s.at - at) < 0.6 && t >= s.from && t <= s.to);

const patchAt = (list, x, z) => list.find(w => Math.abs(x - w.x) < w.r && Math.hypot(x - w.x, z - w.z) < w.r * 0.92);
export const mudAt = (x, z) => patchAt(muds(), x, z);
export const iceAt = (x, z) => patchAt(ices(), x, z);

/**
 * The vines or web a body of radius `r` touches: which way is out, and what it met. Null for bare stone.
 * @returns {{nx: number, nz: number, o: Strip | Column} | null}
 */
export function vineAt(x, z, r) {
  const c = inCol(x, z, r);
  if (c?.vine) {
    const d = Math.hypot(x - c.x, z - c.z) || 0.01;
    return { nx: (x - c.x) / d, nz: (z - c.z) / d, o: c };
  }
  for (const s of strips()) {
    if (!s.vine && !s.web) continue;
    const [across, t] = s.a === 'x' ? [x, z] : [z, x];
    const d = (across - s.at) * s.in;
    if (d < r && d > -2 && t >= s.from && t <= s.to)
      return { nx: s.a === 'x' ? s.in : 0, nz: s.a === 'z' ? s.in : 0, o: s };
  }
  return null;
}

/* ---------- What just happened to them ---------- */

const NEVER = -9;
/** @type {WeakMap<object, {hit: number, spot: number, threw: number, splash: number, wet: number}>} */
const marks = new WeakMap();
function markOf(o) {
  if (!marks.has(o)) marks.set(o, { hit: NEVER, spot: 0, threw: NEVER, splash: 0, wet: NEVER });
  return marks.get(o);
}

/** Something hit it, `spot` metres along its wall. It wobbles from there. */
export function strike(o, time, spot = markOf(o).spot) {
  Object.assign(markOf(o), { hit: time, spot });
}
/** Stop it wobbling. */
export const hush = (o, spot = undefined) => strike(o, NEVER, spot);
export const spotOf = o => markOf(o).spot;
/** How far it swings now, about -1 to 1. */
export function swing(o, time) {
  const t = time - markOf(o).hit;
  return t < 0.6 ? Math.sin(t * 34) * Math.exp(-t * 7) : 0;
}

/* ---------- Vines throw you back ---------- */

const SPRING = 1.15;
const KICK = 8;
let thrower = null;
let streak = 0;

export const springSpeed = v => Math.max(KICK, v * SPRING);

/**
 * You hit these vines at speed `v`. True if they throw you, and then it counts as a throw.
 * Slowly nudging vines that have only just thrown you does nothing special, so you can always slide past one that is in your way.
 * A column also gives up after three throws in a row, unless other vines had a turn in between: rallies go on, dead ends don't.
 */
export function tryThrow(o, v, time) {
  const mark = markOf(o);
  const ago = time - mark.threw;
  const fresh = ago > 2.5 || ago < 0;
  if (thrower !== o || fresh) streak = 0;
  if (v < 1.5) return false;
  if (!fresh && (v < 7 || (o.r && streak > 2))) return false;
  thrower = o;
  streak++;
  mark.threw = time;
  return true;
}
/** For a new level, or one drawn again: nothing wobbles, and no vines have thrown you yet. */
export function resetSurfaces() {
  thrower = null;
  for (const s of strips()) hush(s);
}

/* ---------- Mud ---------- */

/** You are in this mud. True on the way in. */
export function wade(mud, time) {
  const mark = markOf(mud);
  const entered = time - mark.wet > 0.3 || time < mark.wet;
  mark.wet = time;
  return entered;
}
/** Time for another splash? */
export function splashes(mud, time) {
  const mark = markOf(mud);
  if (time <= mark.splash) return false;
  mark.splash = time + 0.09;
  return true;
}
