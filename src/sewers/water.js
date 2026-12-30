// Running water: it carries you along, round its bends too, and gives way when you push against it. Rules only; drawing it is in water-art.js.
import { nearest, placeAt } from '../rails/track.js';
import { clamp } from '../util.js';
import { streams } from '../world/level.js';
import { isLoose } from '../marble/grip.js';
import { overFloor } from '../marble/over-floor.js';

/** Which way it runs there (`tx`, `tz`, length 1) and the middle of the stream. @typedef {import('../rails/track.js').Place} Current */

const FLOW = 0.55; // of your own push
const GIVES_WAY = 0.95; // of that, when you push right against it: water may cost you a moment, never a room
const FASTEST = 1.1; // of top speed: from there on it only keeps you there
const STEERS = 14; // how fast it turns you along with it, a second, when you don't push
const LIGHT = 0.25; // of a full push: from there on the steering is all yours
const ACROSS = 0.3; // of your speed goes along with it, or less: then you are crossing, and keep your line
const TO_MIDDLE = 0.5; // of that is back to its middle, for each metre you are off
const SHALLOW = 0.3; // metres above the ground where it still reaches you
const AGAIN = 0.4; // seconds out of it before you splash again
export const DRIFT = 1.3; // metres a second it moves an enemy

/** The water here, if any; where two streams meet, the one you are nearest the middle of. @param {number} x @param {number} z @returns {Current | null} */
export function waterAt(x, z) {
  let best = null;
  for (const stream of streams()) {
    if (x < stream.x0 || x > stream.x1 || z < stream.z0 || z > stream.z1) continue;
    const { s, off } = nearest(stream, x, z);
    if (off < (best?.off ?? stream.reach)) best = { stream, s, off };
  }
  return best && placeAt(best.stream, best.s);
}

let wetAt = -9;
/** For a new level. */
export const resetWater = () => void (wetAt = -9);

/** Turns the marble's way along with the water, without changing its speed. @param {import('../../types/run').Marble} M @param {Current} water @param {number} much 0 to 1 */
function turnAlong(M, { x, z, tx, tz }, much) {
  const v = Math.hypot(M.vx, M.vz);
  const [wantX, wantZ] = [tx + (x - M.x) * TO_MIDDLE, tz + (z - M.z) * TO_MIDDLE];
  const want = Math.hypot(wantX, wantZ) || 1;
  const [vx, vz] = [M.vx + ((wantX / want) * v - M.vx) * much, M.vz + ((wantZ / want) * v - M.vz) * much];
  const k = v / (Math.hypot(vx, vz) || 1);
  Object.assign(M, { vx: vx * k, vz: vz * k });
}

/** One step of the marble in it. @param {import('../../types/run').Marble} M @param {number} dt @param {import('../marble/roll.js').Rolling} now */
export function stepWater(M, dt, { radius, push, time, groundY, settings, feel }) {
  if (!streams().length || M.y > groundY(M.x, M.z) + radius + SHALLOW) return;
  const water = waterAt(M.x, M.z);
  if (!water) return;
  const mine = overFloor(push.sx, push.sy);
  const against = Math.min(1, Math.max(0, -(mine.x * water.tx + mine.z * water.tz)) * 1.5);
  const along = M.vx * water.tx + M.vz * water.tz;
  const more = Math.min(settings.accel * FLOW * (1 - GIVES_WAY * against) * dt, settings.top * FASTEST - along);
  if (more > 0) {
    M.vx += water.tx * more;
    M.vz += water.tz * more;
  }
  const idle = 1 - Math.min(1, Math.hypot(mine.x, mine.z) / LIGHT);
  const withIt = clamp((along / (Math.hypot(M.vx, M.vz) || 1) - ACROSS) * 2, 0, 1);
  if (idle > 0 && withIt > 0 && !isLoose()) turnAlong(M, water, Math.min(1, STEERS * idle * withIt * dt));
  const at = time();
  const isNew = at - wetAt > AGAIN || at < wetAt;
  wetAt = at;
  if (isNew) feel.intoWater(M, Math.hypot(M.vx, M.vz));
}
