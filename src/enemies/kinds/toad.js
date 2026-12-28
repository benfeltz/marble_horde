// The toad (`spit`): keeps its distance and lobs at a marked circle.
import { rnd } from '../../util.js';
import { isFloor } from '../../world/level.js';
import * as attacks from '../attacks/attacks.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Game} Game */

/** `from`: the floor it starts on. `s`: size. `range`: how far it shoots, metres. */
export const stats = Object.freeze({ from: 2, s: 1.2, range: 15 });
const AIR = 1.15; // seconds a lob is in the air, which is your warning

/** Somewhere ahead of you, so rolling straight on isn't always safe. @param {Enemy} e @param {object} _way @param {number} dt @param {Game} game */
export function shoot(e, _way, dt, game) {
  const { marble } = game;
  if ((e.atk -= dt) > 0) return;
  e.atk = Math.max(1.7, 3 - 0.12 * game.depth()) * rnd(0.85, 1.2);
  const lead = rnd(0.15, 0.65);
  const x = marble.x + marble.vx * AIR * lead;
  const z = marble.z + marble.vz * AIR * lead;
  attacks.lob({ x: e.x, y: e.y + 1.1, z: e.z }, isFloor(x, z) ? { x, z } : marble, { r: 1.6, time: AIR });
  game.effect('spit');
}

/** A toad backs off when you are close, then circles. @param {Enemy} e @param {number} d metres to you @param {number[]} dir where it will walk; this turns it */
export function keepAway(e, d, dir) {
  const ahead = d < 6.5 ? -1 : d < 11 ? 0 : 1;
  const aside = d < 11 ? 0.5 * Math.sign(Math.sin(e.ph)) : 0;
  const [a, b] = dir;
  dir[0] = a * ahead - b * aside;
  dir[1] = b * ahead + a * aside;
}
