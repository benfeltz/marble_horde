// The marble against walls and columns: stone gives some speed back, flat walls most of it, vines throw it, webs catch it.
import { relic } from '../pickups/relics.js';
import { inCol, inPit, isUpLedge, isFloor, rimAt, size, strikeRim } from '../world/level.js';
import { COLUMN_HEIGHT } from '../world/physics.js';
import * as sling from '../world/sling.js';
import { springSpeed, strike, stripAt, tryThrow } from '../world/surfaces.js';
import { spendHit } from './boost.js';
import { loosen } from './grip.js';
import * as afterBounce from './after-bounce.js';

/** @typedef {import('../../types/run').Marble} Marble */
/** @typedef {import('./roll.js').Rolling} Rolling */

const CLEAR = 0.001; // metres left between the marble and what it hit
const MOST = 1.35; // of top speed: two vines can't pump you up for ever. How hard vines throw is in world/surfaces.js
const SOFT = 0.6; // of its speed back, off a banked edge
const FLAT = 0.85; // off a flat wall
const RUBBER = 0.95;

const speedOf = M => Math.hypot(M.vx, M.vy, M.vz);

/** Across a wall and along it. @typedef {{a: 'x' | 'z', va: 'vx' | 'vz', along: 'x' | 'z'}} Axis */
/** @type {Axis[]} */
const AXES = [
  { a: 'x', va: 'vx', along: 'z' },
  { a: 'z', va: 'vz', along: 'x' },
];

/** Off the edge of the floor. True if a web caught it. @param {Marble} M @param {Rolling} now */
export function bounceOffEdges(M, now) {
  if (inPit(M.x, M.z)?.overLava) return stopPastRim(M, now.radius);
  return AXES.some(axis => bounceOffEdge(M, axis, now));
}

/** Past a broken rim there is no stone to hit, only the end of the grid or a higher platform: from there it goes straight down. @param {Marble} M @param {number} radius */
function stopPastRim(M, radius) {
  for (const axis of AXES) {
    const at = touching(M, axis, Math.sign(M[axis.va]) * radius);
    if (!isFree(M, at, radius)) M[axis.va] = 0;
  }
  return false;
}

/** Where it touches a wall that way. @param {Marble} M @param {Axis} axis @param {number} by metres */
const touching = ({ x, y, z }, { a }, by) => (a === 'x' ? { x: x + by, y, z } : { x, y, z: z + by });

/** Floor it can roll onto, not the void or a higher platform. @param {Marble} M @param {{x: number, z: number}} at @param {number} radius */
const isFree = (M, { x, z }, radius) => isFloor(x, z) && !isUpLedge(M, x, z, M.y - radius);

/** @param {Marble} M @param {Axis} axis @param {Rolling} now */
function bounceOffEdge(M, axis, now) {
  const { a, va, along } = axis;
  const { radius } = now;
  const way = Math.sign(M[va]);
  const at = touching(M, axis, way * radius);
  if (!way || isFree(M, at, radius)) return false;
  const v = Math.abs(M[va]);
  const off = a === 'x' ? { nx: -way, nz: 0 } : { nx: 0, nz: -way };
  const strip = stripAt(a, at[a], M[along], way);
  if (strip?.web && !sling.isNear() && v > 2) {
    M[a] = strip.at - way * (radius + CLEAR);
    catchIn(M, strip, off, now);
    return true;
  }
  if (strip?.vine && tryThrow(strip, v, now.time())) {
    M[a] = strip.at - way * (radius + CLEAR);
    M[va] = -way * springSpeed(v);
    strike(strip, now.time(), M[along]);
    throwBack(M, touching(M, axis, way * radius), off, v, now);
    return false;
  }
  now.feel.wall(at, off, v);
  hitRim(rimAt(a, edgeBefore(at[a], way), M[along]), at, off, v, now);
  afterStone(v, now);
  M[a] = edgeBefore(at[a], way) - way * (radius + CLEAR);
  M[va] *= -(relic.rubber ? RUBBER : strip ? FLAT : SOFT);
  if (strip && v > 4) loosen(0.2);
  return false;
}

/** As fast as smashing takes, straight into it: that cracks a rim, and a second hit or a boost breaks it. It still throws you back, so you never fall by the hit that opens a gap. @param {number} i @param {{x: number, y: number, z: number}} at @param {{nx: number, nz: number}} off @param {number} v how fast it hit @param {Rolling} now */
function hitRim(i, at, off, v, now) {
  if (v < now.settings.smash) return; // a graze doesn't use the boost up
  const end = strikeRim(i, spendHit(now.time()));
  if (end === 'held') return;
  now.feel.rimHit(at, off, end === 'broke');
  now.doing.rimHit(i, end);
}

/** The line between cells it has just crossed, going `way`. @param {number} at @param {number} way */
function edgeBefore(at, way) {
  const half = size() / 2;
  return (way > 0 ? Math.floor(at + half) : Math.ceil(at + half)) - half;
}

/** What hitting bare stone at speed `v` lets you do next. @param {number} v @param {Rolling} now */
function afterStone(v, now) {
  if (v > 4) afterBounce.bounced(now.time());
  if (relic.rubber && v > 3) now.doing.readyDouble();
}

/** @param {Marble} M @param {Rolling} now */
export function bounceOffColumn(M, now) {
  const { radius } = now;
  const c = inCol(M.x, M.z, radius);
  if (!c || M.y >= c.y + COLUMN_HEIGHT) return;
  const dx = M.x - c.x;
  const dz = M.z - c.z;
  const d = Math.hypot(dx, dz) || 0.01;
  const off = { nx: dx / d, nz: dz / d };
  const v = M.vx * off.nx + M.vz * off.nz; // below 0: into it
  M.x = c.x + off.nx * (c.r + radius + CLEAR);
  M.z = c.z + off.nz * (c.r + radius + CLEAR);
  if (v >= 0) return;
  const at = { x: M.x - off.nx * radius, y: M.y, z: M.z - off.nz * radius };
  if (c.vine && tryThrow(c, -v, now.time())) {
    const k = springSpeed(-v) - v;
    M.vx += k * off.nx;
    M.vz += k * off.nz;
    strike(c, now.time());
    throwBack(M, at, off, -v, now);
    return;
  }
  now.feel.column(at, off, -v);
  afterStone(-v, now);
  const k = relic.rubber ? 1.95 : 1.6;
  M.vx -= k * v * off.nx;
  M.vz -= k * v * off.nz;
}

/** Vines threw it. @param {Marble} M @param {{x: number, y: number, z: number}} at @param {{nx: number, nz: number}} off @param {number} v how fast it hit them @param {Rolling} now */
function throwBack(M, at, off, v, now) {
  loosen(0.4);
  afterBounce.bounced(now.time());
  if (v > 3) afterBounce.thrown(off);
  const fast = speedOf(M);
  const most = now.settings.top * MOST;
  if (fast > most) {
    M.vx *= most / fast;
    M.vz *= most / fast;
  }
  now.feel.vines(at, off, v);
}

/** @param {Marble} M @param {any} web @param {{nx: number, nz: number}} off @param {Rolling} now */
function catchIn(M, web, off, now) {
  sling.grab(web, off, M, speedOf(M));
  M.vx = M.vy = M.vz = 0;
  now.feel.webCatch(M);
}

/** One step in a web. True while it holds the marble still. @param {Marble} M @param {number} dt @param {Rolling} now */
export function stepWeb(M, dt, now) {
  if (!sling.isNear()) return false;
  const { x, z } = M;
  const { held, shot } = sling.step(dt, {
    x, z, speed: speedOf(M), time: now.time(), push: now.push, top: now.settings.top,
  }); // prettier-ignore
  if (held) M.vx = M.vy = M.vz = 0;
  if (!shot) return held;
  M.vx = shot.x * shot.speed;
  M.vz = shot.z * shot.speed;
  M.vy = 2;
  loosen(0.5);
  now.feel.webShot(M, shot);
  return false;
}
