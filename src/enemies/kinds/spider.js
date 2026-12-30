// The spider: leaps to a mark a little ahead of you, and is tired where it lands.
import { clamp, rnd } from '../../util.js';
import { isUpLedge } from '../../world/level.js';
import * as attacks from '../attacks/attacks.js';
import { aimAhead, orbit, quit } from './shared.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Game} Game */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({ from: 6, row: 2, s: 1.05, hp: 1.1, sp: 0.95, h: 1.6 });
const LEAP = { warning: 1.15, crouch: 0.55, air: 0.6, height: 3.4, reach: 1.6, tired: 1.15 }; // seconds, and metres for height and reach

/** @param {Enemy} e @param {Look} look */
export function think(e, look) {
  const { at, d, dir, spotted, speed, game } = look;
  if (e.st === 'crouch') {
    e.face = Math.atan2(e.x1 - e.x, e.z1 - e.z);
    if (e.tm <= 0) {
      const isShovedOff = isUpLedge(e, e.x1, e.z1, e.y); // down a ledge, away from its mark
      if (isShovedOff) quit(e);
      else spring(e, game);
    }
    return 0;
  }
  if (e.st === 'leap') return leap(e, game);
  e.face = at;
  if (spotted && e.tm <= 0 && d < 14) {
    if (!aimAhead(e, rnd(0.3, 0.9), look)) {
      e.tm = 0.4;
      return speed;
    }
    e.st = 'crouch';
    e.tm = LEAP.crouch;
    e.mk = attacks.mark(e.x1, e.z1, LEAP.reach, LEAP.warning);
    return 0;
  }
  if (spotted) orbit(dir, d, [5, 10], Math.sign(Math.sin(game.time() * 0.8 + e.ph)));
  return speed;
}

/** @param {Enemy} e @param {Game} game */
function spring(e, game) {
  Object.assign(e, { st: 'leap', tm: LEAP.air, x0: e.x, z0: e.z, gone: true });
  game.effect('leap');
}

/** @param {Enemy} e @param {Game} game */
function leap(e, game) {
  const u = clamp(1 - e.tm / LEAP.air, 0, 1);
  e.x = e.x0 + (e.x1 - e.x0) * u;
  e.z = e.z0 + (e.z1 - e.z0) * u;
  e.kx = e.kz = 0;
  e.yo = Math.sin(Math.PI * u) * LEAP.height;
  if (u >= 1) {
    quit(e);
    e.stun = LEAP.tired;
    game.pound(e, LEAP.reach);
  }
  return 0;
}
