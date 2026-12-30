// The hookhand: throws a hook on a chain along a marked line and reels you in. You arrive fast enough to smash him.
import { nearPit } from '../../world/level.js';
import { markLine } from './charge.js';
import { orbit, quit, turnTo } from './shared.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Game} Game */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({ from: Infinity, sheet: 'locals', row: 1, s: 1.35, hp: 0.9, sp: 0.75, h: 1.95 });
const HOOK = { warning: 0.9, speed: 22, reach: 13, catches: 0.5 }; // seconds, metres a second, metres, metres
const REEL = { speed: 10, lasts: 0.8, grip: 12, close: 1.4 }; // metres a second, seconds, how fast it takes you over (a second), metres
const LOW = 1.4; // metres over the floor: jump higher and it goes under you

/** @param {Enemy} e @param {Look} look */
export function think(e, look) {
  const { at, d, dir, dt, spotted, speed, game } = look;
  if (e.st === 'throw') return fly(e, dt, game);
  if (e.st === 'reel') return reel(e, look);
  if (e.wind > 0) {
    turnTo(e, Math.atan2(e.ax, e.az), 9 * dt);
    if ((e.wind -= dt) > 0) return 0;
    Object.assign(e, { wind: 0, st: 'throw', out: 0 });
    game.effect('hook');
    return 0;
  }
  e.face = at;
  if (spotted && e.tm <= 0 && d > 3 && d < HOOK.reach) {
    const lead = (HOOK.warning + d / HOOK.speed) * 0.7; // short of where you'd be, or a straight roll could never miss
    markLine(e, look, { warning: HOOK.warning, lead, most: HOOK.reach });
    return 0;
  }
  if (spotted) orbit(dir, d, [6, 10], Math.sign(Math.sin(e.ph)));
  return speed;
}

/** Out along the line, through its own side and until it has you or is at the end. @param {Enemy} e @param {number} dt @param {Game} game */
function fly(e, dt, game) {
  const { marble: M, you } = game;
  e.out += (game.isSlowed() ? 0.5 : 1) * HOOK.speed * dt;
  const [x, z] = [e.x + e.ax * e.out, e.z + e.az * e.out];
  for (const o of game.enemies())
    if (
      o !== e &&
      !o.mode &&
      !o.gone &&
      o.kind === 'grunt' &&
      !o.big &&
      Math.hypot(o.x - x, o.z - z) < HOOK.catches + 0.5 * o.s
    )
      game.trample(e, o);
  const isLow = M.y - you.radius < game.groundY(x, z) + LOW;
  if (isLow && !M.fall && Math.hypot(M.x - x, M.z - z) < HOOK.catches + you.radius) {
    if (game.isImmune()) return letGo(e, game, 'blocked');
    Object.assign(e, { st: 'reel', tm: REEL.lasts });
    game.effect('hooked');
  } else if (e.out >= e.len) quit(e);
  return 0;
}

/** @param {Enemy} e @param {Game} game @param {'blocked'} [effect] */
function letGo(e, game, effect) {
  quit(e);
  if (effect) game.effect(effect);
  return 0;
}

/** Never over a pit: he lets go. @param {Enemy} e @param {Look} look */
function reel(e, { at, dx, dz, d, dt, game }) {
  const { marble: M, you } = game;
  e.face = at;
  if (e.tm <= 0 || M.fall || game.isImmune() || d < REEL.close + you.radius || nearPit(M.x, M.z, you.radius))
    return letGo(e, game);
  const much = Math.min(1, REEL.grip * dt);
  game.pull(((-dx / d) * REEL.speed - M.vx) * much, ((-dz / d) * REEL.speed - M.vz) * much);
  return 0;
}
