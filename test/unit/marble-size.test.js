// Where the marble is, how fast and how big. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { START_RADIUS, groundY, grow, marble, radiusNow, sizeNow, speed } from '../../src/marble/marble.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { seeded } from '../../src/util.js';

beforeEach(() => grow(0));

test('each level of Heavy makes it 14% bigger than it started', () => {
  assert.equal(radiusNow(), START_RADIUS);
  grow(2);
  assert.ok(Math.abs(sizeNow() - 1.28) < 1e-9);
  assert.ok(Math.abs(radiusNow() - START_RADIUS * 1.28) < 1e-9);
  grow(0);
  assert.equal(sizeNow(), 1, 'a new run starts small again');
});

test('its speed counts falling too', () => {
  Object.assign(marble, { vx: 2, vy: -3, vz: 6 });
  assert.equal(speed(), 7);
});

test('things over the void are drawn at the bottom of the marble, and on the floor at the floor', () => {
  seeded(3, () => level.enterWorld(dungeonWorld(1)));
  marble.y = 5;
  assert.equal(groundY(9999, 9999), 5 - START_RADIUS);
  const [room] = level.rooms();
  assert.equal(groundY(room.cx, room.cz), level.ground(room.cx, room.cz).h);
});

test('things over a pit are drawn at its rim', () => {
  const pitOf = seed => {
    seeded(seed, () => level.enterWorld(dungeonWorld(5)));
    return level.forTests.PITS.find(p => !p.exit); // the way out starts shut
  };
  const pit = pitOf(1) ?? pitOf(2) ?? pitOf(3) ?? pitOf(4);
  assert.ok(pit, 'one of these floors has a pit');
  assert.equal(groundY((pit.x0 + pit.x1) / 2, (pit.z0 + pit.z1) / 2), pit.y);
});
