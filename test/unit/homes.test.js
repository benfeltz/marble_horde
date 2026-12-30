// Which monsters live in which part of a run. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { planWave } from '../../src/den/waves.js';
import { companyOf, takesSpeed } from '../../src/enemies/company.js';
import { loudnessOf } from '../../src/enemies/chatter.js';
import { bodiesOf, newestOf, othersOf, swarmsOf } from '../../src/enemies/homes.js';
import { SHOOTERS, SPECIALS, livesAt } from '../../src/enemies/kinds/index.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import { fillFloor } from '../../src/enemies/placing.js';
import * as roster from '../../src/enemies/roster.js';
import { TINT } from '../../src/enemies/tints.js';
import { digSewers } from '../../src/sewers/placing.js';
import { waterAt } from '../../src/sewers/water.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';

const PARTS = /** @type {const} */ (['dungeon', 'mine', 'sewers', 'depths']);
const at = (kind, nth) => ({ kind, nth });
beforeEach(() => roster.clear());

test('every part starts with a crowd, brings something new, and only names kinds there are', () => {
  for (const part of PARTS) {
    assert.ok(bodiesOf(at(part, 1)).length, part);
    const all = othersOf(at(part, 9));
    assert.ok(all.every(kind => kind in SPECIALS || kind in SHOOTERS));
    assert.equal(new Set(all).size, all.length);
    assert.ok(newestOf(at(part, 1)).length < all.length, 'deeper in there is more to meet');
  }
});

test('company: the new ones always, one kind that takes your speed at most, and nobody from elsewhere', () => {
  for (const part of PARTS)
    for (const nth of [1, 2, 3, 6])
      for (let n = 0; n < 40; n++) {
        const [home, floor] = [at(part, nth), 3 + nth];
        const company = companyOf({ home, floor });
        const kinds = company.map(({ kind }) => kind);
        assert.equal(new Set(kinds).size, kinds.length);
        assert.ok(kinds.every(kind => livesAt(kind, floor, home)));
        assert.ok(newestOf(home).every(kind => kinds.includes(kind)));
        const takers = company.filter(({ kind }) => takesSpeed(kind));
        assert.ok(takers.length <= 1);
        for (const { kind, count } of takers) assert.ok(kind === 'goblin' ? count === 2 : count <= (nth > 1 ? 2 : 1));
      }
  assert.ok(livesAt('snake', 5, at('sewers', 2)) && !livesAt('snake', 9, at('mine', 3)));
  assert.ok(livesAt('snake', 7, null) && !livesAt('snake', 6, null), 'without parts the floor decides');
  assert.ok(!livesAt('gong', 99, null), 'and never brings these');
});

test('a floor is filled with who lives there', () => {
  for (const part of PARTS)
    for (const nth of [1, 2, 3]) {
      roster.clear();
      const [floor, home] = [6 + nth, at(part, nth)];
      const world = dungeonWorld(floor, { hasPipes: part === 'sewers' });
      level.enterWorld(part === 'sewers' ? { ...world, ...digSewers(world) } : world);
      const enemy = (x, z, { id }, more) => void addEnemy({ x, z, rm: id, ...more }, { depth: floor, floorOrWave: floor, home }); // prettier-ignore
      const met = new Set();
      for (let n = 0; n < 6; n++) {
        fillFloor(floor, { enemy, boss() {} }, { home });
        for (const { kind, x, z } of roster.all()) {
          met.add(kind);
          assert.ok(!SPECIALS[kind]?.isWet || waterAt(x, z), `${kind} on dry land`);
        }
      }
      for (const kind of newestOf(home)) assert.ok(met.has(kind), `no ${kind} in the ${part}`);
      for (const { kind, body } of roster.all())
        if (kind === 'grunt')
          assert.ok(body === 'skull' ? swarmsOf(home) : bodiesOf(home).includes(body), `${body} in the ${part}`);
        else assert.ok(othersOf(home).includes(kind), `${kind} in the ${part}`);
    }
});

test('the arena behind a gate has the monsters of the part it is in', () => {
  const kinds = part => new Set(Array.from({ length: 40 }, () => planWave({ wave: 6, floor: 6, depth: 11, home: at(part, 4) }).kinds).flat()); // prettier-ignore
  assert.deepEqual([...kinds('sewers')].sort(), ['snake', 'toad'], 'the arena has no water');
  assert.deepEqual([...kinds('mine')].sort(), ['goblin', 'minotaur', 'mole', 'spider', 'wheelback']);
  assert.deepEqual([...kinds('dungeon')].sort(), ['gong', 'hookhand', 'turret']);
});

test('slimes have their own colour, unless an elite one has its trick to show', () => {
  level.enterWorld(dungeonWorld(9));
  const where = { depth: 9, floorOrWave: 9, home: at('sewers', 1) };
  const all = Array.from({ length: 200 }, () => addEnemy({ x: 0, z: 0, rm: 0 }, where));
  assert.ok(all.every(e => e.body === 'slime' && e.c === (e.el ? TINT[e.el] : TINT.slime)));
});

test('no two places share a crowd', () => {
  const crowds = ['dungeon', 'mine', 'sewers', 'depths'].flatMap(kind =>
    bodiesOf(/** @type {any} */ ({ kind, nth: 3 })),
  );
  assert.equal(new Set(crowds).size, crowds.length);
});

test('skulls have a room to themselves: one on the second floor of the dungeon, two on the third, never the last', () => {
  for (const [part, nth, wanted] of [
    ['dungeon', 1, 0],
    ['dungeon', 2, 1],
    ['dungeon', 3, 2],
    ['mine', 2, 0],
  ])
    // prettier-ignore
    for (let n = 0; n < 8; n++) {
      roster.clear();
      const [floor, home] = [Number(nth), /** @type {any} */ (at(part, nth))];
      level.enterWorld(dungeonWorld(floor));
      const enemy = (x, z, { id }, more) => void addEnemy({ x, z, rm: id, ...more }, { depth: floor, floorOrWave: floor, home }); // prettier-ignore
      fillFloor(floor, { enemy, boss() {} }, { home });
      const roomsWith = isSkull => new Set(roster.all().filter(e => (e.body === 'skull') === isSkull).map(e => e.rm)); // prettier-ignore
      const [skulls, others] = [roomsWith(true), roomsWith(false)];
      assert.equal(skulls.size, wanted);
      assert.ok(!skulls.has(level.exitRoom().id) && [...skulls].every(id => !others.has(id)));
      for (const id of skulls) assert.ok(roster.all().filter(e => e.rm === id).length > 20);
    }
});

test('a skull is small, quick and weak, and never armoured or an elite', () => {
  level.enterWorld(dungeonWorld(9));
  const [room] = level.rooms();
  const make = skull =>
    addEnemy({ x: room.cx, z: room.cz, rm: 0, skull, plain: !skull || undefined }, { depth: 9, floorOrWave: 9 });
  const mean = (list, of) => list.reduce((sum, e) => sum + of(e), 0) / list.length;
  const [skulls, others] = [true, false].map(isSkull => Array.from({ length: 60 }, () => make(isSkull)));
  assert.ok(skulls.every(e => e.body === 'skull' && !e.arm && !e.el));
  assert.ok(mean(skulls, e => e.sp) > 1.2 * mean(others, e => e.sp));
  assert.ok(mean(skulls, e => e.s) < 0.8 * mean(others, e => e.s) && skulls[0].hp < others[0].hp);
});

test('you hear skulls that are awake and near, louder with more of them', () => {
  const skull = more => /** @type {any} */ ({ body: 'skull', x: 4, z: 0, mode: 0, awake: true, stun: 0, ...more });
  const you = { x: 0, z: 0 };
  const loud = loudnessOf([skull()], you);
  assert.ok(loud > 0 && loudnessOf([skull(), skull()], you) > loud && loudnessOf(Array(40).fill(skull()), you) === 1);
  for (const more of [{ awake: false }, { mode: 1 }, { stun: 1 }, { x: 40 }, { body: 'bones' }])
    assert.equal(loudnessOf([skull(more)], you), 0);
});
