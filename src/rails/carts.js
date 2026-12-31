// Minecarts. They stand on their track until something rams them, then shoot along it and bowl over every enemy in the way.
// A slow one you can push. A fast one that runs into you throws you off the track, but never hurts you.
import { breakAt } from './breaks.js';
import { isHeld, thrownOff } from './ride.js';
import { isTossing, tossedBy } from './toss.js';
import { onTrack, placeAt } from './track.js';
import { carts as laid, isFloor, tracks } from '../world/level.js';

/** @typedef {import('../../types/world').Track} Track */
/** `s`: metres along its track, `v`: metres a second that way, `rest`: seconds until you can ram it again. `past`: seconds it can't touch you, after it threw you. @typedef {{track: Track, s: number, v: number, rest: number, past: number, hits: Map<object, number>}} Cart */
/**
 * What carts may ask and do. `ram`: you hit one at this speed. `toss`: one going this fast threw you off. `stopped`: it ran into the end of its track, or a break in it.
 * @typedef {{marble: import('../../types/run').Marble, radius: number, topSpeed: number, enemies: () => readonly import('../../types/enemies').Enemy[],
 *   groundY: (x: number, z: number) => number, bowl: (e: any, push: {vx: number, vy: number, vz: number}) => void,
 *   ram: (at: {x: number, z: number}, v: number) => void, toss: (at: {x: number, z: number}, v: number) => void, stopped: (at: {x: number, z: number}, v: number) => void}} Around
 */

export const HALF = 1; // metres from its middle to its side
const HIGH = 1.7; // metres: jump higher and you clear it
const [RAMMED, OFF_ITS_SIDE] = [1.3, 1.6]; // times your speed: what it takes on, and how hard its side throws you back
const MOST = 1.7; // of your top speed
const DRAG = 2; // metres a second, every second
const RAMS = 5; // metres a second: slower, you just bump into it
const [BOWLS, AGAIN] = [5, 0.5]; // metres a second at which it knocks enemies over, and seconds before it hits the same enemy again
const BACK = 0.4; // of its speed, off the end of the track
const REST = 0.2;
const PAST = 0.6; // seconds

/** @type {Cart[]} */
let carts = [];

/** For a new level: everything stands where it was put. */
export function resetCarts() {
  carts = laid().map(({ track, s }) => ({ track: tracks()[track], s, v: 0, rest: 0, past: 0, hits: new Map() }));
}

/** Where they are, to draw them. `v`: metres a second along `tx`, `tz`. */
export const views = () => carts.map(({ track, s, v }) => Object.freeze({ ...placeAt(track, s), v }));

/** @param {Cart} cart @param {number} dt @param {Around} around */
function roll(cart, dt, { stopped }) {
  if (!cart.v) return;
  const next = cart.s + cart.v * dt;
  const isAtBreak = !!breakAt(cart.track, onTrack(cart.track, next), HALF);
  if (!isAtBreak) cart.s = onTrack(cart.track, next);
  cart.v = Math.sign(cart.v) * Math.max(0, Math.abs(cart.v) - DRAG * dt) || 0;
  if (!isAtBreak && (cart.track.isLoop || next === cart.s)) return;
  stopped(placeAt(cart.track, cart.s), Math.abs(cart.v));
  cart.v *= -BACK;
}

/** You ram it when you are the faster one, going its way or head on. Otherwise it is the cart that hits you. @param {Cart} cart @param {number} toCart 1 if the cart is further along the track than you, or -1 @param {number} along your speed along the track */
function isRam({ v, rest }, toCart, along) {
  const [yours, its] = [along * toCart, v * toCart];
  return rest <= 0 && yours > RAMS && yours > Math.abs(its);
}

/** What it rolls at after you rammed it: at least as fast as you, less what it had coming at you. @param {number} yours @param {number} its both towards the cart's far side @param {number} topSpeed */
const rammedTo = (yours, its, topSpeed) =>
  Math.min(topSpeed * MOST, Math.max(its, yours * RAMMED + Math.min(0, its) / 2));

/** Out of the cart, but never off the floor: then the cart stops instead. @param {Cart} cart @param {{x: number, z: number}} M @param {number} x @param {number} z */
function pushOut(cart, M, x, z) {
  if (!isFloor(x, z)) {
    cart.v = 0;
    return;
  }
  M.x = x;
  M.z = z;
}

/** False if there is no safe way to throw you. @param {Cart} cart @param {Around} around */
function toss(cart, { marble: M, radius, toss: told }) {
  const at = placeAt(cart.track, cart.s);
  if (isHeld()) return false;
  const thrown = tossedBy(M, { ...at, v: cart.v }, radius);
  if (!thrown) return false;
  Object.assign(M, thrown, { air: true });
  cart.past = PAST;
  thrownOff();
  told({ x: at.x, z: at.z }, Math.abs(cart.v));
  return true;
}

/** @param {Cart} cart @param {Around} around */
function meetMarble(cart, around) {
  const { marble: M, radius, topSpeed, groundY, ram } = around;
  const { x, z, tx, tz } = placeAt(cart.track, cart.s);
  const [dx, dz] = [M.x - x, M.z - z];
  const d = Math.hypot(dx, dz) || 0.01;
  if (cart.past > 0 || d >= HALF + radius || M.fall || M.y - radius > groundY(x, z) + HIGH) return;
  const [nx, nz] = [dx / d, dz / d];
  pushOut(cart, M, x + nx * (HALF + radius), z + nz * (HALF + radius));
  const into = (M.vx - tx * cart.v) * nx + (M.vz - tz * cart.v) * nz; // below 0: closing in
  if (into >= 0) return;
  const along = M.vx * tx + M.vz * tz;
  const facing = nx * tx + nz * tz;
  const isAtEnd = Math.abs(facing) > 0.6;
  const toCart = -Math.sign(facing);
  if (isAtEnd && isTossing(cart.v, toCart) && toss(cart, around)) return;
  if (isAtEnd && isRam(cart, toCart, along)) {
    cart.rest = REST;
    cart.v = toCart * rammedTo(along * toCart, cart.v * toCart, topSpeed);
    M.vx -= tx * along * 0.25;
    M.vz -= tz * along * 0.25;
    ram({ x, z }, Math.abs(along));
    return;
  }
  const back = isAtEnd ? 1 : OFF_ITS_SIDE;
  M.vx -= back * into * nx;
  M.vz -= back * into * nz;
}

/** An enemy walks round it. A boss just goes through. @param {import('../../types/enemies').Enemy} e @param {number} x @param {number} z */
function standInTheWay(e, x, z) {
  if (e.kind !== 'boss' && isFloor(x, z)) Object.assign(e, { x, z });
}

/** Fast, it bowls them over; standing, they walk round it. @param {Cart} cart @param {number} time @param {Around} around */
function meetEnemies(cart, time, { enemies, bowl }) {
  const { x, z, tx, tz } = placeAt(cart.track, cart.s);
  const isFast = Math.abs(cart.v) > BOWLS;
  for (const e of [...enemies()]) {
    if (e.mode || e.gone) continue;
    const [dx, dz] = [e.x - x, e.z - z];
    const d = Math.hypot(dx, dz) || 0.01;
    const reach = HALF + 0.46 * e.s;
    if (d >= reach) continue;
    if (!isFast) {
      standInTheWay(e, x + (dx / d) * reach, z + (dz / d) * reach);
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
    cart.past -= dt;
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
