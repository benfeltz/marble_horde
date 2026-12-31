// Only the pictures of bosses you are about to meet are in memory. `just unit`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { BossPictures, pictureOf } from '../../src/enemies/boss/pictures.js';
import { TRAITS, isUnfair } from '../../src/enemies/boss/traits.js';

const { assets: LISTED } = JSON.parse(readFileSync(new URL('../../assets/manifest.json', import.meta.url), 'utf8'));
const BULL = { move: 'charge', weak: 'thick' };
const settled = () => new Promise(done => setTimeout(done));

/** @param {{fails?: boolean, listed?: any}} [how] */
function make({ fails = false, listed = LISTED } = {}) {
  const loaded = new Map();
  const asked = [];
  const cached = new Set(); // as the real one: asked once, until it is released
  const assets = {
    manifest: { assets: listed },
    load: async id => {
      if (!cached.has(id)) asked.push(id);
      cached.add(id);
      await null; // it takes a moment
      if (!fails) loaded.set(id, new THREE.Texture());
    },
    has: id => loaded.has(id),
    texture: id => loaded.get(id) ?? null,
    release: ids => ids.forEach(id => (loaded.delete(id), cached.delete(id))),
  };
  const scene = new THREE.Scene();
  return { loaded, asked, scene, pictures: new BossPictures(scene, assets) };
}

test('every boss you can meet has a picture that shows its weakness', () => {
  for (const move of Object.keys(TRAITS.move))
    for (const weak of Object.keys(TRAITS.weak)) {
      if (isUnfair({ move, weak, attack: 'fire' })) continue;
      const id = pictureOf({ move, weak });
      assert.ok(LISTED[id], id);
      assert.equal(id.split('.').length, weak === 'back' || weak === 'thick' ? 3 : 2);
    }
});

test('it loads when a boss is expected, waits for it, and draws it from then on', async () => {
  const { pictures, scene, loaded } = make();
  pictures.expect(BULL);
  assert.equal(pictures.sheetOf(BULL), null);
  await settled();
  const sheet = pictures.sheetOf(BULL);
  assert.ok(sheet && scene.children.includes(sheet.mesh));
  assert.equal(pictures.sheetOf({ ...BULL }), sheet);
  assert.deepEqual([...loaded.keys()], ['boss.charge.thick']);
});

test('past them it is out of memory, also when it was still loading, and can come back', async () => {
  const { pictures, scene, loaded } = make();
  pictures.expect(BULL);
  pictures.clear();
  await settled();
  assert.equal(loaded.size, 0);
  pictures.expect(BULL);
  await settled();
  pictures.sheetOf(BULL);
  pictures.clear();
  assert.deepEqual([loaded.size, scene.children.length, pictures.sheets().length], [0, 0, 0]);
  pictures.expect(BULL);
  await settled();
  assert.ok(pictures.sheetOf(BULL));
});

test('without a picture there is none, and one that failed gets another chance on the next floor', async () => {
  assert.equal(make({ listed: {} }).pictures.sheetOf(BULL), null);
  const { pictures, asked } = make({ fails: true });
  for (let floor = 0; floor < 2; floor++) {
    pictures.expect(BULL);
    await settled();
    assert.equal(pictures.sheetOf(BULL), null);
    pictures.clear();
  }
  assert.equal(asked.length, 2);
});
