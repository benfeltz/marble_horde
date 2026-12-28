// How the deep enemies think: knight, ram, spider, mole, snake and caller. Their numbers are in kinds.js.
import * as attacks from './attacks.js';
import * as graves from './graves.js';
import { layPuddle } from './slime.js';
import { clamp, rnd } from '../util.js';
import { hasRooms, inCol, inPit, isFloor, nearPit, roomAt } from '../world/level.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../types/enemies').Game} Game */
/** @typedef {import('../../types/enemies').Way} Way */
/** What it knows this frame: the way to you, whether it sees you, your room, and the angle you are at. @typedef {Way & {dt: number, room: number, spotted: boolean, at: number, game: Game}} Look */

const LEAP = { warning: 1.15, crouch: 0.55, air: 0.6, height: 3.4, reach: 1.6, tired: 1.15 };
const RAM = { warning: 0.85, run: 1.25, speed: 17, slowed: 8, line: 21 };
const MOLE = { rise: 0.95, up: 2.3, reach: 2 };
const MOST_RAISED = 6;

/** Drop whatever it was doing: hit, stunned or smashed. @param {Enemy} e */
export function quit(e) {
  if (e.mk) attacks.cancel(e.mk);
  graves.breakSpell(e);
  Object.assign(e, { mk: null, st: null, wind: 0, yo: 0, gone: false, tm: rnd(1.4, 2.6) });
}

/**
 * A knight's shield stops anything from the front, except fire and blasts (`gen` 9). A third block or a very hard hit breaks it.
 * @param {Enemy} e @param {{dmg: number, vx: number, vz: number, gen: number}} blow @param {number} time
 * @returns {'' | 'blocked' | 'broken'}
 */
export function block(e, { dmg, vx, vz, gen }, time) {
  const l = Math.hypot(vx, vz);
  if (gen >= 9 || !e.awake || e.stun > 0 || dmg >= 3 || l < 0.1) return '';
  if ((vx * Math.sin(e.face) + vz * Math.cos(e.face)) / l > -0.45) return ''; // not from the front
  e.guardT = time + 0.5;
  e.kx += vx * 0.4;
  e.kz += vz * 0.4;
  if (--e.guard > 0) return 'blocked';
  e.guard = 3;
  e.stun = 1.6;
  return 'broken';
}

/* ---------- What they share ---------- */

function turnTo(e, angle, most) {
  const turn = Math.atan2(Math.sin(angle - e.face), Math.cos(angle - e.face));
  e.face += clamp(turn, -most, most);
}

/** Back off when nearer than `near`, circle up to `most` metres, else come closer. `side`: which way round. */
function orbit(dir, d, [near, most], side) {
  const ahead = d < near ? -1 : d < most ? 0 : 1;
  const across = d < most ? side : 0;
  const [a, b] = dir;
  dir[0] = a * ahead - b * across;
  dir[1] = b * ahead + a * across;
}

const isSafe = (x, z, room) => isFloor(x, z) && !nearPit(x, z, 0.9) && (!hasRooms() || roomAt(x, z) === room);

/** Pick where you'll be in `lead` seconds, or where you are if that is no place to land. Returns whether either will do. @param {Enemy} e @param {Look} look */
function aimAhead(e, lead, look) {
  const { room } = look;
  const M = look.game.marble;
  const [x, z] = [M.x + M.vx * lead, M.z + M.vz * lead];
  const ok = isSafe(x, z, room);
  e.x1 = ok ? x : M.x;
  e.z1 = ok ? z : M.z;
  return isSafe(e.x1, e.z1, room);
}

/* ---------- One each. They return how fast it walks ---------- */

/** Slow to turn, and careful when you are beside it. @param {Enemy} e @param {Look} look */
function knight(e, { at, dt, spotted, speed }) {
  turnTo(e, at, 1.7 * dt);
  return speed * (spotted && Math.cos(at - e.face) < 0.3 ? 0.35 : 1);
}

/** @param {Enemy} e @param {Look} look */
function ram(e, look) {
  const { at, d, dir, dt, spotted, speed, game } = look;
  if (e.st === 'run') return charge(e, look);
  if (e.wind > 0) {
    turnTo(e, Math.atan2(e.ax, e.az), 9 * dt);
    if ((e.wind -= dt) <= 0) Object.assign(e, { wind: 0, st: 'run', tm: RAM.run });
    return 0;
  }
  e.face = at;
  if (spotted && e.tm <= 0 && d < 15 && d > 3) {
    markCharge(e, look);
    game.effect('charge');
    return 0;
  }
  if (spotted) orbit(dir, d, [5, 9], Math.sign(Math.sin(e.ph)));
  return speed;
}

/** Straight on, through its own kind if you bait it. @param {Enemy} e @param {Look} look */
function charge(e, { dir, game }) {
  [dir[0], dir[1]] = [e.ax, e.az];
  e.face = Math.atan2(e.ax, e.az);
  if (e.tm <= 0) {
    quit(e);
    e.stun = 0.7;
    return 0;
  }
  for (const o of game.enemies()) {
    if (o === e || o.mode || o.gone || o.kind !== 'grunt' || o.big) continue;
    if (Math.hypot(o.x - e.x, o.z - e.z) < 0.5 * (e.s + o.s)) game.trample(e, o);
  }
  return game.isSlowed() ? RAM.slowed : RAM.speed;
}

/** Aim a little ahead of you, and find how far the line goes. @param {Enemy} e @param {Look} look */
function markCharge(e, { dx, dz, game: { marble } }) {
  const [x, z] = [dx + marble.vx * 0.35, dz + marble.vz * 0.35];
  const l = Math.hypot(x, z) || 1;
  Object.assign(e, { wind: RAM.warning, ax: x / l, az: z / l, len: 1 });
  const isOpen = () =>
    isFloor(e.x + e.ax * (e.len + 0.5), e.z + e.az * (e.len + 0.5)) &&
    !inCol(e.x + e.ax * e.len, e.z + e.az * e.len, 0.4);
  while (e.len < RAM.line && isOpen()) e.len += 0.5;
}

/** @param {Enemy} e @param {Look} look */
function spider(e, look) {
  const { at, d, dir, spotted, speed, game } = look;
  if (e.st === 'crouch') {
    e.face = Math.atan2(e.x1 - e.x, e.z1 - e.z);
    if (e.tm <= 0) {
      Object.assign(e, { st: 'leap', tm: LEAP.air, x0: e.x, z0: e.z, gone: true });
      game.effect('leap');
    }
    return 0;
  }
  if (e.st === 'leap') return leap(e, game);
  e.face = at;
  if (spotted && e.tm <= 0 && d < 14) {
    if (!aimAhead(e, rnd(0.3, 0.9), look)) {
      e.tm = 0.4;
      return speed;
    }
    e.st = 'crouch';
    e.tm = LEAP.crouch;
    e.mk = attacks.mark(e.x1, e.z1, LEAP.reach, LEAP.warning);
    return 0;
  }
  if (spotted) orbit(dir, d, [5, 10], Math.sign(Math.sin(game.time() * 0.8 + e.ph)));
  return speed;
}

/** @param {Enemy} e @param {Game} game */
function leap(e, game) {
  const u = clamp(1 - e.tm / LEAP.air, 0, 1);
  e.x = e.x0 + (e.x1 - e.x0) * u;
  e.z = e.z0 + (e.z1 - e.z0) * u;
  e.kx = e.kz = 0;
  e.yo = Math.sin(Math.PI * u) * LEAP.height;
  if (u >= 1) {
    quit(e);
    e.stun = LEAP.tired;
    game.pound(e, LEAP.reach);
  }
  return 0;
}

/** @param {Enemy} e @param {Look} look */
function mole(e, look) {
  const { at, d, dt, spotted, speed, game } = look;
  if (e.st === 'rise') return comeUp(e, at, dt, game);
  if (e.st === 'up') {
    if (e.tm <= 0) {
      quit(e);
      e.gone = true;
      e.tm = rnd(1.2, 2.4);
    }
    return 0;
  }
  e.gone = true;
  e.face = at;
  if (!spotted || e.tm > 0 || d >= 7) return speed;
  if (!aimAhead(e, 0.55, look)) {
    e.tm = 0.3;
    return speed;
  }
  e.st = 'rise';
  e.tm = MOLE.rise;
  e.mk = attacks.mark(e.x1, e.z1, MOLE.reach, MOLE.rise);
  game.effect('dig');
  return 0;
}

/** @param {Enemy} e @param {number} at @param {number} dt @param {Game} game */
function comeUp(e, at, dt, game) {
  e.x += (e.x1 - e.x) * Math.min(1, dt * 7);
  e.z += (e.z1 - e.z) * Math.min(1, dt * 7);
  if (e.tm > 0) return 0;
  quit(e);
  Object.assign(e, { x: e.x1, z: e.z1, st: 'up', tm: MOLE.up, face: at });
  game.pound(e, MOLE.reach);
  return 0;
}

/** Circles you, winding from side to side. @param {Enemy} e @param {Look} look */
function snake(e, { d, dir, dt, spotted, speed, game }) {
  if (spotted) orbit(dir, d, [4, 8], Math.sin(e.ph) > 0 ? 1 : -1);
  const w = Math.sin(game.time() * 4.5 + e.ph) * 0.85;
  const l = Math.hypot(1, w);
  const [a, b] = dir;
  dir[0] = (a - b * w) / l;
  dir[1] = (b + a * w) / l;
  turnTo(e, Math.atan2(dir[0], dir[1]), 7 * dt);
  if (e.tm <= 0) {
    e.tm = 0.16;
    if (!inPit(e.x, e.z)) layPuddle(e.x, e.z);
  }
  return speed;
}

/** @param {Enemy} e @param {Look} look */
function caller(e, { at, d, dir, spotted, speed, game }) {
  e.face = at;
  if (e.st === 'cast') {
    if (e.tm <= 0) Object.assign(e, { st: null, tm: Math.max(3, 5 - 0.15 * game.depth()) });
    return 0;
  }
  if (spotted && e.tm <= 0) {
    const raised = game.enemies().filter(o => o.raised === e && !o.mode).length;
    if (raised < MOST_RAISED && graves.call(e)) {
      e.st = 'cast';
      e.tm = graves.SPELL;
      game.effect('raise');
      return 0;
    }
    e.tm = 0.5;
  }
  if (spotted) orbit(dir, d, [8, 13], Math.sign(Math.sin(game.time() * 0.5 + e.ph)));
  return speed;
}

const THINK = { knight, ram, spider, mole, snake, caller };

/**
 * One step of thinking. Turns `way.dir` to where it wants to go and returns how fast. Not for one that is asleep, stunned or frozen.
 * @param {Enemy} e @param {Way} way @param {number} dt @param {Game} game
 */
export function think(e, way, dt, game) {
  if (game.isSlowed()) dt *= 0.5;
  const { x, z, fall } = game.marble;
  const room = roomAt(x, z);
  const spotted = !fall && (!hasRooms() || (room >= 0 && roomAt(e.x, e.z) === room));
  e.tm -= dt;
  return THINK[e.kind](e, { ...way, dt, room, spotted, at: Math.atan2(way.dx, way.dz), game });
}
