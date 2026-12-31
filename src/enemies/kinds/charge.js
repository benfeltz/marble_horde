// Marking a line on the floor and charging along it: the minotaur and the wheelback. Whoever is in the way is bowled over, their own side too.
import { inCol, isFloor, isGap } from '../../world/level.js';
import { isRunOver, orbit, quit, turnTo } from './shared.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('./shared.js').Look} Look */
/** `warning`, `run`: seconds. `speed`, and when time is slowed `slowed`: metres a second. `sound`: the effect of its warning. @typedef {Readonly<{sound: import('../../../types/enemies').Effect, warning: number, run: number, speed: number, slowed: number}>} Charge */

const FURTHEST = 21; // metres a line is long at most
const TIRED = 0.7; // seconds it stands still after a charge

/** For `think`: circles you, marks a line, charges. @param {Enemy} e @param {Look} look @param {Charge} how */
export function chargeAt(e, look, how) {
  const { at, d, dir, dt, spotted, speed, game } = look;
  if (e.st === 'run') return run(e, look, how);
  if (e.wind > 0) {
    turnTo(e, Math.atan2(e.ax, e.az), 9 * dt);
    if ((e.wind -= dt) <= 0) Object.assign(e, { wind: 0, st: 'run', tm: how.run });
    return 0;
  }
  e.face = at;
  if (spotted && e.tm <= 0 && d < 15 && d > 3) {
    markLine(e, look, { warning: how.warning, lead: 0.35, most: FURTHEST });
    game.effect(how.sound);
    return 0;
  }
  if (spotted) orbit(dir, d, [5, 9], Math.sign(Math.sin(e.ph)));
  return speed;
}

/** Straight on, through its own kind if you bait it. @param {Enemy} e @param {Look} look @param {Charge} how */
function run(e, { dir, game }, { speed, slowed }) {
  [dir[0], dir[1]] = [e.ax, e.az];
  e.face = Math.atan2(e.ax, e.az);
  if (e.tm <= 0) {
    quit(e);
    e.stun = TIRED;
    return 0;
  }
  const at = { x: e.x, z: e.z, wide: 0.5 * e.s };
  for (const o of game.enemies()) if (isRunOver(e, o, at)) game.trample(e, o);
  return game.isSlowed() ? slowed : speed;
}

/** Aim where you'll be in `lead` seconds, and find how far the line goes, `most` metres or up to a wall. `isBarred`: what else ends it. @param {Enemy} e @param {Look} look @param {{warning: number, lead: number, most: number, isBarred?: (x: number, z: number) => boolean}} line */
export function markLine(e, { dx, dz, game: { marble } }, { warning, lead, most, isBarred = () => false }) {
  const [x, z] = [dx + marble.vx * lead, dz + marble.vz * lead];
  const l = Math.hypot(x, z) || 1;
  Object.assign(e, { wind: warning, ax: x / l, az: z / l, len: 1 });
  const isOpen = () =>
    !isBarred(e.x + e.ax * e.len, e.z + e.az * e.len) &&
    !isGap(e.x + e.ax * (e.len + 0.5), e.z + e.az * (e.len + 0.5)) &&
    isFloor(e.x + e.ax * (e.len + 0.5), e.z + e.az * (e.len + 0.5)) &&
    !inCol(e.x + e.ax * e.len, e.z + e.az * e.len, 0.4);
  while (e.len < most && isOpen()) e.len += 0.5;
}
