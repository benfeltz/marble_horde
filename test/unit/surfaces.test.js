// Vines, webs and mud: the rules, without a browser. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { labWorld } from '../../src/world/test-room.js';
import * as level from '../../src/world/level.js';
import * as sling from '../../src/world/sling.js';
import * as surfaces from '../../src/world/surfaces.js';

const REST = { sx: 0, sy: 0 };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const vines = () => level.strips().find(s => s.vine);
const web = () => level.strips().find(s => s.web);

beforeEach(() => {
  level.enterWorld(labWorld());
  sling.resetSling();
  surfaces.resetSurfaces();
});

test('it finds what is on a wall and on the floor', () => {
  assert.equal(surfaces.stripAt('x', -24, 0), vines());
  assert.equal(surfaces.stripAt('x', -24, 7.5), undefined, 'banked edge between two strips');
  assert.equal(surfaces.stripAt('x', -24, 0, 1), undefined, 'rolling away from it');
  assert.ok(surfaces.mudAt(15, -13) && !surfaces.mudAt(0, 0));
  assert.ok(surfaces.iceAt(12, 12) && !surfaces.iceAt(15, -13));
  assert.deepEqual({ ...surfaces.vineAt(-23.8, 0, 0.6), o: 0 }, { nx: 1, nz: 0, o: 0 });
  assert.equal(surfaces.vineAt(0, 0, 0.6), null);
});

test('vines throw you unless you only nudge them again', () => {
  assert.equal(surfaces.tryThrow(vines(), 1, 10), false, 'too slow');
  assert.equal(surfaces.tryThrow(vines(), 4, 10), true);
  assert.equal(surfaces.tryThrow(vines(), 4, 11), false, 'slow, and only just thrown');
  assert.equal(surfaces.tryThrow(vines(), 8, 11), true, 'fast always counts');
  assert.equal(surfaces.tryThrow(vines(), 4, 14), true, 'fresh again');
  assert.deepEqual([surfaces.springSpeed(2), surfaces.springSpeed(10)], [8, 11.5]);
});

test('a column gives up after three throws in a row, unless other vines had a turn', () => {
  const column = level.columns().find(c => c.vine);
  const hits = n => Array.from({ length: n }, (_, i) => surfaces.tryThrow(column, 9, 20 + i * 0.5));
  assert.deepEqual(hits(4), [true, true, true, false]);
  surfaces.tryThrow(vines(), 9, 22);
  assert.equal(surfaces.tryThrow(column, 9, 22.5), true);
});

test('what you hit wobbles for a moment', () => {
  surfaces.strike(vines(), 5, 3);
  assert.equal(surfaces.spotOf(vines()), 3);
  assert.notEqual(surfaces.swing(vines(), 5.05), 0);
  assert.equal(surfaces.swing(vines(), 5.7), 0);
});

test('mud notices you once on the way in, and splashes now and then', () => {
  const [mud] = level.muds();
  assert.deepEqual([1, 1.1, 1.2, 2].map(t => surfaces.wade(mud, t)), [true, false, false, true]); // prettier-ignore
  assert.deepEqual(
    [1, 1.05, 1.1].map(t => surfaces.splashes(mud, t)),
    [true, false, true],
  );
});

const at = { x: 2, z: -23.4, speed: 0, time: 1, push: REST, top: 16 };
const grab = () => sling.grab(web(), { nx: 0, nz: 1 }, { x: 2, z: -23.4, vx: 0, vz: -10 }, 10);

test('a web holds you until you tap, and a longer stretch throws harder', () => {
  const shoot = seconds => {
    sling.resetSling();
    grab();
    assert.deepEqual(sling.step(seconds, at), { held: true });
    assert.equal(sling.letFly(), true);
    return sling.step(0.01, at).shot;
  };
  const [soft, hard] = [shoot(0.1), shoot(0.6)];
  assert.ok(hard.speed > soft.speed);
  near(hard.pow, 1.15);
  assert.equal(sling.isHeld(), false);
});

test('it lets go by itself, softly', () => {
  grab();
  assert.equal(sling.step(1.4, at).held, true);
  near(sling.step(0.2, at).shot.pow, 0.75);
});

test('it always fires into the room, whichever way you push', () => {
  grab();
  for (let a = 0; a < 6.28; a += 0.2) {
    const [x, z] = sling.aim({ sx: Math.cos(a), sy: Math.sin(a) });
    near(Math.hypot(x, z), 1);
    assert.ok(z > 0.34, `${z} is into the room`);
  }
});

test('knocked off, or rolled clear, ends the hold', () => {
  assert.equal(sling.letFly(), false, 'nothing to let go of');
  grab();
  assert.deepEqual(sling.step(0.1, { ...at, speed: 7 }), { held: false });
  assert.deepEqual([sling.isHeld(), sling.isNear()], [false, true]);
  sling.step(0.1, { ...at, z: -21 });
  assert.equal(sling.isNear(), false);
});

test('a new level starts still, with nothing holding you', () => {
  surfaces.strike(vines(), 5);
  grab();
  assert.deepEqual([sling.stretch(), sling.wall().web], [0, web()]);
  surfaces.resetSurfaces();
  sling.resetSling();
  assert.equal(surfaces.swing(vines(), 5.05), 0);
  assert.equal(sling.isNear(), false);
});
