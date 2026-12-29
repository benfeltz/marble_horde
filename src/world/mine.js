// A floor of the mines: the dungeon's rooms, with track bridges where corridors have lost their floor, and rooms with a loop of track and a cart.
import { layTrack } from '../rails/track.js';
import { dungeonWorld } from './dungeon.js';
import { MINES } from './looks.js';
import { nearBox } from './plan.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Track} Track */
/** @typedef {import('../../types/world').LiveRoom} Room */
/** @typedef {import('../../types/world').Hall<Room>} Hall */

const LANDING = 2; // metres of floor left at either end of a bridge
const LEAD = 4; // metres the track reaches into the rooms, to roll onto it
const PAST = 5; // metres of floor after its end: you come off it fast
const WIDE_CATCH = 2.4; // metres from the middle: hard to miss, because missing it costs a heart
const APART = 3; // metres between two bridges' tracks
const EXTRA = 0.7; // chance of a second bridge
const INSET = 5.5; // metres from a room's edge to its loop
const CLEAR = 2.4; // metres round a track without columns, mud or ice
const DEEP = 10; // from this floor on the mines are black rock over lava

/** Which of the mines' looks a floor has: a new one after each boss. @param {number} floor */
const lookOf = floor => (floor >= DEEP ? MINES[2] : MINES[Math.floor((floor - 1) / 3) % 2]);

/** Where a track ends that comes into a room at `x`,`z` going `dx`,`dz`: over any hole in its way, and past it. @param {World['PITS']} pits @returns {[number, number]} */
function endOf(pits, x, z, dx, dz) {
  const isHole = d => pits.some(p => !p.exit && nearBox(p, x + dx * d, z + dz * d, 1));
  let lead = LEAD;
  for (let d = 0; d < lead + PAST; d++) if (isHole(d)) lead = d + 2;
  return [x + dx * lead, z + dz * lead];
}

/** @param {Hall} hall @param {World['PITS']} pits the holes in the rooms */
function bridge({ x0, x1, z0, z1, flat, a, b }, pits) {
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const gap = flat ? { x0: x0 + LANDING, x1: x1 - LANDING, z0, z1 } : { x0, x1, z0: z0 + LANDING, z1: z1 - LANDING };
  const ends = flat
    ? [endOf(pits, x0, z, -1, 0), endOf(pits, x1, z, 1, 0)]
    : [endOf(pits, x, z0, 0, -1), endOf(pits, x, z1, 0, 1)];
  return { pit: { ...gap, y: Math.min(a.y, b.y), gap: true }, track: layTrack(ends, { reach: WIDE_CATCH }) };
}

/** @param {Track} a @param {Track} b */
const isMeeting = (a, b) => a.points.some(([x, z]) => b.points.some(([u, v]) => Math.hypot(u - x, v - z) < APART));

/** The way into the exit room, so there is always one you have to cross, and mostly one more where it doesn't meet the others. Never the first corridor you see. @param {World} world */
function pickBridges({ D: { halls, exit }, PITS }) {
  const isWayOut = h => h.a === exit || h.b === exit;
  const build = h => bridge(h, PITS);
  const bridges = halls.filter(isWayOut).map(build);
  const others = halls.filter(h => !isWayOut(h) && h.a.id && h.b.id).map(build);
  const extra = others.filter(({ track }) => !bridges.some(b => isMeeting(b.track, track)));
  if (extra.length && Math.random() < EXTRA) bridges.push(extra[(Math.random() * extra.length) | 0]);
  return bridges;
}

/** Round a side room, inside the bank and outside whatever stands in the middle. @param {Room} m */
function loop({ cx, cz, hx, hz }) {
  const [u, v] = [hx - INSET, hz - INSET];
  return layTrack([[cx - u, cz - v], [cx + u, cz - v], [cx + u, cz + v], [cx - u, cz + v]], { isLoop: true, radius: 4 }); // prettier-ignore
}

/** Rooms with a hole in the floor keep it to themselves. @param {Room} m @param {Room} exit */
const canLoop = (m, exit) => m.id > 0 && m !== exit && m.kind !== 'jump' && m.kind !== 'twin';

/** @param {readonly Track[]} tracks */
const isClearOf = tracks => ({ x, z, r }) =>
  tracks.every(({ points }) => points.every(([a, b]) => Math.hypot(a - x, b - z) > r + CLEAR - 1)); // prettier-ignore

/** @param {number} floor @returns {World} */
export function mineWorld(floor) {
  const world = dungeonWorld(floor);
  const { rooms, exit } = world.D;
  const bridges = pickBridges(world);
  const looped = rooms.filter(m => canLoop(m, exit)).slice(0, floor % 2 ? 1 : 2);
  const loops = looped.map(loop);
  const tracks = [...bridges.map(b => b.track), ...loops];
  const isClear = isClearOf(tracks);
  return {
    ...world,
    ...lookOf(floor),
    PITS: [...world.PITS, ...bridges.map(b => b.pit)],
    PILLARS: world.PILLARS.filter(isClear),
    muds: world.muds.filter(isClear),
    ices: world.ices.filter(isClear),
    tracks,
    carts: loops.map((track, i) => ({ track: bridges.length + i, s: Math.random() * track.length })),
  };
}
