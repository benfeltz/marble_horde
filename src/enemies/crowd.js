// One step for every enemy: walk, push apart, meet the edges, then meet the marble.
import { ground, inCol, inPit, isFloor, isOverLava, isSlope, isUpLedge, hasRooms, roomAt } from '../world/level.js';
import { DRIFT, waterAt } from '../sewers/water.js';
import { iceAt, mudAt, strike, vineAt } from '../world/surfaces.js';
import { stepBoss } from './boss/boss.js';
import { touch } from './contact.js';
import { ALONE, hit, smash } from './damage.js';
import { fly } from './flying.js';
import { SHOOTERS, isFixed, isShooter, isSpecial, shoot, think } from './kinds/index.js';
import { quit } from './kinds/shared.js';
import { canReach, pointToMarble } from './paths.js';
import * as roster from './roster.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../types/enemies').Boss} Boss */
/** @typedef {import('../../types/enemies').Game} Game */
/** The way to the marble, and how far. @typedef {{dx: number, dz: number, d: number}} Way */
/** Where it is heading, metres a second, not counting the push it slides from (`kx`, `kz`). @typedef {{mx: number, mz: number, v: number}} Walk */

const FALLS = 16; // metres a second
const APPEAR = 0.35; // seconds before a new one does anything
const DIRECT = 9; // metres: this near, it comes straight at you
const EDGE = 0.8; // metres it keeps from a gap
const SLAM = 11; // metres a second into an edge or column that hurts
const WAY_OUT = { x: 0, z: 0, r: 3 }; // the arena's open hole, which it walks round

/** @param {number} dt @param {Game} game */
export function stepCrowd(dt, game) {
  const speed = game.speed();
  const list = roster.all();
  for (let i = 0; i < list.length; i++) {
    const e = list[i]; // it can grow on the way: halves of a split one, a boss's helpers
    e.t += dt;
    if (e.self) continue;
    if (e.mode) fly(e, dt, game);
    else if (e.t >= APPEAR && !stepOne(e, speed, dt, game)) return;
  }
  roster.removeDead();
}

/** False once the run is over, which ends the step for everyone. @param {Enemy} e @param {Game} game */
function stepOne(e, speed, dt, game) {
  const { marble } = game;
  const [dx, dz] = [marble.x - e.x, marble.z - e.z];
  const way = { dx, dz, d: Math.hypot(dx, dz) || 1 };
  e.stun -= dt;
  e.flash -= dt;
  if (e.kind === 'boss') {
    stepBoss(/** @type {Boss} */ (e), dt, game);
    if (!game.isOn()) return false;
    if (e.mode) return true;
  } else {
    const walk = walkOf(e, way, dt, game);
    if (!walk) return false;
    if (!move(e, walk, way, dt, game)) return true;
  }
  if (e.gone || !game.isOn() || marble.fall) return true;
  touch(e, speed, game);
  return game.isOn();
}

/* ---------- Where it wants to go ---------- */

const dir = [0, 0];

/** Straight at you in the same room, otherwise along the shortest way. @param {Enemy} e @param {Way} way @param {Game} game */
function follow(e, { dx, dz, d }, { marble }) {
  dir[0] = dx / d;
  dir[1] = dz / d;
  if (!hasRooms() || d < DIRECT) return;
  const room = roomAt(e.x, e.z);
  if (room >= 0 && room === roomAt(marble.x, marble.z)) return;
  if (canReach(e.x, e.z)) pointToMarble(e.x, e.z, dir);
  else dir[0] = dir[1] = 0;
}

/** Deeper is quicker. @param {Enemy} e @param {Game} game */
function paceOf(e, game) {
  const depth = game.depth();
  const base = game.enemySpeed() + ((depth - 1) * 0.1 + Math.max(0, depth - 3) * 0.25);
  return (game.isSlowed() ? 0.35 : 1) * base * e.sp;
}

/** @param {Enemy} e */
const isResting = e => !e.awake || e.stays || e.stun > 0;

/** Null when its attack has just ended the run. @param {Enemy} e @param {Way} way @param {Game} game @returns {Walk | null} */
function walkOf(e, way, dt, game) {
  const still = game.isFrozen() || isResting(e);
  if (!still && isShooter(e)) shoot(e, way, dt, game);
  let v = still || isFixed(e) ? 0 : paceOf(e, game);
  follow(e, way, game);
  if (isSpecial(e) && !still) {
    v = think(e, { ...way, dir, speed: v }, dt, game);
    if (!game.isOn()) return null;
  }
  if (v && mudAt(e.x, e.z)) v *= 0.4;
  SHOOTERS[e.kind]?.steer?.(e, way.d, dir);
  const walk = { mx: dir[0] * v, mz: dir[1] * v, v };
  if (v) drift(e, walk);
  pushApart(e, walk);
  return walk;
}

/** Running water takes them along. @param {Enemy} e @param {Walk} walk */
function drift(e, walk) {
  const water = waterAt(e.x, e.z);
  if (!water) return;
  walk.mx += water.tx * DRIFT;
  walk.mz += water.tz * DRIFT;
}

/** Every pair, every frame: fine up to about 150. @param {Enemy} e @param {Walk} walk */
function pushApart(e, walk) {
  if (!e.awake || e.gone || e.st === 'run') return;
  const others = roster.all();
  for (let j = 0; j < others.length; j++) {
    const o = others[j];
    if (o === e || o.mode || o.gone) continue;
    const x = e.x - o.x;
    const z = e.z - o.z;
    const r = 0.5 * (e.s + o.s);
    const q = x * x + z * z;
    if (q >= r * r || q <= 1e-6) continue;
    const l = Math.sqrt(q);
    const push = ((r - l) / l) * 9;
    walk.mx += x * push;
    walk.mz += z * push;
  }
}

/* ---------- What is in its way ---------- */

/** False if a slam or a pit took it. One smashed by your Second wind as it landed still counts as there, so you bounce off it. @param {Enemy} e @param {Walk} walk @param {Way} way @param {Game} game */
function move(e, walk, way, dt, game) {
  const isAtEdge = isAtGap(e, walk);
  if (isAtEdge) walk.mx = walk.mz = 0;
  let stopped = slide(e, walk, dt) || (isAtEdge && e.st === 'run'); // a charge ends there as it does at a wall
  if (!e.gone && roundPost(e, walk, way, dt, game)) stopped = true;
  if (stopped && hitVine(e, game)) stopped = false;
  if (stopped && crash(e, game)) return false;
  const grip = Math.exp(-(iceAt(e.x, e.z) ? 1 : 5) * dt);
  e.kx *= grip;
  e.kz *= grip;
  if (e.awake && !isSpecial(e)) e.face = Math.atan2(way.dx, way.dz);
  if (!e.gone && inPit(e.x, e.z)) {
    e.fell = Math.hypot(e.kx, e.kz) < 3; // walked in by itself
    smash(e, { vx: walk.mx * 0.5, vy: 0, vz: walk.mz * 0.5 }, ALONE, game);
    e.mode = 2;
    return false;
  }
  e.y = heightOf(e, dt);
  return true;
}

/** On the ground, or on its way down a ledge. @param {Enemy} e @param {number} dt */
function heightOf(e, dt) {
  const { h } = ground(e.x, e.z);
  return isOverLava() ? Math.max(h, e.y - FALLS * dt) : h;
}

/** It never walks into a gap, off a broken rim or into any pit downhill by itself, but can be thrown in. One that charges can be lured over a rim. @param {Enemy} e @param {Walk} walk */
function isAtGap(e, { mx, mz }) {
  const v = Math.hypot(mx, mz) || 1;
  const x = e.x + (mx / v) * EDGE;
  const z = e.z + (mz / v) * EDGE;
  const ahead = isFloor(x, z) ? inPit(x, z) : (inPit(x, e.z) ?? inPit(e.x, z)); // past a corner it would slide along one side
  return !!ahead?.gap || (isSlope() && !!ahead) || (!!ahead?.overLava && e.st !== 'run');
}

/** True if the edge stopped it. @param {Enemy} e @param {Walk} walk */
function slide(e, { mx, mz }, dt) {
  const x = e.x + (mx + e.kx) * dt;
  const z = e.z + (mz + e.kz) * dt;
  let stopped = false;
  const isOpen = (atX, atZ) => isFloor(atX, atZ) && !isUpLedge(e, atX, atZ, e.y);
  if (isOpen(x + Math.sign(x - e.x) * 0.5, e.z)) e.x = x;
  else stopped = true;
  if (isOpen(e.x, z + Math.sign(z - e.z) * 0.5)) e.z = z;
  else stopped = true;
  return stopped;
}

/** Slides round a column or the way out. True if it hit it square on. @param {Enemy} e @param {Walk} walk @param {Way} way @param {Game} game */
function roundPost(e, { mx, mz, v }, { dx, dz }, dt, game) {
  const wide = 0.4 * e.s;
  const atHole = () => game.isWayOutOpen() && Math.hypot(e.x, e.z) < WAY_OUT.r + wide;
  const post = inCol(e.x, e.z, wide) || (atHole() && WAY_OUT);
  if (!post) return false;
  const a = e.x - post.x;
  const b = e.z - post.z;
  const l = Math.hypot(a, b) || 0.01;
  const out = post.r + wide;
  e.x = post.x + (a / l) * out;
  e.z = post.z + (b / l) * out;
  if (post === WAY_OUT) {
    const round = ((a * dz - b * dx < 0 ? 1 : -1) * v * 0.7 * dt) / l;
    e.x += b * round;
    e.z -= a * round;
  }
  return (mx + e.kx) * a + (mz + e.kz) * b < -0.5 * l * Math.hypot(mx + e.kx, mz + e.kz);
}

/** Thrown into a vine it springs back, and a web holds it. @param {Enemy} e @param {Game} game */
function hitVine(e, game) {
  const edge = Math.hypot(e.kx, e.kz) > 4 && vineAt(e.x, e.z, 0.6 + 0.4 * e.s);
  if (!edge) return false;
  const { nx, nz, o } = edge;
  const into = e.kx * nx + e.kz * nz;
  if (o.web) {
    e.kx = e.kz = 0;
    e.stun = Math.max(e.stun, e.big ? 1.5 : 3);
  } else if (into < 0) {
    e.kx -= 2.1 * into * nx;
    e.kz -= 2.1 * into * nz;
  }
  strike(o, game.time(), nx ? e.z : e.x);
  return true;
}

/** Into stone. True if that smashed it. @param {Enemy} e @param {Game} game */
function crash(e, game) {
  if (Math.hypot(e.kx, e.kz) > SLAM) {
    const push = { vx: -e.kx * 0.3, vy: 6, vz: -e.kz * 0.3 };
    e.kx = e.kz = 0;
    if (hit(e, 2, push, ALONE, game)) return true;
  }
  if (e.st === 'run') {
    quit(e); // one that charges and finds the edge knocks itself silly
    e.stun = 1.7;
    game.effect('dazed');
  }
  return false;
}
