// Winning a run: what the marble is called, and what is kept of it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EARNED } from '../../src/duel/character.js';
import { UP } from '../../src/skills/table.js';
import { titleFor } from '../../src/win/title.js';
import { LONGEST, crown, rename, winnerNow } from '../../src/win/winner.js';

/** An ordinary win. */
const did = more => ({ skills: { fire: 2, heavy: 1 }, seconds: 1200, lost: 7, best: 40, ...more });

test('every skill has a title of its own', () => {
  assert.deepEqual(Object.keys(EARNED).sort(), Object.keys(UP).sort());
  assert.equal(new Set(Object.values(EARNED)).size, Object.keys(UP).length);
});

test('the title comes from the best skill: the big one of a branch before all, then the one you took furthest', () => {
  assert.equal(titleFor(did()), EARNED.fire);
  assert.equal(titleFor(did({ skills: { heavy: 3, fire: 2 } })), EARNED.heavy);
  assert.equal(titleFor(did({ skills: { heavy: 3, quake: 1 } })), EARNED.quake);
  assert.equal(titleFor(did({ skills: {} })), 'the Bold');
});

test('something rare comes before any skill, the rarest first', () => {
  assert.equal(titleFor(did({ lost: 0, best: 500, seconds: 60 })), 'the Untouched');
  assert.equal(titleFor(did({ best: 500, seconds: 60 })), 'Quicksilver');
  assert.equal(titleFor(did({ best: 100 })), 'the Avalanche');
  assert.equal(titleFor(did({ lost: 60 })), 'the Unkillable');
});

test('its name is what you type, tidied and not too long; nothing typed changes nothing', () => {
  crown(/** @type {any} */ ({ name: 'Pip', title: 'the Bold' }), false);
  assert.equal(rename('  Sir   Rolls '), 'Sir Rolls');
  assert.equal(rename('   '), 'Sir Rolls');
  assert.equal(rename('x'.repeat(40)).length, LONGEST);
  assert.equal(rename('abcdefghijklm😀!'), 'abcdefghijklm😀', 'never half a picture');
  assert.equal(winnerNow().title, 'the Bold');
});
