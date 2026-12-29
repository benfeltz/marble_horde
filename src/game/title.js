// The crowd to look at behind the title, with the marble in the middle.
import * as roster from '../enemies/roster.js';
import { BIG, GRUNTS } from '../enemies/tints.js';
import { marble, radiusNow } from '../marble/marble.js';
import { ground } from '../world/level.js';

const COUNT = 46;

/** Only what drawing needs. They stand in a spiral, like the seeds of a sunflower, looking in. @param {number} i @returns {any} */
function figure(i) {
  const turn = i * 2.4;
  const out = 2.6 + Math.sqrt(i) * 1.15;
  const x = Math.cos(turn) * out;
  const z = Math.sin(turn) * out;
  const big = i % 9 === 8;
  return {
    kind: 'grunt', x, z, rm: -1, awake: true, y: ground(x, z).h, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, s: big ? 1.7 : 1, big,
    mode: 0, t: 1, gen: 0, sp: 0, ph: i, face: Math.atan2(-x, -z), spin: 0, c: big ? BIG : GRUNTS[i % 3],
  }; // prettier-ignore
}

export function setTitle() {
  for (let i = 0; i < COUNT; i++) roster.add(figure(i));
  marble.y = 2.6 + radiusNow();
}
