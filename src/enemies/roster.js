// The enemies on this level. This file alone adds, removes and swaps them; what happens to each one is up to the others.

/** @typedef {import('../../types/enemies').Enemy} Enemy */

export const MOST = 320; // the sheets and meshes that draw them have this many places

/** @type {Enemy[]} */
let list = [];

/**
 * Everyone, thrown ones too, in the order they came. Don't keep it from one step to the next: every step ends with a new list.
 * The real array, since the crowd goes through it for every pair, every frame. `just types` stops anyone changing it.
 * @returns {readonly Enemy[]}
 */
export const all = () => list;

/** @param {Enemy} e */
export function add(e) {
  list.push(e);
  return e;
}

/** Those who have finished falling. */
export function removeDead() {
  list = list.filter(e => !e.dead);
}

export function clear() {
  list = [];
}

/** To come back to this level later: hand it to `restore`. */
export const keep = () => list;
/** @param {Enemy[]} kept */
export function restore(kept) {
  list = kept;
}

export const forTests = {
  get list() {
    return list;
  },
};
