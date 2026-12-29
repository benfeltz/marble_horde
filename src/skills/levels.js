// Which skills you have. Levels last one run; which ones can turn up at all is bought in the tree and kept in the save.
import { readOnly } from '../util.js';
import { UP } from './table.js';

const levels = Object.fromEntries(Object.keys(UP).map(k => [k, 0]));

/** Your level in each skill, 0 for none: `skill.heavy`. Always up to date. */
export const skill = readOnly(levels);

export function raise(k) {
  levels[k]++;
}

/** A new run starts with none. */
export function resetLevels() {
  for (const k in levels) levels[k] = 0;
}

/* ---------- The tree ---------- */

export const inBranch = b => Object.keys(UP).filter(k => UP[k].b === b);

/** @param {{own: readonly string[]}} save @param {string} k */
export const isOwned = (save, k) => !UP[k].cost || save.own.includes(k);

/** The big one needs another skill of its branch first. @param {{own: readonly string[]}} save @param {string} k */
export function canBuy(save, k) {
  const { b, cap } = UP[k];
  if (isOwned(save, k)) return false;
  return !cap || b === 'cls' || inBranch(b).some(j => UP[j].cost && !UP[j].cap && isOwned(save, j));
}

/** Whether you can unlock it right now. @param {{own: readonly string[], pts: number}} save @param {string} k */
export const canAfford = (save, k) => canBuy(save, k) && save.pts >= UP[k].cost;

/** Whether there is anything to spend points on. @param {{own: readonly string[], pts: number}} save */
export const canSpend = save => Object.keys(UP).some(k => canAfford(save, k));

/** What a level-up may offer: a branch's core first, then its side skills, and the big one once the core is at 2. @param {{own: readonly string[]}} save */
export function offers(save) {
  return Object.keys(UP).filter(k => {
    const { b, cap, max } = UP[k];
    const [core] = inBranch(b);
    if (!isOwned(save, k) || levels[k] >= max) return false;
    return k === core || levels[core] >= (cap && b !== 'cls' ? 2 : 1);
  });
}

/** Up to three of those, at random. @param {{own: readonly string[]}} save */
export function pickThree(save) {
  const left = offers(save);
  const picked = [];
  while (picked.length < 3 && left.length) picked.push(...left.splice((Math.random() * left.length) | 0, 1));
  return picked;
}

export const forTests = levels;
