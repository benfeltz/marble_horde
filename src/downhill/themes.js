// The downhill in each part of a run: its stretches, and the part's own way of making you fast, all the way down.
import { layTrack } from '../rails/track.js';
import { streamOf } from '../sewers/placing.js';
import { along, slopeWorld } from '../world/slope.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Stretch} Stretch */
/** @typedef {import('../enemies/homes.js').Home['kind']} Kind */

const BEND = 4; // metres of straight rail a bend takes up on either side
const RUN_UP = 9; // metres of rail before the corner to the first stretch that has them
const TO_HOLE = 2.2; // metres from the middle of the hole at the bottom to where the line ends
const TO_WALL = 5; // metres from where you start to the wall behind you

/** Between the columns of a slalom: metres along it, and to the side. @param {Stretch} g */
const weave = g => [0, 1, 2, 3].map(q => along(g, 3 + q * 6.5, (q % 2 ? 1.7 : -1.7) * g.s));

/** The middle of the hole at the bottom, or as far before it as the line stops. @param {World} world */
function endOf({ D, PITS }) {
  const hole = PITS.find(pit => pit.exit);
  const [x, z] = [(hole.x0 + hole.x1) / 2, (hole.z0 + hole.z1) / 2];
  return D.segs[D.segs.length - 1].ax ? [x - TO_HOLE, z] : [x, z - TO_HOLE];
}

/** Down the middle of these stretches, round the columns. @param {Stretch[]} segs */
const middleOf = segs => segs.flatMap(g => [[g.x, g.z], ...(g.kind === 'slalom' ? weave(g) : [])]);

/** So many metres back up the stretch from its lower corner. @param {Stretch} g @param {Stretch} next @param {number} metres */
const before = (g, next, metres) => (g.ax ? [next.x - metres, next.z] : [next.x, next.z - metres]);

/** From the wall behind you to the hole. @param {World} world @returns {number[][]} */
function lineDown(world) {
  const { segs } = world.D;
  const [first] = segs;
  const [, ...corners] = middleOf(segs);
  return [first.ax ? [first.x - TO_WALL, first.z] : [first.x, first.z - TO_WALL], ...corners, endOf(world)];
}

/** Over the bridges and round the columns. The ramps stay free: there you use the speed the rails gave you. @param {World} world */
function railsDown(world) {
  const { segs } = world.D;
  const lines = [];
  segs.forEach((g, i) => {
    if (g.kind === 'ramp') return;
    const isOn = segs[i - 1].kind !== 'ramp'; // the first stretch is always a ramp
    if (!isOn) lines.push([before(segs[i - 1], g, RUN_UP)]);
    lines[lines.length - 1].push(...middleOf([g]));
    const next = segs[i + 1];
    if (!next) lines[lines.length - 1].push(endOf(world));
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
