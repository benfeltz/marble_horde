// Where enemies fell, and the ones a caller is raising from there.
import { readOnly } from '../../util.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Grave} Grave */
/** @typedef {import('../../../types/enemies').Rise} Rise */

const MOST = 40;
const FRESH = 12; // seconds a grave can be used
const REACH = 16; // metres from the caller
const AT_ONCE = 3;
export const SPELL = 1.3; // seconds from the call until they stand

/** Oldest first. @type {Grave[]} */
const graves = [];
/** @type {Rise[]} */
const rises = [];

/** @param {Enemy} e */
export function bury({ x, z, rm, big }) {
  graves.push({ x, z, rm, big, t: 0 });
  if (graves.length > MOST) graves.shift();
}

/** The caller starts on the newest graves near it in its room. Returns whether there were any. @param {Enemy} caller */
export function call(caller) {
  const near = graves
    .filter(g => g.rm === caller.rm && Math.hypot(g.x - caller.x, g.z - caller.z) < REACH)
    .slice(-AT_ONCE);
  for (const g of near) {
    graves.splice(graves.indexOf(g), 1);
    rises.push({ ...g, t: 0, T: SPELL, by: caller });
  }
  return near.length > 0;
}

/** The caller was hit: its spell breaks. @param {Enemy} caller */
export function breakSpell(caller) {
  for (const r of rises) if (r.by === caller) r.dead = true;
}

export function ageGraves(dt) {
  for (const g of graves) g.t += dt;
  while (graves.length && graves[0].t > FRESH) graves.shift();
}

/** Returns the ones that stand up now. */
export function stepRises(dt) {
  const up = [];
  for (const r of rises) {
    if (r.dead) continue;
    r.t += dt;
    if (r.t < r.T) continue;
    r.dead = true;
    up.push(readOnly(r));
  }
  for (let i = rises.length; i--;) if (rises[i].dead) rises.splice(i, 1);
  return up;
}

/** Those being raised, to draw. */
export const views = () => rises.map(readOnly);

/** Spells end with the fight, and so do the graves. */
export function resetGraves() {
  graves.length = rises.length = 0;
}

/** For leaving a floor and coming back: take what `keepGraves` gave you and hand it to `restoreGraves`. Spells are not kept. */
export const keepGraves = () => [...graves];
export function restoreGraves(kept) {
  resetGraves();
  graves.push(...kept);
}

/** The raw lists, for `window.proto` and unit tests only; lint fails if the game uses them. */
export const forTests = { graves, rises };
