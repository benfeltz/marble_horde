// The chains between tether goblins. Slack they do nothing; pulled tight, one stops you, unless you are fast enough to snap it and take them all along.
import { hasRooms, inCol, inPit, roomAt } from '../../world/level.js';
import { readOnly } from '../../util.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Game} Game */
/** `t`: seconds left of what it is doing. `side`: which side of it you were on. @typedef {{a: Enemy, b: Enemy, st: 'slack' | 'warn' | 'tight', t: number, side: number}} Tether */
/** @typedef {(e: Enemy, damage: number, push: {vx: number, vy: number, vz: number}, gen: number) => unknown} Hit */

const LASTS = { slack: 2, warn: 0.8, tight: 2.5 }; // seconds
const LONG = { least: 3.5, most: 8 }; // metres apart they can pull it tight
const [SEES, HIGH, SWEEP] = [9, 0.9, 4]; // metres: how near you must be, how high it hangs, and how far off it drags others along
const BACK = 1.35; // of your speed: it throws you back at the rest

/** @type {Tether[]} */
let tethers = [];

/** The one it holds, if any. @param {Enemy} e */
export const of = e => tethers.find(({ a, b }) => a === e || b === e);

/** To the nearest one in its room that has no chain yet. @param {Enemy} e @param {readonly Enemy[]} enemies */
export function join(e, enemies) {
  const far = o => Math.hypot(o.x - e.x, o.z - e.z);
  const [mate] = enemies
    .filter(o => o !== e && o.kind === e.kind && !o.mode && o.rm === e.rm && !of(o))
    .sort((a, b) => far(a) - far(b));
  if (!mate) return undefined;
  const tether = /** @type {Tether} */ ({ a: e, b: mate, st: 'slack', t: 1, side: 0 });
  tethers.push(tether);
  return tether;
}

/** How far you are from it (minus on one side), and whether you are between its ends. @param {Tether} tether @param {{x: number, z: number}} at */
function measure({ a, b }, { x, z }) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const long = Math.hypot(dx, dz) || 0.01;
  const along = ((x - a.x) * dx + (z - a.z) * dz) / long;
  return { long, off: ((x - a.x) * dz - (z - a.z) * dx) / long, isBetween: along > 0 && along < long };
}

/** @param {Tether} tether @param {Tether['st']} st */
const turn = (tether, st) => void Object.assign(tether, { st, t: LASTS[st] });

/** Nothing in between: no column, no pit. @param {Tether} tether @param {number} long metres */
function isClear({ a, b }, long) {
  for (let m = 0.5; m < long; m += 0.5) {
    const [x, z] = [a.x + ((b.x - a.x) * m) / long, a.z + ((b.z - a.z) * m) / long];
    if (inCol(x, z, 0.1) || inPit(x, z)) return false;
  }
  return true;
}

/** @param {Tether} tether @param {Game} game */
function isReady(tether, { marble }) {
  const { a, b } = tether;
  const { long } = measure(tether, marble);
  const room = roomAt(marble.x, marble.z);
  const seesYou = !hasRooms() || (roomAt(a.x, a.z) === room && roomAt(b.x, b.z) === room);
  const isNear = Math.hypot((a.x + b.x) / 2 - marble.x, (a.z + b.z) / 2 - marble.z) < SEES;
  return (
    seesYou &&
    isNear &&
    !marble.fall &&
    a.awake &&
    b.awake &&
    long > LONG.least &&
    long < LONG.most &&
    isClear(tether, long)
  );
}

/** You went through it. @param {Tether} tether @param {Game} game @param {Hit} hit */
function cross(tether, game, hit) {
  const { marble: M } = game;
  if (!game.isFast() && !game.isRushing() && !game.isShielded()) {
    game.pull(-BACK * M.vx, -BACK * M.vz);
    game.effect('caught');
    return turn(tether, 'slack');
  }
  const { a, b } = tether;
  tethers = tethers.filter(other => other !== tether);
  game.effect('chainSnap');
  const isSwept = o => measure(tether, o).isBetween && Math.abs(measure(tether, o).off) < SWEEP;
  const taken = game
    .enemies()
    .filter(o => o === a || o === b || (!o.mode && !o.gone && o.kind !== 'boss' && isSwept(o)));
  for (const o of taken) hit(o, 3, { vx: M.vx + (M.x - o.x), vy: 6, vz: M.vz + (M.z - o.z) }, 1);
}

/** @param {number} dt @param {Game} game @param {Hit} hit handed in, because damage.js itself needs the kinds */
export function stepTethers(dt, game, hit) {
  tethers = tethers.filter(({ a, b }) => !a.mode && !b.mode);
  for (const tether of tethers) {
    tether.t -= dt;
    const { st, a, b } = tether;
    if (a.stun > 0 || b.stun > 0) turn(tether, 'slack');
    else if (st === 'slack' && tether.t <= 0 && isReady(tether, game)) {
      turn(tether, 'warn');
      game.effect('chainWarn');
    } else if (st === 'warn' && tether.t <= 0) {
      turn(tether, 'tight');
      tether.side = Math.sign(measure(tether, game.marble).off);
    } else if (st === 'tight') hold(tether, game, hit);
  }
}

/** @param {Tether} tether @param {Game} game @param {Hit} hit */
function hold(tether, game, hit) {
  const { marble: M, you } = game;
  const { off, isBetween } = measure(tether, M);
  const isThrough = isBetween && Math.sign(off) !== tether.side && Math.abs(off) < 1.5;
  tether.side = Math.sign(off);
  if (isThrough && !M.fall && M.y - you.radius < game.groundY(M.x, M.z) + HIGH) cross(tether, game, hit);
  else if (tether.t <= 0) turn(tether, 'slack');
}

/** What to draw. */
export const views = () => tethers.map(readOnly);

export const resetTethers = () => void (tethers = []);
/** For leaving a floor and coming back: take what `keepTethers` gave you and hand it to `restoreTethers`. */
export const keepTethers = () => tethers;
export const restoreTethers = kept => void (tethers = kept);
