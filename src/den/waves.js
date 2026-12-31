// What comes in each wave of the arena behind the gates, and where it lands.
import { companyOf, takesSpeed } from '../enemies/company.js';
import { pickSpecials } from '../enemies/kinds/index.js';
import { rnd } from '../util.js';
import { nearPit } from '../world/level.js';
import { isBossWave } from './prizes.js';

const HALF = 22; // metres from the middle they land in
const CLEAR = 11; // metres from you

/** `kinds`: those that aren't grunts, last first; grunts make up the `count`. @typedef {{kinds: string[], count: number, boss: boolean}} Wave */

/** @typedef {{wave: number, floor: number, depth: number, home?: import('../enemies/homes.js').Home | null}} At `depth`: how deep this wave plays, which is one floor more each wave. `home`: the part of the run */

/** Those who live in this part of the run, but for those who need water under them: they land anywhere. From wave 5 twice as many, but not of those that take your speed. @param {At} at @returns {string[]} */
function localsFor({ wave, depth, home }) {
  if (wave < 2) return [];
  const times = kind => (wave > 4 && !takesSpeed(kind) ? 2 : 1);
  return companyOf({ home, floor: depth, isDry: true }).flatMap(({ kind, count }) =>
    Array(count * times(kind)).fill(kind),
  );
}

/** Without parts: toads from wave 2, and the specials of that depth. @param {At} at @returns {string[]} */
function strangersFor({ wave, depth }) {
  const kinds = Array(Math.min(5, wave - 1)).fill('toad');
  if (wave > 1 && depth >= 4) kinds.push(...pickSpecials(depth));
  if (wave > 4) kinds.push(...pickSpecials(depth));
  return kinds;
}

/** @param {At} at @returns {Wave} */
export function planWave(at) {
  const { wave, floor, home = null } = at;
  const kinds = home ? localsFor(at) : strangersFor(at);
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
