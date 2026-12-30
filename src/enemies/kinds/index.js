// The kinds of enemy that think or shoot. Grunts, big ones and elites only walk and are made in newcomers.js; bosses are in ../boss/.
// A new special: a file here, a line in THINKERS, a pose in poses.js, a colour in ../tints.js, and a row in the picture `sprite.deep` or `sprite.locals` with its zoom in the manifest.
// A new shooter: a file here, a line in SHOOTERS, a pose, a colour, a row in `sprite.ranged` with its zoom in the manifest, if it can have armor a row in `sprite.armoured` (`armourRow`), and its place where rooms are filled (../placing.js).
// Either lives in a part of the dungeon: ../homes.js. How many share a room: ../company.js.
import { hasRooms, roomAt } from '../../world/level.js';
import { othersOf } from '../homes.js';
import * as caller from './caller.js';
import * as goblin from './goblin.js';
import * as gong from './gong.js';
import * as hookhand from './hookhand.js';
import * as knight from './knight.js';
import * as leech from './leech.js';
import * as minotaur from './minotaur.js';
import * as mole from './mole.js';
import * as plugfish from './plugfish.js';
import * as snake from './snake.js';
import * as spider from './spider.js';
import * as toad from './toad.js';
import * as turret from './turret.js';
import * as wheelback from './wheelback.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../homes.js').Home} Home */
/** @typedef {import('../../../types/enemies').Game} Game */
/** @typedef {import('../../../types/enemies').Way} Way */
/**
 * What both have. `from`: the floor it starts on in a run without parts. `s`: size. `range`: how far it shoots, metres. `row`: in the picture sheet. `h`: height of the picture.
 * `fixed`: it never moves, hardly gives when hit, and is safe to touch. `armored`: deeper ones can have armor, painted on in `armourRow` of `sprite.armoured`. @typedef {Readonly<{from: number, s: number, range: number, row: number, h: number, fixed: boolean, armored: boolean, armourRow?: number}>} ShooterStats */
/**
 * `from`: the floor it starts on in a run without parts; Infinity if it isn't in those. `sheet`: which picture sheet, `row`: where in it. `s`: size. `hp`, `sp`: health and speed against a grunt's 1. `h`: height of the picture.
 * `middle`: how far up the middle of its body is, for one that rolls, against `h`. `isWet`: it lives in water.
 * @typedef {Readonly<{from: number, sheet?: 'locals', row: number, s: number, hp: number, sp: number, h: number, middle?: number, isWet?: boolean}>} Stats
 */

/* ---------- Specials: they think for themselves, and each asks for a different way of rolling ---------- */

/** Without parts the random draws depend on the order. @type {Record<string, {stats: Stats, think: (e: Enemy, look: import('./shared.js').Look) => number, onSmashed?: (e: Enemy, how: Smashed) => void}>} */
const THINKERS = { knight, minotaur, spider, mole, snake, caller, gong, hookhand, wheelback, goblin, leech, plugfish };
/** @type {Readonly<Record<string, Stats>>} */
export const SPECIALS = Object.freeze(Object.fromEntries(Object.entries(THINKERS).map(([k, { stats }]) => [k, stats])));

export const isSpecial = e => e.kind in SPECIALS;

/** Whether you can meet that kind there. @param {string} kind a special or a shooter @param {number} floor @param {Home | null} home */
export const livesAt = (kind, floor, home) =>
  home ? othersOf(home).includes(kind) : (SPECIALS[kind] ?? SHOOTERS[kind].stats).from <= floor;

/** Which kinds a room gets in a run without parts (with them: ../company.js). The newest one always turns up on its first floor, the rest are drawn at random. @param {number} floor */
export function pickSpecials(floor) {
  const all = Object.keys(SPECIALS).filter(k => SPECIALS[k].from <= floor);
  const pack = all.filter(k => SPECIALS[k].from === floor);
  const others = all.filter(k => !pack.includes(k));
  const size = floor < 5 ? 1 : floor < 7 ? 2 : 3;
  while (pack.length < size && others.length) pack.push(...others.splice((Math.random() * others.length) | 0, 1));
  return pack;
}

/** What smashed it. `isHitByYou`: your own marble. `isStruck`: that, a body you threw or a shot; not fire, a blast or a pit. @typedef {{isHitByYou: boolean, isStruck: boolean, game: Game}} Smashed */

/** Some have a last trick, once they are thrown. @param {Enemy} e @param {Smashed} how */
export const whenSmashed = (e, how) => THINKERS[e.kind]?.onSmashed?.(e, how);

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
  return THINKERS[e.kind].think(e, { ...way, dt, room, spotted, at: Math.atan2(way.dx, way.dz), game });
}

/* ---------- Shooters ---------- */

/** `healthAt`: if it isn't a grunt's. `steer`: turns `dir`, where it will walk. @typedef {{stats: ShooterStats, shoot: (e: Enemy, way: any, dt: number, game: Game) => void, healthAt?: (depth: number) => number, steer?: (e: Enemy, d: number, dir: number[]) => void}} Shooter */
/** @type {Readonly<Record<string, Shooter>>} */
export const SHOOTERS = Object.freeze({ toad, turret });

export const isShooter = e => e.kind in SHOOTERS;
export const isFixed = e => !!SHOOTERS[e.kind]?.stats.fixed;

/** @param {Enemy} e @param {{dx: number, dz: number, d: number}} way to the marble @param {number} dt @param {Game} game */
export function shoot(e, way, dt, game) {
  const { marble } = game;
  const near = !hasRooms() || roomAt(e.x, e.z) === roomAt(marble.x, marble.z);
  if (marble.fall || !near || way.d > SHOOTERS[e.kind].stats.range) {
    e.wind = 0;
    return;
  }
  SHOOTERS[e.kind].shoot(e, way, dt, game);
}
