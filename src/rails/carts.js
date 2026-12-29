// Minecarts. They stand on their track until something rams them, then shoot along it and bowl over every enemy in the way.
// They shove you, but never hurt you.
import { onTrack, placeAt } from './track.js';
import { carts as laid, tracks } from '../world/level.js';

/** @typedef {import('../../types/world').Track} Track */
/** `s`: metres along its track, `v`: metres a second that way, `rest`: seconds until you can ram it again. @typedef {{track: Track, s: number, v: number, rest: number, hits: Map<object, number>}} Cart */
/**
 * What carts may ask and do. `ram`: you hit one at this speed. `stopped`: it ran into the end of its track.
 * @typedef {{marble: import('../../types/run').Marble, radius: number, topSpeed: number, enemies: () => readonly import('../../types/enemies').Enemy[],
 *   groundY: (x: number, z: number) => number, bowl: (e: any, push: {vx: number, vy: number, vz: number}) => void,
 *   ram: (at: {x: number, z: number}, v: number) => void, stopped: (at: {x: number, z: number}, v: number) => void}} Around
 */

export const HALF = 1; // metres from its middle to its side
const HIGH = 1.7; // metres: jump higher and you clear it
const [RAMMED, SOLID] = [1.3, 1.6]; // times your speed: what it takes on, and how hard you bounce off its side
const MOST = 1.7; // of your top speed
const DRAG = 2; // metres a second, every second
const [HURTS, AGAIN] = [5, 0.5]; // metres a second, and seconds before it hits the same enemy again
const BACK = 0.4; // of its speed, off the end of the track
const REST = 0.2;

/** @type {Cart[]} */
let carts = [];

/** For a new level: everything stands where it was put. */
export function resetCarts() {
  carts = laid().map(({ track, s }) => ({ track: tracks()[track], s, v: 0, rest: 0, hits: new Map() }));
}

/** Where they are, to draw them. `v`: metres a second along `tx`, `tz`. */
export const views = () => carts.map(({ track, s, v }) => Object.freeze({ ...placeAt(track, s), v }));

/** @param {Cart} cart @param {number} dt @param {Around} around */
function roll(cart, dt, { stopped }) {
  if (!cart.v) return;
  const next = cart.s + cart.v * dt;
  cart.s = onTrack(cart.track, next);
  cart.v = Math.sign(cart.v) * Math.max(0, Math.abs(cart.v) - DRAG * dt) || 0;
  if (cart.track.isLoop || next === cart.s) return;
  stopped(placeAt(cart.track, cart.s), Math.abs(cart.v));
  cart.v *= -BACK;
}

/** @param {Cart} cart @param {Around} around */
function meetMarble(cart, { marble: M, radius, topSpeed, groundY, ram }) {
  const { x, z, tx, tz } = placeAt(cart.track, cart.s);
  const [dx, dz] = [M.x - x, M.z - z];
  const d = Math.hypot(dx, dz) || 0.01;
  if (d >= HALF + radius || M.fall || M.y - radius > groundY(x, z) + HIGH) return;
  const [nx, nz] = [dx / d, dz / d];
  M.x = x + nx * (HALF + radius);
  M.z = z + nz * (HALF + radius);
  const into = (M.vx - tx * cart.v) * nx + (M.vz - tz * cart.v) * nz; // below 0: closing in
  if (into >= 0) return;
  const along = M.vx * tx + M.vz * tz;
  const isBehind = Math.abs(nx * tx + nz * tz) > 0.6;
  if (isBehind && Math.abs(along) > HURTS && cart.rest <= 0) {
    cart.rest = REST;
    cart.v = Math.sign(along) * Math.min(topSpeed * MOST, Math.max(Math.abs(cart.v), Math.abs(along) * RAMMED));
    M.vx -= tx * along * 0.25;
    M.vz -= tz * along * 0.25;
    ram({ x, z }, Math.abs(along));
    return;
  }
  const back = isBehind ? 1 : SOLID;
  M.vx -= back * into * nx;
  M.vz -= back * into * nz;
}

/** Fast, it bowls them over; standing, they walk round it. @param {Cart} cart @param {number} time @param {Around} around */
function meetEnemies(cart, time, { enemies, bowl }) {
  const { x, z, tx, tz } = placeAt(cart.track, cart.s);
  const isFast = Math.abs(cart.v) > HURTS;
  for (const e of [...enemies()]) {
    if (e.mode || e.gone) continue;
    const [dx, dz] = [e.x - x, e.z - z];
    const d = Math.hypot(dx, dz) || 0.01;
    const reach = HALF + 0.46 * e.s;
    if (d >= reach) continue;
    if (!isFast) {
      e.x = x + (dx / d) * reach;
      e.z = z + (dz / d) * reach;
    } else if (!(time - cart.hits.get(e) < AGAIN)) {
      cart.hits.set(e, time);
      const side = Math.sign(-dx * tz + dz * tx) || 1;
      bowl(e, { vx: tx * cart.v - tz * side * 5, vy: 7, vz: tz * cart.v + tx * side * 5 });
      cart.v *= 0.97;
    }
  }
}

/** @param {number} dt @param {number} time the run's clock @param {Around} around */
export function stepCarts(dt, time, around) {
  for (const cart of carts) {
    cart.rest -= dt;
    roll(cart, dt, around);
    meetMarble(cart, around);
    meetEnemies(cart, time, around);
  }
}

export const forTests = {
  get carts() {
    return carts;
  },
};
