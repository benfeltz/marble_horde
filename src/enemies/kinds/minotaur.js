// The minotaur: marks a line and charges along it. Step aside, or bait it through its own kind and into a wall.
import { inCol, isFloor, isGap } from '../../world/level.js';
import { orbit, quit, turnTo } from './shared.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({ from: 5, row: 1, s: 1.35, hp: 1.5, sp: 0.8, h: 1.9 });
const CHARGE = { warning: 0.85, run: 1.25, speed: 17, slowed: 8 }; // seconds, metres a second
export const LINE = 21; // metres it charges at most

/** @param {Enemy} e @param {Look} look */
export function think(e, look) {
  const { at, d, dir, dt, spotted, speed, game } = look;
  if (e.st === 'run') return charge(e, look);
  if (e.wind > 0) {
    turnTo(e, Math.atan2(e.ax, e.az), 9 * dt);
    if ((e.wind -= dt) <= 0) Object.assign(e, { wind: 0, st: 'run', tm: CHARGE.run });
    return 0;
  }
  e.face = at;
  if (spotted && e.tm <= 0 && d < 15 && d > 3) {
    markCharge(e, look);
    game.effect('charge');
    return 0;
  }
  if (spotted) orbit(dir, d, [5, 9], Math.sign(Math.sin(e.ph)));
  return speed;
}

/** Straight on, through its own kind if you bait it. @param {Enemy} e @param {Look} look */
function charge(e, { dir, game }) {
  [dir[0], dir[1]] = [e.ax, e.az];
  e.face = Math.atan2(e.ax, e.az);
  if (e.tm <= 0) {
    quit(e);
    e.stun = 0.7;
    return 0;
  }
  for (const o of game.enemies()) {
    if (o === e || o.mode || o.gone || o.kind !== 'grunt' || o.big) continue;
    if (Math.hypot(o.x - e.x, o.z - e.z) < 0.5 * (e.s + o.s)) game.trample(e, o);
  }
  return game.isSlowed() ? CHARGE.slowed : CHARGE.speed;
}

/** Aim a little ahead of you, and find how far the line goes. @param {Enemy} e @param {Look} look */
function markCharge(e, { dx, dz, game: { marble } }) {
  const [x, z] = [dx + marble.vx * 0.35, dz + marble.vz * 0.35];
  const l = Math.hypot(x, z) || 1;
  Object.assign(e, { wind: CHARGE.warning, ax: x / l, az: z / l, len: 1 });
  const isOpen = () =>
    !isGap(e.x + e.ax * (e.len + 0.5), e.z + e.az * (e.len + 0.5)) &&
    isFloor(e.x + e.ax * (e.len + 0.5), e.z + e.az * (e.len + 0.5)) &&
    !inCol(e.x + e.ax * e.len, e.z + e.az * e.len, 0.4);
  while (e.len < LINE && isOpen()) e.len += 0.5;
}
