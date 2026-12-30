// How a gem or a coin moves: thrown up, bouncing, then flying to you once you are close.
import { skill } from '../skills/levels.js';
import { rnd } from '../util.js';
import { isFloor, isUpLedge, nearPit } from '../world/level.js';
import { GRAVITY } from '../world/physics.js';

/** @typedef {import('../../types/pickups').Loose} Loose */
/** @typedef {import('../../types/pickups').Spot} Spot */

export const LIFE = 11; // seconds until one you leave is gone
export const REACH = 4.6; // metres, without Magnet
const CAUGHT = 99; // an age that gets it cleared away

/**
 * Thrown up from a spot, some way or other.
 * @param {Spot} at
 * @param {number[]} out metres a second away from it, least and most
 * @param {number[]} up
 * @returns {Loose}
 */
export function toss({ x, y, z }, out, up) {
  const a = rnd(0, 7);
  const v = rnd(out[0], out[1]);
  return { x, y, z, vx: Math.cos(a) * v, vy: rnd(up[0], up[1]), vz: Math.sin(a) * v, t: 0, go: 0 };
}

/** True when you have caught it. @param {Loose} b @param {number} dt @param {number} reach @param {import('../../types/enemies').Game} game */
export function fly(b, dt, reach, game) {
  const { marble: M, you } = game;
  b.t += dt;
  const dx = M.x - b.x;
  const dy = M.y - b.y;
  const dz = M.z - b.z;
  const d = Math.hypot(dx, dy, dz) || 0.01;
  if (!b.go && b.t > 0.3 && d < reach + 2.4 * skill.magnet + you.radius && !M.fall) b.go = 0.01;
  if (!b.go) {
    if (!b.lie) bounce(b, dt, game.groundY);
    return false;
  }
  b.go += dt;
  const v = 6 + b.go * 46; // speeds up until it outruns you
  if (d < you.radius + 0.35 + v * dt) {
    b.t = CAUGHT;
    return true;
  }
  b.x += (dx / d) * v * dt;
  b.y += (dy / d) * v * dt;
  b.z += (dz / d) * v * dt;
  return false;
}

/** Stays on the floor and out of pits. @param {Loose} b @param {number} dt @param {(x: number, z: number) => number} groundY */
function bounce(b, dt, groundY) {
  b.vy -= GRAVITY * dt;
  const nx = b.x + b.vx * dt;
  const nz = b.z + b.vz * dt;
  if (isFloor(nx, nz) && !nearPit(nx, nz, 0.3) && !isUpLedge(b, nx, nz, b.y)) {
    b.x = nx;
    b.z = nz;
  } else {
    b.vx *= -0.5;
    b.vz *= -0.5;
  }
  b.y += b.vy * dt;
  const g = groundY(b.x, b.z) + 0.4;
  if (b.y >= g) return;
  b.y = g;
  b.vy = b.vy < -3 ? -b.vy * 0.4 : 0;
  b.vx *= 0.6;
  b.vz *= 0.6;
}

export const isCaught = b => b.t >= CAUGHT;

/** Takes out what is `gone`, and leaves the rest in order. @template T @param {T[]} list @param {(thing: T) => boolean} gone */
export function clearAway(list, gone) {
  for (let i = list.length; i--;) if (gone(list[i])) list.splice(i, 1);
}
