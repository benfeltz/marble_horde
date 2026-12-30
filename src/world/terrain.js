// Vines, webs, mud, ice and flat walls in the dungeon. The reasons behind the rules are in DESIGN.md.
import { clamp } from '../util.js';
import { isBossFloor } from './boss-floors.js';
import { nearBox } from './plan.js';
import { feature } from './rooms.js';

/* Vines from floor 2, always facing more vines: another wall, or a column (columns alone from 1), so you can bounce between them.
   Webs from 4, one a floor (two from 7), only on tall walls with the whole room in front; also in half of the boss rooms from 6.
   Mud or ice from 5: one patch a room, two rooms a floor, on level ground. Bare flat walls from 2.
   Nothing in the start room, and no vines or webs where a throw could end in a pit. */
const FROM = { vineWall: 2, flat: 2, web: 4, patch: 5, bossWeb: 6 };
const LONGEST = 10;

const isSafe = m => m.kind !== 'jump' && m.kind !== 'twin';
const oneOrTwo = () => 1 + ((Math.random() * 2) | 0);

function shuffle(a) {
  for (let i = a.length; --i > 0;) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The same columns and walls, but neither vines nor webs on them, so nothing throws you. @param {Pick<import('../../types/world').World, 'PILLARS' | 'strips'>} world */
export function withoutThrowers({ PILLARS, strips }) {
  const bare = list => (list ?? []).map(thing => ({ ...thing, vine: false, web: false }));
  return { PILLARS: bare(PILLARS), strips: bare(strips) };
}

/** The longest stretch from `lo` to `hi` that no corridor opens into. */
function widestGap(halls, a, at, lo, hi) {
  let free = [[lo + 4, hi - 4]];
  for (const c of halls) {
    const [p0, p1, q0, q1] = a === 'x' ? [c.x0, c.x1, c.z0, c.z1] : [c.z0, c.z1, c.x0, c.x1];
    if (at < p0 - 0.1 || at > p1 + 0.1 || q1 < lo || q0 > hi) continue;
    free = free.flatMap(([u, v]) => [
      [u, Math.min(v, q0 - 3)],
      [Math.max(u, q1 + 3), v],
    ]);
  }
  return free.reduce((b, f) => (f[1] - f[0] > b[1] - b[0] ? f : b), [0, 0]);
}

/** Room for something on one side of a room, or null when it is taken or too short. `a` is the axis it faces, `dir` which way is in. */
function slot(site, m, a, dir) {
  if (site.used.has(m.id + a + dir)) return null;
  const [across, half, along, reach] = a === 'x' ? [m.cx, m.hx, m.cz, m.hz] : [m.cz, m.hz, m.cx, m.hx];
  const at = across - dir * half;
  const [u, v] = widestGap(site.halls, a, at, along - reach, along + reach);
  if (v - u < 7) return null;
  const n = Math.min(LONGEST, v - u);
  const mid = clamp(along, u + n / 2, v - n / 2);
  return { a, at, in: dir, from: mid - n / 2, to: mid + n / 2, rm: m.id };
}
const tallSlots = (site, m) => shuffle([slot(site, m, 'x', 1), slot(site, m, 'z', 1)].filter(Boolean));
const allSlots = (site, m) =>
  shuffle(['x', 'z'].flatMap(a => [slot(site, m, a, 1), slot(site, m, a, -1)]).filter(Boolean));

function put(site, s, what) {
  site.strips.push({ ...s, ...what });
  site.used.add(s.rm + s.a + s.in);
}
const isBare = (site, m) => !site.strips.some(s => s.rm === m.id);

/** Try rooms in turn until `n` of them took something. Returns how many are still wanted. */
function inRooms(rooms, n, tryRoom) {
  for (const m of rooms) {
    if (!n) break;
    if (tryRoom(m)) n--;
  }
  return n;
}

function hangWebs(site, side) {
  const { floor, exit } = site;
  const hang = m => {
    const s = tallSlots(site, m)[0];
    if (s) put(site, s, { web: true });
    return s;
  };
  if (floor >= FROM.web) inRooms(side.filter(isSafe), floor >= 7 ? 2 : 1, hang);
  if (isBossFloor(floor) && floor >= FROM.bossWeb && Math.random() < 0.5) hang(exit);
}

/** Two vine walls face to face. */
function vinePair(site, m) {
  const facing = ['x', 'z']
    .map(a => [slot(site, m, a, 1), slot(site, m, a, -1)])
    .filter(([p, q]) => p && q && Math.min(p.to, q.to) - Math.max(p.from, q.from) > 5);
  const pair = shuffle(facing)[0];
  for (const s of pair || []) put(site, s, { vine: true });
  return pair;
}

/** No room for a pair: a vine wall facing a vine column does the same job. */
function vineAndColumn(site, m) {
  const { PITS, PILLARS, halls } = site;
  for (const s of allSlots(site, m)) {
    const t = (s.from + s.to) / 2;
    const d = s.at + s.in * 9;
    const [x, z] = s.a === 'x' ? [d, t] : [t, d];
    if (PITS.some(p => nearBox(p, x, z, 4)) || halls.some(c => nearBox(c, x, z, 3))) continue;
    if (PILLARS.some(c => Math.hypot(c.x - x, c.z - z) < 5)) continue;
    const own = PILLARS.filter(c => c.rm === m.id);
    if (own.length > 1) PILLARS.splice(PILLARS.indexOf(own[0]), 1);
    PILLARS.push({ x, z, r: 0.95, rm: m.id, vine: true });
    put(site, s, { vine: true });
    return true;
  }
  return false;
}

function growVineWalls(site, side) {
  const free = m => isSafe(m) && isBare(site, m);
  const left = inRooms(side, oneOrTwo(), m => free(m) && vinePair(site, m));
  inRooms(side, left, m => free(m) && vineAndColumn(site, m));
}

function flattenWalls(site, side) {
  for (const m of side) {
    if (Math.random() >= 0.35) continue;
    const s = allSlots(site, m)[0];
    if (s) put(site, s, {});
  }
}

/** One column on every floor wears vines, and some of the others, unless a throw could end in a pit. */
function growVineColumns({ rooms, PITS, PILLARS }) {
  const byPit = c => PITS.some(p => Math.hypot(c.x - (p.x0 + p.x1) / 2, c.z - (p.z0 + p.z1) / 2) < 9);
  shuffle(PILLARS.filter(c => isSafe(rooms[c.rm]) && !byPit(c))).forEach((c, i) => {
    if (i === 0 || Math.random() < 0.4) c.vine = true;
  });
}

/** Level ground only: you can't climb out of a dip without speed or grip. */
function isLevel(m, x, z, r) {
  const hs = [];
  for (let a = 0; a < 6.28; a += 0.314)
    for (const k of [0, 0.4, 0.7, 1.05])
      hs.push(feature(m, x - m.cx + Math.cos(a) * r * k, z - m.cz + Math.sin(a) * r * k));
  return Math.max(...hs) - Math.min(...hs) <= 0.2;
}

function pourPatch(site, m) {
  const { PITS, PILLARS, halls } = site;
  const r = 2.7 + Math.random() * 0.8;
  const patches = site.floor >= 7 && Math.random() < 0.5 ? site.ices : site.muds;
  const isClear = (x, z) =>
    !PITS.some(p => nearBox(p, x, z, r + 2)) &&
    !PILLARS.some(c => Math.hypot(c.x - x, c.z - z) < r + 2) &&
    !halls.some(c => nearBox(c, x, z, r + 2.5)) &&
    !(m.kind === 'jump' && Math.hypot(m.cx - x, m.cz - z) < r + 8);
  for (let t = 0; t < 150; t++) {
    const x = m.cx + (Math.random() * 2 - 1) * (m.hx - r - 3);
    const z = m.cz + (Math.random() * 2 - 1) * (m.hz - r - 3);
    if (!isClear(x, z) || !isLevel(m, x, z, r)) continue;
    patches.push({ x, z, r, rm: m.id });
    return true;
  }
  return false;
}

/** Decides what grows on a floor. Adds to PILLARS, and can swap one column for another. */
export function growTerrain({ floor, rooms, halls, exit, PITS, PILLARS }) {
  const site = { floor, rooms, halls, exit, PITS, PILLARS, strips: [], muds: [], ices: [], used: new Set() };
  const side = shuffle(rooms.filter(m => m.id && m !== exit));
  hangWebs(site, side);
  if (floor >= FROM.vineWall) growVineWalls(site, side);
  if (floor >= FROM.flat) flattenWalls(site, side);
  growVineColumns(site);
  if (floor >= FROM.patch) inRooms(side, oneOrTwo(), m => pourPatch(site, m));
  return { strips: site.strips, muds: site.muds, ices: site.ices };
}
