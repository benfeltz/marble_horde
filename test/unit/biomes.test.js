// The parts of the dungeon a run goes through. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forgetPlan, isMineFloor, lookOf, planBiomes, planOnlyDark, planOnlyMines } from '../../src/run/biomes.js';
import { STONES, isMine } from '../../src/world/looks.js';

const floors = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

test('without a plan every floor looks as it always did', () => {
  planOnlyMines();
  forgetPlan();
  assert.ok(floors(1, 12).every(f => lookOf(f) === null && !isMineFloor(f)));
});

test('a run starts in the dungeon, goes through mines and lower dungeon in either order, and ends in the deep mines', () => {
  const orders = new Set();
  const uppers = new Set();
  for (let n = 0; n < 200; n++) {
    planBiomes();
    orders.add(floors(1, 14).map(f => (isMineFloor(f) ? 'm' : 'd')).join('')); // prettier-ignore
    uppers.add(lookOf(1).tex);
    assert.equal(lookOf(1).tex, lookOf(3).tex);
    const lower = isMineFloor(4) ? 7 : 4;
    assert.notEqual(lookOf(1).tex, lookOf(lower).tex);
    assert.ok(
      floors(1, 14).every(f => !!lookOf(f).dark === (f >= lower && f < lower + 3)),
      'only the lower dungeon is dark',
    );
    assert.ok(floors(10, 14).every(f => lookOf(f).tex === 'floor.basalt'));
    assert.ok(floors(1, 14).every(f => isMine(lookOf(f).tex) === isMineFloor(f)));
  }
  assert.deepEqual([...orders].sort(), ['dddddd' + 'mmm' + 'mmmmm', 'ddd' + 'mmm' + 'ddd' + 'mmmmm']);
  assert.deepEqual([...uppers].sort(), [...STONES].sort());
});

test('the mines alternate planks and earth, also when every floor is a mine', () => {
  planOnlyMines();
  assert.ok(floors(1, 12).every(isMineFloor));
  assert.deepEqual([4, 5, 6].map(f => lookOf(f).tex), ['floor.planks', 'floor.earth', 'floor.planks']); // prettier-ignore
});

test('the lower dungeon can be had on every floor, in each stone', () => {
  planOnlyDark();
  assert.ok(floors(1, 12).every(f => lookOf(f).dark && !isMineFloor(f)));
  assert.deepEqual(
    [1, 4, 7].map(f => lookOf(f).tex),
    STONES,
  );
});
