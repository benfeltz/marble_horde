// What comes in each wave of the arena behind the gates, and where it lands.
import { livesAt, pickSpecials } from '../enemies/kinds/index.js';
import { rnd } from '../util.js';
import { nearPit } from '../world/level.js';
import { isBossWave } from './prizes.js';

const HALF = 22; // metres from the middle they land in
const CLEAR = 11; // metres from you

/** `kinds`: those that aren't grunts, last first; grunts make up the `count`. @typedef {{kinds: string[], count: number, boss: boolean}} Wave */

/** `depth`: how deep this wave plays, which is one floor more each wave. `home`: the part of the run. @param {{wave: number, floor: number, depth: number, home?: import('../enemies/homes.js').Home | null}} at @returns {Wave} */
export function planWave({ wave, floor, depth, home = null }) {
  /** @type {string[]} */
  const kinds = [];
  const hasToads = !home || livesAt('toad', depth, home); // without parts they come from wave 2, whatever the depth
  const toads = hasToads ? Math.min(5, wave - 1) : 0;
  for (let i = 0; i < toads; i++) kinds.push('toad');
  if (home && livesAt('turret', depth, home)) kinds.push(...Array(Math.min(3, wave - 1)).fill('turret'));
  if (wave > 1 && (home || depth >= 4)) kinds.push(...pickSpecials(depth, home));
  if (wave > 4) kinds.push(...pickSpecials(depth, home));
  // Only now, though a boss needs no pack: the draws above must happen, or every later one would differ.
  if (isBossWave(wave)) return { kinds: [], count: 8, boss: true };
  return { kinds, count: Math.min(100, 14 + floor * 2 + (wave - 1) * 8), boss: false };
}

/** Somewhere away from you and off the pits. Null if there is no room. @param {{x: number, z: number}} marble */
export function landingSpot(marble) {
  for (let t = 0; t < 60; t++) {
    const x = rnd(-HALF, HALF);
    const z = rnd(-HALF, HALF);
    if (Math.hypot(x - marble.x, z - marble.z) >= CLEAR && !nearPit(x, z, 1.2)) return { x, z };
  }
  return null;
}

/** @type {[number, number][]} */
const BOSS_SPOTS = [[-12, 4], [12, -4], [-4, -14], [4, 14]]; // prettier-ignore

/** As far from you as it can land. @param {{x: number, z: number}} marble */
export function bossSpot(marble) {
  const away = ([x, z]) => Math.hypot(x - marble.x, z - marble.z);
  const [x, z] = BOSS_SPOTS.reduce((best, spot) => (away(spot) > away(best) ? spot : best));
  return { x, z };
}
