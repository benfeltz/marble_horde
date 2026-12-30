// Where the water runs on a sewer floor: out of a pipe in the first room's wall, down through the rooms and tunnels, into a drain wherever there is no way on.
import { layTrack } from '../rails/track.js';
import { HALF, WAYS, cheapest, costsIn, explore, heightIn, isClear, wayTo } from './route.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Room} Room */
/** @typedef {import('../../types/world').Hall} Hall */
/** @typedef {import('../../types/world').Stream} Stream */
/** @typedef {import('../../types/world').Source} Source */
/** @typedef {import('./route.js').Spot} Spot */
/** @typedef {import('./route.js').Reached} Reached */

export const DRAIN = 1.6; // metres, its radius with the stones round it
const ROUND = 3; // metres of straight water a bend takes up on either side
const FAR = 6; // metres from the tunnel to the drain, at least
const RUN_IN = 4; // metres straight at a drain
const AHEAD = 8; // metres past a drain without a hole, or the water would throw you in
const CORNER = 4; // metres from the pipe to the room's corners, at least
const BESIDE = [4, 2.5, 1.5]; // metres from the pipe to a tunnel, and if there is no such place
const FLAT = 0.35; // metres from a drain's lowest to its highest edge
const TRIES = 8; // pipes to choose from

/** @param {number[][]} corners @param {Partial<Stream>} ends @returns {Stream} */
function streamOf(corners, ends) {
  const track = layTrack(corners, { radius: ROUND, reach: HALF });
  const [xs, zs] = [0, 1].map(k => track.points.map(point => point[k]));
  const box = { x0: Math.min(...xs) - HALF, x1: Math.max(...xs) + HALF, z0: Math.min(...zs) - HALF, z1: Math.max(...zs) + HALF }; // prettier-ignore
  return Object.freeze({ ...track, ...box, ...ends });
}

/** Where a way bends, and its ends. @param {Spot[]} way */
const cornersOf = way =>
  way.filter((at, i) => !i || i === way.length - 1 || way[i + 1].way !== at.way).map(({ x, z }) => [x, z]);

/** Water runs from the higher room to the lower. @param {Hall} hall */
const isDownFrom = ({ a, b }) => a.y > b.y || (a.y === b.y && a.id < b.id);

/** Where a corridor opens into one of its rooms, headed into the room. @param {Hall} hall @param {Room} room @returns {Spot} */
function mouthOf({ x0, x1, z0, z1, flat, a }, room) {
  const isLow = room === a; // the room before the corridor
  if (flat) return { x: isLow ? x0 : x1, z: (z0 + z1) / 2, way: isLow ? 2 : 0 };
  return { x: (x0 + x1) / 2, z: isLow ? z0 : z1, way: isLow ? 3 : 1 };
}

/** Places for the pipe: on a tall wall, `beside` metres from tunnels. @param {World} world @param {Room} room @param {number} beside @returns {Spot[]} */
function pipesIn({ D, strips = [] }, { id, cx, cz, hx, hz }, beside) {
  const spots = [];
  for (let t = CORNER - hz; t <= hz - CORNER; t++) spots.push({ x: cx - hx, z: cz + t, way: 0 });
  for (let t = CORNER - hx; t <= hx - CORNER; t++) spots.push({ x: cx + t, z: cz - hz, way: 1 });
  const isTaken = ({ x, z, way }) =>
    D.halls.some(h => x > h.x0 - beside && x < h.x1 + beside && z > h.z0 - beside && z < h.z1 + beside) ||
    strips.some(s => {
      const along = way ? x : z;
      return s.rm === id && s.in === 1 && (s.a === 'x') === !way && along > s.from - 2 && along < s.to + 2;
    });
  return spots.filter(spot => !isTaken(spot));
}

/** The water goes straight at it, for the last few metres. @param {Reached} spot */
function isRunIn(spot) {
  let at = spot;
  for (let metres = 0; metres < RUN_IN; metres++) {
    if (!at.from || at.from.way !== spot.way) return false;
    at = at.from;
  }
  return true;
}

/** One room's water while it is being laid. */
class RoomWater {
  /** @type {Reached[]} */
  #wet = [];
  /** Where another stream can meet it neatly. @type {Reached[]} */
  #straight = [];
  #world;
  #room;
  #costOf;
  /** @type {Stream[]} */
  streams = [];

  /** @param {World} world @param {Room} room @param {Spot[]} doors */
  constructor(world, room, doors) {
    this.#world = world;
    this.#room = room;
    this.#costOf = costsIn(world, room, doors);
  }

  /** @param {Reached | undefined} end @param {Partial<Stream>} [ends] @returns {boolean} whether there was a way */
  #lay(end, ends = {}) {
    const way = wayTo(end ?? null);
    if (way.length < 2) return false;
    this.streams.push(streamOf(cornersOf(way), ends));
    this.#wet.push(...way);
    const isStraight = (_, i) =>
      i > 1 && i < way.length - 2 && way.slice(i - 1, i + 3).every(at => at.way === way[i].way);
    this.#straight.push(...way.filter(isStraight));
    return true;
  }

  /** From the best of some places. @param {Spot[]} from @param {Spot} out a mouth, headed into the room @returns {Reached | null} where it starts, if there is a way */
  through(from, out) {
    const end = cheapest(explore(from, this.#costOf), ({ x, z }) => x === out.x && z === out.z);
    return this.#lay(end) ? wayTo(end)[0] : null;
  }

  /** Into the water that is there already. @param {Spot} from */
  join(from) {
    const spots = explore([from], this.#costOf);
    const meets = wet => {
      const places = new Set(wet.map(({ x, z }) => `${x},${z}`));
      return cheapest(spots, ({ x, z }) => places.has(`${x},${z}`));
    };
    return this.#lay(meets(this.#straight) ?? meets(this.#wet), { meets: { start: false, end: true } });
  }

  /** Out of the water that is there already. @param {Spot} out */
  branch(out) {
    const leaves = wet =>
      cheapest(
        explore(wet.map(({ x, z, way }) => ({ x, z, way })), this.#costOf),
        ({ x, z }) => x === out.x && z === out.z,
      ); // prettier-ignore
    return this.#lay(leaves(this.#straight) ?? leaves(this.#wet), { meets: { start: true, end: false } });
  }

  /** To a drain. @param {Spot} from @returns {{x: number, z: number} | null} */
  drain(from) {
    const spots = explore([from], this.#costOf);
    const isFar = spot => Math.hypot(spot.x - from.x, spot.z - from.z) >= FAR && isRunIn(spot);
    const end =
      cheapest(spots, spot => isFar(spot) && this.#isGood(spot, FLAT)) ??
      cheapest(spots, spot => isFar(spot) && this.#isGood(spot, 4 * FLAT)) ??
      cheapest(spots, isFar);
    return end && this.#lay(end, { drains: true }) ? { x: end.x, z: end.z } : null;
  }

  /** Level, and with no hole behind it. @param {Spot} spot @param {number} uneven metres */
  #isGood({ x, z, way }, uneven) {
    if (!isClear(this.#world, x, z, DRAIN + 0.6)) return false;
    const heights = WAYS.map(([dx, dz]) => heightIn(this.#room, x + dx * DRAIN, z + dz * DRAIN));
    if (Math.max(...heights) - Math.min(...heights) > uneven) return false;
    const [dx, dz] = WAYS[way];
    const { PITS } = this.#world;
    for (let far = 1; far <= AHEAD; far++)
      if (!isClear({ .../** @type {World} */ (this.#world), PITS, PILLARS: [], muds: [], ices: [] }, x + dx * far, z + dz * far, 1)) return false; // prettier-ignore
    return true;
  }
}

/** @template T @param {T[]} list @param {number} count @returns {T[]} */
const some = (list, count) =>
  list
    .map(item => ({ item, at: Math.random() }))
    .sort((a, b) => a.at - b.at)
    .slice(0, count)
    .map(({ item }) => item);

/** The first room: from the best of a few pipes to every way out. @param {World} world @param {Room} room @param {Spot[]} outs */
function fromPipe(world, room, outs) {
  const free = BESIDE.map(beside => pipesIn(world, room, beside)).find(list => list.length) ?? [];
  const pipes = some(free, TRIES);
  const water = new RoomWater(world, room, [...pipes, ...outs]);
  const [first, ...others] = outs;
  const pipe = water.through(pipes, first);
  if (!pipe) return { streams: [], source: null };
  for (const out of others) water.branch(out);
  return { streams: water.streams, source: { x: pipe.x, z: pipe.z, left: pipe.way === 0 } };
}

/** Any other room: what comes in goes out again, or down a drain. @param {World} world @param {Room} room @param {Spot[]} ins @param {Spot[]} outs */
function onward(world, room, ins, outs) {
  const water = new RoomWater(world, room, [...ins, ...outs]);
  const [first, ...otherIns] = ins;
  const drain = outs.length && water.through([first], outs[0]) ? null : water.drain(first);
  for (const more of otherIns) water.join(more);
  for (const out of outs.slice(1)) water.branch(out);
  return { streams: water.streams, drain };
}

/** @param {World} world a floor with rooms @returns {{streams: Stream[], sources: Source[], drains: {x: number, z: number}[], tunnels: import('../../types/world').Tunnel[], PILLARS: World['PILLARS'], strips: World['strips'], muds: import('../../types/world').Patch[], ices: import('../../types/world').Patch[]}} */
export function digSewers(world) {
  const { rooms, halls } = world.D;
  const [streams, sources, drains] = [[], [], []];
  for (const room of rooms) {
    const mine = halls.filter(hall => hall.a === room || hall.b === room);
    const isOut = hall => isDownFrom(hall) === (hall.a === room);
    const [ins, outs] = [mine.filter(hall => !isOut(hall)), mine.filter(isOut)].map(list =>
      list.map(hall => mouthOf(hall, room)),
    );
    if (ins.length) {
      const water = onward(world, room, ins, outs);
      streams.push(...water.streams);
      if (water.drain) drains.push(water.drain);
    } else {
      const water = fromPipe(world, room, outs);
      streams.push(...water.streams);
      if (water.source) sources.push(water.source);
    }
  }
  for (const hall of halls) {
    const [top, bottom] = isDownFrom(hall) ? [hall.a, hall.b] : [hall.b, hall.a];
    streams.push(
      streamOf(
        [mouthOf(hall, top), mouthOf(hall, bottom)].map(({ x, z }) => [x, z]),
        { meets: { start: true, end: true } },
      ),
    );
  }
  const isDry = o => !streams.some(({ points }) => points.some(p => Math.hypot(p[0] - o.x, p[1] - o.z) < o.r + HALF));
  const [muds, ices] = [world.muds ?? [], world.ices ?? []].map(list => list.filter(isDry)); // the rest is washed away
  const bare = list => (list ?? []).map(thing => ({ ...thing, vine: false })); // the water is what makes you fast here
  return {
    PILLARS: bare(world.PILLARS),
    strips: bare(world.strips),
    streams,
    sources,
    drains,
    muds,
    ices,
    tunnels: halls.map(({ x0, x1, z0, z1, flat }) => ({ x0, x1, z0, z1, flat })),
  };
}
