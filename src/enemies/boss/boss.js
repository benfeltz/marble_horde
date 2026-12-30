// How a boss fights: it rests, makes its move, is dizzy for a moment, attacks, and rests again. Its traits are in traits.js.
import * as attacks from '../attacks/attacks.js';
import { dropMine } from '../attacks/bombs.js';
import { hitShare } from './traits.js';
import { clamp, rnd } from '../../util.js';
import { inCol, roomAt } from '../../world/level.js';

/** @typedef {import('../../../types/enemies').Boss} Boss */
/** @typedef {import('../../../types/enemies').Game} Game */
/** @typedef {import('../../../types/world').Room} Room */
/** What it knows this frame. `pace` stretches its warnings: below 1 is quicker. `away`: you aren't in its room. @typedef {{dt: number, dx: number, dz: number, d: number, mad: boolean, pace: number, away: boolean, game: Game}} Look */

const SIZE = 3.3;
const HALF = { size: 2.3, shield: 2 }; // after it split
const SHIELD = { hits: 3, back: 7 }; // seconds until it's whole again
const BODY = 1.5; // metres from its middle that touch a column
const CLEAR = 1.52; // where it stands after that, just free of it
const CHARGE = { speed: 24, time: 1.5 };
const ROLL = { speed: 12.5, time: 3.4, steer: 2.2 };
const LEAP = { height: 7, reach: 3.4 };
const BLINK_REACH = 3;
const PULL = { reach: 5, from: 17, force: 17, time: 1.9 };
const MOST_HELPERS = 9;
const OVERHEAD = 1; // metres up: you roll under it

/* ---------- Making one ---------- */

/** Turn a new enemy into a boss. `tier`: 1 for the first one, on floor 3. @param {import('../../../types/enemies').Enemy} e @param {Room} m @returns {Boss} */
export function makeBoss(e, b, m, tier) {
  const hp = tier > 1 ? 18 + 12 * tier : 21;
  const body = { b, m, s: SIZE, hp, mhp: hp, arm: 0, shieldHp: SHIELD.hits, yo: 0, face: Math.PI / 4 };
  return Object.assign(e, body, { st: 'rest', tm: 1.6, cyc: 0 });
}

/** One of the two that a splitting boss leaves. `side`: -1 or 1. @param {Boss} e @param {Boss} parent */
export function makeHalf(e, parent, side) {
  const { b, m } = parent;
  const hp = parent.mhp * (b.weak === 'shield' || b.weak === 'thick' ? 0.2 : 0.3);
  const x = clamp(parent.x + side * 3, m.cx - m.hx + 2.5, m.cx + m.hx - 2.5);
  Object.assign(e, { x, y: parent.y, z: parent.z, half: true, s: HALF.size, hp, mhp: hp, shieldHp: HALF.shield });
  Object.assign(e, { awake: true, seen: true, tm: side > 0 ? 0.8 : 2 }); // they take turns
}

/** How much of a hit from x, z would get through now. @param {Boss} e */
function shareOf(e, { x, z }, isFast) {
  if (e.b.weak === 'shield') return e.shieldHp <= 0 ? 1.15 : 0;
  const angle = Math.atan2(x - e.x, z - e.z) - e.face;
  return hitShare(e.b.weak, { angle, dizzy: e.st === 'dizzy', fast: isFast });
}

/** Whether you could hurt it now by rolling into it, which is when it has a golden edge. @param {Boss} e @param {{x: number, z: number}} you @param {boolean} isFast near your top speed */
export const isOpen = (e, you, isFast) => !e.mode && !e.gone && !(e.yo > OVERHEAD) && shareOf(e, you, isFast) >= 1;

/** How much of a hit gets through. 0: the shield took it, and has one less left. @param {Boss} e */
export function takeHit(e, you, isFast) {
  const share = shareOf(e, you, isFast);
  if (!share && --e.shieldHp <= 0) e.shieldT = SHIELD.back;
  return share;
}

/* ---------- Getting about ---------- */

const isInside = (m, x, z, margin) =>
  x > m.cx - m.hx + margin && x < m.cx + m.hx - margin && z > m.cz - m.hz + margin && z < m.cz + m.hz - margin;

/** The nearest point in the room, `margin` metres from its edge. */
const inside = (m, x, z, margin) => ({
  x: clamp(x, m.cx - m.hx + margin, m.cx + m.hx - margin),
  z: clamp(z, m.cz - m.hz + margin, m.cz + m.hz - margin),
});

/** Columns are solid to a boss too (the arena has both): the nearest spot beside the one it would stand in, or null. */
function clearOf(x, z) {
  const c = inCol(x, z, BODY);
  if (!c) return null;
  const l = Math.hypot(x - c.x, z - c.z) || 0.01;
  const [nx, nz] = [(x - c.x) / l, (z - c.z) / l];
  const out = c.r + CLEAR;
  return { x: c.x + nx * out, z: c.z + nz * out, nx, nz };
}

function begin(e, state, seconds) {
  e.st = state;
  e.tm = seconds;
}

function turn(e, { dx, dz, dt }, rate) {
  const a = Math.atan2(dx, dz) - e.face;
  e.face += clamp(Math.atan2(Math.sin(a), Math.cos(a)), -rate * dt, rate * dt);
}

/** One step at vx, vz. It bounces off the room's edge, and a column stops a charge and turns a roll like a wall; a graze slides past. Returns whether it hit. @param {Boss} e */
function step(e, vx, vz, dt) {
  let hit = false;
  const [x, z] = [e.x + vx * dt, e.z + vz * dt];
  if (isInside(e.m, x, e.z, 2)) e.x = x;
  else [hit, e.ux] = [true, -e.ux];
  if (isInside(e.m, e.x, z, 2)) e.z = z;
  else [hit, e.uz] = [true, -e.uz];
  const spot = clearOf(e.x, e.z);
  if (!spot) return hit;
  [e.x, e.z] = [spot.x, spot.z];
  const into = e.ux * spot.nx + e.uz * spot.nz;
  if (into >= -0.3) return hit;
  e.ux -= 2 * into * spot.nx;
  e.uz -= 2 * into * spot.nz;
  return true;
}

/** Choose where to land, and mark it. @param {Boss} e */
function landAt(e, x, z, reach) {
  let spot = inside(e.m, x, z, 2.5);
  spot = clearOf(spot.x, spot.z) || spot;
  [e.x1, e.z1] = [spot.x, spot.z];
  attacks.mark(e.x1, e.z1, reach, e.tm);
}

/** Volatile ones drop these as they move. @param {Boss} e @param {Look} look */
function layMines(e, { dt, game }) {
  if (e.b.twist !== 'mines') return;
  e.mt = (e.mt || 0) - dt;
  if (e.mt > 0) return;
  e.mt = 0.55;
  dropMine(e.x, game.groundY(e.x, e.z), e.z);
}

/* ---------- Its moves, from `rest` ---------- */

/** @type {Record<string, (e: Boss, look: Look) => void>} */
const MOVE = {
  charge: (e, { pace }) => begin(e, 'aim', 0.95 * pace),
  roll: (e, { pace }) => begin(e, 'aim', 0.8 * pace),
  hop(e, { pace, game: { marble: M } }) {
    begin(e, 'leap', 1.05 * pace);
    Object.assign(e, { x0: e.x, z0: e.z, T: e.tm });
    landAt(e, M.x + M.vx * 0.35, M.z + M.vz * 0.35, LEAP.reach);
  },
  blink(e, { pace, game: { marble: M } }) {
    begin(e, 'gone', 1.05 * pace);
    const a = rnd(0, 7);
    landAt(e, M.x + M.vx * 0.4 + Math.cos(a) * 1.5, M.z + M.vz * 0.4 + Math.sin(a) * 1.5, BLINK_REACH);
  },
};

/** Every other time, unless the room is full. @param {Boss} e @param {Game} game */
function callHelpers(e, game) {
  if (e.b.twist !== 'summon' || e.cyc % 2 !== 1) return;
  if (game.enemies().filter(o => o.rm === e.m.id && !o.mode).length >= MOST_HELPERS) return;
  game.effect('call');
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + e.face;
    const [x, z] = [e.x + Math.cos(a) * 3.2, e.z + Math.sin(a) * 3.2];
    if (isInside(e.m, x, z, 1.5)) game.addHelper(x, z, e.m.id);
  }
}

/* ---------- Its attacks, at the end of `wind`. Each says how many seconds it takes ---------- */

/** @type {Record<string, (e: Boss, look: Look) => number>} */
const ATTACK = {
  rings(e, { dx, dz, mad }) {
    const n = mad ? 3 : 2;
    for (let i = 0; i < n; i++) attacks.ring(e.x, e.z, i, Math.atan2(dx, dz) + rnd(0.95, 1.6) * (i % 2 ? 1 : -1)); // the way out swaps sides
    return n * attacks.RING_EVERY + 0.6;
  },
  lobs(e, { mad, game }) {
    const n = (mad ? 8 : 5) + (e.half ? 0 : 1);
    const { x, z, vx, vz } = game.marble;
    for (let i = 0; i < n; i++) {
      const to = scatter(e.m, { x: x + vx * 0.5, z: z + vz * 0.5 }, i ? [2, 6] : null, 1);
      attacks.lob({ x: e.x, y: e.y + 3, z: e.z }, to, { r: 1.8, time: 1.2 + i * 0.12 });
    }
    game.effect('lob');
    return 1.6;
  },
  fire(e, { mad, game }) {
    for (let i = 0; i < (mad ? 7 : 5); i++) {
      const { x, z } = scatter(e.m, game.marble, i ? [3, 8] : null, 1.5);
      attacks.fire(x, z);
    }
    return 1.4;
  },
  pull(e, { pace }) {
    attacks.mark(e.x, e.z, PULL.reach, PULL.time * pace);
    return PULL.time * pace;
  },
};

/** A spot in the room some way from x, z, or right on it without `range`. */
function scatter(m, { x, z }, range, margin) {
  const a = rnd(0, 7);
  const out = range ? rnd(range[0], range[1]) : 0;
  return inside(m, x + Math.cos(a) * out, z + Math.sin(a) * out, margin);
}

/* ---------- What it does in each state ---------- */

/** @type {Record<string, (e: Boss, look: Look) => void>} */
const STATE = {
  rest(e, look) {
    const { dx, dz, d, dt, mad, away, game } = look;
    const speed = mad ? 4 : 2.4;
    turn(e, look, 2.2);
    if (!away) step(e, (dx / d) * speed, (dz / d) * speed, dt);
    if (e.tm > 0) return;
    if (away) {
      e.tm = 0.4;
      return;
    }
    callHelpers(e, game);
    e.ux = dx / d;
    e.uz = dz / d;
    e.cyc++;
    MOVE[e.b.move](e, look);
  },
  aim(e, { game }) {
    e.face = Math.atan2(e.ux, e.uz);
    if (e.tm > 0) return;
    begin(e, 'run', e.b.move === 'charge' ? CHARGE.time : ROLL.time);
    game.effect('run');
  },
  run(e, look) {
    layMines(e, look);
    if (e.b.move === 'charge') charge(e, look);
    else roll(e, look);
  },
  leap(e, look) {
    layMines(e, look);
    const u = clamp(1 - e.tm / e.T, 0, 1);
    e.x = e.x0 + (e.x1 - e.x0) * u;
    e.z = e.z0 + (e.z1 - e.z0) * u;
    e.yo = Math.sin(Math.PI * u) * LEAP.height;
    if (e.tm > 0) return;
    e.yo = 0;
    look.game.slam(e.x, e.z, LEAP.reach);
    begin(e, 'dizzy', 1.6);
  },
  gone(e, look) {
    if (e.tm > 0) return;
    const { marble, slam } = look.game;
    [e.x, e.z] = [e.x1, e.z1];
    e.face = Math.atan2(marble.x - e.x, marble.z - e.z);
    slam(e.x, e.z, BLINK_REACH);
    layMines(e, look);
    begin(e, 'dizzy', 1.6);
  },
  dizzy(e, { pace }) {
    e.stun = 0.15;
    if (e.tm <= 0) begin(e, 'wind', 0.75 * pace);
  },
  wind(e, look) {
    turn(e, look, 4);
    if (e.tm <= 0) begin(e, 'cast', ATTACK[e.b.attack](e, look));
  },
  cast(e, look) {
    if (e.b.attack === 'pull') pullIn(e, look);
    if (e.tm <= 0) begin(e, 'rest', (1.1 + (e.b.weak === 'dizzy' ? 0 : 0.3)) * look.pace);
  },
};

/** Straight on until it hits something. @param {Boss} e @param {Look} look */
function charge(e, { dt, game }) {
  e.face = Math.atan2(e.ux, e.uz);
  const hit = step(e, e.ux * CHARGE.speed, e.uz * CHARGE.speed, dt);
  if (!hit && e.tm > 0) return;
  game.effect('crash');
  begin(e, 'dizzy', 1.9);
}

/** Bends towards you and bounces off the walls. @param {Boss} e @param {Look} look */
function roll(e, { dx, dz, d, dt, game }) {
  e.ux += (dx / d) * (ROLL.steer * dt);
  e.uz += (dz / d) * (ROLL.steer * dt);
  const l = Math.hypot(e.ux, e.uz);
  e.ux /= l;
  e.uz /= l;
  if (step(e, e.ux * ROLL.speed, e.uz * ROLL.speed, dt)) {
    game.effect('bounce');
  }
  e.face += dt * 14;
  if (e.tm <= 0) begin(e, 'dizzy', 2);
}

/** @param {Boss} e @param {Look} look */
function pullIn(e, { dx, dz, d, dt, game }) {
  if (d < PULL.from) game.pull((-dx / d) * PULL.force * dt, (-dz / d) * PULL.force * dt);
  if (e.tm <= 0) game.slam(e.x, e.z, PULL.reach);
}

/** @param {Boss} e @param {number} dt @param {Game} game */
export function stepBoss(e, dt, game) {
  e.kx = e.kz = 0; // nothing pushes it
  if (!e.awake) return;
  if (!e.seen) {
    e.seen = true;
    game.meetBoss(e);
  }
  if (game.isFrozen()) dt *= 0.35;
  if (game.isSlowed()) dt *= 0.45;
  if (e.b.weak === 'shield' && e.shieldHp <= 0) {
    e.shieldT -= dt;
    if (e.shieldT <= 0) e.shieldHp = e.half ? HALF.shield : SHIELD.hits;
  }
  e.tm -= dt;
  e.yo = 0;
  STATE[e.st](e, lookFor(e, dt, game));
  e.gone = e.st === 'gone';
  e.y = game.groundY(e.x, e.z) + e.yo;
}

/** A raging one that is badly hurt: quicker, and it glows. */
export const isMad = e => e.b.twist === 'rage' && e.hp < e.mhp * 0.55;

/** @param {Boss} e @param {number} dt @param {Game} game @returns {Look} */
function lookFor(e, dt, game) {
  const { x, z, fall } = game.marble;
  const [dx, dz] = [x - e.x, z - e.z];
  const mad = isMad(e);
  const pace = (mad ? 0.62 : 1) * (game.depth() < 4 ? 1.25 : 1); // the first one gives you more time
  return { dt, dx, dz, d: Math.hypot(dx, dz) || 1, mad, pace, away: !!fall || roomAt(x, z) !== e.m.id, game };
}
