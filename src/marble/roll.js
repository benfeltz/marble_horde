// How the marble rolls: gravity, slopes, your push, mud and holes. Custom physics on the floor's heights, a fixed 120 steps a second.
// Jumps come out of it naturally. What it runs into is in bumps.js.
import { resetFlight, stepFlight } from '../bowls/flight.js';
import { isRushing } from '../pickups/powerups.js';
import { relic } from '../pickups/relics.js';
import { resetRide, stepRide } from '../rails/ride.js';
import { clamp } from '../util.js';
import { ground, inPit, isFloor } from '../world/level.js';
import { GRAVITY } from '../world/physics.js';
import * as sling from '../world/sling.js';
import { resetWater, stepWater } from '../sewers/water.js';
import { mudAt, resetSurfaces, splashes, wade } from '../world/surfaces.js';
import { bounceOffColumn, bounceOffEdges, stepWeb } from './bumps.js';
import * as grip from './grip.js';
import * as afterBounce from './after-bounce.js';
import { overFloor } from './over-floor.js';

/** @typedef {import('../../types/run').Marble} Marble */
/**
 * `fellThrough`: it fell all the way into a hole. `lost`: it is outside the level. `landedHard`: with how it moved before the slope changed that. `flickedAway`: from vines, in time. `readyDouble`: the next hit counts twice. `rimHit`: that piece of rim cracked or broke off.
 * @typedef {{fellThrough: (pit: any) => void, lost: () => void, landedHard: (before: {vx: number, vy: number, vz: number}) => void, flickedAway: () => void, readyDouble: () => void, rimHit: (i: number, end: 'cracked' | 'broke') => void}} Doing
 */
/** Metres a second, and what they change by; `turn` is how well it keeps speed in a turn, `boost` times top speed, `smash` is how fast smashing takes. Running water: `flow` is how hard it pushes, against your own push, and `swept` times top speed is where it stops pushing. @typedef {{top: number, accel: number, turn: number, boost: number, smash: number, flow: number, swept: number}} Settings */
/**
 * What the marble rolls by. `radius` grows during a run. `push`: right and up on the screen. `time`: the run's clock.
 * @typedef {{readonly radius: number, push: {readonly sx: number, readonly sy: number}, settings: Settings, time: () => number,
 *   groundY: (x: number, z: number) => number, feel: import('./feel.js').Feel, doing: Doing}} Rolling
 */

const HARD = 7; // metres a second into the ground
const FALL = 0.7; // seconds down a hole

let sunk = 0;
/** How deep it sits in mud, 0 to 1. For drawing. */
export const howSunk = () => sunk;

/** What it was in the middle of ends: for a new level. */
export function resetRoll() {
  afterBounce.forget();
  grip.resetGrip();
  sunk = 0;
  sling.resetSling();
  resetRide();
  resetFlight();
  resetSurfaces();
  resetWater();
}

/** @param {Marble} M @param {number} dt @param {Rolling} now */
export function stepRoll(M, dt, now) {
  if (M.fall) {
    fall(M, dt, now);
    return;
  }
  if (stepFlight(M, dt) || stepWeb(M, dt, now) || stepRide(M, dt, now)) return;
  throwHarder(M, dt, now);
  const push = pushOn(M, now);
  if (grip.stepGrip(M, dt)) now.feel.ontoIce();
  const { grip: hold, drag } = grip.gripNow(M.air, now.settings);
  grip.steer(M, push, dt, now.settings);
  M.vx += (push.x * hold - M.vx * drag) * dt;
  M.vz += (push.z * hold - M.vz * drag) * dt;
  M.vy -= GRAVITY * (relic.feather ? 0.62 : 1) * dt;
  M.x += M.vx * dt;
  M.y += M.vy * dt;
  M.z += M.vz * dt;
  if (bounceOffEdges(M, now)) return;
  bounceOffColumn(M, now);
  if (!isFloor(M.x, M.z)) {
    now.doing.lost();
    return;
  }
  wadeMud(M, dt, now);
  stepWater(M, dt, now);
  if (!overPit(M, now)) land(M, now);
}

/** Down a hole, kept off its sides. @param {Marble} M @param {number} dt @param {Rolling} now */
function fall(M, dt, { radius, doing }) {
  const p = M.pit;
  M.fall += dt;
  M.vy -= GRAVITY * dt;
  M.y += M.vy * dt;
  M.x += (clamp(M.x, p.x0 + radius, p.x1 - radius) - M.x) * 0.1;
  M.z += (clamp(M.z, p.z0 + radius, p.z1 - radius) - M.z) * 0.1;
  if (M.fall > FALL) doing.fellThrough(p);
}

/** Flicking away from vines in time throws you harder: a shot worth learning. @param {Marble} M @param {number} dt @param {Rolling} now */
function throwHarder(M, dt, { push, settings, feel, doing }) {
  const off = afterBounce.flickAway(dt, overFloor(push.sx, push.sy));
  if (!off) return;
  const k = Math.min(1.3, (settings.top * 1.35) / Math.hypot(M.vx, M.vy, M.vz));
  if (k > 1) {
    M.vx *= k;
    M.vz *= k;
  }
  feel.vineShot(M, off);
  doing.flickedAway();
}

/** Your push over the floor, metres a second, every second. It bites more when you turn back. @param {Marble} M @param {Rolling} now */
function pushOn(M, { push: { sx, sy }, settings }) {
  const rush = isRushing() ? 1.4 : 1;
  const way = overFloor(sx, sy);
  let x = way.x * settings.accel * rush;
  let z = way.z * settings.accel * rush;
  if (x * M.vx + z * M.vz < 0) {
    x *= 1.6;
    z *= 1.6;
  }
  return { x, z };
}

/** Too slow to smash while you're in it, but speed carries you through and a jump clears it. @param {Marble} M @param {number} dt @param {Rolling} now */
function wadeMud(M, dt, { radius, time, groundY, feel }) {
  const mud = mudAt(M.x, M.z);
  sunk = clamp(sunk + (mud ? 6 : -6) * dt, 0, 1);
  if (!mud || M.y > groundY(M.x, M.z) + radius + 0.4) return;
  const v = Math.hypot(M.vx, M.vy, M.vz);
  const kept = Math.exp(-2.5 * dt);
  M.vx *= kept;
  M.vz *= kept;
  if (v > 3 && splashes(mud, time())) feel.mudSplash(M, v);
  if (wade(mud, time())) feel.intoMud();
}

/** Over a hole there is nothing to land on. True if it is. @param {Marble} M @param {Rolling} now */
function overPit(M, { radius, feel }) {
  const pit = inPit(M.x, M.z);
  if (!pit) return false;
  M.air = true;
  const edge = pit.gap ? ground(M.x, M.z).h : pit.y;
  if (M.y < edge + radius - 0.45) {
    M.fall = 0.001;
    M.pit = pit;
    M.vx *= 0.3;
    M.vz *= 0.3;
    feel.intoPit(!pit.exit && !pit.below && !pit.overLava);
  }
  return true;
}

/** @param {Marble} M @param {Rolling} now */
function land(M, { radius, feel, doing }) {
  const g = ground(M.x, M.z);
  const h = g.h + radius;
  if (M.y > h) {
    if (M.y > h + 0.12) M.air = true;
    return;
  }
  const l = 1 / Math.hypot(g.gx, 1, g.gz);
  const [nx, ny, nz] = [-g.gx * l, l, -g.gz * l];
  const into = M.vx * nx + M.vy * ny + M.vz * nz;
  if (into < 0) {
    const { vx, vy, vz } = M;
    const isHard = into < -HARD;
    const b = isHard ? 1.25 : 1;
    M.vx -= b * into * nx;
    M.vy -= b * into * ny;
    M.vz -= b * into * nz;
    if (isHard) {
      feel.landingDust({ x: M.x, y: h - radius + 0.25, z: M.z });
      doing.landedHard({ vx, vy, vz });
      feel.landingThud();
    }
  }
  M.y = h;
  M.air = false;
}
