// How much the picture shakes. It settles by itself.

const SETTLES = 2.2; // a second
let much = 0;

/** Adds to it, but never beyond `most`. @param {number} by @param {number} most */
export const shake = (by, most) => void (much = Math.min(most, much + by));
/** @param {number} to */
export const shakeTo = to => void (much = to);
/** Never less than it already is. @param {number} to */
export const shakeAtLeast = to => void (much = Math.max(much, to));
/** @param {number} dt */
export const stepShake = dt => void (much = Math.max(0, much - dt * SETTLES));
export const howShaken = () => much;
