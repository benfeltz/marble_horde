// Tracks, riding them, and minecarts, without a browser. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as afterBounce from '../../src/marble/after-bounce.js';
import { canReach, resetPaths, stepPaths } from '../../src/enemies/paths.js';
import * as carts from '../../src/rails/carts.js';
import { groundY as drawnAt } from '../../src/marble/marble.js';
import { resetRoll, stepRoll } from '../../src/marble/roll.js';
import { breakAt } from '../../src/rails/breaks.js';
import { isHeld, isRiding, resetRide, stepRide, thrownOff } from '../../src/rails/ride.js';
import { timbers } from '../../src/rails/trestle.js';
import { wallHeights } from '../../src/world/walls.js';
import { isTossing, tossedBy } from '../../src/rails/toss.js';
import { layTrack, nearest, onTrack, placeAt } from '../../src/rails/track.js';
import { themedSlope } from '../../src/downhill/themes.js';
import * as level from '../../src/world/level.js';
import { along } from '../../src/world/slope.js';
import { trackShape } from '../../src/rails/shapes.js';
import { mineRoom } from '../../src/world/mine-room.js';
import { mineWorld } from '../../src/world/mine.js';

const DT = 1 / 120;
const TOP = 16;
const RADIUS = 0.6;
const nothing = () => {};
const feel = /** @type {any} */ (new Proxy({}, { get: () => nothing }));
const push = { sx: 0, sy: 0 };
const now = /** @type {any} */ ({ radius: RADIUS, push, settings: { top: TOP }, groundY: (x, z) => level.ground(x, z).h, feel }); // prettier-ignore
const near = (a, b, by = 0.01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
/** Push that way over the floor. */
const lean = (x, z) => Object.assign(push, { sx: (x - z) * Math.SQRT1_2, sy: (-x - z) * Math.SQRT1_2 });
const marbleAt = (x, z, vx, vz) => ({ x, z, vx, vz, y: RADIUS, vy: 0, air: false, fall: 0 });
/** Ride until it lets go, or for so many seconds. Returns how long that took. */
function ride(M, seconds) {
  let t = 0;
  while (t < seconds && stepRide(M, DT, now)) t += DT;
  return t;
}

beforeEach(() => {
  level.enterWorld(mineRoom());
  resetRide();
  carts.resetCarts();
  lean(0, 0);
});

test('a track runs through its corners, rounded, and a loop closes', () => {
  const open = layTrack([[0, 0], [20, 0], [20, 20]], { radius: 5 }); // prettier-ignore
  assert.deepEqual(open.points[0], [0, 0]);
  near(open.points.at(-1)[1], 20);
  assert.ok(open.length < 40 && open.length > 34);
  const loop = layTrack([[0, 0], [20, 0], [20, 20], [0, 20]], { isLoop: true }); // prettier-ignore
  near(loop.points[0][0], loop.points.at(-1)[0]);
  near(onTrack(loop, loop.length + 3), 3);
  assert.equal(onTrack(open, 99), open.length);
});

test('it finds the nearest spot, and which way the track runs there', () => {
  const track = layTrack([[0, 0], [20, 0]]); // prettier-ignore
  const { s, off } = nearest(track, 7.3, 0.4);
  near(s, 7.3);
  near(off, 0.4);
  const { x, tx, tz } = placeAt(track, 7.3);
  near(x, 7.3);
  assert.deepEqual([tx, tz], [1, 0]);
});

test('roll on at speed and it carries you over the hole, faster than you came, and off the end', () => {
  const M = marbleAt(-11, 7.3, 8, 0);
  const seconds = ride(M, 5);
  assert.ok(seconds > 0.8 && seconds < 2, `${seconds}`);
  near(M.z, 7.5, 0.05);
  assert.ok(M.x > 11.8 && M.vx > TOP);
});

test('it catches you at an angle and turns all your speed along the rails', () => {
  const M = marbleAt(-9, 7, 7, 7);
  assert.equal(stepRide(M, DT, now), true);
  assert.ok(M.vx >= 9.8 && M.vz === 0);
  assert.ok(ride(M, 0.5) >= 0.5, 'and it holds');
});

test('too slow, or straight across, and it leaves you alone', () => {
  assert.equal(stepRide(marbleAt(-8, 7.5, 2, 0), DT, now), false);
  assert.equal(stepRide(marbleAt(-8, 7.5, 0, 9), DT, now), false);
});

test('leaning, braking, a flick or a knock gets you off', () => {
  const start = () => {
    resetRide();
    lean(0, 0);
    const M = marbleAt(-11, 7.5, 12, 0);
    ride(M, 0.1);
    assert.ok(isRiding());
    return M;
  };
  let M = start();
  lean(0, 1);
  assert.ok(ride(M, 2) < 0.4);
  assert.ok(M.vz > 5 && M.vx > 5, 'you keep your speed');
  M = start();
  lean(-1, 0);
  assert.ok(ride(M, 2) < 0.8 && M.vx < 4, 'braked');
  M = start();
  M.vz = -20;
  assert.equal(stepRide(M, DT, now), false, 'flicked or knocked');
});

test('holding one way does not throw you off in a bend', () => {
  const M = marbleAt(0, -17, 12, 0);
  lean(1, 0);
  let bends = 0;
  for (let t = 0; t < 1.6 && stepRide(M, DT, now); t += DT) if (M.vx > 2 && M.vz > 2) bends++;
  assert.ok(bends > 5);
});

/** @param {any[]} enemies */
function around(M, enemies = []) {
  const did = { rams: 0, stops: 0, tosses: 0, bowled: [] };
  const doing = {
    marble: M, radius: RADIUS, topSpeed: TOP, enemies: () => enemies, groundY: () => 0,
    bowl: (e, p) => void did.bowled.push([e.id, p]), ram: () => void did.rams++, toss: () => void did.tosses++, stopped: () => void did.stops++,
  }; // prettier-ignore
  return { did, doing };
}
function run(doing, seconds) {
  for (let t = 0; t < seconds; t += DT) carts.stepCarts(DT, t, doing);
}

test('ram a cart and it shoots off, bowls over who is in the way, and bounces back off the end', () => {
  const [, cart] = carts.views();
  const M = marbleAt(cart.x - 1.5, cart.z, 14, 0);
  const { did, doing } = around(M, [{ id: 'a', x: 0, z: cart.z, s: 1 }, { id: 'far', x: 0, z: 0, s: 1 }]); // prettier-ignore
  carts.stepCarts(DT, 0, doing);
  assert.equal(did.rams, 1);
  assert.ok(carts.views()[1].v > 14 && M.vx > 5, 'and you keep most of your speed');
  M.x = -20;
  run(doing, 2);
  assert.deepEqual(did.bowled.map(([id]) => id), ['a']); // prettier-ignore
  assert.ok(did.stops >= 1);
  run(doing, 10);
  assert.equal(carts.views()[1].v, 0);
});

test('a standing cart is in the way: enemies are pushed round it, and from the side you bounce off', () => {
  const [, cart] = carts.views();
  const e = { id: 'a', x: cart.x + 0.5, z: cart.z, s: 1 };
  const M = marbleAt(cart.x, cart.z + 1.5, 0, -10);
  const { did, doing } = around(M, [e]);
  carts.stepCarts(DT, 0, doing);
  assert.ok(M.vz > 4 && !did.rams && !did.bowled.length);
  assert.ok(e.x - cart.x > 1.4);
});

test('jump high enough and you clear it', () => {
  const [, cart] = carts.views();
  const M = { ...marbleAt(cart.x, cart.z, 10, 0), y: 3 };
  carts.stepCarts(DT, 0, around(M).doing);
  assert.equal(M.vx, 10);
});

/** Cart 1 stands on a straight stretch along x. Set it rolling. */
const roll = v => Object.assign(carts.forTests.carts[1], { v });

test('a slow cart that catches you shoves you on: that is no ram, and it gains nothing', () => {
  const [, cart] = carts.views();
  roll(7);
  const M = marbleAt(cart.x + 1.4, cart.z, 3, 0);
  const { did, doing } = around(M);
  carts.stepCarts(DT, 0, doing);
  assert.deepEqual([did.rams, did.tosses], [0, 0]);
  assert.ok(M.vx > 6.5 && M.vz === 0 && carts.views()[1].v <= 7);
});

test('a fast cart throws you off the track, from behind or head on, once, and you lose no speed', () => {
  for (const vx of [10, -6, -26, 0]) {
    carts.resetCarts();
    const [, cart] = carts.views();
    roll(24);
    const M = marbleAt(cart.x + 1.4, cart.z, vx, 0);
    const { did, doing } = around(M);
    for (let t = 0; t < 0.5; t += DT) {
      carts.stepCarts(DT, t, doing);
      M.x += M.vx * DT;
      M.z += M.vz * DT;
    }
    assert.deepEqual([did.rams, did.tosses], [0, 1]);
    assert.ok(Math.abs(M.vz) > Math.abs(M.vx) && M.vy > 5 && Math.hypot(M.vx, M.vz) >= Math.abs(vx) - 0.01);
    assert.ok(carts.views()[1].v > 20, 'the cart rolls on');
  }
});

test('riding the rails, a fast cart throws you off them too', () => {
  const [, cart] = carts.views();
  const M = marbleAt(cart.x + 4, cart.z, 12, 0);
  ride(M, 0.05);
  assert.ok(isRiding());
  roll(24);
  const { did, doing } = around(M);
  for (let t = 0; t < 1 && !did.tosses; t += DT) {
    stepRide(M, DT, now);
    carts.stepCarts(DT, t, doing);
  }
  assert.equal(did.tosses, 1);
  assert.equal(stepRide(M, DT, now), false);
});

/** Thrown by a cart in a real mine, then nobody steers. @param {number} vCart @param {number} vYou both along the track */
function throwAlong(track, s, vCart, vYou) {
  const way = Math.sign(vCart);
  const at = placeAt(track, s);
  const M = marbleAt(at.x + at.tx * way * 1.4, at.z + at.tz * way * 1.4, at.tx * vYou, at.tz * vYou);
  M.y = level.ground(M.x, M.z).h + RADIUS;
  const thrown = tossedBy(M, { ...at, v: vCart }, RADIUS);
  if (!thrown) return null;
  resetRoll();
  resetRide();
  Object.assign(M, thrown, { air: true });
  thrownOff();
  const before = Math.hypot(M.vx, M.vz);
  for (let t = 0; t < 0.3; t += DT) stepRoll(M, DT, rolling); // while it flies
  return { kept: Math.hypot(M.vx, M.vz) / before, fell: M.fall > 0, isOff: !level.isFloor(M.x, M.z) };
}

test('in the real mines a cart throws you into the room: you keep your speed and fall into nothing', () => {
  Object.assign(push, { sx: 0, sy: 0 });
  const throws = [];
  for (let floor = 4; floor < 6; floor++) {
    level.enterWorld(mineWorld(floor));
    const [track] = level.tracks();
    for (let s = 2; s < track.length - 2; s += 5)
      for (const [vCart, vYou] of [[24, 10], [-24, -10], [9.5, -15], [-9.5, 15]]) throws.push(throwAlong(track, s, vCart, vYou)); // prettier-ignore
  }
  const done = throws.filter(Boolean);
  assert.ok(done.length > 200, `${done.length}`);
  assert.ok(done.every(({ isOff }) => !isOff));
  const share = is => done.filter(is).length / done.length;
  assert.ok(share(({ fell }) => fell) < 0.01, `fell ${share(({ fell }) => fell)}`);
  assert.ok(share(({ kept }) => kept < 0.6) < 0.1, `slowed ${share(({ kept }) => kept < 0.6)}`);
});

test('in a corridor no cart throws you, and by a bridge the rails hold on', () => {
  level.enterWorld(mineWorld(5));
  const [track] = level.tracks();
  let corridors = 0;
  for (let s = 0; s < track.length; s += 1) {
    const at = placeAt(track, s);
    if (level.roomAt(at.x, at.z) >= 0) continue;
    corridors++;
    assert.equal(tossedBy(marbleAt(at.x, at.z, 0, 0), { ...at, v: 24 }, RADIUS), null);
  }
  assert.ok(corridors > 20);
});

test('a cart has to be fast to throw you, and coming at you', () => {
  assert.deepEqual([isTossing(9, -1), isTossing(-9, 1), isTossing(7, -1), isTossing(9, 1)], [true, true, false, false]);
});

test('by a bridge the rails hold you, whatever hits you', () => {
  level.enterWorld(mineWorld(5));
  carts.resetCarts();
  const [track] = level.tracks();
  const isGapAt = s => level.isGap(placeAt(track, s).x, placeAt(track, s).z);
  let s = 12;
  while (!isGapAt(s) || breakAt(track, s - 10, 10) || isGapAt(s - 9)) s += 0.5;
  const from = placeAt(track, s - 9);
  const M = marbleAt(from.x, from.z, from.tx * 12, from.tz * 12);
  M.y = level.ground(M.x, M.z).h + RADIUS;
  ride(M, 0.02);
  assert.deepEqual([isRiding(), isHeld()], [true, false]);
  for (let t = 0; t < 1 && !isHeld(); t += DT) stepRide(M, DT, now);
  assert.equal(isHeld(), true);
  Object.assign(carts.forTests.carts[0], { s: nearest(track, M.x, M.z).s - 1.4, v: 24 });
  const { did, doing } = around(M);
  doing.groundY = (x, z) => level.ground(x, z).h;
  carts.stepCarts(DT, 0, doing);
  assert.deepEqual([did.tosses, M.vy], [0, 0]);
  assert.equal(isHeld(), true);
});

test('head on, the slower one loses', () => {
  const [, cart] = carts.views();
  roll(24);
  let M = marbleAt(cart.x + 1.4, cart.z, -6, 0);
  carts.stepCarts(DT, 0, around(M).doing);
  assert.ok(M.vx > 0 && carts.views()[1].v > 0, 'you are thrown off, its way');
  carts.resetCarts();
  roll(6);
  M = marbleAt(carts.views()[1].x + 1.4, cart.z, -16, 0);
  carts.stepCarts(DT, 1, around(M).doing);
  assert.ok(M.vx < 0 && carts.views()[1].v < -10, 'the cart is');
});

test('a cart never pushes anyone off the floor, and stops against you instead', () => {
  const world = mineRoom();
  world.tracks = [layTrack([[10, 0], [23.4, 0]])]; // prettier-ignore
  world.carts = [{ track: 0, s: 11 }];
  world.PILLARS = [];
  level.enterWorld(world);
  carts.resetCarts();
  carts.forTests.carts[0].v = 20;
  const M = marbleAt(23.3, 0, 0, 0);
  const e = { id: 'a', x: 23.4, z: 0.4, s: 1 };
  const { doing } = around(M, [e]);
  for (let i = 0; i < 120; i++) {
    carts.stepCarts(DT, i * DT, doing);
    assert.ok(level.isFloor(M.x, M.z) && level.isFloor(e.x, e.z));
  }
});

test('thrown up, you leave the rails', () => {
  const M = marbleAt(-9, 7.5, 12, 0);
  ride(M, 0.1);
  M.vy = 9;
  assert.equal(stepRide(M, DT, now), false);
});

test('a bounce from before you got on is over', () => {
  afterBounce.thrown({ nx: 0, nz: 1 });
  afterBounce.bounced(1);
  ride(marbleAt(-9, 7.5, 12, 0), 0.1);
  assert.equal(afterBounce.isBank(1.1), false);
  assert.equal(afterBounce.flickAway(DT, { x: 0, z: 1 }), null);
});

/* ---------- Mine floors ---------- */

/** What it takes to roll for real. */
const rolling = /** @type {any} */ ({ ...now, settings: { top: TOP, accel: 26, turn: 2.6, boost: 1.3 }, time: () => 0, doing: feel }); // prettier-ignore
const gapsOf = world => world.PITS.filter(p => p.gap).map(gap => ({ gap, hall: world.D.halls.find(h => gap.x0 >= h.x0 && gap.x1 <= h.x1 && gap.z0 >= h.z0 && gap.z1 <= h.z1) })); // prettier-ignore

/** Start inside a room and hold one push towards the bridge, `aside` metres off its middle and `angle` off its line. Returns how it ended. */
function cross({ hall }, way, aside, angle, strength = 1) {
  resetRoll();
  const from = way > 0 ? -5 : 5;
  const [mx, mz] = [(hall.x0 + hall.x1) / 2, (hall.z0 + hall.z1) / 2];
  const M = hall.flat
    ? marbleAt((way > 0 ? hall.x0 : hall.x1) + from, mz + aside, 0, 0)
    : marbleAt(mx + aside, (way > 0 ? hall.z0 : hall.z1) + from, 0, 0);
  M.y = level.ground(M.x, M.z).h + RADIUS;
  const [on, off] = [Math.cos(angle) * way * strength, Math.sin(angle) * strength];
  lean(hall.flat ? on : off, hall.flat ? off : on);
  let wasOver = false;
  for (let t = 0; t < 5; t += DT) {
    stepRoll(M, DT, rolling);
    wasOver ||= level.isGap(M.x, M.z);
    if (M.fall) return M.pit.gap ? 'fell in the gap' : 'fell in a hole';
    if (wasOver && level.roomAt(M.x, M.z) >= 0) return 'over';
  }
  return 'still here';
}

test('no push from a room ever drops you in a gap, straight, slanted or gentle, and straight ones get you over', () => {
  for (let n = 0; n < 24; n++) {
    const world = mineWorld(1 + (n % 12));
    level.enterWorld(world);
    for (const bridge of gapsOf(world))
      for (const [aside, angle, strength] of [
        [0, 0, 1],
        [3, 0, 1],
        [-4, 0, 1],
        [0, 0.45, 1],
        [-2, 0.8, 1],
        [2, -0.8, 1],
        [0, 1, 1],
        [1, 0, 0.3],
      ]) {
        // prettier-ignore
        const ends = [1, -1].map(way => cross(bridge, way, aside, angle, strength));
        assert.ok(!ends.includes('fell in the gap'), `${aside} aside, ${angle} off: ${ends}`);
      }
  }
});

/** On the floor just before or after a gap, `far` metres from it, moving `on` metres a second towards it and `off` sideways. */
function byGap({ gap, hall }, far, on, off) {
  resetRoll();
  lean(0, 0);
  const M = hall.flat
    ? marbleAt(gap.x0 - far, (gap.z0 + gap.z1) / 2, on, off)
    : marbleAt((gap.x0 + gap.x1) / 2, gap.z0 - far, off, on);
  M.y = level.ground(M.x, M.z).h + RADIUS;
  return M;
}

/** @param {number} angle degrees off straight at the bridge */
function fallsAfterFlick(bridge, far, angle) {
  const a = (angle * Math.PI) / 180;
  const M = byGap(bridge, far, Math.cos(a) * 22, Math.sin(a) * 22);
  for (let t = 0; t < 1.5 && !M.fall; t += DT) stepRoll(M, DT, rolling);
  return !!(M.fall && M.pit.gap);
}

test('a flick on the landing never drops you in, whichever way it goes', () => {
  const angles = Array.from({ length: 90 }, (_, i) => i * 4);
  for (let floor = 4; floor < 12; floor++) {
    const world = mineWorld(floor);
    level.enterWorld(world);
    for (const bridge of gapsOf(world))
      for (const far of [0.5, 1.2]) assert.deepEqual(angles.filter(a => fallsAfterFlick(bridge, far, a)), []); // prettier-ignore
  }
});

test('rolling away from a bridge the rails leave you alone, and you can brake or hop off well before one', () => {
  const world = mineWorld(5);
  level.enterWorld(world);
  const [bridge] = gapsOf(world);
  const { hall } = bridge;
  let caught = 0;
  const counting = { ...rolling, feel: new Proxy({}, { get: (_, name) => () => void (name === 'ontoRail' && caught++) }) }; // prettier-ignore
  const M = byGap(bridge, 1, 0, 0);
  lean(hall.flat ? -0.5 : 0, hall.flat ? 0 : -0.5);
  for (let t = 0; t < 0.5; t += DT) stepRoll(M, DT, counting);
  assert.ok(caught <= 1, `caught ${caught} times`);

  const [track] = world.tracks;
  const at = Array.from({ length: Math.floor(track.length) }, (_, s) => s);
  const isGapAt = s => { const { x, z } = placeAt(track, s); return level.isGap(x, z); }; // prettier-ignore
  const s = at.find(k => isGapAt(k + 12) && !Array.from({ length: 12 }, (_, d) => d).some(d => isGapAt(k + d)));
  const { x, z, tx, tz } = placeAt(track, s);
  resetRoll();
  const braking = marbleAt(x, z, tx * 6, tz * 6);
  braking.y = level.ground(x, z).h + RADIUS;
  lean(-tx, -tz);
  for (let t = 0; t < 0.4; t += DT) stepRoll(braking, DT, rolling);
  assert.ok(!isRiding());
});

test('a bridge is long, stands on timbers all along, and has no walls beside it', () => {
  for (let floor = 1; floor < 13; floor++) {
    const world = mineWorld(floor);
    level.enterWorld(world);
    for (const { x0, x1, z0, z1, flat } of world.PITS.filter(p => p.gap)) {
      const length = flat ? x1 - x0 : z1 - z0;
      assert.ok(length >= 14, `${length} metres`);
      const feet = timbers(length)
        .flat()
        .map(([far]) => far);
      assert.ok(Math.min(...feet) === 0 && Math.max(...feet) === length);
      const half = level.size() / 2;
      const [i, j] = flat ? [(x0 + x1) / 2 + half, z0 - 1 + half] : [x0 - 1 + half, (z0 + z1) / 2 + half];
      assert.equal(wallHeights().has(`${Math.floor(i)},${Math.floor(j)}`), false);
    }
  }
});

test('one track goes through every room and both ways over every corridor, and never over a hole or by a column', () => {
  for (let n = 0; n < 60; n++) {
    const world = mineWorld(1 + (n % 12));
    level.enterWorld(world);
    const [track, ...others] = world.tracks;
    assert.deepEqual(others, []);
    assert.ok(track.isLoop);
    for (const [x, z] of track.points) {
      assert.ok(level.isFloor(x, z));
      assert.ok(!level.inCol(x, z, 1));
      assert.ok(!level.inPit(x, z) || level.isGap(x, z));
    }
    const isIn = ({ cx, cz, hx, hz }) => track.points.some(([x, z]) => Math.abs(x - cx) < hx && Math.abs(z - cz) < hz); // prettier-ignore
    assert.ok(world.D.rooms.every(isIn));
    assert.equal(world.D.halls.length, world.D.rooms.length - 1);
    const lanes = ({ x0, x1, z0, z1, flat }) => {
      const [u, v] = [(x0 + x1) / 2, (z0 + z1) / 2];
      const across = track.points.filter(([x, z]) => Math.abs((flat ? x : z) - (flat ? u : v)) < 0.3 && Math.abs((flat ? z : x) - (flat ? v : u)) < 5); // prettier-ignore
      return new Set(across.map(p => Math.sign((flat ? p[1] : p[0]) - (flat ? v : u)))).size;
    };
    assert.ok(world.D.halls.every(h => lanes(h) === 2));
  }
});

test('there is always a gap before the exit room, carts stand in side rooms, and there are columns to bank off', () => {
  let posts = 0;
  for (let n = 0; n < 60; n++) {
    const world = mineWorld(1 + (n % 12));
    level.enterWorld(world);
    const { exit } = world.D;
    assert.ok(gapsOf(world).some(({ hall }) => hall.a === exit || hall.b === exit));
    assert.ok([...world.PILLARS, ...world.strips].every(thing => !thing.vine && !thing.web));
    posts += world.PILLARS.length;
    assert.ok(world.carts.length > 0);
    for (const { s } of world.carts) {
      const { x, z } = placeAt(world.tracks[0], s);
      assert.ok(level.roomAt(x, z) > 0);
    }
  }
  assert.ok(posts / 60 > 3, `${posts / 60} a floor`);
});

test('enemies beyond a gap know there is no way, and the rest still find you', () => {
  const world = mineWorld(4);
  level.enterWorld(world);
  const [start] = level.rooms();
  resetPaths();
  stepPaths(1, start.cx, start.cz);
  assert.ok(canReach(start.cx + 3, start.cz));
  assert.equal(canReach(level.exitRoom().cx + 6, level.exitRoom().cz), false);
});

/** As high as you ride, also over a gap. The test room's hole is level, so it doesn't matter there. */
const rideAt = (x, z) => level.ground(x, z).h;

test('rails lie on the ground everywhere, also over bumps, slopes and gaps', () => {
  for (const kind of [mineRoom(), mineWorld(5), mineWorld(8)]) {
    level.enterWorld(kind);
    const { position } = trackShape(level.tracks(), { groundY: drawnAt, isHole: () => false }).attributes;
    const breaks = level.tracks().flatMap(t => (t.breaks ?? []).map(({ s0, s1 }) => placeAt(t, (s0 + s1) / 2)));
    const isTorn = (x, z) => breaks.some(at => Math.hypot(at.x - x, at.z - z) < 3); // there they stick up on purpose
    for (let i = 0; i < position.count; i++) {
      if (isTorn(position.getX(i), position.getZ(i))) continue;
      const up = position.getY(i) - rideAt(position.getX(i), position.getZ(i));
      assert.ok(up > -0.06 && up < 0.23, 'never sunk in, never floating');
    }
  }
});

test('a bridge on the downhill catches you too, from well off the middle', () => {
  const world = themedSlope(9, 'mine');
  level.enterWorld(world);
  const g = world.D.segs.find(({ kind }) => kind === 'bridge');
  for (const aside of [-3, -1.5, 1.5, 3])
    for (const speed of [6, 14]) {
      resetRoll();
      const [x, z] = along(g, 3, aside);
      const M = marbleAt(x, z, g.ax ? speed : 0, g.ax ? 0 : speed);
      M.y = level.ground(x, z).h + RADIUS;
      lean(g.ax ? 1 : 0, g.ax ? 0 : 1);
      const far = () => (g.ax ? M.x - g.x : M.z - g.z) - 5;
      for (let t = 0; t < 4 && far() < 20 && !M.fall; t += DT) stepRoll(M, DT, rolling);
      assert.ok(!M.fall && far() >= 20, `${aside} aside at ${speed}: ${far()}`);
    }
});

/** Every break of some mines, with the level entered. */
function* brokenTracks() {
  for (let n = 0; n < 24; n++) {
    level.enterWorld(mineWorld(4 + (n % 6)));
    const [track] = level.tracks();
    for (const gone of track.breaks) yield { track, gone };
  }
}

test('you hardly ever ride to the exit without meeting a break, whichever way round, and most long passes through large rooms have one', () => {
  const [seen, broken] = [[], []];
  let whole = 0; // one in 300 has nowhere to land on the way
  for (let n = 0; n < 60; n++) {
    level.enterWorld(mineWorld(4 + (n % 6)));
    const [track] = level.tracks();
    const roomOf = s => (({ x, z }) => level.roomAt(x, z))(placeAt(track, s));
    const isIn = (from, to) => track.breaks.some(({ s0, s1 }) => s0 > from && s1 < to);
    const passes = [];
    for (let s = 0; s < track.length; s++)
      if (passes.at(-1)?.id === roomOf(s)) passes.at(-1).to = s;
      else passes.push({ id: roomOf(s), from: s, to: s });
    const exits = passes.filter(({ id }) => id === level.exitRoom().id);
    if (!isIn(0, exits[0].to + 1) || !isIn(exits.at(-1).from - 1, track.length)) whole++;
    for (const { s0, s1 } of track.breaks) assert.ok(roomOf(s0) > 0 && roomOf(s0) === roomOf(s1));
    for (const { id, from, to } of passes) {
      const room = level.rooms()[id];
      if (!room?.id || room.hx + room.hz < 24 || to - from < 20) continue;
      seen.push(id);
      if (isIn(from - 1, to + 1)) broken.push(id);
    }
  }
  assert.ok(whole < 4, `${whole} of 60`);
  assert.ok(broken.length / seen.length > 0.55, `${broken.length} of ${seen.length}`);
});

/** Which way along the track, and metres a second: slow, usual, and boosted. */
const RIDES = [[1, 15], [-1, 15], [1, 6], [-1, 6], [1, 26], [-1, 26]]; // prettier-ignore

test('a break throws you into the room from either side, as fast as you came, and you land on your feet', () => {
  let seen = 0;
  for (const { track, gone } of brokenTracks())
    for (const [way, v] of RIDES) {
      resetRoll();
      lean(0, 0);
      const { x, z, tx, tz } = placeAt(track, way > 0 ? gone.s0 - 4 : gone.s1 + 4);
      const M = marbleAt(x, z, tx * way * v, tz * way * v);
      M.y = level.ground(x, z).h + RADIUS;
      const inward = () => ((M.x - x) * gone.inX + (M.z - z) * gone.inZ) / Math.hypot(gone.inX, gone.inZ);
      stepRoll(M, DT, rolling);
      assert.ok(isRiding());
      for (let t = 0; t < 1 && isRiding(); t += DT) stepRoll(M, DT, rolling);
      assert.ok(M.air && Math.hypot(M.vx, M.vz) > v - 1 && M.vy > 4);
      for (let t = 0; t < 0.8; t += DT) stepRoll(M, DT, rolling);
      assert.ok(!M.fall && (v > 20 || !isRiding()) && inward() > (v > 10 ? 2 : 1), `${inward()} metres in`);
      seen++;
    }
  assert.ok(seen > 100);
});

test('a cart stops at a break and comes back, and none starts in one', () => {
  for (const { track, gone } of brokenTracks()) {
    assert.ok(level.carts().every(({ s }) => !breakAt(track, s, 3)));
    carts.resetCarts();
    const [cart] = carts.forTests.carts;
    Object.assign(cart, { s: gone.s0 - 5, v: 20 });
    let stops = 0;
    const alone = { marble: marbleAt(999, 999, 0, 0), radius: RADIUS, topSpeed: TOP, enemies: () => [], groundY: () => 0, bowl() {}, ram() {}, toss() {}, stopped: () => void stops++ }; // prettier-ignore
    for (let t = 0; t < 1; t += DT) carts.stepCarts(DT, t, alone);
    assert.ok(stops === 1 && cart.v < 0 && cart.s < gone.s0);
  }
});
