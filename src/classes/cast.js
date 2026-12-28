// What each class's ability does, and where it aims.
import { clearNear } from '../enemies/attacks/attacks.js';
import { all } from '../enemies/roster.js';
import { skill } from '../skills/levels.js';
import * as ability from './ability.js';
import { lobBall, shootArrow, stepShots } from './shots.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../types/enemies').Game} Game */
/** Which way, length 1, and the enemy it is meant for. @typedef {{x: number, z: number, e: Enemy | null}} Aim */

const REACH = 17; // metres
const SPREAD = 0.2; // radians between arrows

/** Where you are tilting, else where you are rolling, else up the screen. @param {Game} game */
function wayOf({ marble: M, push }) {
  let { x, z } = push();
  if (Math.hypot(x, z) < 0.12) {
    x = M.vx;
    z = M.vz;
  }
  let l = Math.hypot(x, z);
  if (l < 0.05) {
    x = -1;
    z = -1;
    l = Math.SQRT2;
  }
  return { x: x / l, z: z / l };
}

/** Leans toward an enemy that is roughly that way: near ones first, and those straight ahead. @param {Game} game @returns {Aim} */
export function aim(game) {
  const { marble: M } = game;
  const { x, z } = wayOf(game);
  let best = null;
  let least = 1e9;
  for (const e of all()) {
    if (e.mode || e.gone) continue;
    const dx = e.x - M.x;
    const dz = e.z - M.z;
    const d = Math.hypot(dx, dz) || 0.01;
    const straight = (dx * x + dz * z) / d;
    if (d >= REACH || straight <= 0.7) continue;
    const cost = d * (1.6 - straight);
    if (cost >= least) continue;
    least = cost;
    best = e;
  }
  if (!best) return { x, z, e: null };
  const l = Math.hypot(best.x - M.x, best.z - M.z) || 1;
  return { x: (best.x - M.x) / l, z: (best.z - M.z) / l, e: best };
}

/** By class. @type {Record<string, (game: Game) => void>} */
const CAST = {
  archer(game) {
    const { x, z } = aim(game);
    const count = 1 + skill.power;
    for (let i = 0; i < count; i++) shootArrow(game.marble, Math.atan2(z, x) + (i - (count - 1) / 2) * SPREAD);
    game.effect('arrow');
  },
  mage(game) {
    const { marble: M } = game;
    const { x, z, e } = aim(game);
    const to = e ? { x: e.x, z: e.z } : { x: M.x + x * 8, z: M.z + z * 8 };
    lobBall(M, { ...to, y: game.groundY(to.x, to.z) + 0.4 }, e);
    game.effect('fireball');
  },
  bruiser(game) {
    const { x, y, z } = game.marble;
    const p = skill.power;
    game.burst({ x, y, z }, { radius: 6.5 + 0.8 * p, kill: 3.4 + 0.6 * p, damage: 2.2 + 0.8 * p, colour: '#e8590c' });
    clearNear(x, z, 7 + p);
    game.effect('knockback');
  },
  guardian(game) {
    ability.raiseShield(2.6);
    ability.raiseShield(0.6 * skill.power); // apart, so the sum rounds as it always has
    game.effect('shieldUp');
  },
};

/** False if you have no charge. `echoes`: the relic fires it again. @param {string} cls @param {boolean} echoes @param {Game} game */
export function useAbility(cls, echoes, game) {
  if (!ability.spend(cls)) return false;
  if (echoes) ability.startEcho();
  CAST[cls](game);
  return true;
}

/** @param {number} dt @param {string} cls @param {Game} game */
export function stepClass(dt, cls, game) {
  if (ability.stepEcho(dt) && !game.marble.fall) CAST[cls](game);
  ability.wearShield(dt);
  if (ability.recharge(dt, cls)) game.effect('recharged');
  stepShots(dt, game);
}
