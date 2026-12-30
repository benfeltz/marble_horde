// The sewers' running water and tunnels: where they go, how water carries you, and the vaults. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { fittingSpots } from '../../src/scenery/fittings.js';
import { torchSpots } from '../../src/scenery/torches.js';
import { layTrack } from '../../src/rails/track.js';
import { fallShape } from '../../src/sewers/outlet.js';
import { loosen, resetGrip } from '../../src/marble/grip.js';
import { digSewers } from '../../src/sewers/placing.js';
import { distanceTo, vaultShape } from '../../src/sewers/vaults.js';
import { HOLE, kerbShapes, streamShape, swirlShape } from '../../src/sewers/water-shapes.js';
import { resetWater, stepWater, waterAt } from '../../src/sewers/water.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { seeded } from '../../src/util.js';
import { gateSpots, middleOf, tallPieces, wallHeights } from '../../src/world/walls.js';

const FLOORS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 4, 6, 8];
const height = (x, z) => level.ground(x, z).h;
/** Always the same floor for the same place in the list. */
function enter(floor, seed = 1) {
  seeded(seed * 100 + floor, () => dig(floor));
}
function dig(floor) {
  const dry = { ...dungeonWorld(floor, { hasPipes: true }), dark: true };
  const wet = { ...dry, ...digSewers(dry) };
  level.enterWorld(wet);
}
const beside = (box, o, r) => o.x > box.x0 - r && o.x < box.x1 + r && o.z > box.z0 - r && o.z < box.z1 + r;
const isAt = (o, [x, z]) => Math.hypot(o.x - x, o.z - z) < 0.1;
const start = stream => stream.points[0];
const end = stream => stream.points[stream.points.length - 1];
const isWetAt = ([x, z], but) =>
  level.streams().some(s => s !== but && s.points.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.3));
beforeEach(resetWater);

test('water comes out of one pipe, runs through every tunnel, and all of it ends in a drain', () => {
  for (const [k, floor] of FLOORS.entries()) {
    enter(floor, k);
    assert.equal(level.sources().length, 1);
    assert.ok(level.drains().length > 0);
    assert.equal(level.tunnels().length, level.halls().length);
    for (const { x0, x1, z0, z1 } of level.tunnels()) assert.ok(waterAt((x0 + x1) / 2, (z0 + z1) / 2));
    for (const stream of level.streams()) {
      assert.ok(level.sources().some(o => isAt(o, start(stream))) || isWetAt(start(stream), stream), 'from nowhere');
      assert.ok(level.drains().some(o => isAt(o, end(stream))) || isWetAt(end(stream), stream), 'to nowhere');
    }
  }
});

test('through a tunnel it runs down to the lower room', () => {
  for (const [k, floor] of FLOORS.entries()) {
    enter(floor, k);
    for (const { a, b, x0, x1, z0, z1, flat } of level.halls()) {
      const { tx, tz } = waterAt((x0 + x1) / 2, (z0 + z1) / 2);
      if (a.y !== b.y) assert.equal(Math.sign(flat ? tx : tz), Math.sign(a.y - b.y));
    }
  }
});

test('it keeps clear of holes, columns, mud and ice, and no drain has a hole just behind it', () => {
  for (const [k, floor] of FLOORS.entries()) {
    enter(floor, k);
    const things = [...level.columns(), ...level.muds(), ...level.ices()];
    for (const { points } of level.streams())
      for (const [x, z] of points) {
        assert.ok(level.isFloor(x + 0.01, z + 0.01) || level.isFloor(x - 0.01, z - 0.01));
        assert.ok(!level.pits().some(o => beside(o, { x, z }, 1.2)));
        assert.ok(things.every(o => Math.hypot(o.x - x, o.z - z) > o.r + 0.5));
      }
    for (const drain of level.drains()) assert.ok(!level.pits().some(o => beside(o, drain, 1.5)));
  }
});

test('a sewer has narrow corridors, banked up to the sides; the others keep theirs', () => {
  const width = options => {
    const { x0, x1, z0, z1, flat } = dungeonWorld(4, options).D.halls[0];
    return flat ? z1 - z0 : x1 - x0;
  };
  assert.deepEqual([width({ hasPipes: true }), width()], [6, 10]);
});

test('the outlet is in a tall wall, as wide as its stream, with no torch or fitting on it', () => {
  for (const [k, floor] of FLOORS.entries()) {
    enter(floor, k);
    const pieces = tallPieces(wallHeights());
    const [source] = level.sources();
    const { x, z, left } = source;
    const farFrom = o => Math.hypot(middleOf(o)[0] - x, middleOf(o)[1] - z);
    assert.equal(pieces.filter(o => o.left === left && farFrom(o) < 1.6).length, 4, 'no wall there');
    assert.ok(torchSpots(pieces).every(({ at }) => Math.hypot(at.x - x, at.z - z) > 2.9));
    assert.ok(fittingSpots(pieces).every(o => farFrom(o) > 2.9));
    const at = fallShape(source, height).attributes.position;
    const along = Array.from({ length: at.count }, (_, i) => (left ? at.getZ(i) - z : at.getX(i) - x));
    assert.deepEqual(
      [Math.min(...along), Math.max(...along)].map(v => +v.toFixed(3)),
      [-1.2, 1.2],
    );
  }
});

test('no gate hangs where water would sweep you past it', () => {
  for (const [k, floor] of FLOORS.entries()) {
    enter(floor, k);
    for (const { x, z, left } of gateSpots(tallPieces(wallHeights())))
      assert.equal(waterAt(x + (left ? 3 : 0), z + (left ? 0 : 3)), null);
  }
});

const heard = [];
const settings = { top: 14, accel: 20, turn: 1, boost: 1, flow: 1, swept: 1.5 };
/** Some seconds in water that runs along x. `push`: over the floor. */
function float(
  marble,
  {
    seconds = 1,
    push = [0, 0],
    corners = [
      [-500, 0],
      [500, 0],
    ],
  } = {},
) {
  const stream = { ...layTrack(corners, { radius: 3, reach: 1.2 }), x0: -500, x1: 500, z0: -500, z1: 500 };
  level.enterWorld({ ...dungeonWorld(4), streams: [stream] });
  const [x, z] = push;
  const stick = { sx: (x - z) * Math.SQRT1_2, sy: -(x + z) * Math.SQRT1_2 };
  const now = { radius: 0.45, push: stick, time: () => 10, groundY: () => 0, settings, feel: { intoWater: () => heard.push('splash') } }; // prettier-ignore
  const M = /** @type {any} */ ({ x: 0, y: 0.45, z: 0, vx: 0, vy: 0, vz: 0, ...marble });
  for (let i = 0; i < seconds * 120; i++) {
    stepWater(M, 1 / 120, /** @type {any} */ (now));
    M.x += M.vx / 120;
    M.z += M.vz / 120;
  }
  return M;
}

test('water carries you along, faster than you could roll, but not without end', () => {
  assert.ok(float({}).vx > 8);
  assert.ok(Math.abs(float({}, { seconds: 9 }).vx - 14 * 1.5) < 0.01);
  assert.ok(float({ vx: 25 }).vx > 24.99, 'it never slows you');
});

test('nothing throws you in the sewers but the water', () => {
  for (const [k, floor] of FLOORS.entries()) {
    enter(floor, k);
    assert.ok([...level.columns(), ...level.strips()].every(thing => !thing.vine && !thing.web));
  }
});

test('it gives way when you push against it', () => {
  const lost = push => float({ vx: -8 }, { seconds: 0.5, push }).vx + 8;
  assert.ok(lost([-1, 0]) < 0.6, `${lost([-1, 0])}`);
  assert.ok(lost([-0.7, 0]) < 0.6);
  assert.ok(lost([0, 0]) > 4);
});

test('it takes you round its bends when you let it, and leaves the steering to you when you push', () => {
  const corners = [[-20, 0], [8, 0], [8, 60]]; // prettier-ignore
  const taken = float({ vx: 6 }, { seconds: 2, corners });
  assert.ok(Math.abs(taken.x - 8) < 1.2 && taken.vz > 5, `${taken.x}`);
  assert.equal(float({ vz: 0.1 }, { seconds: 0.1, push: [0, 1] }).vz, 0.1);
});

test('a flick across it goes where you aimed, and so does one along it just after', () => {
  const across = float({ vx: 0.5, vz: 18 }, { seconds: 0.1 });
  assert.ok(Math.atan2(across.vx, across.vz) < 0.2, 'by the way it goes alone');
  loosen(0.4);
  const aslant = float({ vx: 9, vz: 15.6 }, { seconds: 0.05 });
  resetGrip();
  assert.ok(Math.abs(Math.atan2(aslant.vz, aslant.vx) - Math.PI / 3) < 0.06);
});

test('even a light push is yours to steer with', () => {
  for (const push of [0.3, 0.5]) assert.equal(float({ vx: 5, vz: 1 }, { seconds: 0.1, push: [0, push] }).vz, 1);
});

test('beside it or over it, water does nothing', () => {
  assert.equal(float({ z: 2 }).vx, 0);
  assert.equal(float({ y: 2 }).vx, 0);
});

test('one splash on the way in, not one every step', () => {
  heard.length = 0;
  float({});
  assert.deepEqual(heard, ['splash']);
});

test('a vault stands over its whole tunnel, high enough to roll under', () => {
  const tunnel = { x0: 0, x1: 12, z0: -3, z1: 3, flat: true };
  const at = vaultShape(tunnel, () => 0).attributes.position;
  const [xs, ys] = [0, 1].map(k => Array.from(at.array).filter((_, i) => i % 3 === k));
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [0, 12]);
  assert.ok(Math.max(...ys) > 3 && Math.min(...ys) > -0.01);
  assert.deepEqual([distanceTo(tunnel, { x: 6, z: 0 }), distanceTo(tunnel, { x: 15, z: 7 })], [0, 5]);
});

test('water lies on the ground from end to end, face up', () => {
  enter(5);
  for (const stream of level.streams()) {
    const shape = streamShape(stream, height);
    const at = shape.attributes.position;
    for (let i = 9; i < at.count - 9; i++)
      assert.ok(Math.abs(at.getY(i) - height(at.getX(i), at.getZ(i)) - 0.1) < 0.02);
    assert.ok(shape.attributes.normal.getY(10) > 0.3);
  }
});

test('where a stream runs into other water it fades in; it is solid everywhere else', () => {
  enter(5);
  for (const stream of level.streams()) {
    const { flow } = streamShape(stream, height).attributes;
    const solid = i => flow.getW(i);
    assert.equal(solid(0), stream.meets?.start ? 0 : 1);
    assert.equal(solid(flow.count - 1), stream.meets?.end ? 0 : 1);
    assert.equal(solid(Math.floor(flow.count / 2)), 1);
  }
});

test('it runs over the stones of a drain and into the hole, where the kerbs have stopped', () => {
  enter(5);
  const ending = level.streams().filter(stream => stream.drains);
  assert.equal(ending.length, level.drains().length);
  for (const stream of ending) {
    const drain = level.drains().find(o => isAt(o, end(stream)));
    const off = (shape, i) =>
      Math.hypot(shape.attributes.position.getX(i) - drain.x, shape.attributes.position.getZ(i) - drain.z);
    const water = streamShape(stream, height);
    for (const i of [1, 2, 3]) assert.ok(off(water, water.attributes.position.count - i) < HOLE);
    for (const kerb of kerbShapes(stream, height))
      for (let i = 0; i < kerb.attributes.position.count; i++) assert.ok(off(kerb, i) > HOLE);
    const { whirl } = swirlShape(drain, height).attributes;
    for (let i = 0; i < whirl.count; i++)
      assert.ok(Math.hypot(whirl.getX(i), whirl.getY(i)) < 1.001 && whirl.getZ(i) === 1);
  }
});
