// A web on a wall is a slingshot: it catches the marble and stretches while you aim, and a tap fires you off.
// A full stretch throws hardest; wait too long and it lets go by itself, softly.
// It won't grab again until you've rolled clear. Being knocked off it ends the hold.
import { hush, strike } from './surfaces.js';

const FULL = 0.6; // seconds to a full stretch
const WAIT = 1.5; // seconds until it lets go by itself
const FLING = 1.35;
const LEAST = 13; // metres a second

/** The hold in progress, or one you haven't rolled clear of yet. */
let held = null;

export const isHeld = () => !!held?.on;
/** Held, or not yet clear of the last web, so no other can catch you. */
export const isNear = () => held !== null;
/** How far it is stretched, 0 to 1. Only while held, like `wall` and `aim`. */
export const stretch = () => Math.min(1, held.age / FULL);
/** Which way is off the wall, and the web that holds you. */
export const wall = () => ({ nx: held.nx, nz: held.nz, web: held.web });

/** `M` is the marble as it hits, `speed` how fast. */
export function grab(web, { nx, nz }, M, speed) {
  held = { web, nx, nz, on: true, go: false, age: 0, x: M.x, z: M.z, vx: M.vx, vz: M.vz, v: speed };
  hush(web, web.a === 'x' ? M.z : M.x);
}
/** For a new level: nothing holds you. */
export function resetSling() {
  held = null;
}
/** A tap while held launches. False when nothing holds you, so the tap can do something else. */
export function letFly() {
  if (isHeld()) held.go = true;
  return isHeld();
}

/**
 * Where it will fire: the way you push (`sx` right, `sy` up on the screen), turned back into the room if you push at the
 * wall, or a plain rebound if you don't push. Never flat along the wall.
 */
export function aim({ sx, sy }) {
  const { nx, nz, vx, vz } = held;
  const [x, z] = Math.hypot(sx, sy) < 0.15 ? [vx, vz] : [sx - sy, -sx - sy];
  const l = Math.hypot(x, z) || 1;
  const off = Math.max(0.35, Math.abs(x * nx + z * nz) / l);
  const side = (x * -nz + z * nx) / l;
  const k = Math.sqrt(Math.max(0, 1 - off * off)) * Math.sign(side);
  return [nx * off - nz * k, nz * off + nx * k];
}

/**
 * One step of the hold. `held`: the marble must stay put. `shot`: it flies off, `pow` says how hard (about 0.75 to 1.15).
 * @returns {{held: boolean, shot?: {x: number, z: number, speed: number, pow: number}}}
 */
export function step(dt, { x, z, speed, time, push, top }) {
  if (!held) return { held: false };
  if (!held.on) {
    if (Math.hypot(x - held.x, z - held.z) > 1.2) held = null;
    return { held: false };
  }
  if (speed > 6) {
    held.on = false; // knocked off it
    strike(held.web, time);
    return { held: false };
  }
  held.age += dt;
  if (!held.go && held.age < WAIT) return { held: true };
  const [dx, dz] = aim(push);
  const pow = held.go ? 0.8 + 0.35 * stretch() : 0.75;
  held.on = false;
  strike(held.web, time);
  return {
    held: false,
    shot: { x: dx, z: dz, speed: Math.min(top * 1.35, Math.max(LEAST, held.v * FLING) * pow), pow },
  };
}
