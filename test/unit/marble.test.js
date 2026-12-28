// How the marble rolls, bounces and boosts, without a browser. The recorded runs (test/replay.py) check that it adds up to the same game.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as boost from '../../src/marble/boost.js';
import { Feel } from '../../src/marble/feel.js';
import * as rebound from '../../src/marble/rebound.js';
import { howSunk, overFloor, resetRoll, stepRoll } from '../../src/marble/roll.js';
import * as relics from '../../src/pickups/relics.js';
import { arenaWorld } from '../../src/world/arena.js';
import * as level from '../../src/world/level.js';
import * as sling from '../../src/world/sling.js';

const DT = 1 / 120;
const RADIUS = 0.6;
const settings = { top: 16, accel: 26, turn: 3, boost: 1.35 };
let did;
let time;
const push = { sx: 0, sy: 0 };
const note = what => () => {
  did.push(what);
};
/** Notes the name of everything felt. @type {any} */
const feel = new Proxy({}, { get: (_, name) => note(name) });
const doing = { fellThrough: note('fell'), lost: note('lost'), landedHard: note('hard'), flickedAway: note('flicked'), readyDouble: note('double') }; // prettier-ignore
/** @type {import('../../src/marble/roll.js').Rolling} */
const now = { radius: RADIUS, push, settings, time: () => time, groundY: (x, z) => level.ground(x, z).h, feel, doing };

const FLAT = 40; // cells a side
/** A flat floor with nothing on it but `more`. @returns {any} */
function floor(more = {}) {
  const world = { ...arenaWorld(), PITS: [], PILLARS: [], strips: [], muds: [], ices: [], ...more };
  const { N } = world;
  world.F = world.F.map((_, i) => +[i % N, Math.floor(i / N)].every(c => Math.abs(c - N / 2 + 0.5) < FLAT / 2 / 2));
  world.H = world.H.map(() => 0);
  level.enterWorld(world);
  return world;
}
const EDGE = FLAT / 4; // metres from the middle

/** @returns {import('../../types/run').Marble} */
const marble = more => ({ x: 0, y: RADIUS, z: 0, vx: 0, vy: 0, vz: 0, air: false, fall: 0, ...more });
function roll(M, seconds) {
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    time += DT;
    stepRoll(M, DT, now);
  }
  return M;
}
const speed = M => Math.hypot(M.vx, M.vz);
function pushAlong(x, z) {
  Object.assign(push, { sx: (x - z) * Math.SQRT1_2, sy: (-x - z) * Math.SQRT1_2 });
}
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

beforeEach(() => {
  did = [];
  time = 10;
  pushAlong(0, 0);
  relics.resetRelics();
  boost.refill();
  floor();
  resetRoll();
});

test('up on the screen is away from the camera, between the axes', () => {
  near(overFloor(0, 1).x, -Math.SQRT1_2);
  near(overFloor(0, 1).z, -Math.SQRT1_2);
  pushAlong(1, 0);
  near(overFloor(push.sx, push.sy).x, 1);
  near(overFloor(push.sx, push.sy).z, 0);
});

test('it speeds up to top speed and no further, and slows down when you stop pushing', () => {
  pushAlong(1, 0);
  const M = marble({ x: -9 });
  roll(M, 0.4);
  assert.ok(M.vx > 5 && M.vx < settings.top);
  const v = M.vx;
  pushAlong(0, 0);
  assert.ok(roll(M, 0.3).vx < v);
});

test('turning keeps your speed; turning back bites', () => {
  const turned = marble({ vx: 10 });
  pushAlong(0, 1);
  roll(turned, 0.25);
  assert.ok(turned.vz > 3 && speed(turned) > 9, `${speed(turned)}`);
  const lost = way => {
    const M = marble({ vx: 10 });
    pushAlong(way, 0);
    return Math.abs(roll(M, DT).vx - 10);
  };
  assert.ok(lost(-1) > lost(1) * 1.6);
});

test('a banked edge gives back some speed, a flat wall most of it, rubber nearly all', () => {
  const back = () => -roll(marble({ x: EDGE - RADIUS - 0.05, vx: 10 }), DT * 2).vx;
  near(back(), 6, 0.2);
  assert.deepEqual(did, ['wall']);
  floor({ strips: [{ a: 'x', at: EDGE, from: -9, to: 9, in: -1 }] });
  near(back(), 8.5, 0.3);
  floor();
  relics.addRelic('rubber');
  did = [];
  near(back(), 9.5, 0.3);
  assert.deepEqual(did, ['wall', 'double']);
});

test('it never gets past the edge', () => {
  for (const [vx, vz] of [
    [40, 0],
    [-40, 0],
    [0, 40],
    [0, -40],
    [30, 30],
  ]) {
    // prettier-ignore
    const M = roll(marble({ vx, vz }), 2);
    assert.ok(Math.abs(M.x) < EDGE && Math.abs(M.z) < EDGE);
  }
  assert.ok(!did.includes('lost'));
  stepRoll(marble({ x: 99, z: 99 }), DT, now);
  assert.equal(did.at(-1), 'lost');
});

const vines = () => floor({ strips: [{ a: 'x', at: EDGE, from: -9, to: 9, in: -1, vine: true }] });

test('vines throw you back faster, and harder still if you flick away in time', () => {
  vines();
  const thrown = () => roll(marble({ x: EDGE - RADIUS - 0.05, vx: 12 }), DT * 2);
  const M = thrown();
  assert.ok(M.vx < -13);
  assert.deepEqual(did, ['vines']);
  const before = M.vx;
  pushAlong(-1, 0);
  roll(M, DT);
  assert.ok(M.vx < before * 1.2);
  assert.deepEqual(did, ['vines', 'vineShot', 'flicked']);
  resetRoll();
  vines();
  time += 9;
  pushAlong(0, 0);
  const late = thrown();
  roll(late, 0.3);
  did = [];
  pushAlong(-1, 0);
  roll(late, DT);
  assert.deepEqual(did, []);
});

test('a web holds you until you tap, then throws you', () => {
  floor({ strips: [{ a: 'x', at: EDGE, from: -9, to: 9, in: -1, web: true }] });
  const M = roll(marble({ x: EDGE - RADIUS - 0.05, vx: 12 }), 0.5);
  assert.deepEqual([M.vx, M.vz, did.join()], [0, 0, 'webCatch']);
  sling.letFly();
  roll(M, DT);
  assert.ok(M.vx < -10);
  assert.equal(did.at(-1), 'webShot');
});

test('a column throws you off, unless you are above it', () => {
  floor({ PILLARS: [{ x: 3, z: 0, y: 0, r: 0.5 }] });
  assert.ok(roll(marble({ x: 1.95, vx: 10 }), DT).vx < -5);
  assert.ok(roll(marble({ x: 1.95, y: 5, vx: 10 }), DT).vx > 9);
});

test('mud slows and sinks you, but not in a jump', () => {
  floor({ muds: [{ x: 0, z: 0, r: 5 }] });
  const M = roll(marble({ vx: 5 }), 0.2);
  assert.ok(M.vx < 3.2);
  near(howSunk(), 1);
  assert.ok(did.includes('intoMud') && did.includes('mudSplash'));
  assert.ok(roll(marble({ vx: 5, y: 4 }), 0.2).vx > 4);
  resetRoll();
  assert.equal(howSunk(), 0);
});

test('on ice you keep your speed and can hardly steer', () => {
  const rolled = () => {
    const M = roll(marble({ vx: 10 }), 0.3);
    return [M.vx, M.vz];
  };
  pushAlong(0, 1);
  const [, onStone] = rolled();
  floor({ ices: [{ x: 0, z: 0, r: 20 }] });
  const [vx, vz] = rolled();
  near(vx, 10);
  assert.ok(vz < onStone / 2);
  assert.deepEqual(did, ['ontoIce']);
});

test('it falls into a hole, and all the way through after a while', () => {
  const pit = { x0: -2, x1: 2, z0: -2, z1: 2, y: 0 };
  floor({ PITS: [pit] });
  const M = roll(marble(), 0.4);
  assert.ok(M.fall > 0 && M.pit.x0 === pit.x0 && did[0] === 'intoPit' && !did.includes('fell'));
  roll(M, 0.7);
  assert.ok(did.includes('fell'));
});

test('only a hard landing is felt', () => {
  roll(marble({ y: 1 }), 0.5);
  assert.deepEqual(did, []);
  const M = roll(marble({ y: 5 }), 1);
  assert.deepEqual(did, ['landing', 'hard', 'landed']);
  assert.equal(M.air, false);
});

test('a boost goes just above top speed, and further right after a bounce', () => {
  const M = marble();
  assert.equal(boost.fire(M, Math.SQRT1_2, -Math.SQRT1_2, now), true);
  near(M.vx, settings.top * 1.35);
  assert.equal(boost.fire(M, 1, 0, now), false, 'empty');
  boost.refill();
  rebound.bounced(time - 0.3);
  boost.fire(M, Math.SQRT1_2, -Math.SQRT1_2, now);
  near(M.vx, settings.top * 1.35 * 1.2);
  assert.equal(rebound.isBank(time), false, 'one bounce, one bank shot');
  boost.refill();
  Object.assign(M, { vx: 40, vz: 0 });
  boost.fire(M, 0, 1, now);
  near(speed(M), 40);
});

test('smashes fill the boost, and it says so once', () => {
  assert.equal(boost.fill(0.5), false, 'already full');
  boost.fire(marble(), 1, 0, now);
  const filled = Array.from({ length: 8 }, () => boost.fill(1 / 8));
  assert.deepEqual(filled, [...Array(7).fill(false), true]);
  assert.deepEqual([boost.howFull(), boost.isReady()], [1, true]);
});

test('feeling works without the pictures, falls back to a beep, and gives each hint once', () => {
  const heard = [];
  const feeling = new Feel({
    bits: () => null, sfx: name => void heard.push(name), thump: () => heard.push('beep'), haptic() {}, shake() {},
    say: text => heard.push(text),
  }); // prettier-ignore
  const at = { x: 0, y: 0, z: 0 };
  feeling.wall(at, { nx: 1, nz: 0 }, 2, [1, 1]);
  assert.deepEqual(heard, []);
  feeling.wall(at, { nx: 1, nz: 0 }, 9, [1, 1]);
  assert.deepEqual(heard, ['wall', 'beep']);
  feeling.boostReady();
  feeling.boostReady();
  assert.equal(heard.filter(h => h === 'Flick to boost!').length, 1);
});
