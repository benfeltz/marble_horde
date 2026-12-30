// The slime's move: it melts into a wave that carries you along, where nothing can hurt it, and rises again with a slam.
import * as attacks from '../attacks/attacks.js';
import { begin, step } from './footing.js';

/** @typedef {import('../../../types/enemies').Boss} Boss */
/** @typedef {import('./boss.js').Look} Look */

const WAVE = { speed: 11, time: 1.5, steer: 1.7, reach: 3.2 }; // metres a second, seconds, how hard it bends towards you, metres
const PUSH = { force: 34, most: 15 }; // metres a second, each second, up to this speed
const RISE = { time: 0.8, reach: 2.8 };
const DAZED = 2.4; // seconds, longer than others: it was out of reach until now

/** @param {Boss} e @param {Look} look */
export const melt = (e, { pace }) => begin(e, 'melt', 0.7 * pace);

/** @param {Boss} e @param {Look} look */
export function whileMelting(e, { dx, dz, d, game }) {
  e.face = Math.atan2(dx, dz);
  if (e.tm > 0) return;
  [e.ux, e.uz] = [dx / d, dz / d];
  begin(e, 'flow', WAVE.time);
  game.effect('whirl');
}

/** @param {Boss} e @param {Look} look */
export function whileFlowing(e, { dx, dz, d, dt, pace, game }) {
  e.ux += (dx / d) * (WAVE.steer * dt);
  e.uz += (dz / d) * (WAVE.steer * dt);
  const l = Math.hypot(e.ux, e.uz) || 1;
  e.ux /= l;
  e.uz /= l;
  step(e, e.m, { vx: e.ux * WAVE.speed, vz: e.uz * WAVE.speed, dt });
  e.face = Math.atan2(e.ux, e.uz);
  const { vx, vz, air } = game.marble;
  const isCarried = d < WAVE.reach && !air && vx * e.ux + vz * e.uz < PUSH.most;
  if (isCarried) game.pull(e.ux * PUSH.force * dt, e.uz * PUSH.force * dt);
  if (e.tm > 0) return;
  begin(e, 'rise', RISE.time * pace);
  attacks.mark(e.x, e.z, RISE.reach, e.tm);
}

/** @param {Boss} e @param {Look} look */
export function whileRising(e, { game }) {
  if (e.tm > 0) return;
  game.slam(e.x, e.z, RISE.reach);
  begin(e, 'dizzy', DAZED);
}
