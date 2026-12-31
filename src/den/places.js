// The arena in each part of the dungeon, behind a gate and in the arena mode: the usual one, with the part's own way of making you fast. Track in the mines, water in the sewers.
import { layTrack, nearest } from '../rails/track.js';
import { streamOf } from '../sewers/stream.js';
import { arenaWorld, denWorld } from '../world/arena.js';
import { breakLoop } from '../world/broken-track.js';
import { putCarts } from '../world/put-carts.js';
import { withoutThrowers } from '../world/terrain.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Track} Track */
/** @typedef {import('../enemies/homes.js').Home['kind']} Kind */
/** Makes the arena itself, without vines and webs. `hasPits`: else by chance. `isTaken`: where no column may stand. @typedef {(how: {hasPits?: boolean, isTaken?: (x: number, z: number) => boolean}) => World} Build */

const WALL = 24; // metres from the middle to the walls
const LOOP = 20.3; // metres from the middle to the track: inside the bank, outside the pits
const [BEND, BREAKS, CARTS] = [7, 2, 2];
const ROUND = 10; // metres from the middle to the water, just past the foot of the hill
const COLUMN = 0.95; // metres, its radius
const FREE = 1.8; // metres between a column and a cart's or the water's middle

/** No column on these. @param {readonly Track[]} lines */
const isOn = lines => (x, z) => lines.some(line => nearest(line, x, z).off < COLUMN + FREE);

/** How high the ground is, before anyone stands on it. @param {World} world */
const heightOf =
  ({ H, N }) =>
  (x, z) =>
    H[Math.round(z + N / 2) * (N + 1) + Math.round(x + N / 2)];

/** Once round, with pieces missing that throw you into the crowd. @param {Build} build */
function withTrack(build) {
  const loop = layTrack([[-LOOP, -LOOP], [LOOP, -LOOP], [LOOP, LOOP], [-LOOP, LOOP]], { isLoop: true, radius: BEND }); // prettier-ignore
  const world = build({ isTaken: isOn([loop]) });
  const track = breakLoop(world, loop, { cx: 0, cz: 0, heightAt: heightOf(world) }, BREAKS);
  return { ...world, tracks: [track], carts: putCarts(track, CARTS) };
}

/** From an outlet in either tall wall, each half round the hill, to a drain. Never straight at a pit: it leaves you at top speed. @param {Build} build */
function withWater(build) {
  const [a, b] = [Math.random() * 1.5, Math.random() * 2]; // metres along the wall from its middle
  const lines = [
    [[-WALL, a], [-ROUND, a], [-ROUND, ROUND], [8, ROUND], [8, 17]],
    [[b, -WALL], [b, -ROUND], [ROUND, -ROUND], [ROUND, 5]],
  ]; // prettier-ignore
  const streams = lines.map(line => streamOf(line, { drains: true }));
  return {
    ...build({ isTaken: isOn(streams) }),
    streams,
    sources: lines.map(([[x, z]]) => ({ x, z, left: x === -WALL })),
    drains: lines.map(line => ({ x: line[line.length - 1][0], z: line[line.length - 1][1] })),
  };
}

/** @type {Readonly<Partial<Record<Kind, (build: Build) => World>>>} */
const PLACES = Object.freeze({ mine: withTrack, sewers: withWater });

/** Behind a gate. @param {number} floor @param {Kind} [kind] the part of the run @returns {World} */
export function denIn(floor, kind = 'dungeon') {
  const place = PLACES[kind];
  if (place) return place(how => denWorld(floor, { ...how, hasThrowers: false }));
  return denWorld(floor, { hasThrowers: kind === 'dungeon' });
}

/** Of the arena mode. @param {Kind} [kind] @returns {World} */
export function openArena(kind = 'dungeon') {
  const place = PLACES[kind];
  if (!place) return arenaWorld();
  return place(({ hasPits = Math.random() < 0.5, isTaken }) => {
    const world = arenaWorld(!hasPits, isTaken);
    return { ...world, ...withoutThrowers(world) };
  });
}
