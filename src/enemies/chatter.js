// The teeth of skulls that are after you: you hear a swarm before it reaches you.
import { sfx } from '../sound/play.js';

const NEAR = 16; // metres
const ALL = 8; // so many skulls are as loud as it gets

/** 0 to 1: how many are awake near you, and how near. @param {readonly import('../../types/enemies').Enemy[]} enemies @param {{x: number, z: number}} marble */
export function loudnessOf(enemies, marble) {
  let heard = 0;
  for (const e of enemies) {
    if (e.body !== 'skull' || e.mode || !e.awake || e.stun > 0) continue;
    heard += Math.max(0, 1 - Math.hypot(e.x - marble.x, e.z - marble.z) / NEAR);
  }
  return Math.min(1, heard / ALL);
}

/** Call it every step: the mixer lets one bout finish before the next. @param {readonly import('../../types/enemies').Enemy[]} enemies @param {{x: number, z: number}} marble */
export function hearSkulls(enemies, marble) {
  const loud = loudnessOf(enemies, marble);
  if (loud > 0.03) sfx('chatter', 0.12 + 0.4 * loud, 0.92 + 0.16 * loud);
}
