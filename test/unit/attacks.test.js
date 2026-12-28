// What enemies throw at you: when it hits, when it misses, and what stops it. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as attacks from '../../src/enemies/attacks/attacks.js';
import * as bombs from '../../src/enemies/attacks/bombs.js';
import { readOnly } from '../../src/util.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';

const DT = 1 / 60;
let you;
let room;

/** A marble at rest in the middle of the exit room, that counts what happens to it. */
function target() {
  const marble = { x: room.cx, y: level.ground(room.cx, room.cz).h + 0.5, z: room.cz, air: false, fall: 0 };
  const t = {
    marble, radius: 0.5, hurts: 0, splashes: 0, exploded: [], struck: [],
    safe: false, shield: false, comet: false, enemy: false, lastHeart: false,
    groundY: (x, z) => level.ground(x, z).h,
    isLow: (x, z, h) => marble.y - 0.5 < level.ground(x, z).h + h,
    canHurt: () => !t.safe && !t.shield,
    isShotproof: () => t.comet,
    isShielded: () => t.shield,
    hurt: () => { t.hurts++; return !t.lastHeart; },
    onSplash: () => t.splashes++,
    onReflect: () => {},
    hitEnemy: a => { if (t.enemy) t.struck.push(a); return t.enemy; },
    onExplode: b => t.exploded.push(b),
  }; // prettier-ignore
  return t;
}

/** @param {number} seconds @param {() => void} [each] */
function run(seconds, each = () => {}) {
  for (let i = 0; i < seconds * 60; i++) {
    each();
    attacks.stepAttacks(DT, you);
    bombs.stepBombs(DT, you);
  }
}
const kinds = () => attacks.views().map(a => a.k);
const air = (dx, dz = 0) => ({ x: room.cx + dx, y: you.marble.y + 3, z: room.cz + dz });

beforeEach(() => {
  level.enterWorld(dungeonWorld(3));
  room = level.exitRoom();
  you = target();
  attacks.resetAttacks();
  bombs.resetBombs();
});

test('a mark is only a warning, and goes away by itself or when taken back', () => {
  attacks.mark(room.cx, room.cz, 3, 0.5);
  const id = attacks.mark(room.cx, room.cz, 3, 9);
  run(0.6);
  assert.deepEqual([kinds(), you.hurts], [['mark'], 0]);
  attacks.cancel(id);
  run(DT);
  assert.deepEqual(kinds(), []);
  attacks.cancel(id); // over already: nothing happens
});

test('spit hits where it was marked, and nowhere else', () => {
  attacks.lob(air(6), { x: room.cx, z: room.cz }, { r: 1.6, time: 1 });
  run(0.95);
  assert.equal(you.hurts, 0, 'still in the air');
  run(0.1);
  assert.deepEqual([you.hurts, you.splashes, kinds()], [1, 1, []]);
  attacks.lob(air(6), { x: room.cx + 4, z: room.cz }, { r: 1.6, time: 1 });
  run(1.1);
  assert.deepEqual([you.hurts, you.splashes], [1, 2]);
});

test('three bolts fly in a row, and each hits once', () => {
  attacks.bolts({ x: room.cx - 5, y: you.marble.y - 0.6, z: room.cz }, 1, 0);
  assert.equal(kinds().length, 3);
  run(1);
  assert.deepEqual([you.hurts, kinds()], [3, []]);
});

test('the comet relic and being safe both stop bolts', () => {
  for (const guard of ['comet', 'safe']) {
    you = target();
    you[guard] = true;
    attacks.bolts({ x: room.cx - 5, y: you.marble.y - 0.6, z: room.cz }, 1, 0);
    run(1);
    assert.deepEqual([you.hurts, kinds()], [0, []], guard);
  }
});

test('a shield sends bolts back to whoever fired them', () => {
  you.shield = true;
  attacks.bolts({ x: room.cx - 5, y: you.marble.y - 0.6, z: room.cz }, 1, 0);
  run(0.35);
  const back = attacks.views().find(a => a.back);
  assert.ok(back.vx < 0);
  you.enemy = true;
  run(0.5);
  assert.deepEqual([you.struck.length, you.hurts, kinds()], [3, 0, []]);
});

test('knockback swats what is in the air and near, but not fire', () => {
  attacks.lob(air(2), { x: room.cx, z: room.cz }, { r: 1.6, time: 1 });
  attacks.lob(air(9), { x: room.cx + 9, z: room.cz }, { r: 1.6, time: 1 });
  attacks.fire(room.cx, room.cz);
  attacks.clearNear(room.cx, room.cz, 5);
  run(DT);
  assert.deepEqual(kinds(), ['lob', 'zone']);
});

test('fire warns first, burns, and goes out', () => {
  attacks.fire(room.cx, room.cz);
  run(1);
  assert.equal(you.hurts, 0);
  run(0.2);
  assert.ok(you.hurts > 0);
  run(3);
  assert.deepEqual(kinds(), []);
});

test('a ring hits as it passes, unless you jump or stand in the opening', () => {
  const pass = ({ gap = 0, jump = false }) => {
    you = target();
    you.marble.air = jump;
    attacks.ring(room.cx - 5, room.cz, 0, gap);
    run(3);
    return you.hurts > 0;
  };
  const toYou = Math.PI / 2; // you are on its +x side
  assert.deepEqual(
    [pass({ gap: -toYou }), pass({ gap: toYou }), pass({ gap: -toYou, jump: true })],
    [true, false, false],
  );
  assert.deepEqual(kinds(), []);
});

test('rings of one slam follow each other', () => {
  attacks.ring(room.cx, room.cz, 0, 0);
  attacks.ring(room.cx, room.cz, 1, 0);
  const [first, second] = attacks.views();
  assert.equal(first.t - second.t, attacks.RING_EVERY);
});

test('nothing more happens once the run is over', () => {
  you.lastHeart = true;
  for (let i = 0; i < 2; i++) attacks.lob(air(3), { x: room.cx, z: room.cz }, { r: 1.6, time: 0.5 });
  run(0.4);
  let alive = true;
  for (let i = 0; i < 20 && alive; i++) alive = attacks.stepAttacks(DT, you);
  assert.deepEqual([alive, you.hurts], [false, 1]);
});

test('bombs go off once, and a mine knows whose it is', () => {
  bombs.dropBomb({ x: room.cx + 1, y: 0, z: room.cz });
  bombs.dropMine(room.cx + 9, 0, room.cz);
  run(0.8);
  assert.equal(you.hurts, 0);
  run(1);
  assert.deepEqual([you.hurts, you.exploded.map(b => !!b.own), bombs.views()], [1, [false, true], []]);
});

test('a bomb that drops another is still cleaned up', () => {
  you.onExplode = b => b.r === 3 && bombs.dropMine(b.x + 9, 0, b.z);
  bombs.dropBomb({ x: room.cx + 9, y: 0, z: room.cz });
  run(0.9);
  assert.equal(bombs.views().length, 1);
  run(1.6);
  assert.equal(bombs.views().length, 0);
});

test('what is handed out for drawing follows the attack but cannot change it', () => {
  attacks.lob(air(6), { x: room.cx, z: room.cz }, { r: 1.6, time: 1 });
  const [view] = attacks.views();
  const x = view.x;
  run(0.2);
  assert.notEqual(view.x, x);
  assert.equal(attacks.views()[0], view);
  assert.throws(() => { view.x = 0; }, TypeError); // prettier-ignore
  assert.throws(() => { delete readOnly(view).x; }, TypeError); // prettier-ignore
});
