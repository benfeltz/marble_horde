// The knight: a shield that stops anything from the front. Get round it, it turns slowly.
import { turnTo } from './shared.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({ from: 4, row: 0, s: 1.3, hp: 1.5, sp: 0.72, h: 1.9 });

/** Slow to turn, and careful when you are beside it. @param {Enemy} e @param {Look} look */
export function think(e, { at, dt, spotted, speed }) {
  turnTo(e, at, 1.7 * dt);
  return speed * (spotted && Math.cos(at - e.face) < 0.3 ? 0.35 : 1);
}

/**
 * A knight's shield stops anything from the front, except fire and blasts (`gen` 9). A third block or a very hard hit breaks it.
 * @param {Enemy} e @param {{dmg: number, vx: number, vz: number, gen: number}} blow @param {number} time
 * @returns {'' | 'blocked' | 'broken'}
 */
export function block(e, { dmg, vx, vz, gen }, time) {
  const l = Math.hypot(vx, vz);
  if (gen >= 9 || !e.awake || e.stun > 0 || dmg >= 3 || l < 0.1) return '';
  if ((vx * Math.sin(e.face) + vz * Math.cos(e.face)) / l > -0.45) return ''; // not from the front
  e.guardT = time + 0.5;
  e.kx += vx * 0.4;
  e.kz += vz * 0.4;
  if (--e.guard > 0) return 'blocked';
  e.guard = 3;
  e.stun = 1.6;
  return 'broken';
}
