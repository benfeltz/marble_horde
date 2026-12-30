// Putting the marble somewhere, and clearing away what an old level left behind.
import * as shots from '../classes/shots.js';
import * as attacks from '../enemies/attacks/attacks.js';
import * as bombs from '../enemies/attacks/bombs.js';
import * as graves from '../enemies/kinds/graves.js';
import * as slime from '../enemies/kinds/slime.js';
import * as tethers from '../enemies/kinds/tethers.js';
import { resetPaths } from '../enemies/paths.js';
import { marble } from '../marble/marble.js';
import { clearPickups } from '../pickups/all.js';
import { stopEffects } from '../pickups/powerups.js';
import { clearTimers, endCombo, makeSafe, run } from '../run/run.js';
import * as fires from '../skills/fires.js';
import * as minis from '../skills/minis.js';
import { ground, hasRooms } from '../world/level.js';
import { resetDrop } from './drop.js';
import { hotStone, outfit, view } from './stage.js';

/** Drop it in where this level starts, or where you last stood firmly. */
export function putDown() {
  resetDrop();
  outfit.moved();
  const [x, z] = hasRooms() ? [run.startX, run.startZ] : [0, 0];
  const y = (hasRooms() ? ground(x, z).h : 0) + 6;
  Object.assign(marble, { x, y, z, vx: 0, vy: 0, vz: 0, fall: 0, air: true });
  minis.moveTo(x, z);
  hotStone.clear();
  makeSafe('placed');
}

/** The camera is there at once, looking at the floor it falls to. */
export const lookAtStart = () => view.jumpTo(marble.x, marble.y - 6, marble.z);

/** Whatever enemies threw, laid or left on the floor. */
export function clearAttacks() {
  attacks.resetAttacks();
  bombs.resetBombs();
  slime.resetSlime();
  graves.resetGraves();
  tethers.resetTethers();
}

/** Everything that belongs to the level you leave, and what was still going on. */
export function sweep() {
  fires.resetFires();
  shots.resetShots();
  clearPickups();
  stopEffects();
  clearAttacks();
  clearTimers();
  endCombo();
  resetPaths();
}
