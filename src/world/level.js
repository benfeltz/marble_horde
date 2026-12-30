// The level you are on. This file keeps its data; everyone else asks or tells it through these functions.
// Layouts handed out are frozen: writing to one is an error. What changes while you play is asked for by room id.
import { clamp } from '../util.js';
import { STRENGTH } from '../depths/chains.js';
import { moodOf } from './looks.js';
import { STOREY } from './physics.js';

/** @typedef {import('../../types/world').World} World */

/** @type {World} */
let WORLD = null; // as built by dungeon.js, arena.js or slope.js
/** @type {number} */ let N;
/** @type {number} */ let HALF; // half of N, the cells per side
/** @type {World['F']} */ let F;
/** @type {World['H']} */ let H;
/** @type {World['RID']} */ let RID; // floor mask, corner heights, room id per cell
/** @type {World['PITS']} */ let PITS = [];
/** @type {World['PILLARS']} */ let PILLARS = [];
/** @type {World['D']} */ let D = null; // rooms, halls, exit and door; null in the arena
/** @type {ReturnType<typeof layoutOf>} */ let shown = null; // the frozen layouts

/** @type {WeakMap<World, ReturnType<typeof layoutOf>>} */
const layouts = new WeakMap();
const kept = new WeakMap();

let hasLedges = false; // platforms one above the other: the depths

/** How the whole level leans: metres up for each metre along x and z. Only the duel's platform does. */
const lean = { x: 0, z: 0 };

/* ---------- Coming and going ---------- */

/** Make `w` the level you are on: a freshly built one, or what `bookmark` gave you. */
export function enterWorld(w) {
  WORLD = kept.get(w) || w;
  ({ N, H, F, RID, PITS, D } = WORLD);
  PILLARS = WORLD.PILLARS || [];
  HALF = N / 2;
  hasLedges = !!WORLD.rims?.length;
  if (!layouts.has(WORLD)) layouts.set(WORLD, layoutOf(WORLD));
  shown = layouts.get(WORLD);
  tip(0, 0);
}

/** Something to give `enterWorld` later, to come back to this level. Not a copy: it stays as you left it because nobody is there. */
export function bookmark() {
  const mark = Object.freeze({});
  kept.set(mark, WORLD);
  return mark;
}

/** @template T, U @param {T[]} a @param {(x: T) => U} each @returns {readonly U[]} */
const list = (a, each) => Object.freeze((a || []).map(each));
/** @template T @param {T} o @returns {Readonly<T>} */
const copy = o => Object.freeze({ ...o });

/** @param {readonly number[] | undefined} at */
const place = at => at && Object.freeze([...at]);

/** @param {World['PITS']} holes */
const pitsOf = holes =>
  list(holes, ({ x0, x1, z0, z1, y, exit, gap, flat, overLava, out, below }) =>
    Object.freeze({ x0, x1, z0, z1, y, exit, gap, flat, overLava, out: place(out), below: place(below) }),
  );

/** @param {World} w */
function layoutOf({ D: plan, PITS: holes, ...w }) {
  const pits = pitsOf(holes);
  const rooms = list(plan?.rooms, ({ alive: _a, awake: _w, seen: _s, ...room }) => Object.freeze(room));
  return {
    pits,
    rooms,
    exit: rooms[plan?.exit.id],
    columns: list(w.PILLARS, c => Object.freeze({ ...c, y: ground(c.x, c.z).h })),
    strips: list(w.strips, copy),
    muds: list(w.muds, copy),
    ices: list(w.ices, copy),
    tracks: list(w.tracks, track => track), // frozen in rails/track.js
    carts: list(w.carts, copy),
    bowls: list(w.bowls, copy),
    rims: list(w.rims, copy),
    chains: list(w.chains, copy),
    streams: list(w.streams, stream => stream), // frozen in sewers/placing.js
    sources: list(w.sources, copy),
    drains: list(w.drains, copy),
    tunnels: list(w.tunnels, copy),
    halls: list(plan?.halls, h => Object.freeze({ ...h, a: rooms[h.a.id], b: rooms[h.b.id] })),
    stretches: list(plan?.segs, copy),
    pads: list(plan?.pads, ({ x, z, ax }) => Object.freeze({ x, z, ax })),
  };
}

/* ---------- What kind of level ---------- */

export const hasRooms = () => D !== null; // the arena and the test room have none
export const isDen = () => !!D?.den;
export const isSlope = () => !!D?.slope;
/** It draws itself, so it has no floor or walls of the usual kind. */
export const isBare = () => !!WORLD.bare;
export const isLab = () => !!WORLD.lab;
export const colours = () => WORLD.pal; // frozen in looks.js
export const stone = () => WORLD.tex;
/** Whether this is the sewers. */
export const isDark = () => !!WORLD.dark;
/** Whether this looks like the depths: its floors, and also its arena and downhill, which have no ledges (`isOverLava`). */
export const isDeep = () => !!WORLD.deep;
/** How it is lit. */
export const mood = () => moodOf(WORLD);
export const isRamp = (x, z) => WORLD.ramp(x, z);

/* ---------- The ground ---------- */

export const size = () => N; // cells per side; the middle of the level is 0, 0
export const cellIndex = (x, z) => Math.floor(z + HALF) * N + Math.floor(x + HALF);
export const isFloorCell = k => F[k] === 1;
/** Height of a corner of the grid, 0 to `size()` each way. */
export const corner = (i, j) => H[j * (N + 1) + i];

export function isFloor(x, z) {
  const i = Math.floor(x + HALF);
  const j = Math.floor(z + HALF);
  return i >= 0 && j >= 0 && i < N && j < N && F[j * N + i] === 1;
}

/** Which room a point is in, or -1. */
export const roomAt = (x, z) => (isFloor(x, z) ? RID[cellIndex(x, z)] : -1);

/** Lean the level about its middle. @param {number} x metres up for each metre along x @param {number} z */
export function tip(x, z) {
  lean.x = x;
  lean.z = z;
}

/** How it leans now. */
export const slant = () => ({ ...lean });

const gs = { h: 0, gx: 0, gz: 0 };
/** Where a platform of the depths ends above the next, the lower one simply begins. @param {number} h */
function levelAt(h) {
  gs.h = h;
  gs.gx = gs.gz = 0;
  return gs;
}

/** Height `h` and slope `gx`, `gz` at a point. Always the same object, so use it before asking again. */
export function ground(x, z) {
  const u = clamp(x + HALF, 0, N - 0.001);
  const v = clamp(z + HALF, 0, N - 0.001);
  const i = u | 0;
  const j = v | 0;
  const a = u - i;
  const b = v - j;
  const k = j * (N + 1) + i;
  const p = H[k];
  const q = H[k + 1];
  const r = H[k + N + 1];
  const s = H[k + N + 2];
  if (hasLedges && Math.max(p, q, r, s) - Math.min(p, q, r, s) > STOREY) return levelAt(Math.min(p, q, r, s));
  gs.h = (p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + s * a) * b + lean.x * x + lean.z * z;
  gs.gx = (q - p) * (1 - b) + (s - r) * b + lean.x;
  gs.gz = (r - p) * (1 - a) + (s - q) * a + lean.z;
  return gs;
}

/** On two platforms of the depths: what goes off on one doesn't reach the other. @param {{x: number, z: number}} a @param {{x: number, z: number}} b */
export function areApart(a, b) {
  if (!isOverLava()) return false;
  const [p, q] = [roomAt(a.x, a.z), roomAt(b.x, b.z)];
  return p >= 0 && q >= 0 && p !== q;
}

const LIP = 0.3; // metres
/** Is there a higher platform at x, z, for something at `from` whose foot is at `y`? Then it is a wall. @param {{x: number, z: number}} from @param {number} x @param {number} z @param {number} y */
export function isUpLedge(from, x, z, y) {
  if (!isOverLava() || !isFloor(x, z)) return false;
  return ground(x, z).h - y > (areApart(from, { x, z }) ? LIP : STOREY);
}

/* ---------- Pits, columns and terrain ---------- */

export const pits = () => shown.pits;
/** The open pit at a point, if any. A shut exit is floor. */
export function inPit(x, z) {
  for (let i = 0; i < shown.pits.length; i++) {
    const p = shown.pits[i];
    if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && !PITS[i].shut) return p;
  }
  return undefined;
}
/** Over a corridor without a floor, where only a track leads across. */
export const isGap = (x, z) => !!inPit(x, z)?.gap;
/** Within `r` of a pit or a column: nothing should be put down there. */
export const nearPit = (x, z, r) =>
  shown.pits.some(p => x > p.x0 - r && x < p.x1 + r && z > p.z0 - r && z < p.z1 + r) ||
  shown.columns.some(c => Math.hypot(x - c.x, z - c.z) < r + c.r);
/** The column a body of radius `r` touches, if any. */
export const inCol = (x, z, r) =>
  shown.columns.find(c => Math.abs(x - c.x) < r + c.r && Math.hypot(x - c.x, z - c.z) < r + c.r);

export const columns = () => shown.columns;
export const strips = () => shown.strips; // stretches of edge without a bank: vines, a web, or bare flat stone
export const muds = () => shown.muds;
export const ices = () => shown.ices;
export const tracks = () => shown.tracks; // for minecarts, and for you to ride
export const carts = () => shown.carts; // where they start
export const bowls = () => shown.bowls; // to set alight, in the depths
export const streams = () => shown.streams; // running water, there too
export const sources = () => shown.sources; // the pipes it comes out of
export const drains = () => shown.drains; // where it goes
/** Is there water within `r` metres? For placing things. @param {number} x @param {number} z @param {number} r */
export const nearWater = (x, z, r) =>
  shown.streams.some(({ points, reach }) => points.some(p => Math.hypot(p[0] - x, p[1] - z) < reach + r));
export const tunnels = () => shown.tunnels; // corridors with a vault over them
/** @param {number} x @param {number} z @param {number} r metres from its edge */
export const nearBowl = (x, z, r) => shown.bowls.some(bowl => Math.hypot(bowl.x - x, bowl.z - z) < bowl.r + r);

/* ---------- The rims of the depths ---------- */

export const rims = () => shown.rims; // round the platforms, piece by piece
/** Platforms with rims instead of walls, and lava all round: the depths. */
export const isOverLava = () => hasLedges;
/** Which piece stands on the line `at` across axis `a`, at `along`: its place in `rims()`, or -1. @param {string} a @param {number} at @param {number} along */
export const rimAt = (a, at, along) =>
  shown.rims.findIndex(r => r.a === a && Math.abs(r.at - at) < 0.1 && along >= r.from && along < r.to);

/** May a drop beside platform `room` take over this cell? The void, and what is beside a higher platform, but no floor. @param {number} x @param {number} z @param {number} room */
const isForDrop = (x, z, room) =>
  !isFloor(x, z) || roomAt(x, z) === room || (roomAt(x, z) < room && !!inPit(x, z)?.overLava);

/** The grid goes on over a drop, as level as the platform, so that everything can move there and fall. @param {import('../../types/world').Rim} rim @param {import('./plan.js').Box} drop */
function openGrid({ a, at, rm }, { x0, x1, z0, z1 }) {
  const cells = [];
  const around = [[0, 0], [-1, 0], [0, -1], [-1, -1]]; // prettier-ignore
  for (let z = z0; z <= z1; z++)
    for (let x = x0; x <= x1; x++) {
      const isFree = around.every(([i, j]) => isForDrop(x + i + 0.5, z + j + 0.5, rm));
      if ((a === 'x' ? x : z) !== at && isFree) H[(z + HALF) * (N + 1) + x + HALF] = D.rooms[rm].y;
      if (x < x1 && z < z1 && isForDrop(x + 0.5, z + 0.5, rm)) cells.push(cellIndex(x, z));
    }
  for (const k of cells) [F[k], RID[k]] = [1, rm];
}

/** What the platforms hang from. */
export const chains = () => shown.chains;

/** Only a boost hurts a chain. When it goes, so does the rim it held up. The last one of a platform always holds, and doesn't look as if it won't. @param {number} k its place in `chains()` @param {boolean} isBoost @returns {'held' | 'cracked' | 'broke'} */
function strikeChain(k, isBoost) {
  const chain = WORLD.chains[k];
  const others = WORLD.chains.filter(c => c !== chain && c.rm === chain.rm && c.strength > 0);
  if (!isBoost || !others.length) return 'held';
  chain.strength--;
  if (!chain.strength) {
    WORLD.rims.forEach((rim, i) => rim.chain === k && breakRim(i));
    if (others.length === 1) others[0].strength = STRENGTH;
  }
  shown = { ...shown, chains: list(WORLD.chains, copy) };
  layouts.set(WORLD, shown);
  return chain.strength ? 'cracked' : 'broke';
}

/** A hard hit on a piece of rim: the first cracks it, the next breaks it, and a boost breaks it at once. Where a chain holds it up, that takes the hit. @param {number} i its place in `rims()` @param {boolean} isBoost @returns {'held' | 'cracked' | 'broke'} */
export function strikeRim(i, isBoost) {
  const rim = WORLD.rims?.[i];
  if (!rim || rim.holds || rim.broken) return 'held';
  if (rim.chain !== undefined) return strikeChain(rim.chain, isBoost);
  if (isBoost || rim.cracked) {
    breakRim(i);
    return 'broke';
  }
  rim.cracked = true;
  shown = { ...shown, rims: list(WORLD.rims, copy) };
  layouts.set(WORLD, shown);
  return 'cracked';
}

/** Break a piece off for good: from then on you, and everyone else, can fall there. False if it holds or is gone already. @param {number} i its place in `rims()` */
export function breakRim(i) {
  const rim = WORLD.rims?.[i];
  if (!rim || rim.holds || rim.broken) return false;
  rim.broken = true;
  openGrid(rim, rim.drop);
  PITS.push({ ...rim.drop, y: D.rooms[rim.rm].y, overLava: true });
  shown = { ...shown, pits: pitsOf(PITS), rims: list(WORLD.rims, copy) };
  layouts.set(WORLD, shown);
  return true;
}

/* ---------- Rooms ---------- */

export const rooms = () => shown.rooms;
export const halls = () => shown.halls;
export const exitRoom = () => shown.exit;
export const stretches = () => shown.stretches; // of the downhill track
export const pads = () => shown.pads;

export const isAwake = id => D.rooms[id].awake;
export const isSeen = id => D.rooms[id].seen;
export const isClear = id => D.rooms[id].alive <= 0;

/** You rolled into a room. True the first time. */
export function wakeRoom(id) {
  const m = D.rooms[id];
  if (m.awake) return false;
  m.awake = m.seen = true;
  return true;
}

/** An enemy that must be beaten before its room is clear. Room -1 is nobody's, and the arena doesn't count. */
export function enemyJoined(id) {
  if (D && id >= 0) D.rooms[id].alive++;
}

/** True when that was the last one. */
export function enemyLeft(id) {
  if (!D || id < 0) return false;
  const left = --D.rooms[id].alive;
  if (left < 0) console.error(`Room ${id} lost more enemies than it had.`); // it may have opened too early
  return left === 0;
}

/* ---------- The way down ---------- */

const hole = () => PITS.findIndex(p => p.exit);
/** The hole to the next floor, or undefined where there is none. */
export const exitPit = () => shown.pits[hole()];
export const isExitOpen = () => PITS[hole()]?.shut === false;
export function openExit() {
  PITS[hole()].shut = false;
  D.exit.seen = true; // so the map shows it
}
export function shutExit() {
  PITS[hole()].shut = true;
}

/* ---------- The door to the arena ---------- */

/** @type {WeakMap<object, Readonly<import('../../types/world').Door & { y: number }>>} */
const doors = new WeakMap();
/** Where the door hangs, or null. `left` is which of the two tall walls, `look` which picture. */
export function door() {
  const d = D?.door;
  if (!d) return null;
  if (!doors.has(d)) {
    const { x, z, left, id, look = 0 } = d;
    doors.set(d, Object.freeze({ x, z, left, id, look, y: ground(x + (left ? 0.1 : 0), z + (left ? 0 : 0.1)).h }));
  }
  return doors.get(d);
}
export function hangDoor({ x, z, left, id }, look) {
  D.door = { x, z, left, id, look, used: false };
}
export function useDoor() {
  D.door.used = true;
}
export const isDoorUsed = () => !!D?.door?.used;
/** Unused, and its room is clear. */
export const isDoorOpen = () => !!D?.door && !D.door.used && isSeen(D.door.id) && isClear(D.door.id);

/* ---------- Tests ---------- */

/** The raw data, for `window.proto` and unit tests only; lint fails if the game uses it. */
export const forTests = {
  get WORLD() { return WORLD; },
  get PILLARS() { return PILLARS; },
  get PITS() { return PITS; },
  get D() { return D; },
  get N() { return N; },
  get F() { return F; },
  get H() { return H; },
}; // prettier-ignore
