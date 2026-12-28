// Speed pads on the track: roll over one and it shoots you down the hill.
import { pads } from '../world/level.js';

const AGAIN = 1; // seconds until a pad works again

/** Seconds until each works again. @type {number[]} */
let waits = [];

/** For a new track. */
export function resetPads() {
  waits = pads().map(() => 0);
}

/** @param {number} dt @param {{marble: {x: number, z: number, vx: number, vz: number, fall?: unknown, air?: boolean}, you: {readonly topSpeed: number}, effect(what: 'pad'): void}} game */
export function stepPads(dt, { marble: M, you, effect }) {
  for (const [i, p] of pads().entries()) {
    waits[i] -= dt;
    if (waits[i] > 0 || M.air || M.fall || !isOver(p, M)) continue;
    waits[i] = AGAIN;
    const way = p.ax ? 'vx' : 'vz';
    M[way] = Math.max(M[way], you.topSpeed * 1.35);
    effect('pad');
  }
}

function isOver({ x, z, ax }, M) {
  const [along, side] = ax ? [M.x - x, M.z - z] : [M.z - z, M.x - x];
  return Math.abs(along) <= 1.6 && Math.abs(side) <= 2;
}
