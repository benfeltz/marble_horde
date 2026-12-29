// What stands where on a new floor. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { addEnemy } from '../../src/enemies/newcomers.js';
import { FULL, deepestSideRoom, fillFloor, openSpot } from '../../src/enemies/placing.js';
import * as roster from '../../src/enemies/roster.js';
import { arenaWorld } from '../../src/world/arena.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { seeded } from '../../src/util.js';

beforeEach(() => roster.clear());

/** Fills a floor. Gives who came, and the rooms that got a boss. */
function fill(floor, seed = 1) {
  return seeded(seed, () => {
    roster.clear();
    level.enterWorld(dungeonWorld(floor));
    /** @type {number[]} */
    const bosses = [];
    fillFloor(floor, {
      boss: room => void bosses.push(room.id),
      enemy: (x, z, room, more) => void addEnemy({ x, z, rm: room.id, ...more }, { depth: floor, stage: floor }),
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
  assert.ok(kinds(2).has('spit') && !kinds(2).has('turret'));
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

test('in the arena mode nobody lands on top of you', () => {
  level.enterWorld(arenaWorld());
  for (let i = 0; i < 50; i++) {
    const at = openSpot({ x: 5, z: 5 });
    if (at) assert.ok(Math.hypot(at.x - 5, at.z - 5) >= 11 && !level.inPit(at.x, at.z));
  }
});
