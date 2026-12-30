// Which music plays when, beeps for missing sounds, and what enemies and abilities make you hear and see.
import test from 'node:test';
import assert from 'node:assert/strict';
import { trackFeel } from '../../src/downhill/feel.js';
import { connectSound, forTests, musicFor, playMusic, setSound, sfx, thump } from '../../src/sound/play.js';
import { pictureFor } from '../../src/scenery/backdrop.js';
import { enemyFeel } from '../../src/enemies/feel.js';
import { abilityFeel } from '../../src/classes/feel.js';

test('the music follows what is going on', () => {
  const now = { isOver: false, isPlaying: true, isFight: false, view: 'back.forge' };
  assert.equal(musicFor(now), 'music.forge');
  assert.equal(musicFor({ ...now, isFight: true }), 'music.boss');
  assert.equal(musicFor({ ...now, isPlaying: false, isFight: true }), 'music.menu');
  assert.equal(musicFor({ ...now, isPlaying: false, isOver: true }), null);
});

test('every part of a run has its own music, a boss there the same as anywhere, and the duel its own', () => {
  const now = { isOver: false, isPlaying: true, isFight: false, view: 'back.forge' };
  const parts = /** @type {const} */ (['dungeon', 'mine', 'sewers', 'depths']);
  assert.equal(new Set(parts.map(part => musicFor({ ...now, part }))).size, 4);
  assert.equal(musicFor({ ...now, part: 'mine' }), 'music.mines');
  assert.equal(musicFor({ ...now, part: 'mine', isFight: true }), 'music.boss');
  assert.equal(musicFor({ ...now, isDuel: true }), 'music.duel');
  assert.equal(musicFor({ ...now, isDuel: true, isPlaying: false }), 'music.menu');
});

test('without parts every view below a floor has music, or a test room would be silent', () => {
  const now = { isOver: false, isPlaying: true, isFight: false };
  const stones = ['', 'floor.flagstone', 'floor.mossy', 'floor.planks', 'floor.slabs'];
  for (const stone of stones) assert.ok(musicFor({ ...now, view: pictureFor(stone) }), stone);
});

test('an unknown place is silent, and an ended run is even before you stop playing', () => {
  assert.equal(musicFor({ isOver: false, isPlaying: true, isFight: false, view: 'back.new' }), null);
  assert.equal(musicFor({ isOver: true, isPlaying: true, isFight: true, view: 'back.forge' }), null);
});

test('before there is any sound, a sound says it could not play and a beep does nothing', () => {
  assert.equal(sfx('hit'), false);
  thump(220);
});

/** A view that keeps how much it shakes and what was said. */
function watched() {
  const seen = { shake: 0, said: /** @type {string[]} */ ([]) };
  const looks = {
    shake: (by, most) => void (seen.shake = Math.min(most, seen.shake + by)),
    shakeTo: much => void (seen.shake = much),
    shakeAtLeast: much => void (seen.shake = Math.max(seen.shake, much)),
    say: text => void seen.said.push(text),
  };
  return { seen, looks };
}

test('a boss that bounces never makes a big shake smaller', () => {
  const { seen, looks } = watched();
  const { bounce, crash } = enemyFeel(looks);
  bounce();
  assert.equal(seen.shake, 0.35);
  crash();
  bounce();
  assert.equal(seen.shake, 0.7);
});

test('a broken guard, a lost shield and a closed ring of fire say so', () => {
  const { seen, looks } = watched();
  enemyFeel(looks).broken();
  abilityFeel(looks).shieldDown();
  abilityFeel(looks).loop();
  assert.deepEqual(seen.said, ['Guard broken', 'Shield down!', 'Ring of fire!']);
});

test("enemies and abilities don't share a name, or one would hide the other", () => {
  const { looks } = watched();
  const both = Object.keys(enemyFeel(looks)).filter(name => name in { ...abilityFeel(looks), ...trackFeel(looks) });
  assert.deepEqual(both, []);
});

/** Something that writes down what is called on it, and can be connected on. */
function recorder(log, name) {
  const part = new Proxy(
    { gain: {}, frequency: {} },
    {
      get(o, key) {
        if (key === 'gain' || key === 'frequency') return recorder(log, `${name}.${key}`);
        if (key === 'connect') return next => next;
        return o[key] ?? ((...a) => void log.push([`${name}.${String(key)}`, ...a]));
      },
    },
  );
  return part;
}

test('once connected: a missing sound says so, the beep falls, and the switch stops both', () => {
  const world = /** @type {any} */ (globalThis);
  world.document ??= {};
  world.document.addEventListener ??= () => {};
  connectSound({ sound: () => null, group: () => [], load: async () => null, ready: false });
  const mixer = /** @type {any} */ (forTests.sound);
  /** @type {any[][]} */
  const log = [];
  mixer.fxOut = recorder(log, 'out');
  mixer.musicOut = recorder(log, 'music');
  mixer.ac = {
    state: 'running',
    currentTime: 2,
    createOscillator: () => recorder(log, 'tone'),
    createGain: () => recorder(log, 'loud'),
  };
  assert.equal(sfx('hit'), false, 'so you beep instead');
  thump(200, 0.5, 0.1);
  assert.deepEqual(log.slice(0, 2), [['tone.frequency.setValueAtTime', 200, 2], ['tone.frequency.exponentialRampToValueAtTime', 70, 2.1]]); // prettier-ignore
  assert.deepEqual(log.at(-1), ['tone.stop', 2.1]);
  setSound(true, false);
  log.length = 0;
  assert.equal(sfx('hit'), true, 'silence was asked for, so no beep either');
  thump(200);
  assert.deepEqual(log, []);
  playMusic('music.boss', true, 3);
  assert.deepEqual([mixer.want, mixer.low], ['music.boss', true]);
});

test('spit draws exactly one random number, or runs would play out differently', () => {
  const real = Math.random;
  let draws = 0;
  Math.random = () => (draws++, 0.5);
  try {
    const { looks } = watched();
    const all = { ...enemyFeel(looks), ...abilityFeel(looks), ...trackFeel(looks) };
    for (const [name, effect] of Object.entries(all)) {
      draws = 0;
      effect();
      assert.equal(draws, name === 'spit' ? 1 : 0, name);
    }
  } finally {
    Math.random = real;
  }
});
