// The level's API: what the game may ask and tell. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { arenaWorld } from '../../src/world/arena.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { slopeWorld } from '../../src/world/slope.js';

beforeEach(() => level.enterWorld(dungeonWorld(4)));

test('a room is clear when the last enemy leaves, and only that one says so', () => {
  level.enemyJoined(1);
  level.enemyJoined(1);
  assert.equal(level.isClear(1), false);
  assert.equal(level.enemyLeft(1), false);
  assert.equal(level.enemyLeft(1), true);
  assert.equal(level.isClear(1), true);
  assert.equal(level.isClear(2), true, 'other rooms are not touched');
});

test('enemies outside rooms never clear anything', () => {
  level.enemyJoined(-1);
  assert.equal(level.enemyLeft(-1), false);
  level.enterWorld(arenaWorld());
  level.enemyJoined(0);
  assert.equal(level.enemyLeft(0), false);
});

test('a room wakes once', () => {
  assert.deepEqual([level.isAwake(1), level.isSeen(1)], [false, false]);
  assert.equal(level.wakeRoom(1), true);
  assert.equal(level.wakeRoom(1), false);
  assert.deepEqual([level.isAwake(1), level.isSeen(1), level.isAwake(2)], [true, true, false]);
});

test('the exit is floor until it opens', () => {
  const { x0, x1, z0, z1 } = level.exitPit();
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  assert.deepEqual([level.isExitOpen(), level.inPit(x, z)], [false, undefined]);
  level.openExit();
  assert.equal(level.isExitOpen(), true);
  assert.equal(level.inPit(x, z), level.exitPit());
  assert.equal(level.isSeen(level.exitRoom().id), true, 'the map shows it');
  level.shutExit();
  assert.deepEqual([level.isExitOpen(), level.inPit(x, z)], [false, undefined]);
});

test('the arena door opens when its room is seen and clear, and works once', () => {
  assert.deepEqual([level.door(), level.isDoorOpen(), level.isDoorUsed()], [null, false, false]);
  const { cx, cz, hz } = level.rooms()[1];
  level.hangDoor({ x: cx, z: cz - hz, left: false, id: 1 }, 2);
  assert.equal(level.door().look, 2);
  assert.equal(level.isDoorOpen(), false, 'not seen yet');
  level.wakeRoom(1);
  level.enemyJoined(1);
  assert.equal(level.isDoorOpen(), false, 'an enemy is left');
  level.enemyLeft(1);
  assert.equal(level.isDoorOpen(), true);
  level.useDoor();
  assert.deepEqual([level.isDoorOpen(), level.isDoorUsed()], [false, true]);
});

test('a bookmark brings a level back as it was, and gives nothing away', () => {
  level.wakeRoom(1);
  level.enemyJoined(1);
  const rooms = level.rooms();
  const mark = level.bookmark();
  assert.deepEqual(Object.keys(mark), []);
  level.enterWorld(arenaWorld());
  assert.equal(level.hasRooms(), false);
  level.enterWorld(mark);
  assert.equal(level.rooms(), rooms);
  assert.deepEqual([level.isAwake(1), level.isClear(1)], [true, false]);
});

test('layouts can be read but not changed', () => {
  const [room] = level.rooms();
  assert.throws(() => { room.cx = 0; }, TypeError); // prettier-ignore
  assert.throws(() => { level.exitPit().y = 9; }, TypeError); // prettier-ignore
  assert.throws(() => level.rooms().push({}), TypeError);
  assert.throws(() => { level.colours()[0] = '#000'; }, TypeError); // prettier-ignore
  assert.equal('alive' in room, false, 'counts are asked for by room id');
  assert.equal(level.halls()[0].a, level.rooms()[level.halls()[0].a.id]);
});

test('it knows what kind of level this is', () => {
  const kinds = () => [level.hasRooms(), level.isSlope(), level.isDen(), level.isLab()];
  assert.deepEqual(kinds(), [true, false, false, false]);
  level.enterWorld(slopeWorld(3));
  assert.deepEqual(kinds(), [true, true, false, false]);
  assert.equal(level.stretches().length, level.rooms().length);
  level.enterWorld(arenaWorld());
  assert.deepEqual(kinds(), [false, false, false, false]);
  assert.deepEqual([level.exitPit(), level.exitRoom(), level.isExitOpen()], [undefined, undefined, false]);
});

test('downhill: where a pit puts you back cannot be changed, and pads are listed', () => {
  let pit;
  while (!pit) {
    level.enterWorld(slopeWorld(6)); // not every track has a jump
    pit = level.pits().find(p => p.out);
  }
  assert.throws(() => { pit.out[0] = 999; }, TypeError); // prettier-ignore
  assert.ok(level.pads().length > 0 && level.pads().every(p => level.isFloor(p.x, p.z)));
});

test('cells and corners agree with points', () => {
  const { cx, cz } = level.rooms()[0];
  assert.equal(level.isFloorCell(level.cellIndex(cx, cz)), true);
  assert.equal(level.cellIndex(cx + 1, cz) - level.cellIndex(cx, cz), 1);
  assert.equal(level.cellIndex(cx, cz + 1) - level.cellIndex(cx, cz), level.size());
  const half = level.size() / 2;
  assert.equal(level.corner(cx + half, cz + half), level.ground(cx, cz).h);
  assert.equal(level.isFloorCell(0), false, 'the corner of the map is void');
});

test('columns stand on the ground and stop what touches them', () => {
  level.enterWorld(arenaWorld(false));
  const [c] = level.columns();
  assert.equal(c.y, level.ground(c.x, c.z).h);
  assert.equal(level.inCol(c.x + c.r + 0.5, c.z, 0.6), c);
  assert.equal(level.inCol(c.x + c.r + 0.7, c.z, 0.6), undefined);
  assert.equal(level.isRamp(15, 4), true);
  assert.deepEqual([level.stone(), level.colours().length], ['floor.tile', 6]);
});

test('a room that loses more enemies than it had says so', t => {
  level.enterWorld(dungeonWorld(3));
  const id = level.rooms().find(r => r.id > 0).id;
  const complain = t.mock.method(console, 'error', () => {});
  level.enemyJoined(id);
  level.enemyLeft(id);
  assert.equal(complain.mock.callCount(), 0);
  assert.equal(level.enemyLeft(id), false);
  assert.equal(complain.mock.callCount(), 1);
});
