// Which music plays when, beeps for missing sounds, and what enemies and abilities make you hear and see.
import test from 'node:test';
import assert from 'node:assert/strict';
import { musicFor, sfx, thump } from '../../src/sound/play.js';
import { enemyFeel } from '../../src/enemies/feel.js';
import { abilityFeel } from '../../src/classes/feel.js';

test('the music follows what is going on', () => {
  const now = { isOver: false, isPlaying: true, isFight: false, view: 'back.forge' };
  assert.equal(musicFor(now), 'music.forge');
  assert.equal(musicFor({ ...now, isFight: true }), 'music.boss');
  assert.equal(musicFor({ ...now, isPlaying: false, isFight: true }), 'music.menu');
  assert.equal(musicFor({ ...now, isPlaying: false, isOver: true }), null);
});

test('before there is any sound, a sound says it could not play and a beep does nothing', () => {
  assert.equal(sfx('hit'), false);
  thump(220);
});

/** A view that keeps how much it shakes and what was said. */
function watched() {
  const seen = { shake: 0, said: /** @type {string[]} */ ([]) };
  const view = {
    shake: (by, most) => void (seen.shake = Math.min(most, seen.shake + by)),
    shakeTo: much => void (seen.shake = much),
    shakeAtLeast: much => void (seen.shake = Math.max(seen.shake, much)),
    say: text => void seen.said.push(text),
  };
  return { seen, view };
}

test('a boss that bounces never makes a big shake smaller', () => {
  const { seen, view } = watched();
  const { bounce, crash } = enemyFeel(view);
  bounce();
  assert.equal(seen.shake, 0.35);
  crash();
  bounce();
  assert.equal(seen.shake, 0.7);
});

test('a broken guard, a lost shield and a closed ring of fire say so', () => {
  const { seen, view } = watched();
  enemyFeel(view).broken();
  abilityFeel(view).shieldDown();
  abilityFeel(view).loop();
  assert.deepEqual(seen.said, ['Guard broken', 'Shield down!', 'Ring of fire!']);
});

test("enemies and abilities don't share a name, or one would hide the other", () => {
  const { view } = watched();
  const both = Object.keys(enemyFeel(view)).filter(name => name in abilityFeel(view));
  assert.deepEqual(both, []);
});
