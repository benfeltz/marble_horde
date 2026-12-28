// Toads lob at a marked circle, turrets mark a line and then fire three bolts.
import { rnd } from '../util.js';
import { hasRooms, isFloor, roomAt } from '../world/level.js';
import * as attacks from './attacks.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../types/enemies').Game} Game */

const RANGE = { spit: 15, turret: 19 };
const AIR = 1.15; // seconds a lob is in the air, which is your warning
const AIM = 0.85; // seconds a turret's line shows

export const isShooter = e => e.kind in RANGE;

/** @param {Enemy} e @param {{dx: number, dz: number, d: number}} way to the marble @param {number} dt @param {Game} game */
export function shoot(e, way, dt, game) {
  const { marble } = game;
  const near = !hasRooms() || roomAt(e.x, e.z) === roomAt(marble.x, marble.z);
  if (marble.fall || !near || way.d > RANGE[e.kind]) {
    e.wind = 0;
    return;
  }
  if (e.kind === 'spit') lobAtMarble(e, dt, game);
  else aimAndFire(e, way, dt, game);
}

/** Somewhere ahead of you, so rolling straight on isn't always safe. @param {Enemy} e @param {number} dt @param {Game} game */
function lobAtMarble(e, dt, game) {
  const { marble } = game;
  if ((e.atk -= dt) > 0) return;
  e.atk = Math.max(1.7, 3 - 0.12 * game.depth()) * rnd(0.85, 1.2);
  const lead = rnd(0.15, 0.65);
  const x = marble.x + marble.vx * AIR * lead;
  const z = marble.z + marble.vz * AIR * lead;
  attacks.lob({ x: e.x, y: e.y + 1.1, z: e.z }, isFloor(x, z) ? { x, z } : marble, { r: 1.6, time: AIR });
  game.effect('spit');
}

/** @param {Enemy} e @param {{dx: number, dz: number, d: number}} way @param {number} dt @param {Game} game */
function aimAndFire(e, { dx, dz, d }, dt, game) {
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
