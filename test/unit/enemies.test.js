// Finding you, and what bosses are made of. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pointToMarble, resetPaths, stepPaths } from '../../src/enemies/paths.js';
import { TRAITS, bossName, hitShare, isUnfair, rollBoss } from '../../src/enemies/boss/traits.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';

/** Walk from a room to the marble by the paths alone. Returns metres walked, or null if it got stuck or left the floor. */
function walk(from, to) {
  resetPaths();
  stepPaths(1 / 60, to.cx, to.cz);
  let [x, z] = [from.cx, from.cz];
  const dir = [0, 0];
  for (let i = 0; i < 4000; i++) {
    if (Math.hypot(x - to.cx, z - to.cz) < 2) return i * 0.1;
    pointToMarble(x, z, dir);
    x += dir[0] * 0.1;
    z += dir[1] * 0.1;
    if (!level.isFloor(x, z)) return null;
  }
  return null;
}

test('from any room there is a way to you that never leaves the floor', () => {
  for (const floor of [1, 3, 5, 8]) {
    level.enterWorld(dungeonWorld(floor));
    const [start, ...others] = level.rooms();
    for (const room of others) assert.ok(walk(room, start) > 5, `room ${room.id} on floor ${floor}`);
  }
});

test('it leaves the direction alone where there is no way', () => {
  level.enterWorld(dungeonWorld(2));
  const [start] = level.rooms();
  resetPaths();
  stepPaths(1 / 60, start.cx, start.cz);
  const dir = [0.6, 0.8];
  pointToMarble(-level.size() / 2 + 0.5, -level.size() / 2 + 0.5, dir);
  assert.deepEqual(dir, [0.6, 0.8]);
});

test('paths follow you a few times a second, and at once on a new level', () => {
  level.enterWorld(dungeonWorld(2));
  const [a, b] = level.rooms();
  const way = () => {
    const dir = [0, 0];
    pointToMarble(a.cx, a.cz, dir);
    return dir;
  };
  resetPaths();
  stepPaths(0.01, a.cx, a.cz);
  assert.deepEqual(way(), [0, 0], 'you are here');
  stepPaths(0.1, b.cx, b.cz);
  assert.deepEqual(way(), [0, 0], 'not yet');
  stepPaths(0.21, b.cx, b.cz);
  assert.notDeepEqual(way(), [0, 0]);
});

test('bosses are never an unfair pair, and every trait turns up', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const b = rollBoss(i % 2 ? { kind: 'depths', nth: 1 } : null);
    assert.equal(isUnfair(b), false);
    for (const [list, kind] of Object.entries(b)) seen.add(list + kind);
  }
  assert.equal(seen.size, Object.values(TRAITS).flatMap(Object.keys).length);
  assert.equal(isUnfair({ move: 'blink', attack: 'pull', weak: 'thick' }), true);
});

test('each part of a run has its own two bosses, and without parts there are the four from before', () => {
  const movesOf = home => [...new Set(Array.from({ length: 400 }, () => rollBoss(home).move))].sort();
  const at = kind => movesOf({ kind, nth: 3 });
  assert.deepEqual([at('dungeon'), at('mine'), at('sewers')], [['blink', 'throw'], ['charge', 'roll'], ['flow', 'hop']]); // prettier-ignore
  assert.deepEqual(movesOf(null), ['blink', 'charge', 'hop', 'roll']);
});

test('a boss is named after its traits', () => {
  const b = { move: 'hop', attack: 'fire', weak: 'thick', twist: 'rage' };
  assert.equal(bossName(b), 'Raging Toad of Embers');
});

test('hits count on the weak spot and barely anywhere else', () => {
  const share = (weak, o) => hitShare(weak, { angle: 0, dizzy: false, fast: false, ...o });
  assert.deepEqual([share('back'), share('back', { angle: Math.PI })], [0.15, 1.3]);
  assert.deepEqual(
    [share('back', { angle: 1.4 }), share('back', { angle: 1.4, dizzy: true })],
    [0.15, 1.3],
    'its side',
  );
  assert.deepEqual([share('dizzy'), share('dizzy', { dizzy: true })], [0.15, 1.3]);
  assert.deepEqual([share('thick'), share('thick', { fast: true })], [0.15, 1.5]);
});
