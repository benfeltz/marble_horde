// Bombs lying on the floor: how long each has left, and whether it catches you.
import { readOnly } from '../../util.js';

/** @typedef {import('../../../types/attacks').Bomb} Bomb */

/** @type {Bomb[]} */
const bombs = [];

/** An enemy that carried a bomb was smashed: it takes its neighbours along. */
export const dropBomb = ({ x, y, z }) => bombs.push({ x, y, z, t: 0, T: 0.85, r: 3 });

/** A boss leaves mines behind. `own`: they don't hurt its own side. */
export const dropMine = (x, y, z) => bombs.push({ x, y, z, t: 0, T: 1.5, r: 2.3, own: true });

export function resetBombs() {
  bombs.length = 0;
}

/** One going off can drop more, and those start counting in the same step. @param {number} dt @param {import('../../../types/attacks').BombTarget} you */
export function stepBombs(dt, you) {
  for (const b of bombs) {
    b.t += dt;
    if (b.t < b.T) continue;
    b.dead = true;
    you.onExplode(readOnly(b));
    const { x, z } = you.marble;
    if (Math.hypot(x - b.x, z - b.z) < b.r + you.radius * 0.4 && you.canHurt() && !you.hurt()) return;
  }
  for (let i = bombs.length; i--;) if (bombs[i].dead) bombs.splice(i, 1);
}

/** What to draw. */
export const views = () => bombs.map(readOnly);

/** The raw list, for `window.proto` and unit tests only; lint fails if the game uses it. */
export const forTests = bombs;
