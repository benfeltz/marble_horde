// Which monsters live in which part of a run. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { planWave } from '../../src/den/waves.js';
import { bodiesOf, newestOf, othersOf } from '../../src/enemies/homes.js';
import { SHOOTERS, SPECIALS, livesAt, pickSpecials } from '../../src/enemies/kinds/index.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import { fillFloor } from '../../src/enemies/placing.js';
import * as roster from '../../src/enemies/roster.js';
import { TINT } from '../../src/enemies/tints.js';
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

test('the newest kind is in every room of its first floor, and nobody from elsewhere', () => {
  for (let n = 0; n < 60; n++) {
    assert.ok(pickSpecials(9, at('mine', 3)).includes('minotaur'));
    assert.ok(pickSpecials(5, at('mine', 2)).includes('spider'));
    assert.deepEqual(pickSpecials(12, at('dungeon', 3)), []);
    assert.ok(pickSpecials(12, at('depths', 3)).every(kind => livesAt(kind, 12, at('depths', 3))));
  }
  assert.ok(livesAt('snake', 5, at('sewers', 2)) && !livesAt('snake', 9, at('mine', 3)));
  assert.ok(livesAt('snake', 7, null) && !livesAt('snake', 6, null), 'without parts the floor decides');
});

test('a floor is filled with who lives there', () => {
  for (const part of PARTS)
    for (const nth of [1, 2, 3]) {
      roster.clear();
      const [floor, home] = [6 + nth, at(part, nth)];
      level.enterWorld(dungeonWorld(floor));
      const enemy = (x, z, { id }, more) => void addEnemy({ x, z, rm: id, ...more }, { depth: floor, floorOrWave: floor, home }); // prettier-ignore
      const met = new Set();
      for (let n = 0; n < 6; n++) {
        fillFloor(floor, { enemy, boss() {} }, { home });
        for (const { kind } of roster.all()) met.add(kind);
      }
      for (const kind of newestOf(home)) assert.ok(met.has(kind), `no ${kind} in the ${part}`);
      for (const { kind, body } of roster.all())
        if (kind === 'grunt') assert.ok(bodiesOf(home).includes(body), `${body} in the ${part}`);
        else assert.ok(othersOf(home).includes(kind), `${kind} in the ${part}`);
    }
});

test('the arena behind a gate has the monsters of the part it is in', () => {
  const kinds = part => new Set(Array.from({ length: 40 }, () => planWave({ wave: 6, floor: 6, depth: 11, home: at(part, 3) }).kinds).flat()); // prettier-ignore
  assert.deepEqual([...kinds('sewers')].sort(), ['snake', 'toad']);
  assert.deepEqual([...kinds('mine')].sort(), ['minotaur', 'mole', 'spider']);
  assert.deepEqual([...kinds('dungeon')], ['turret']);
});

test('slimes have their own colour, unless an elite one has its trick to show', () => {
  level.enterWorld(dungeonWorld(9));
  const where = { depth: 9, floorOrWave: 9, home: at('sewers', 1) };
  const all = Array.from({ length: 200 }, () => addEnemy({ x: 0, z: 0, rm: 0 }, where));
  assert.ok(all.every(e => e.body === 'slime' && e.c === (e.el ? TINT[e.el] : TINT.slime)));
});
