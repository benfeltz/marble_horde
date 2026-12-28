// Flames on the floor: your trail, embers and the mage's fireball. They burn enemies, not you.
import { hit, smash, ALONE } from '../enemies/damage.js';
import { all } from '../enemies/roster.js';
import { readOnly, rnd } from '../util.js';
import { ground, inPit, isFloor } from '../world/level.js';
import { skill } from './levels.js';

/** @typedef {import('../../types/enemies').Game} Game */
/** `t`: its age, `life`: how old it gets, in seconds. `trail`: you laid it by rolling. `p`: its own random number. @typedef {{x: number, y: number, z: number, t: number, life: number, trail?: boolean, p: number}} Fire */

export const MOST = 90;
const APART = 0.85; // metres between the flames of a trail
const LOOP_AGAIN = 1; // seconds between two rings of fire

/** @type {Fire[]} */
const fires = [];
let last = [99, 99]; // where the trail's last flame is
let loopWait = 0;

/** Nothing burns over a pit or off the floor. */
export function light(x, z, life, trail = false) {
  if (!isFloor(x, z) || inPit(x, z)) return;
  fires.push({ x, z, y: ground(x, z).h, t: 0, life, trail, p: rnd(0, 6) });
  if (fires.length > MOST) fires.shift();
}

export function resetFires() {
  fires.length = 0;
}

/** A new run can ring a loop at once. */
export function resetLoop() {
  loopWait = 0;
}

export const views = () => fires.map(readOnly);

/** Whether (x, z) is in flames that have burned a while, so your own fresh trail doesn't count. */
export const isBurning = (x, z) => fires.some(f => f.t > 0.7 && Math.hypot(f.x - x, f.z - z) < 1.1);

/** One step: lay the trail, let flames die, burn whoever stands in one. @param {number} dt @param {Game} game */
export function stepFires(dt, game) {
  loopWait -= dt;
  layTrail(game);
  for (const f of fires) f.t += dt;
  for (let i = fires.length; i--;) if (fires[i].t > fires[i].life) fires.splice(i, 1);
  if (fires.length) burn(dt, game);
}

/** @param {Game} game */
function layTrail(game) {
  const { x, z, air, fall } = game.marble;
  if (!skill.fire || air || fall || game.speed() < game.you.smashSpeed) return;
  if (Math.hypot(x - last[0], z - last[1]) <= APART) return;
  last = [x, z];
  light(x, z, 1.1 + 0.6 * skill.fire, true);
  if (skill.loop) closeLoop(game);
}

/** Burning ignores armor. @param {Game} game */
function burn(dt, game) {
  const reach = 0.55 + 0.17 * skill.fire;
  for (const e of all()) {
    if (e.mode || e.t <= 0.35 || (e.gone && e.kind !== 'boss')) continue;
    if (!fires.some(f => isIn(f, e, reach + 0.3 * e.s))) continue;
    e.hp -= (3.4 + 1.4 * skill.fire) * game.power() * dt * shareOf(e);
    e.awake = true;
    e.flash = Math.max(e.flash, 0.03);
    if (e.hp <= 0) smash(e, { vx: rnd(-2, 2), vy: 6, vz: rnd(-2, 2) }, ALONE, game);
  }
}

const isIn = (f, e, reach) => f.t < f.life && Math.abs(f.x - e.x) < 2 && Math.hypot(f.x - e.x, f.z - e.z) < reach;

/** How much of it a boss feels: little, and nothing through a shield or while it is away. */
function shareOf(e) {
  if (e.kind !== 'boss') return 1;
  return e.gone || (e.b.weak === 'shield' && e.shieldHp > 0) ? 0 : 0.3;
}

/* ---------- Ring of fire ---------- */

/** Did the trail just cross itself? Then burn whoever is inside. @param {Game} game */
export function closeLoop(game) {
  if (loopWait > 0) return;
  const trail = fires.filter(f => f.trail);
  const { x, z } = game.marble;
  const start = trail.findIndex((f, i) => i < trail.length - 9 && Math.hypot(f.x - x, f.z - z) < 1.3);
  if (start < 0) return;
  const loop = trail.slice(start);
  let hits = 0;
  for (const e of all()) {
    if (e.mode || !isInside(loop, e)) continue;
    hits++;
    hit(e, 5, { vx: rnd(-3, 3), vy: rnd(8, 12), vz: rnd(-3, 3) }, ALONE, game);
    light(e.x, e.z, 0.8);
  }
  if (!hits) return;
  game.effect('loop');
  loopWait = LOOP_AGAIN;
}

/** Counts how often a line from (x, z) crosses the loop: odd means inside. */
export function isInside(loop, { x, z }) {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [a, b] = [loop[i], loop[j]];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

export const forTests = fires;
