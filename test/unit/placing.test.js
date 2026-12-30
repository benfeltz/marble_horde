// What stands where on a new floor. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { addEnemy } from '../../src/enemies/newcomers.js';
import { FULL, deepestSideRoom, fillFloor, openSpot } from '../../src/enemies/placing.js';
import * as roster from '../../src/enemies/roster.js';
import { depthsWorld } from '../../src/depths/platforms.js';
import { arenaWorld } from '../../src/world/arena.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { seeded } from '../../src/util.js';

beforeEach(() => roster.clear());

/** Fills a floor. Gives who came, and the rooms that got a boss. */
function fill(floor, seed = 1, build = dungeonWorld) {
  return seeded(seed, () => {
    roster.clear();
    level.enterWorld(build(floor));
    /** @type {number[]} */
    const bosses = [];
    fillFloor(floor, {
      boss: room => void bosses.push(room.id),
      enemy: (x, z, room, more) => void addEnemy({ x, z, rm: room.id, ...more }, { depth: floor, floorOrWave: floor }),
    });
    return { all: roster.all(), bosses };
  });
}

test('nobody waits in the room you start in, and nobody stands in a hole or off the floor', () => {
  for (const floor of [1, 4, 8]) {
    const { all } = fill(floor);
    const start = level.rooms()[0].id;
    assert.ok(all.length > 20);
    for (const e of all) assert.ok(e.rm !== start && level.isFloor(e.x, e.z) && !level.inPit(e.x, e.z));
  }
});

test('every third floor a boss has the exit room to itself', () => {
  assert.deepEqual(fill(2).bosses, []);
  const { all, bosses } = fill(3);
  const exit = level.exitRoom().id;
  assert.deepEqual(bosses, [exit]);
  assert.ok(!all.some(e => e.rm === exit));
});

test('shooters start on their own floors, and never more than there is room for', () => {
  const kinds = floor => new Set([1, 2, 3, 4].flatMap(seed => fill(floor, seed).all.map(e => e.kind)));
  assert.deepEqual([...kinds(1)], ['grunt']);
  assert.ok(kinds(2).has('toad') && !kinds(2).has('turret'));
  assert.ok(kinds(5).has('turret'));
  assert.ok(fill(30).all.length <= roster.MOST);
  assert.ok(FULL < roster.MOST);
});

test('the chest goes to the side room furthest in', () => {
  level.enterWorld(seeded(2, () => dungeonWorld(4)));
  const side = deepestSideRoom();
  const [start, ...others] = level.rooms();
  assert.ok(side !== start && side !== level.exitRoom());
  for (const m of others) if (m !== level.exitRoom()) assert.ok(m.depth <= side.depth);
});

test('in the arena mode nobody lands on top of you or in a pit', () => {
  level.enterWorld(arenaWorld(false)); // the one with pits
  assert.ok(level.pits().length);
  seeded(5, () => {
    for (let i = 0; i < 2000; i++) {
      const at = openSpot({ x: 5, z: 5 });
      if (at) assert.ok(Math.hypot(at.x - 5, at.z - 5) >= 11 && !level.inPit(at.x, at.z));
    }
  });
});

test('if every place it tries is too near you, nobody comes', () => {
  level.enterWorld(arenaWorld(false));
  const { random } = Math;
  Math.random = () => 0.5; // always the middle
  try {
    assert.equal(openSpot({ x: 0, z: 0 }), null);
  } finally {
    Math.random = random;
  }
});

test('60 places are kept free for helpers and bones', () => {
  assert.equal(FULL, roster.MOST - 60);
});

test('how big the crowd is: 11 a room, 16 at the exit, 2 more each floor up to 14', () => {
  for (const [floor, more] of [
    [1, 2],
    [5, 10],
    [7, 14],
    [10, 14],
  ]) {
    const { all } = fill(floor);
    const exit = level.exitRoom().id;
    for (const { id } of level.rooms().slice(1)) {
      const crowd = all.filter(e => e.rm === id && e.kind === 'grunt').length;
      assert.equal(crowd, (id === exit ? 16 : 11) + more, `floor ${floor}`);
    }
  }
});

test('spiders come in pairs, and so do knights after floor 6', () => {
  const perRoom = (floor, kind) => {
    const counts = new Set();
    for (let seed = 1; seed < 12; seed++) {
      const { all } = fill(floor, seed);
      for (const { id } of level.rooms()) counts.add(all.filter(e => e.rm === id && e.kind === kind).length);
    }
    return Math.max(...counts);
  };
  assert.equal(perRoom(7, 'spider'), 2);
  assert.equal(perRoom(5, 'knight'), 1);
  assert.equal(perRoom(7, 'knight'), 2);
});

test('those that shoot or think for themselves stand apart', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const apart = fill(8, seed).all.filter(e => e.kind !== 'grunt' && e.kind !== 'boss');
    for (const [i, a] of apart.entries()) {
      for (const b of apart.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 2.5);
    }
  }
});

test('the platforms of the depths are far less crowded than any other floor that deep', () => {
  for (const seed of [1, 2, 3]) {
    const { all } = fill(11, seed, depthsWorld);
    assert.ok(all.length > 60 && all.length < 115, `${all.length}`);
    assert.ok(all.length < fill(11, seed).all.length * 0.6);
  }
});
