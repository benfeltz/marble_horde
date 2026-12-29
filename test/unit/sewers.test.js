// The sewers' running water and tunnels: where they go, how water carries you, and the vaults. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { placeBowls } from '../../src/bowls/placing.js';
import { fittingSpots } from '../../src/scenery/fittings.js';
import { torchSpots } from '../../src/scenery/torches.js';
import { digSewers } from '../../src/sewers/placing.js';
import { distanceTo, vaultShape } from '../../src/sewers/vaults.js';
import { stripShape } from '../../src/sewers/water-art.js';
import { resetWater, stepWater, waterAt } from '../../src/sewers/water.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { seeded } from '../../src/util.js';
import { tallPieces, wallHeights } from '../../src/world/walls.js';

const FLOORS = [4, 5, 6, 7, 8, 9, 4, 5, 6, 7, 8, 9];
const height = (x, z) => level.ground(x, z).h;
/** Always the same floor for the same place in the list. */
function enter(floor, seed = 1) {
  seeded(seed * 100 + floor, () => dig(floor));
}
function dig(floor) {
  const dry = { ...dungeonWorld(floor), dark: true };
  const wet = { ...dry, ...digSewers(dry) };
  level.enterWorld({ ...wet, bowls: placeBowls(wet) });
}
/** Where the water comes from and where it goes, just inside. */
function ends({ x0, x1, z0, z1, dx, dz }) {
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const half = (dx ? x1 - x0 : z1 - z0) / 2 - 0.1;
  return [-half, half].map(t => [x + dx * t, z + dz * t]);
}
const beside = (box, o, r) => o.x > box.x0 - r && o.x < box.x1 + r && o.z > box.z0 - r && o.z < box.z1 + r;
beforeEach(resetWater);

test('every corridor is a tunnel with water, which runs down and keeps clear of holes, columns, mud and bowls', () => {
  let pipes = 0;
  for (const [k, floor] of FLOORS.entries()) {
    enter(floor, k);
    assert.equal(level.tunnels().length, level.halls().length);
    for (const water of level.gutters()) {
      const [[ax, az], [bx, bz]] = ends(water);
      assert.ok(level.isFloor(ax, az) && level.isFloor(bx, bz));
      assert.ok(height(ax, az) >= height(bx, bz) - 0.4, `floor ${floor}: uphill`);
      const pits = level.pits().filter(p => p.x0 < water.x1 && p.x1 > water.x0 && p.z0 < water.z1 && p.z1 > water.z0);
      assert.equal(pits.length, 0);
      const things = [...level.columns(), ...level.muds(), ...level.ices(), ...level.bowls()];
      assert.ok(things.every(o => !beside(water, o, o.r)));
      if (water.pipe) pipes++;
    }
    for (const { x0, x1, z0, z1 } of level.tunnels()) assert.ok(waterAt((x0 + x1) / 2, (z0 + z1) / 2));
  }
  assert.ok(pipes > 5, `only ${pipes} rooms have their own`);
});

test('water in a room comes out of a pipe, with no torch on it', () => {
  let seen = 0;
  for (const [k, floor] of FLOORS.entries()) {
    enter(floor, k);
    const pieces = tallPieces(wallHeights());
    const pipes = fittingSpots(pieces).filter(spot => spot.kind === 1);
    const own = level.gutters().filter(g => g.pipe);
    assert.equal(pipes.length, own.length);
    seen += pipes.length;
    for (const water of own) {
      const [[x, z]] = ends(water);
      assert.ok(torchSpots(pieces).every(({ at }) => Math.hypot(at.x - x, at.z - z) > 2));
    }
  }
  assert.ok(seen > 5);
});

const heard = [];
const now = {
  radius: 0.45, time: () => 10, groundY: () => 0, settings: { top: 14, accel: 20, turn: 1, boost: 1 }, feel: { intoWater: () => heard.push('splash') },
}; // prettier-ignore
/** A second in water that runs along x. */
function float(marble, seconds = 1) {
  level.enterWorld({ ...dungeonWorld(4), gutters: [{ x0: -500, x1: 500, z0: -1.5, z1: 1.5, dx: 1, dz: 0 }] });
  const M = /** @type {any} */ ({ x: 0, y: 0.45, z: 0, vx: 0, vy: 0, vz: 0, ...marble });
  for (let i = 0; i < seconds * 120; i++) stepWater(M, 1 / 120, /** @type {any} */ (now));
  return M;
}

test('water carries you along, faster than you could roll, but not without end', () => {
  assert.ok(float({}).vx > 8);
  assert.ok(Math.abs(float({}, 9).vx - 14 * 1.2) < 0.01);
  assert.equal(float({ vx: 25 }).vx, 25, 'it never slows you');
  assert.equal(float({ vz: 5 }).vz, 5);
});

test('your own push is stronger, so you can go up against it', () => {
  const lost = -12 - float({ vx: -12 }, 0.5).vx;
  assert.ok(Math.abs(lost) < 0.6 * now.settings.accel * 0.5);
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
  const tunnel = { x0: 0, x1: 12, z0: -5, z1: 5, flat: true };
  const at = vaultShape(tunnel, () => 0).attributes.position;
  const [xs, ys] = [0, 1].map(k => Array.from(at.array).filter((_, i) => i % 3 === k));
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [0, 12]);
  assert.ok(Math.max(...ys) > 3 && Math.min(...ys) > -0.01);
  assert.deepEqual([distanceTo(tunnel, { x: 6, z: 0 }), distanceTo(tunnel, { x: 15, z: 9 })], [0, 5]);
});

test('water lies on the ground from end to end, also where it meets the wall', () => {
  enter(5);
  for (const water of level.gutters()) {
    const at = stripShape(water, -1, 1, 0.07, height).attributes.position;
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)].map((v, k) => (k ? Math.min(Math.max(v, water.z0 + 0.05), water.z1 - 0.05) : Math.min(Math.max(v, water.x0 + 0.05), water.x1 - 0.05))); // prettier-ignore
      assert.ok(Math.abs(at.getY(i) - height(x, z) - 0.07) < 0.02);
    }
  }
});
