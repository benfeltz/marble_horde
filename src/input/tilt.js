// How far the phone leans, measured from how you held it when you started. Knows nothing of the game.
// We don't trust screen.orientation to say which way the screen faces: the iPhone Duo's inner display is mounted a quarter turn from the chassis.
// The resting pose tells us, since its lowest edge is the bottom.
import { clamp } from '../util.js';

/** Which way is down, in the phone's own axes, length 1. @typedef {[number, number, number]} Down */
/** Degrees: to the right, and away from you. @typedef {{side: number, away: number}} Lean */

const DEG = 180 / Math.PI;
const QUARTER = Math.PI / 2;

/** The pose you started in: how far down points to the side, how far the phone leans back, and what makes up for gravity shifting less to the side the more upright it is. */
let rest = null;
/** Radians the screen is turned on the phone. */
let turn = null;
let last = '';

/** @param {Down} down @param {number} by radians @returns {Down} */
const turned = ([x, y, z], by) => [x * Math.cos(by) - y * Math.sin(by), x * Math.sin(by) + y * Math.cos(by), z];
const leanOf = ([, y, z]) => Math.atan2(-y, -z);
const screenAngle = () => screen.orientation?.angle;

/** @param {Down} down */
function setRest(down) {
  if (Math.hypot(down[0], down[1]) > 0.2)
    turn = Math.round((-QUARTER - Math.atan2(down[1], down[0])) / QUARTER) * QUARTER;
  else if (turn === null) turn = (screenAngle() ?? window.orientation ?? 0) / DEG; // lying flat: no lowest edge to go by
  const seen = turned(down, turn);
  const lean = leanOf(seen);
  rest = { side: seen[0], lean, gain: 1 / Math.max(0.5, Math.abs(Math.cos(lean))) };
}

/** What the sensor says, in degrees. The first time, and after `recenter`, that is the pose to measure from. @param {{beta: number, gamma: number}} said @returns {Lean} */
export function leanFrom({ beta, gamma }) {
  const [b, g] = [beta / DEG, gamma / DEG];
  /** @type {Down} */
  const down = [Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)];
  if (!rest) setRest(down);
  const seen = turned(down, turn);
  const away = leanOf(seen) - rest.lean;
  const lean = {
    side: (Math.asin(clamp(seen[0], -1, 1)) - Math.asin(clamp(rest.side, -1, 1))) * DEG * rest.gain,
    away: -Math.atan2(Math.sin(away), Math.cos(away)) * DEG,
  };
  const turnedBy = ((Math.round(turn * DEG) % 360) + 360) % 360;
  last = `Sensor: side ${lean.side.toFixed(0)}°, forward ${lean.away.toFixed(0)}°, lean ${(rest.lean * DEG).toFixed(0)}°, turn ${turnedBy}°, screen ${screenAngle() ?? '?'}°, raw ${beta.toFixed(0)}/${gamma.toFixed(0)}`;
  return lean;
}

/** Take the next pose as the one to measure from. */
export function recenter() {
  rest = null;
}

/** The last reading in words, for the Tune panel. */
export const report = () => last;

/** How hard that pushes, 0 to 1 each way. `dead`: degrees that do nothing. `full`: degrees for everything. @param {Lean} lean @param {{dead: number, full: number}} settings */
export function pushOf({ side, away }, { dead, full }) {
  const far = Math.hypot(side, away);
  const power = clamp((far - dead) / Math.max(1, full - dead), 0, 1);
  return far ? { x: (side / far) * power, y: (away / far) * power } : { x: 0, y: 0 };
}
