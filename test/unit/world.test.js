// Levels, checked without a browser: `just unit`. Each rule is tried on many random levels.
import { bossTier, isBossFloor, stoneOf } from '../../src/world/boss-floors.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arenaWorld, denWorld } from '../../src/world/arena.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { blankPlan, fill, raise } from '../../src/world/plan.js';
import { along, slopeWorld } from '../../src/world/slope.js';
import { seeded } from '../../src/util.js';

const TRIES = 40;
const floors = Array.from({ length: TRIES }, (_, i) => 1 + (i % 12));

/** Floor cells you can roll to from a point. */
function reachable({ N, F }, x, z) {
  const seen = new Set([Math.floor(z + N / 2) * N + Math.floor(x + N / 2)]);
  for (const k of seen) for (const next of [k - 1, k + 1, k - N, k + N]) if (F[next] === 1) seen.add(next);
  return seen;
}

test('every bit of a dungeon floor can be reached from the start', () => {
  for (const floor of floors) {
    const w = dungeonWorld(floor);
    const start = w.D.rooms[0];
    assert.equal(
      reachable(w, start.cx, start.cz).size,
      w.F.reduce((n, f) => n + f, 0),
    );
  }
});

test('the exit is shut, and in the exit room', () => {
  for (const floor of floors) {
    const { PITS, D } = dungeonWorld(floor);
    const holes = PITS.filter(p => p.exit);
    assert.equal(holes.length, 1);
    assert.equal(holes[0].shut, true);
    assert.equal((holes[0].x0 + holes[0].x1) / 2, D.exit.cx);
  }
});

test('columns stand clear of pits, the start and the exit', () => {
  for (const floor of floors) {
    const { PILLARS, PITS, D } = dungeonWorld(floor);
    for (const c of PILLARS) {
      assert.ok(c.rm !== 0 && c.rm !== D.exit.id);
      assert.ok(!PITS.some(p => c.x > p.x0 - 2 && c.x < p.x1 + 2 && c.z > p.z0 - 2 && c.z < p.z1 + 2));
    }
  }
});

test('terrain waits for the floor it starts on', () => {
  for (let i = 0; i < TRIES; i++) {
    const first = dungeonWorld(1);
    assert.deepEqual([first.strips, first.muds, first.ices], [[], [], []]);
    const third = dungeonWorld(3);
    assert.ok(!third.strips.some(s => s.web) && !third.muds.length);
    assert.equal(dungeonWorld(6).ices.length, 0);
  }
});

test('an arena has pits or vines, never both', () => {
  assert.deepEqual([arenaWorld(false).PITS.length, arenaWorld(false).strips.length], [2, 0]);
  assert.deepEqual([arenaWorld(true).PITS.length, arenaWorld(true).strips.length], [0, 3]);
  assert.ok(denWorld(4).PITS.at(-1).exit);
});

test('an arena can do without vines, and keeps its columns and webs', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const [grown, bare] = [true, false].map(hasVines => seeded(seed, () => denWorld(4, hasVines)));
    assert.ok(![...bare.PILLARS, ...bare.strips].some(thing => thing.vine));
    assert.equal(bare.PILLARS.length, grown.PILLARS.length);
    assert.equal(bare.strips.filter(s => s.web).length, grown.strips.filter(s => s.web).length);
  }
});

test('the downhill track is one piece, always goes down, and ends in an open hole', () => {
  for (const floor of floors) {
    const w = slopeWorld(floor);
    const { segs } = w.D;
    assert.equal(
      reachable(w, segs[0].x, segs[0].z).size,
      w.F.reduce((n, f) => n + f, 0),
    );
    for (const [i, g] of segs.entries()) {
      assert.ok(g.end < g.y);
      if (i) assert.notEqual(g.kind, segs[i - 1].kind);
    }
    assert.equal(w.PITS.at(-1).shut, false);
  }
});

test('along() measures from the end of the corner, whichever way the stretch runs', () => {
  assert.deepEqual(along({ ax: true, x: 10, z: 20 }, 3, 1), [18, 21]);
  assert.deepEqual(along({ ax: false, x: 10, z: 20 }, 3, 1), [11, 28]);
});

test('ground() reads heights and slopes between the corners', () => {
  const plan = blankPlan(8);
  fill(plan, { x0: -4, x1: 4, z0: -4, z1: 4 }, 0);
  raise(plan, 3, x => x * 0.5);
  level.enterWorld({ ...plan, PITS: [{ x0: 1, x1: 2, z0: 1, z1: 2 }], D: null });
  assert.deepEqual({ ...level.ground(1.5, -2.25) }, { h: 0.75, gx: 0.5, gz: 0 });
  assert.equal(level.isFloor(3.9, 0), true);
  assert.equal(level.isFloor(4.1, 0), false);
  assert.equal(level.roomAt(9, 9), -1);
  assert.ok(level.inPit(1.5, 1.5) && level.nearPit(2.5, 1.5, 1) && !level.inPit(2.5, 1.5));
});

test('a boss on every third floor, and new stone right after it', () => {
  const deep = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.deepEqual(deep.filter(isBossFloor), [3, 6, 9]);
  assert.deepEqual([bossTier(3), bossTier(6)], [1, 2]);
  const changes = deep.filter(f => f > 1 && stoneOf(f) !== stoneOf(f - 1));
  assert.deepEqual(changes, [4, 7, 10]);
  assert.equal(stoneOf(10), stoneOf(1));
});
