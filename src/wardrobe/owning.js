// What you own of the things to wear, what is really on, and what you win by playing. Rules only.
import { ITEMS } from './packs.js';

/** What it reads of your save. @typedef {{readonly have: readonly string[], readonly wear: Readonly<Record<string, string>>, readonly cls: string}} Owner */

export const NONE = 'none'; // chosen on purpose, not the same as no choice

/** @param {Pick<Owner, 'have'>} save @param {string} id */
export const owns = (save, id) => !!ITEMS[id] && (!!ITEMS[id].free || save.have.includes(id));

/** What is really on in a slot: an id, or null for nothing. With no choice made you wear the hat of your class, and it changes with the class. @param {Owner} save @param {string} slot */
export function worn(save, slot) {
  const w = save.wear[slot];
  if (w && w !== NONE && owns(save, w) && ITEMS[w].slot === slot) return w;
  return slot === 'hat' && w !== NONE ? save.cls : null;
}

/** The items a feat (`FEATS` in packs.js) earns that you don't have yet. @param {Pick<Owner, 'have'>} save @param {string} feat */
export const earnedBy = (save, feat) => Object.keys(ITEMS).filter(id => ITEMS[id].earn === feat && !owns(save, id));
