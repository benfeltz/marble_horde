// Riding the rails: roll onto them at speed and they carry you along, faster than you could roll, round bends and over holes.
// Lean across them, brake or flick to get off, and a knock from the side or from below throws you off too. Only by a bridge do they hold you.
// Where a piece of track is gone they throw you into the room.
import { forget } from '../marble/after-bounce.js';
import { overFloor } from '../marble/over-floor.js';
import { isInBend } from './bend.js';
import { breakAt, thrownFrom } from './breaks.js';
import { nearest, onTrack, placeAt } from './track.js';
import { ground, isGap, isSlope, roomAt, tracks } from '../world/level.js';

/** @typedef {import('../../types/run').Marble} Marble */
/** @typedef {import('../../types/world').Track} Track */
/** @typedef {import('../marble/roll.js').Rolling} Rolling */

/** What it takes to catch you. `speed`: metres a second, `along`: how much of it must go the rail's way, `reach`: how far off, metres, if not the track's own. */
const CATCHES = { speed: 4, along: 0.6 };
const BRIDGE_CATCHES = { speed: 0.5, along: 0, reach: 3.4 }; // from wall to wall: a miss costs a heart
const HELD_FROM = 3; // metres before a gap
const RISE = 0.12; // metres you sit above the ground on them
const FAST = 1.2; // of top speed: where they take you
const PULL = 16; // metres a second, every second
const EASE = 5; // the same, when you came on faster
const BRAKE = 30;
const LEAN = 0.6; // of full push, across the rails
const HOP_AFTER = 0.22; // seconds of leaning
const KNOCK = 3; // metres a second, sideways or up
const SLOWEST = 2.5; // metres a second: below this you roll off
const REST = 0.45; // seconds before rails catch you again
const REST_THROWN = 1.5; // the same after a break: first you land, among whoever is there
const NO_CATCH = 1.5; // metres round a break

/** `way`: 1 or -1 along the track. `v`: metres a second. `leaning`: seconds. @type {{track: Track, s: number, way: number, v: number, leaning: number} | null} */
let ride = null;
let rest = 0;

export const isRiding = () => ride !== null;

/** For a new level, or when you are put somewhere else. */
export function resetRide() {
  ride = null;
  rest = 0;
}

function letGo() {
  ride = null;
  rest = REST;
}

/** Something threw you off: they leave you alone until you have landed. */
export function thrownOff() {
  ride = null;
  rest = REST_THROWN;
}

/** Over a gap, or about to be, going that way. @param {Track} track @param {number} s @param {number} way */
function isByGap(track, s, way) {
  for (let d = 0; d <= HELD_FROM; d++) {
    const { x, z } = placeAt(track, s + d * way);
    if (isGap(x, z)) return true;
  }
  return false;
}

/** By a bridge the rails don't let go, whatever hits you. */
export const isHeld = () => ride !== null && isByGap(ride.track, ride.s, ride.way);

/** Nothing to ride on there: its end, or a break. @param {Track} track */
const endsAt = (track, s, along) =>
  !!breakAt(track, s, NO_CATCH) || (!track.isLoop && (along > 0 ? s > track.length - 1 : s < 1));

/** Where on this track it would catch you now, if it does. @param {Track} track @param {Marble} M */
function catchOn(track, M) {
  const { s, off } = nearest(track, M.x, M.z);
  if (off > BRIDGE_CATCHES.reach) return null;
  const { tx, tz } = placeAt(track, s);
  const along = M.vx * tx + M.vz * tz;
  const way = Math.sign(along) || 1;
  const isBridge = (isSlope() || roomAt(M.x, M.z) < 0) && isByGap(track, s, way);
  const { speed, along: share, reach = track.reach } = isBridge ? BRIDGE_CATCHES : CATCHES;
  const v = Math.hypot(M.vx, M.vz);
  if ((rest > 0 && !isBridge) || off > reach || v < speed || Math.abs(along) < v * share || endsAt(track, s, along))
    return null;
  return { track, s, way, v, leaning: 0, tx, tz };
}

/** @param {Marble} M @param {Rolling} now */
function climbOn(M, { radius, groundY, feel }) {
  if (M.y > groundY(M.x, M.z) + radius + 0.5 || Math.hypot(M.vx, M.vz) < BRIDGE_CATCHES.speed) return;
  for (const track of tracks()) {
    const caught = catchOn(track, M);
    if (!caught) continue;
    const { tx, tz, ...start } = caught;
    ride = start;
    M.vx = tx * ride.way * ride.v; // all your speed goes along the rails, or the rest would count as a knock
    M.vz = tz * ride.way * ride.v;
    M.vy = 0;
    forget(); // a bounce from before you got on is over
    feel.ontoRail(M);
    return;
  }
}

/** Your push along the rails and across them, 1 for full. @param {Rolling} now */
function pushOver({ push: { sx, sy } }, { tx, tz }, way) {
  const { x, z } = overFloor(sx, sy);
  return { along: (x * tx + z * tz) * way, x, z, across: Math.abs(-x * tz + z * tx) };
}

/** Whatever hits you there only changes how fast you go, or which way. @param {Marble} M */
function holdOn(M, { tx, tz }) {
  const along = M.vx * tx + M.vz * tz;
  ride.way = Math.sign(along) || ride.way;
  ride.v = Math.max(SLOWEST, Math.abs(along));
}

/** Was it hit, thrown or boosted away since the last step? Then the rails have lost it. @param {Marble} M */
function isKnockedOff(M, { x, z, tx, tz }) {
  const along = (M.vx * tx + M.vz * tz) * ride.way;
  const aside = Math.abs(-M.vx * tz + M.vz * tx);
  ride.v = along; // a boost along the rails, or what a smash cost you
  return aside > KNOCK || M.vy > KNOCK || along < SLOWEST || Math.hypot(M.x - x, M.z - z) > ride.track.reach + 0.6;
}

/** Off sideways, keeping your speed. @param {Marble} M */
function hopOff(M, { tx, tz }, push, feel) {
  const x = tx * ride.way + push.x;
  const z = tz * ride.way + push.z;
  const l = Math.hypot(x, z) || 1;
  M.vx = (x / l) * ride.v;
  M.vz = (z / l) * ride.v;
  M.vy = 2.5;
  M.air = true;
  letGo();
  feel.offRail(M);
}

/** Into the room, as fast as you came. @param {Marble} M @param {import('../../types/world').Break} gone */
function throwOff(M, gone, feel) {
  const { tx, tz } = placeAt(ride.track, ride.s);
  const from = { x: M.x, z: M.z, tx: tx * ride.way, tz: tz * ride.way };
  Object.assign(
    M,
    thrownFrom(gone, from, ride.v, (x, z) => ground(x, z).h),
    { air: true },
  );
  thrownOff();
  feel.offBrokenRail(M);
}

function speedUp(along, dt, top) {
  const fast = top * FAST;
  if (along < -0.3) ride.v += BRAKE * along * dt;
  else if (ride.v < fast) ride.v = Math.min(fast, ride.v + PULL * dt);
  else ride.v = Math.max(fast, ride.v - EASE * dt);
}

/** Put the marble where the ride has got to. True at the end of the track. @param {Marble} M */
function moveAlong(M, dt, { radius, feel }) {
  const { track, way } = ride;
  const next = ride.s + way * ride.v * dt;
  ride.s = onTrack(track, next);
  const { x, z, tx, tz } = placeAt(track, ride.s);
  const near = Math.min(1, 14 * dt); // the first moments glide it in from where it was caught
  M.x += tx * way * ride.v * dt;
  M.z += tz * way * ride.v * dt;
  M.x += (x - M.x) * near;
  M.z += (z - M.z) * near;
  M.y = ground(M.x, M.z).h + radius + RISE;
  M.vx = tx * way * ride.v;
  M.vz = tz * way * ride.v;
  M.vy = 0;
  M.air = false;
  feel.railSparks(M);
  return !track.isLoop && next !== ride.s;
}

/** One step. True while the rails carry it, so it doesn't roll by itself. @param {Marble} M @param {number} dt @param {Rolling} now */
export function stepRide(M, dt, now) {
  if (!tracks().length) return false;
  rest -= dt;
  if (!ride) climbOn(M, now);
  if (!ride) return false;
  const at = placeAt(ride.track, ride.s);
  const isBridge = isByGap(ride.track, ride.s, ride.way);
  if (isBridge) holdOn(M, at);
  else if (isKnockedOff(M, at)) {
    letGo();
    return false;
  }
  const push = pushOver(now, at, ride.way);
  speedUp(isBridge ? 0 : push.along, dt, now.settings.top);
  const isLeaning = push.across > LEAN && !isBridge && !isInBend(ride.track, ride.s);
  ride.leaning = isLeaning ? ride.leaning + dt : 0;
  if (ride.leaning > HOP_AFTER) hopOff(M, at, push, now.feel);
  else if (moveAlong(M, dt, now)) letGo();
  else {
    const gone = breakAt(ride.track, ride.s);
    if (gone) throwOff(M, gone, now.feel);
  }
  return true;
}
