// Steering: tilt, finger and keys, without a phone or a browser. `just unit`.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { flickOf, powerOf } from '../../src/input/finger.js';
import { isAnyHeld } from '../../src/input/keys.js';
import { findTilt } from '../../src/input/sensor.js';
import { drawSpiritLevel } from '../../src/input/spirit-level.js';
import * as steering from '../../src/input/steering.js';
import * as tilt from '../../src/input/tilt.js';

/** @type {any} */
const page = globalThis;
const NAMES = ['document', 'window', 'screen', 'addEventListener', 'innerWidth'];
const real = Object.fromEntries(NAMES.map(n => [n, Object.getOwnPropertyDescriptor(page, n)]));
const set = (name, value) => Object.defineProperty(page, name, { value, configurable: true, writable: true });
/** @type {Record<string, any>} */
const found = {};
const $ = id => (found[id] ??= { hidden: true, style: {}, firstChild: { style: {} }, className: '' });
/** Everything that listens, by event. @type {Record<string, Function[]>} */
const heard = {};
const listen = (name, act) => (heard[name] ??= []).push(act);
const send = (name, e = {}) => {
  let isStopped = false;
  const target = { tagName: 'BODY' };
  for (const act of heard[name]) act({ target, preventDefault: () => (isStopped = true), ...e });
  return isStopped;
};

const settings = { dead: 1.5, full: 18, smooth: 50, ease: 160, reach: 110, curve: 1.5, flick: 700 };
let did;
let isPlaying;
const { input } = steering.forTests;
const push = () => [+input.sx.toFixed(3), +input.sy.toFixed(3)];

before(() => {
  set('document', { getElementById: $ });
  set('window', { orientation: 0 });
  set('screen', { orientation: { angle: 0 } });
  set('addEventListener', listen);
  set('innerWidth', 430);
  const canvas = /** @type {any} */ ({ addEventListener: listen, setPointerCapture() {} });
  const doing = { tapped: () => did.push('tap'), flicked: (x, y) => did.push([+x.toFixed(2), +y.toFixed(2)]) };
  steering.connectSteering(canvas, { settings, isPlaying: () => isPlaying, ...doing });
});
after(() => {
  for (const n of NAMES) {
    if (real[n]) Object.defineProperty(page, n, real[n]);
    else delete page[n];
  }
});
beforeEach(() => {
  did = [];
  isPlaying = true;
  steering.letGo();
  steering.setTilting(false);
  Object.assign(input, { sx: 0, sy: 0, tx: 0, ty: 0, rx: 0, ry: 0 });
  tilt.recenter();
});

/* ---------- Tilt ---------- */

/** What the sensor says for a phone leaning back `back` degrees, tipped to the right by `side`, on a screen mounted a turn of `mounted` degrees. */
function pose(back, side = 0, mounted = 0) {
  const r = Math.PI / 180;
  const [h, a, m] = [back * r, side * r, mounted * r];
  const [x, y, z] = [Math.cos(h) * Math.sin(a), -Math.sin(h), -Math.cos(h) * Math.cos(a)];
  const [px, py] = [x * Math.cos(m) + y * Math.sin(m), -x * Math.sin(m) + y * Math.cos(m)];
  return { beta: Math.asin(-py) / r, gamma: Math.atan2(px, -z) / r };
}

test('right is right and away is away, however the screen is mounted and however you hold it', () => {
  for (const mounted of [0, 90, 180, 270]) {
    for (const back of [25, 45, 65, 75]) {
      tilt.recenter();
      const still = tilt.leanFrom(pose(back, 0, mounted));
      assert.ok(Math.abs(still.side) < 1e-6 && Math.abs(still.away) < 1e-6, 'the first pose is rest');
      assert.ok(tilt.leanFrom(pose(back, 12, mounted)).side > 5);
      assert.ok(tilt.leanFrom(pose(back, -12, mounted)).side < -5);
      assert.ok(Math.abs(tilt.leanFrom(pose(back - 10, 0, mounted)).away - 10) < 1e-6);
      assert.ok(Math.abs(tilt.leanFrom(pose(back + 10, 0, mounted)).away + 10) < 1e-6);
    }
  }
});

test('after centring, how you hold it now is rest', () => {
  tilt.leanFrom(pose(30));
  assert.ok(tilt.leanFrom(pose(50)).away < -19);
  tilt.recenter();
  assert.ok(Math.abs(tilt.leanFrom(pose(50)).away) < 1e-6);
  assert.match(tilt.report(), /side -?0°, forward -?0°, lean 50°/);
});

test('a small lean does nothing, a full one everything, never more', () => {
  const power = side => tilt.pushOf({ side, away: 0 }, settings).x;
  assert.deepEqual([power(0), power(1.5), power(18), power(60), power(-18)], [0, 0, 1, 1, -1]);
  assert.ok(Math.abs(power(9.75) - 0.5) < 1e-9);
  const both = tilt.pushOf({ side: 30, away: 30 }, settings);
  assert.ok(Math.abs(Math.hypot(both.x, both.y) - 1) < 1e-9);
});

/* ---------- Finger ---------- */

test('a longer drag pushes harder, softly at first', () => {
  const [short, middle, long] = [30, 61, 110].map(far => powerOf(far, settings));
  assert.equal(powerOf(12, settings), 0);
  assert.ok(short < middle && middle < 0.5 && long === 1);
  assert.equal(powerOf(400, settings), 1);
});

const line = (...dots) => dots.map(([t, x, y]) => /** @type {[number, number, number]} */ ([t, x, y]));

test('a flick is still moving fast as it lifts', () => {
  const fast = line([0, 0, 0], [30, 30, 0], [60, 60, 0]);
  assert.deepEqual(flickOf(fast, [80, 90, 0], 700), { x: 1, y: -0 });
  const stopped = line([0, 0, 0], [30, 60, 0], [60, 120, 0], [90, 120, 0], [200, 120, 0]);
  assert.equal(flickOf(stopped, [300, 120, 0], 700), null, 'fast, then at rest');
  assert.equal(flickOf(line([0, 0, 0]), [20, 20, 0], 700), null, 'too short');
  assert.equal(flickOf(fast, [80, 90, 0], 2000), null, 'not fast enough');
  assert.ok(flickOf(fast, [80, 0, -90], 700).y > 0, 'up the screen is up');
});

const down = (more = {}) => send('pointerdown', { pointerId: 1, timeStamp: 0, clientX: 200, clientY: 500, ...more }); // prettier-ignore
const move = (t, x, y = 500, id = 1) => send('pointermove', { pointerId: id, timeStamp: t, clientX: x, clientY: y }); // prettier-ignore
const up = (t, x = 200, y = 500, id = 1) => send('pointerup', { pointerId: id, timeStamp: t, clientX: x, clientY: y }); // prettier-ignore

test('a quick tap fires as it lifts, a long press does not, and a second finger fires at once', () => {
  down();
  assert.deepEqual(did, []);
  up(299);
  assert.deepEqual(did, ['tap']);
  down();
  up(300);
  assert.deepEqual(did, ['tap']);
  down();
  down({ pointerId: 2 });
  assert.deepEqual(did, ['tap', 'tap']);
  up(900, 200, 500, 2);
  assert.ok(input.touch, 'the first is still down');
});

test('a drag steers and shows its ring; lifting it at rest does nothing', () => {
  down();
  move(100, 205);
  assert.equal(input.touch.on, false, 'a resting thumb');
  move(200, 60);
  assert.deepEqual([input.touch.on, input.touch.dx, $('knob').hidden], [true, -1, false]);
  assert.equal($('knob').firstChild.style.transform, 'translate(-110px,0px)', 'the knob stays in the ring');
  up(900, 60);
  assert.deepEqual([did, input.touch, $('knob').hidden], [[], null, true]);
});

test('lifting a fast drag flicks, but one that was dropped or cancelled does nothing', () => {
  const drag = () => {
    down();
    move(20, 230);
    move(40, 270);
  };
  drag();
  up(60, 310);
  assert.deepEqual(did, [[1, 0]]);
  drag();
  steering.letGo();
  up(60, 310);
  drag();
  send('pointercancel', { pointerId: 1, timeStamp: 60, clientX: 310, clientY: 500 });
  assert.deepEqual([did.length, input.touch], [1, null]);
});

test('the ring stays hidden when no run is going on', () => {
  isPlaying = false;
  down();
  move(50, 100);
  assert.equal($('knob').hidden, true);
});

/* ---------- Together ---------- */

test('keys come before a drag, and a drag before the tilt', () => {
  steering.setTilting(true);
  Object.assign(input, { tx: 0, ty: 1 });
  steering.stepSteering(10);
  assert.deepEqual([push(), steering.isByHand(), steering.wanted()], [[0, 1], false, { x: 0, y: 1 }]);
  down();
  move(100, 60);
  steering.stepSteering(10);
  assert.deepEqual([push(), steering.isByHand()], [[-1, 0], true]);
  send('keydown', { code: 'KeyD' });
  steering.stepSteering(0.001);
  assert.deepEqual([push(), steering.wanted()], [[1, 0], { x: 1, y: 0 }], 'keys act at once');
  send('keyup', { code: 'KeyD' });
  steering.stepSteering(10);
  assert.deepEqual(push(), [-1, 0]);
  up(900, 60);
  steering.stepSteering(10);
  assert.deepEqual(push(), [0, 1]);
});

test('it follows a tilt and a drag with a delay', () => {
  steering.setTilting(true);
  input.tx = 1;
  steering.stepSteering(0.05);
  assert.ok(Math.abs(input.sx - (1 - Math.exp(-1))) < 1e-9);
  assert.equal(steering.wanted().x, 1, 'the beam shows where you want to go');
});

test('two keys push no harder than one, and opposite ones not at all', () => {
  for (const code of ['ArrowUp', 'ArrowRight']) send('keydown', { code });
  steering.stepSteering(1);
  assert.ok(Math.abs(Math.hypot(input.sx, input.sy) - 1) < 1e-9 && input.sx > 0 && input.sy > 0);
  for (const code of ['ArrowDown', 'ArrowLeft']) send('keydown', { code });
  steering.stepSteering(1);
  assert.deepEqual(push(), [0, 0]);
  send('blur');
  assert.equal(isAnyHeld(), false);
});

test('keys leave the sliders alone, and only steering keys are taken', () => {
  assert.equal(send('keydown', { code: 'KeyA', target: { tagName: 'INPUT' } }), false);
  assert.equal(send('keydown', { code: 'KeyQ' }), false);
  assert.equal(isAnyHeld(), false);
  assert.equal(send('keydown', { code: 'KeyA' }), true);
});

test('Shift boosts where you push, once per press, and only in a run', () => {
  const shift = more => send('keydown', { key: 'Shift', ...more });
  shift();
  Object.assign(input, { sx: 0.3, sy: -0.4 });
  shift({ repeat: true });
  assert.deepEqual(did, []);
  shift();
  isPlaying = false;
  shift();
  assert.deepEqual(did, [[0.6, -0.8]]);
});

test('turning or folding the phone takes a new resting pose, a small resize does not', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const away = () => Math.round(tilt.leanFrom(pose(50)).away) + 0; // no -0
  tilt.leanFrom(pose(30));
  set('innerWidth', 460);
  send('resize');
  t.mock.timers.tick(500);
  assert.equal(away(), -20);
  set('innerWidth', 800);
  send('resize');
  assert.equal(away(), -20, 'not until it has settled');
  t.mock.timers.tick(500);
  assert.equal(away(), 0);
  tilt.recenter();
  tilt.leanFrom(pose(30));
  send('orientationchange');
  t.mock.timers.tick(500);
  assert.equal(away(), 0);
});

test('nobody outside can move the stick', () => {
  assert.throws(() => {
    /** @type {any} */ (steering.stick).sx = 1;
  }, TypeError);
});

test('the spirit level: idle in the dead zone, full at the rim', () => {
  steering.setTilting(true);
  const dot = (rx, ry) => {
    Object.assign(input, { rx, ry });
    drawSpiritLevel(settings);
    return [$('dot').style.transform, $('dot').className];
  };
  assert.deepEqual(dot(1, 0)[1], 'idle');
  assert.deepEqual(dot(9, 0), ['translate(16.5px,0.0px)', '']);
  assert.deepEqual(dot(0, 40), ['translate(0.0px,-33.0px)', 'full']);
  assert.deepEqual([$('flat').hidden, $('flat').style.width], [false, '33.5px']);
  steering.setTilting(false);
  drawSpiritLevel(settings);
  assert.equal($('flat').hidden, true);
});

test('iOS is asked for the sensor before the tap is over', async () => {
  const calls = [];
  const realNavigator = Object.getOwnPropertyDescriptor(page, 'navigator');
  set('navigator', { maxTouchPoints: 5 });
  const requestPermission = () => {
    calls.push('asked');
    return Promise.resolve('denied');
  };
  page.window.DeviceOrientationEvent = { requestPermission };
  const answer = findTilt({ said() {}, note() {} });
  assert.deepEqual(calls, ['asked'], 'nothing may be awaited first');
  assert.equal(await answer, false);
  delete page.window.DeviceOrientationEvent;
  Object.defineProperty(page, 'navigator', realNavigator);
});

test('the sensor moves the stick the way you lean, once past the dead zone', () => {
  steering.setTilting(true);
  const wantedAt = (back, side) => {
    steering.tilted(pose(45));
    steering.tilted(pose(back, side));
    return steering.wanted();
  };
  assert.ok(wantedAt(45, 20).x > 0.5 && Math.abs(wantedAt(45, 20).y) < 0.35);
  assert.ok(wantedAt(30, 0).y > 0.5, 'tipping the top away is up');
  assert.ok(wantedAt(60, 0).y < -0.5);
  assert.deepEqual([wantedAt(44, 0).x + 0, wantedAt(44, 0).y], [0, 0]);
  assert.ok(input.ry > 0.9, 'the level still shows it');
});

test('a drag up is up, and only the first finger steers', () => {
  down();
  move(100, 200, 390);
  assert.deepEqual([input.touch.dx, input.touch.dy], [0, 1]);
  move(120, 0, 500, 2);
  send('pointercancel', { pointerId: 2, timeStamp: 130, clientX: 0, clientY: 0 });
  assert.equal(input.touch.dy, 1);
  up(900, 200, 390);
});

test('a finger that only rests leaves the tilt in charge', () => {
  steering.setTilting(true);
  down();
  move(100, 204);
  assert.equal(steering.isByHand(), false);
});

test('every steering key goes its way, and counts as by hand', () => {
  steering.setTilting(true);
  const ways = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }; // prettier-ignore
  for (const [code, way] of Object.entries(ways)) {
    send('keydown', { code });
    steering.stepSteering(0.01);
    assert.deepEqual([push(), steering.isByHand()], [way, true], code);
    send('keyup', { code });
    assert.equal(steering.isByHand(), false, code);
  }
});

test('how fast a flick must be is a setting', () => {
  const lift = () => {
    down();
    move(20, 230);
    move(40, 270);
    up(60, 310);
  };
  settings.flick = 5000;
  lift();
  assert.deepEqual(did, []);
  settings.flick = 700;
  lift();
  assert.equal(did.length, 1);
});
