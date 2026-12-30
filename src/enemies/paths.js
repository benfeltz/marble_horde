// How enemies in other rooms find you: steps to the marble from every floor cell, worked out a few times a second.
import { cellIndex, corner, isFloor, isFloorCell, isGap, size } from '../world/level.js';

const EVERY = 0.3; // seconds
const UNKNOWN = -1;
const CLIMB = 2; // metres from cell to cell: more is a ledge, and they only go down those

let steps = new Int16Array(0); // per cell, UNKNOWN where the marble can't be reached
let queue = new Int32Array(0);
let wait = 0;

/** Work the paths out again at the next step: the level changed. */
export function resetPaths() {
  wait = 0;
}

/** Call every frame with the marble's place. */
export function stepPaths(dt, x, z) {
  wait -= dt;
  if (wait > 0 || !isFloor(x, z) || isGap(x, z)) return;
  wait = EVERY;
  spreadFrom(cellIndex(x, z));
}

/** Only the marble can cross a gap. @param {number} k @param {number} N */
const isGapCell = (k, N) => isGap((k % N) - N / 2 + 0.5, Math.floor(k / N) - N / 2 + 0.5);

/** @param {number} k @param {number} N */
const heightOf = (k, N) => corner(k % N, Math.floor(k / N));

function spreadFrom(start) {
  const N = size();
  if (steps.length !== N * N) {
    steps = new Int16Array(N * N);
    queue = new Int32Array(N * N);
  }
  steps.fill(UNKNOWN);
  steps[start] = 0;
  queue[0] = start;
  let end = 1;
  for (let at = 0; at < end; at++) {
    const k = queue[at];
    for (const n of [k + 1, k - 1, k + N, k - N]) {
      if (n < 0 || n >= N * N || !isFloorCell(n) || steps[n] !== UNKNOWN || isGapCell(n, N)) continue;
      if (heightOf(k, N) - heightOf(n, N) > CLIMB) continue;
      steps[n] = steps[k] + 1;
      queue[end++] = n;
    }
  }
}

/** False on the far side of a gap: they wait there. */
export function canReach(x, z) {
  const N = size();
  return steps.length !== N * N || steps[cellIndex(x, z)] !== UNKNOWN;
}

/**
 * Point `dir` along the shortest way to the marble. Leaves it alone when there is no way, or you are there.
 * @param {number[]} dir x and z, length 1
 */
export function pointToMarble(x, z, dir) {
  const N = size();
  const i = Math.floor(x + N / 2);
  const j = Math.floor(z + N / 2);
  const k = j * N + i;
  if (steps.length !== N * N || !(steps[k] > 0)) return;
  let best = steps[k];
  let [bx, bz] = [0, 0];
  for (let a = -1; a < 2; a++)
    for (let b = -1; b < 2; b++) {
      const n = k + b * N + a;
      if (!isFloorCell(n) || !isFloorCell(k + a) || !isFloorCell(k + b * N)) continue; // never across a corner of the void
      if (steps[n] < 0 || steps[n] >= best) continue;
      best = steps[n];
      [bx, bz] = [a, b];
    }
  if (!bx && !bz) return;
  const dx = i - N / 2 + 0.5 + bx - x; // to the middle of the next cell
  const dz = j - N / 2 + 0.5 + bz - z;
  const l = Math.hypot(dx, dz) || 1;
  dir[0] = dx / l;
  dir[1] = dz / l;
}
