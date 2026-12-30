// Which of a place's tracks you hear.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { takeOf } from '../../src/sound/takes.js';

const PLACES = ['music.dungeon', 'music.mines', 'music.sewers', 'music.depths', 'music.duel'];
const { assets } = JSON.parse(readFileSync('assets/manifest.json', 'utf8'));

test('a track stays for the whole floor, and the next floor has another', () => {
  for (const place of PLACES) {
    let last = '';
    for (let floor = 1; floor < 9; floor++) {
      const take = takeOf(place, floor);
      for (let frame = 0; frame < 20; frame++) assert.equal(takeOf(place, floor), take);
      assert.notEqual(take, last);
      assert.ok(take.startsWith(place) && assets[take]?.loop > 20, `${take} is in the manifest`);
      last = take;
    }
  }
});

test('after a boss fight the place plays its other track', () => {
  const before = takeOf('music.mines', 6);
  assert.equal(takeOf('music.boss', 6), 'music.boss');
  assert.notEqual(takeOf('music.mines', 6), before);
});

test('where a run starts is chance, and choosing leaves the random numbers of the game alone', async () => {
  const random = Math.random;
  Math.random = () => assert.fail('the game would play differently');
  try {
    const first = new Set();
    for (let n = 0; n < 40; n++) {
      const fresh = await import(`../../src/sound/takes.js?${n}`); // a new visit
      first.add(fresh.takeOf('music.dungeon', 1));
    }
    assert.equal(first.size, 2);
  } finally {
    Math.random = random;
  }
});

test('one track or silence is passed on as it is', () => {
  assert.equal(takeOf('music.menu', 1), 'music.menu');
  assert.equal(takeOf(null, 1), null);
});
