// The parts of the dungeon a run goes through. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planArena, partAt, isDepthsFloor, forgetPlan, isMineFloor, lookOf, planBiomes } from '../../src/run/biomes.js';
import { SEWERS, STONES, isMine, moodOf } from '../../src/world/looks.js';

const ALL = { upper: 1, mines: 1, dark: 1, depths: 1 };
const NONE = { upper: 0, mines: 0, dark: 0, depths: 0 };
const floors = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

test('without a plan every floor looks as it always did', () => {
  planBiomes(ALL);
  forgetPlan();
  assert.ok(floors(1, 12).every(f => lookOf(f) === null && !isMineFloor(f)));
});

test('a run starts in the dungeon, goes through mines and sewers in either order, and ends in the depths', () => {
  const orders = new Set();
  const uppers = new Set();
  for (let n = 0; n < 200; n++) {
    planBiomes(ALL);
    orders.add(floors(1, 14).map(f => (isMineFloor(f) ? 'm' : 'd')).join('')); // prettier-ignore
    uppers.add(lookOf(1).tex);
    assert.equal(lookOf(1).tex, lookOf(3).tex);
    const from = isMineFloor(4) ? 7 : 4;
    assert.deepEqual(floors(from, from + 2).map(lookOf), [...SEWERS], 'each of its three floors has its own stone'); // prettier-ignore
    assert.ok(
      floors(1, 14).every(f => !!lookOf(f).dark === (f >= from && f < from + 3)),
      'only the sewers is dark',
    );
    assert.ok(floors(1, 14).every(f => !!lookOf(f).deep === f >= 10));
    assert.ok(floors(1, 14).every(f => isMine(lookOf(f).tex) === isMineFloor(f)));
  }
  assert.deepEqual([...orders].sort(), ['dddddd' + 'mmm' + 'ddddd', 'ddd' + 'mmm' + 'ddd' + 'ddddd']);
  assert.deepEqual([...uppers].sort(), [...STONES].sort());
});

test('the mines alternate planks and earth, also when every floor is a mine', () => {
  planBiomes({ ...NONE, mines: 1 });
  assert.ok(floors(1, 14).every(isMineFloor));
  assert.deepEqual([4, 5, 6].map(f => lookOf(f).tex), ['floor.planks', 'floor.earth', 'floor.planks']); // prettier-ignore
});

test('what you switch off is left out, and the rest moves up', () => {
  for (let n = 0; n < 50; n++) {
    planBiomes({ ...NONE, dark: 1 });
    assert.ok(floors(1, 14).every(f => lookOf(f).dark));
    planBiomes({ ...NONE, depths: 1 });
    assert.ok(floors(1, 14).every(f => lookOf(f).deep));
    assert.deepEqual([10, 11, 12].map(f => lookOf(f).tex), ['floor.obsidian', 'floor.flagstone', 'floor.obsidian']); // prettier-ignore
    assert.equal(moodOf(lookOf(10)), moodOf(lookOf(11)), 'as dark on the stone of the duel');
    assert.notEqual(moodOf(lookOf(11)), moodOf({ tex: 'floor.flagstone' }), 'not as in the upper dungeon');
    planBiomes({ ...ALL, mines: 0 });
    assert.deepEqual([1, 4, 7, 10].map(f => (lookOf(f).dark ? 'dark' : isDepthsFloor(f) ? 'depths' : 'upper')), ['upper', 'dark', 'depths', 'depths']); // prettier-ignore
  }
  planBiomes(NONE);
  assert.ok(
    floors(1, 14).every(f => lookOf(f) === null && !isMineFloor(f)),
    'as the arena mode and the test rooms have it',
  );
});

test('the depths come from floor 10, or from the first when nothing else is wanted', () => {
  planBiomes(ALL);
  assert.deepEqual(floors(1, 14).filter(isDepthsFloor), [10, 11, 12, 13, 14]);
  planBiomes({ ...NONE, depths: 1 });
  assert.ok(floors(1, 14).every(isDepthsFloor));
  planBiomes({ ...NONE, dark: 1 });
  assert.ok(!floors(1, 14).some(isDepthsFloor));
  forgetPlan();
});

test('each floor knows its part, and which floor of it that is', () => {
  planBiomes(ALL);
  assert.deepEqual([1, 3, 10, 12, 13].map(f => partAt(f)), [['dungeon', 1], ['dungeon', 3], ['depths', 1], ['depths', 3], ['depths', 4]].map(([kind, nth]) => ({ kind, nth }))); // prettier-ignore
  assert.deepEqual(
    [4, 5, 6, 7, 8, 9].map(f => partAt(f).nth),
    [1, 2, 3, 1, 2, 3],
  );
  assert.deepEqual(partAt(2, 3), { kind: 'dungeon', nth: 5 }, 'waves of the arena count as floors');
  forgetPlan();
  assert.equal(partAt(4), null);
});

test('the arena mode is in one place all game: the usual arena, the mines or the sewers', () => {
  const kinds = new Set();
  for (let n = 0; n < 100; n++) {
    planArena(ALL);
    const kind = partAt(0)?.kind;
    kinds.add(kind);
    assert.equal(!!lookOf(0), !!kind);
    if (kind) assert.equal(isMine(lookOf(0).tex), kind === 'mine');
  }
  assert.deepEqual(new Set([undefined, 'mine', 'sewers']), kinds);
  planArena({ ...ALL, upper: 0, mines: 0 });
  assert.equal(partAt(0).kind, 'sewers', 'only what is wanted');
  planArena(NONE);
  assert.equal(partAt(0), null);
  forgetPlan();
});
