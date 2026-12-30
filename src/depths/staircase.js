// How the platforms of the depths lie: each right against the last and a storey lower, so you see the next one below you and roll off a ledge onto it.

/** @typedef {import('../../types/world').LiveRoom} LiveRoom */
/** @typedef {import('../../types/world').Hall<LiveRoom>} Ledge */

const PLATFORMS = 8;
export const STEP = 7; // metres down from each to the next
const SMALLEST = 13; // metres from the middle of a platform to its edge, and up to two more
const [ASIDE, FARTHEST] = [5, 7]; // metres a platform stands to the side after a turn, clear of what falls beside the one before last
const KINDS = ['hole', 'twin', 'level'];
const ROUND = 6; // metres of nothing round it all: more than you can fall beside a platform

const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

/** Whether each lies along x from the last, or else along z. Never back, so always down the screen: a high platform would hide a lower one behind it. */
function turns() {
  const alongX = int(3, 4);
  const ways = Array.from({ length: PLATFORMS - 1 }, (_, i) => i < alongX);
  for (let i = ways.length - 1; i > 0; i--) {
    const k = int(0, i);
    [ways[i], ways[k]] = [ways[k], ways[i]];
  }
  return ways;
}

/** Against the last one's edge. @param {LiveRoom} room @param {LiveRoom} last @param {boolean} isAlongX @param {boolean} isTurn */
function setBeside(room, last, isAlongX, isTurn) {
  const aside = isTurn ? int(ASIDE, FARTHEST) : int(-3, 3);
  if (isAlongX) {
    room.cx = last.cx + last.hx + room.hx;
    room.cz = last.cz - last.hz + room.hz + aside;
  } else {
    room.cz = last.cz + last.hz + room.hz;
    room.cx = last.cx - last.hx + room.hx + aside;
  }
}

/** Move them all so that the middle is at 0, 0. Gives the metres it takes each way. @param {LiveRoom[]} rooms */
function centre(rooms) {
  const ends = (c, h) => [Math.min(...rooms.map(m => m[c] - m[h])), Math.max(...rooms.map(m => m[c] + m[h]))];
  const [x, z] = [ends('cx', 'hx'), ends('cz', 'hz')];
  for (const room of rooms) {
    room.cx -= Math.round((x[0] + x[1]) / 2);
    room.cz -= Math.round((z[0] + z[1]) / 2);
  }
  return 2 * (Math.ceil(Math.max(x[1] - x[0], z[1] - z[0]) / 2) + ROUND);
}

/** The edge two platforms share: a corridor without length. @param {LiveRoom} a @param {LiveRoom} b @param {boolean} flat along x @returns {Ledge} */
function ledge(a, b, flat) {
  const from = (c, h) => Math.max(a[c] - a[h], b[c] - b[h]);
  const to = (c, h) => Math.min(a[c] + a[h], b[c] + b[h]);
  const [x, z] = [a.cx + a.hx, a.cz + a.hz];
  return flat
    ? { x0: x, x1: x, z0: from('cz', 'hz'), z1: to('cz', 'hz'), flat, a, b }
    : { x0: from('cx', 'hx'), x1: to('cx', 'hx'), z0: z, z1: z, flat, a, b };
}

/** Level, every one of them, so nothing takes your speed: some have a hole or two, and the last has the way out. @param {LiveRoom[]} rooms */
function nameKinds(rooms) {
  const first = int(0, KINDS.length - 1);
  for (const room of rooms.slice(1)) room.kind = KINDS[(room.id + first) % KINDS.length];
  rooms[PLATFORMS - 1].kind = 'hatch';
}

/** The layout for `dungeonWorld`. */
export function staircase() {
  const ways = turns();
  /** @type {LiveRoom[]} */
  const rooms = Array.from({ length: PLATFORMS }, (_, id) => ({
    id, depth: id, y: -STEP * id, rot: int(0, 3), kind: 'start', seen: !id, awake: false, alive: 0,
    cx: 0, cz: 0, hx: int(SMALLEST, SMALLEST + 2), hz: int(SMALLEST, SMALLEST + 2),
  })); // prettier-ignore
  const exit = rooms[PLATFORMS - 1];
  nameKinds(rooms);
  rooms.slice(1).forEach((room, i) => setBeside(room, rooms[i], ways[i], i > 0 && ways[i] !== ways[i - 1]));
  const across = centre(rooms);
  return { rooms, halls: ways.map((flat, i) => ledge(rooms[i], rooms[i + 1], flat)), exit, across };
}
