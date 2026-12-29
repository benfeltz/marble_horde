// What you own of the things to wear, and what you win. `just unit`.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { earnedBy, owns, worn } from '../../src/wardrobe/owning.js';
import { Closet, ITEMS } from '../../src/wardrobe/packs.js';

const mesh = { kind: 'mesh', mesh: 'cap.glb' };
const items = [
  { id: 'cap', name: 'Cap', slot: 'hat', cost: 50, ...mesh },
  { id: 'mage', name: 'Mage hat', slot: 'hat', earn: 'run_mage', ...mesh },
  { id: 'sack', name: 'Sack', slot: 'back', free: true, ...mesh },
];
const real = globalThis.fetch;
before(async () => {
  globalThis.fetch = /** @type {any} */ (async () => ({ ok: true, json: async () => ({ format: 1, items }) }));
  await new Closet({ manifest: { packs: ['classic'], assets: {} }, problems: [], base: '' }).open();
});
after(() => void (globalThis.fetch = real));

const save = (more = {}) => ({ have: [], wear: {}, cls: 'mage', ...more });

test('you own what is free, bought or won, and nothing that does not exist', () => {
  assert.deepEqual(
    [owns(save(), 'sack'), owns(save(), 'cap'), owns(save({ have: ['cap'] }), 'cap')],
    [true, false, true],
  );
  assert.equal(owns(save({ have: ['gone'] }), 'gone'), false);
});

test('no choice is the hat of your class; "none" is no hat; what you do not own is not worn', () => {
  assert.equal(worn(save(), 'hat'), 'mage');
  assert.equal(worn(save({ wear: { hat: 'none' } }), 'hat'), null);
  assert.equal(worn(save({ wear: { hat: 'cap' } }), 'hat'), 'mage');
  assert.equal(worn(save({ wear: { hat: 'cap' }, have: ['cap'] }), 'hat'), 'cap');
  assert.equal(worn(save({ wear: { hat: 'sack' } }), 'hat'), 'mage', 'a cape is no hat');
  assert.equal(worn(save(), 'back'), null);
});

test('a feat earns its item once', () => {
  assert.deepEqual(earnedBy(save(), 'run_mage'), ['mage']);
  assert.deepEqual(earnedBy(save({ have: ['mage'] }), 'run_mage'), []);
  assert.deepEqual(earnedBy(save(), 'arena10'), []);
});

test('the shop list cannot be changed from outside', () => {
  assert.throws(() => void (ITEMS.cap.cost = 1), TypeError);
  assert.throws(() => void (ITEMS.mine = {}), TypeError);
});
