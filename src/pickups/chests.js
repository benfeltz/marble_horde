// Treasure chests: a small one in a side room, shut until the room is clear, and a boss's golden one.
import { readOnly, rnd } from '../util.js';
import { ground, nearBowl, nearPit, nearWater } from '../world/level.js';

/** @typedef {import('../../types/pickups').Chest} Chest */
/** @typedef {import('../../types/world').Room} Room */

/** @type {Chest[]} */
const chests = [];

const PICKY = 150; // tries that keep off water and bowls: a boss's chest must land somewhere, it opens the way out

/** Clear of pits. A golden one lands near the middle, but not on you. @param {Room} room @param {boolean} gold @param {{x: number, z: number}} marble */
export function addChest(room, gold, marble) {
  const hx = gold ? 9 : room.hx - 4;
  const hz = gold ? 9 : room.hz - 4;
  for (let t = 0; t < 200; t++) {
    const x = room.cx + rnd(-hx, hx);
    const z = room.cz + rnd(-hz, hz);
    if (t < PICKY && (nearBowl(x, z, 1.6) || nearWater(x, z, 1.2))) continue;
    if (nearPit(x, z, gold ? 4 : 1.8) || (gold && Math.hypot(x - marble.x, z - marble.z) < 4)) continue;
    chests.push({ m: room, gold, x, z, y: ground(x, z).h, shut: !gold, open: 0 });
    return;
  }
}

/** The room is clear. @param {number} room */
export function unlock(room) {
  for (const c of chests) if (c.m.id === room) c.shut = false;
}

/** One at a time: a golden one stops the game for its cards. @param {number} dt @param {import('../../types/enemies').Game} game @param {(chest: Readonly<Chest>) => void} opened */
export function stepChests(dt, { marble: M, you }, opened) {
  for (const c of chests) {
    if (c.open) {
      c.open += dt;
      continue;
    }
    if (c.shut || M.fall || Math.hypot(c.x - M.x, c.z - M.z) >= you.radius + 1.3 || M.y - you.radius >= c.y + 1.8)
      continue;
    c.open = 0.01;
    opened(readOnly(c));
    if (c.gold) return;
  }
}

/** To look at, not to change. */
export const views = () => chests.map(readOnly);

export const keepChests = () => [...chests];
/** @param {Chest[]} kept */
export function restoreChests(kept) {
  chests.push(...kept);
}
export function clearChests() {
  chests.length = 0;
}

export const forTests = chests;
