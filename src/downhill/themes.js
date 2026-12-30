// The downhill in each part of a run: its stretches, and the part's own way of making you fast, all the way down.
import { layTrack } from '../rails/track.js';
import { streamOf } from '../sewers/stream.js';
import { HALFWIDE, along, gatesOf, slopeWorld } from '../world/slope.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Stretch} Stretch */
/** @typedef {import('../enemies/homes.js').Home['kind']} Kind */

const BEND = 4; // metres of straight rail a bend takes up on either side
const RUN_UP = 9; // metres of rail before the corner to the first stretch that has them
const TO_HOLE = 2.2; // metres from the middle of the hole at the bottom to where the line ends

/** The last of it, just before the hole. @param {Stretch[]} segs */
const endOf = segs => {
  const last = segs[segs.length - 1];
  return along(last, last.L + HALFWIDE - TO_HOLE, 0);
};

/** Down the middle of these stretches, round the columns. @param {Stretch[]} segs */
const middleOf = segs =>
  segs.flatMap(g => [[g.x, g.z], ...(g.kind === 'slalom' ? gatesOf(g).map(([t, l]) => along(g, t, l)) : [])]);

/** From the wall behind you to the hole. @param {World} world @returns {number[][]} */
function lineDown(world) {
  const { segs } = world.D;
  const [, ...corners] = middleOf(segs);
  return [along(segs[0], -2 * HALFWIDE, 0), ...corners, endOf(segs)];
}

/** Over the bridges and round the columns. The ramps stay free: there you use the speed the rails gave you. @param {World} world */
function railsDown(world) {
  const { segs } = world.D;
  const lines = [];
  segs.forEach((g, i) => {
    if (g.kind === 'ramp') return;
    const isOn = segs[i - 1].kind !== 'ramp'; // the first stretch is always a ramp
    if (!isOn) lines.push([along(segs[i - 1], segs[i - 1].L + HALFWIDE - RUN_UP, 0)]);
    lines[lines.length - 1].push(...middleOf([g]));
    const next = segs[i + 1];
    if (!next) lines[lines.length - 1].push(endOf(segs));
    else if (next.kind === 'ramp') lines[lines.length - 1].push([next.x, next.z], along(next, 0, 0));
  });
  return lines.map(line => layTrack(line, { radius: BEND }));
}

/** The speed pads make way for it. @param {World} world */
const withoutPads = world => ({ ...world, D: { ...world.D, pads: [] } });

/** `kinds`: of stretches, see slope.js. `lay`: what to put on it. @type {Readonly<Partial<Record<Kind, {kinds?: readonly string[], lay: (world: World) => World}>>>} */
const THEMES = Object.freeze({
  dungeon: { lay: world => ({ ...world, PILLARS: world.PILLARS.map(column => ({ ...column, vine: true })) }) },
  mine: {
    kinds: ['ramp', 'slalom', 'bridge'], // rails can't take stairs, or a jump
    lay: world => ({ ...withoutPads(world), tracks: railsDown(world) }),
  },
  sewers: {
    kinds: ['ramp', 'stairs', 'slalom'], // water runs down stairs, but not over a hole
    lay(world) {
      const line = lineDown(world);
      const [[x, z]] = line;
      return { ...withoutPads(world), streams: [streamOf(line, {})], sources: [{ x, z, left: world.D.segs[0].ax }] };
    },
  },
});

/** @param {number} floor the one you leave @param {Kind} kind @returns {World} */
export function themedSlope(floor, kind) {
  const theme = THEMES[kind];
  return theme ? theme.lay(slopeWorld(floor, theme.kinds)) : slopeWorld(floor);
}
