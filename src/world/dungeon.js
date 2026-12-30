// The dungeon's floors: big rooms on a 3x3 layout, joined by half-pipe corridors, each step from the start a bit lower.
// Every room is built round something to roll on. The last room is a funnel with the hole to the next floor.
import { blankPlan, fill, nearBox, raise } from './plan.js';
import { KINDS, feature } from './rooms.js';
import { isBossFloor, stoneOf } from './boss-floors.js';
import { PALETTES } from './looks.js';
import { bankLeft, spin } from './shapes.js';
import { growTerrain } from './terrain.js';
import { clamp } from '../util.js';

export const BOSS_ROOM = 15; // metres from the middle of a boss's room to its edge
const CELL = 38; // metres from room to room
const [WIDE, BRIDGE, PIPE] = [5, 4, 3]; // metres from a corridor's middle to its edge; a sewer's are banked all the way, like the lower half of a pipe
const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const joins = (link, a, b) => link.includes(a) && link.includes(b);

function newRoom(gx, gz, from, id, cell) {
  const h = (cell * 3) / 2;
  const m = { gx, gz, hx: int(11, 14), hz: int(11, 14) };
  m.cx = gx * cell + cell / 2 - h + int(-2, 2);
  m.cz = gz * cell + cell / 2 - h + int(-2, 2);
  const depth = from ? from.depth + 1 : 0;
  return Object.assign(m, {
    depth,
    rot: int(0, 3),
    kind: 'start',
    seen: !from,
    awake: false,
    alive: 0,
    id,
    y: -1.6 * depth,
  });
}

/** The squares next to a room on the 3x3 layout. */
const beside = m =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [m.gx + a, m.gz + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < 3 && b < 3); // prettier-ignore

/** What each room but the first has to roll on, all different as far as they go. @param {import('../../types/world').LiveRoom[]} rooms @param {import('../../types/world').LiveRoom} exit */
export function nameKinds(rooms, exit) {
  exit.kind = 'exit';
  const kinds = [...KINDS].sort(() => Math.random() - 0.5);
  for (const m of rooms) if (m.kind === 'start' && m.id) m.kind = kinds[m.id % kinds.length];
}

/** Which rooms there are, and which are joined. */
function layRooms(floor, hasShortcut, cell) {
  const rooms = [];
  const links = [];
  const used = {};
  const want = Math.min(8, 4 + floor);
  const add = (gx, gz, from) => {
    const m = newRoom(gx, gz, from, rooms.length, cell);
    used[gx + ',' + gz] = m;
    rooms.push(m);
    if (from) links.push([from, m]);
  };
  add(int(0, 2), int(0, 2));
  while (rooms.length < want) {
    const m = Math.random() < 0.65 ? rooms[rooms.length - 1] : rooms[int(0, rooms.length - 1)];
    const free = beside(m).filter(c => !used[c]);
    if (free.length) add(...free[int(0, free.length - 1)], m);
  }
  const exit = rooms.reduce((a, b) => (b.depth >= a.depth ? b : a));
  if (isBossFloor(floor)) exit.hx = exit.hz = BOSS_ROOM;
  nameKinds(rooms, exit);
  const shortcuts = rooms.flatMap(a =>
    beside(a)
      .map(c => used[c])
      .filter(b => b && b.id > a.id && b !== exit && a !== exit && !links.some(l => joins(l, a, b)))
      .map(b => [a, b]),
  );
  if (hasShortcut && shortcuts.length) links.push(shortcuts[int(0, shortcuts.length - 1)]); // one shortcut, so it isn't all dead ends
  return { rooms, links, exit, across: cell * 3 };
}

/** `half`: metres from its middle to its edge. */
function hallOf([p, q], half) {
  const flat = p.gz === q.gz;
  const [a, b] = (flat ? p.gx > q.gx : p.gz > q.gz) ? [q, p] : [p, q];
  const c = Math.round(flat ? (a.cz + b.cz) / 2 : (a.cx + b.cx) / 2);
  return flat
    ? { x0: a.cx + a.hx, x1: b.cx - b.hx, z0: c - half, z1: c + half, flat, a, b }
    : { x0: c - half, x1: c + half, z0: a.cz + a.hz, z1: b.cz - b.hz, flat, a, b };
}

const boxOf = m => ({ x0: m.cx - m.hx, x1: m.cx + m.hx, z0: m.cz - m.hz, z1: m.cz + m.hz });

function digPits(rooms) {
  const PITS = [];
  for (const m of rooms) {
    const pit = ([u0, u1, v0, v1], more) => {
      const a = spin(m.rot, u0, v0);
      const b = spin(m.rot, u1, v1);
      const x = [m.cx + Math.min(a[0], b[0]), m.cx + Math.max(a[0], b[0])];
      const z = [m.cz + Math.min(a[1], b[1]), m.cz + Math.max(a[1], b[1])];
      PITS.push({ x0: x[0], x1: x[1], z0: z[0], z1: z[1], y: m.y, ...more });
    };
    if (m.kind === 'jump') pit([-4, 4, 0, 4]);
    if (m.kind === 'twin') {
      pit([-7, -3, -2, 2]);
      pit([3, 7, -2, 2]);
    }
    if (m.kind === 'exit') pit([-2, 2, -2, 2], { y: m.y - 2, exit: true, shut: true });
  }
  return PITS;
}

/** A few columns to bank off and hide behind: none where you arrive, none by the hole or the boss, never by a pit or a ramp. */
function raiseColumns(rooms, exit, PITS) {
  return rooms.flatMap(m => {
    const mine = [];
    if (!m.id || m === exit) return mine;
    const want = [0, 1, 1, 2][int(0, 3)];
    for (let t = 0; t < 60 && mine.length < want; t++) {
      const a = int(5, m.hx - 5) * (int(0, 1) * 2 - 1);
      const b = int(5, m.hz - 5) * (int(0, 1) * 2 - 1);
      const x = m.cx + a;
      const z = m.cz + b;
      const inRunUp = m.kind === 'jump' && Math.abs(spin(m.rot, a, b)[0]) < 5.5;
      if (inRunUp || PITS.some(p => nearBox(p, x, z, 3.5)) || mine.some(c => Math.hypot(c.x - x, c.z - z) < 8))
        continue;
      mine.push({ x, z, r: 0.95, rm: m.id });
    }
    return mine;
  });
}

/** The floor's height before the rim is banked up. */
function baseHeight(rooms, halls, x, z) {
  const m = rooms.find(r => Math.abs(x - r.cx) <= r.hx && Math.abs(z - r.cz) <= r.hz);
  if (m) return m.y + feature(m, x - m.cx, z - m.cz);
  const c = halls.find(hall => x >= hall.x0 && x <= hall.x1 && z >= hall.z0 && z <= hall.z1);
  const t = c.flat ? (x - c.x0) / (c.x1 - c.x0) : (z - c.z0) / (c.z1 - c.z0);
  return c.a.y + (c.b.y - c.a.y) * t;
}

/** Is this the ramp in front of a pit? */
const onRamp = (rooms, x, z) =>
  rooms.some(m => {
    if (m.kind !== 'jump') return false;
    const [u, v] = spin(m.rot, x - m.cx, z - m.cz);
    return Math.abs(u) < 3 && v > -7 && v < -1;
  });

/** How far onto a bridge you are, 0 in the rooms to 1 from a few metres on: the bridges are banked and the rooms are not. */
function onBridge(halls, x, z) {
  const hall = halls.find(c => nearBox(c, x, z, 0.1));
  if (!hall) return 0;
  const { flat, x0, x1, z0, z1 } = hall;
  return clamp((flat ? Math.min(x - x0, x1 - x) : Math.min(z - z0, z1 - z)) / 4, 0, 1);
}

/** `hasShortcut`: one corridor more than it needs, so you can go round in a circle. `cell`: metres from room to room, so more makes the corridors longer. `hasPipes`: narrow, round corridors. `isOpen`: rooms level to their edge, and bridges between them. `layout`: its rooms, if not the usual 3x3. @param {number} floor */
export function dungeonWorld(
  floor,
  { hasShortcut = true, cell = CELL, hasPipes = false, isOpen = false, layout = null } = {},
) {
  const { rooms, links, exit, across } = layout ?? layRooms(floor, hasShortcut, cell);
  const halls = links.map(link => hallOf(link, hasPipes ? PIPE : isOpen ? BRIDGE : WIDE));
  const plan = blankPlan(across);
  for (const c of halls) fill(plan, c, -1);
  for (const m of rooms) fill(plan, boxOf(m), m.id);
  const PITS = digPits(rooms);
  const PILLARS = raiseColumns(rooms, exit, PITS);
  const terrain = growTerrain({ floor, rooms, halls, exit, PITS, PILLARS });
  // the same banked rim as the arena, except where the terrain wants a flat wall
  const bank = (x, z) => (isOpen ? onBridge(halls, x, z) : bankLeft(terrain.strips, x, z));
  raise(plan, 3, (x, z, e) => baseHeight(rooms, halls, x, z) + e * e * 1.8 * bank(x, z));
  return {
    ...plan,
    PITS,
    PILLARS,
    pal: PALETTES[floor % PALETTES.length],
    tex: stoneOf(floor),
    ...terrain,
    D: { rooms, halls, exit },
    ramp: (x, z) => onRamp(rooms, x, z),
  };
}
