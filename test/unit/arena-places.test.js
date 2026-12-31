// The arena in the mines and in the sewers. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { denIn, openArena } from '../../src/den/places.js';
import { breakAt } from '../../src/rails/breaks.js';
import { nearest, placeAt } from '../../src/rails/track.js';
import { seeded } from '../../src/util.js';
import { KEEP } from '../../src/world/arena.js';
import { nearBox } from '../../src/world/plan.js';

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
/** Both kinds of arena, many times. */
const each = (kind, check) =>
  SEEDS.forEach(seed => [() => denIn(5, kind), () => openArena(kind)].forEach(make => check(seeded(seed, make))));
const lines = world => world.tracks ?? world.streams;

test('in the mines a loop of track goes round it, broken in two places or now and then one, with two carts', () => {
  const broken = [];
  each('mine', world => {
    const [track] = world.tracks;
    assert.ok(track.isLoop && !world.streams);
    broken.push(track.breaks.length);
    assert.equal(world.carts.length, 2);
    for (const { s } of world.carts) assert.ok(!breakAt(track, s, 2));
    for (const { s0, s1, inX, inZ } of track.breaks) {
      const { x, z } = placeAt(track, (s0 + s1) / 2);
      assert.ok(x * inX + z * inZ < 0, 'it throws you inwards');
    }
  });
  assert.ok(Math.min(...broken) >= 1 && broken.filter(n => n === 2).length > 0.9 * broken.length);
});

test('in the sewers two streams run from an outlet in a tall wall to a drain', () =>
  each('sewers', world => {
    assert.ok(!world.tracks);
    assert.deepEqual([world.streams, world.sources, world.drains].map(list => list.length), [2, 2, 2]); // prettier-ignore
    world.streams.forEach((stream, i) => {
      const [from, to] = [stream.points[0], stream.points.at(-1)];
      assert.deepEqual(from, [world.sources[i].x, world.sources[i].z]);
      assert.deepEqual(to, [world.drains[i].x, world.drains[i].z]);
      assert.equal(world.sources[i].left ? from[0] : from[1], -24);
    });
  }));

test('nothing stands or gapes in the way, no bouncers, and always something to bounce off', () => {
  for (const kind of ['mine', 'sewers'])
    each(kind, world => {
      assert.ok(world.PILLARS.length >= 2);
      assert.ok(![...world.PILLARS, ...world.strips].some(thing => thing.vine || thing.web));
      for (const line of lines(world)) {
        for (const { x, z, r } of world.PILLARS) assert.ok(nearest(line, x, z).off > r + 1.2);
        for (const [x, z] of line.points) assert.ok(!world.PITS.some(pit => nearBox(pit, x, z, 0.6)), `${x},${z}`);
        for (const [x, z] of KEEP) assert.ok(nearest(line, x, z).off > 1.2, `you or a boss land at ${x},${z}`);
      }
    });
});

test('water never throws you straight into a hole', () =>
  each('sewers', ({ streams, PITS }) => {
    for (const { points } of streams) {
      const [[a, b], [x, z]] = points.slice(-2);
      const l = Math.hypot(x - a, z - b);
      for (let far = 0; far < 20; far++)
        assert.ok(!PITS.some(pit => nearBox(pit, x + ((x - a) / l) * far, z + ((z - b) / l) * far, 0.5)));
    }
  }));

test('the upper dungeon keeps its vines and webs, and the arena mode its own', () => {
  for (const kind of ['dungeon', undefined]) {
    const worlds = SEEDS.flatMap(seed => [seeded(seed, () => denIn(2, kind)), seeded(seed, () => openArena(kind))]);
    assert.ok(worlds.some(world => world.strips.some(strip => strip.vine)));
    assert.ok(worlds.every(world => !world.tracks && !world.streams));
  }
});
