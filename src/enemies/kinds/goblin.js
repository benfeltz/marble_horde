// The tether goblins: two with a chain between them (tethers.js). They get in front of you and pull it tight.
import * as tethers from './tethers.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({ from: Infinity, sheet: 'locals', row: 3, s: 1.05, hp: 0.7, sp: 1.3, h: 1.95 });
const [AHEAD, ASIDE, THERE] = [5.5, 3, 0.5]; // metres in front of you, either side of the middle, and near enough

/** One on its own just comes at you. @param {Enemy} e @param {Look} look */
export function think(e, look) {
  const { at, dir, spotted, speed, game } = look;
  const tether = tethers.of(e) ?? tethers.join(e, game.enemies());
  e.face = at;
  if (!tether || !spotted) return speed;
  const mate = tether.a === e ? tether.b : tether.a;
  if (tether.st !== 'slack') {
    e.face = Math.atan2(mate.x - e.x, mate.z - e.z);
    return 0;
  }
  const [x, z] = placeBeside(e, mate, look);
  const l = Math.hypot(x, z);
  if (l < THERE) return 0;
  [dir[0], dir[1]] = [x / l, z / l];
  return speed;
}

/** The way to its end of the chain, across your path on their side of you. @param {Enemy} e @param {Enemy} mate @param {Look} look */
function placeBeside(e, mate, { game: { marble: M } }) {
  const [x, z] = [(e.x + mate.x) / 2 - M.x, (e.z + mate.z) / 2 - M.z];
  const l = Math.hypot(x, z) || 1;
  const [ux, uz] = [x / l, z / l];
  const side = (mate.x - e.x) * uz - (mate.z - e.z) * ux > 0 ? ASIDE : -ASIDE;
  return [M.x + ux * AHEAD - uz * side - e.x, M.z + uz * AHEAD + ux * side - e.z];
}
