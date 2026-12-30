// What waits on the downhill track: scarecrows, standing like bowling pins, and coins along the fast way.
import { all } from '../enemies/roster.js';
import { enemyJoined, exitRoom, isFloor, nearPit, rooms, stretches } from '../world/level.js';
import { along } from '../world/slope.js';

/** @typedef {import('../../types/world').Stretch} Stretch */
/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** Metres along the stretch, metres to the side, and is it a big one? @typedef {[number, number, boolean?]} Spot */

/** A triangle of `rows`, point first. A large one has a big scarecrow in the middle of the back. @returns {Spot[]} */
function pins(t, rows) {
  /** @type {Spot[]} */
  const spots = [];
  for (let a = 0; a < rows; a++)
    for (let b = 0; b <= a; b++)
      spots.push([t + a * 1.5, (b - a / 2) * 1.7, rows > 3 && a === rows - 1 && b === a >> 1]);
  return spots;
}

/** By kind of stretch. @type {Record<string, (g: Stretch) => Spot[]>} */
const STAND = {
  ramp: () => [...pins(6, 4), ...pins(16, 3)],
  stairs: () => {
    /** @type {Spot[]} */
    const spots = [];
    for (let q = 1; q < 6; q++) for (let l = -3; l <= 3; l += 2) spots.push([q * 4 + 1.4, l + (q % 2 ? 0.7 : -0.4)]);
    return spots;
  },
  slalom: g => {
    /** @type {Spot[]} */
    const spots = [];
    for (let q = 0; q < 4; q++) {
      const w = (q % 2 ? 1.7 : -1.7) * g.s;
      spots.push([3 + q * 6.5, w], [4.6 + q * 6.5, w - 0.8], [4.6 + q * 6.5, w + 0.8]);
    }
    return spots;
  },
  jump: () => [[3, -1.8], [3, 1.8], ...pins(20, 2)], // prettier-ignore
};
/** In the corner after a stretch. @returns {Spot[]} */
const corner = g => [[g.L + 4, -1], [g.L + 6, 1], [g.L + 6, -1.5]]; // prettier-ignore

/** They can't hurt you, and even a slow hit knocks one over. @param {(x: number, z: number, big: boolean, room: number) => Enemy} add */
export function standScarecrows(add) {
  for (const { id } of rooms()) {
    const g = stretches()[id];
    const spots = STAND[g.kind](g);
    if (id !== exitRoom().id) spots.push(...corner(g));
    for (const [t, l, big = false] of spots) {
      const [x, z] = along(g, t, l);
      if (nearPit(x, z, 0.7) || !isFloor(x, z)) continue;
      dress(add(x, z, big, id), g);
      enemyJoined(id);
    }
  }
}

/** @param {Enemy} e @param {Stretch} g */
function dress(e, g) {
  e.hp = e.mhp = e.big ? 2 : 1;
  e.dummy = true;
  e.body = 'imp';
  e.look = e.big ? 3 : all().length % 3;
  e.face = g.ax ? -Math.PI / 2 : Math.PI;
  e.sp *= 0.45;
}

/** Where coins lie: down the middle, and round the columns of a slalom. @returns {number[][]} */
export function coinSpots() {
  const spots = [];
  for (const g of stretches())
    for (let t = 2; t < g.L - 1; t += 2.1) {
      const l = g.kind === 'slalom' ? Math.sin(((t - 3) / 6.5) * Math.PI + Math.PI / 2) * -1.7 * g.s : 0;
      const [x, z] = along(g, t, l);
      if (isFloor(x, z) && !nearPit(x, z, 0.8)) spots.push([x, z]);
    }
  return spots;
}
