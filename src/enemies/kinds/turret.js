// The turret: never moves. It marks a line, then fires three bolts along it.
import * as attacks from '../attacks/attacks.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Game} Game */

/** `from`: the floor it starts on. `s`: size. `range`: how far it shoots, metres. */
export const stats = Object.freeze({ from: 3, s: 1.35, range: 19 });
const AIM = 0.85; // seconds a turret's line shows

/** Against a grunt's 1 on the first floors. */
export const healthAt = depth => 2 + 0.4 * (depth - 3);

/** @param {Enemy} e @param {{dx: number, dz: number, d: number}} way @param {number} dt @param {Game} game */
export function shoot(e, { dx, dz, d }, dt, game) {
  if (e.wind > 0) {
    e.wind -= dt;
    if (e.wind > 0) return;
    attacks.bolts(e, e.ax, e.az);
    e.shot = game.time();
    e.atk = Math.max(1.6, 2.8 - 0.1 * game.depth());
    game.effect('bolts');
    return;
  }
  if ((e.atk -= dt) > 0) return;
  e.wind = AIM;
  e.ax = dx / d;
  e.az = dz / d;
}
