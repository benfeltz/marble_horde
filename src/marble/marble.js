// The marble: where it is, how fast it goes and how big it is.
import { ground, inPit, isFloor } from '../world/level.js';

export const START_RADIUS = 0.6; // metres
const GROWS = 0.14; // each level of the Heavy skill

/** Many things push it: its own rolling, webs, pads, enemies. So for now everyone may write to it. @type {import('../../types/run').Marble} */
export const marble = { x: 0, y: 4, z: 0, vx: 0, vy: 0, vz: 0, air: false, fall: 0 };

let radius = START_RADIUS;
export const radiusNow = () => radius;
/** Against how it started. */
export const sizeNow = () => radius / START_RADIUS;
/** @param {number} heavy level of the skill */
export const grow = heavy => void (radius = START_RADIUS * (1 + GROWS * heavy));

/** Metres a second. */
export const speed = () => Math.hypot(marble.vx, marble.vy, marble.vz);

/** Height to draw things at: the rim of a pit counts as solid, and the void is as deep as the marble. @param {number} x @param {number} z */
export function groundY(x, z) {
  const pit = inPit(x, z);
  if (pit && !pit.gap) return pit.y; // over a gap, as high as the track across it
  return isFloor(x, z) ? ground(x, z).h : marble.y - radius;
}
