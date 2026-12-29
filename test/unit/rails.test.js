// Tracks, riding them, and minecarts, without a browser. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as afterBounce from '../../src/marble/after-bounce.js';
import { canReach, resetPaths, stepPaths } from '../../src/enemies/paths.js';
import * as carts from '../../src/rails/carts.js';
import { isRiding, resetRide, stepRide } from '../../src/rails/ride.js';
import { layTrack, nearest, onTrack, placeAt } from '../../src/rails/track.js';
import * as level from '../../src/world/level.js';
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
  const did = { rams: 0, stops: 0, bowled: [] };
  const doing = {
    marble: M, radius: RADIUS, topSpeed: TOP, enemies: () => enemies, groundY: () => 0,
    bowl: (e, p) => void did.bowled.push([e.id, p]), ram: () => void did.rams++, stopped: () => void did.stops++,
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

test('a faster cart that catches you shoves you on: that is no ram, and it gains nothing', () => {
  const [, cart] = carts.views();
  roll(24);
  const M = marbleAt(cart.x + 1.4, cart.z, 10, 0);
  const { did, doing } = around(M);
  carts.stepCarts(DT, 0, doing);
  assert.equal(did.rams, 0);
  assert.ok(M.vx > 23 && carts.views()[1].v <= 24);
});

test('head on, the slower one loses', () => {
  const [, cart] = carts.views();
  roll(24);
  let M = marbleAt(cart.x + 1.4, cart.z, -6, 0);
  carts.stepCarts(DT, 0, around(M).doing);
  assert.ok(M.vx > 0 && carts.views()[1].v > 0, 'you are thrown back');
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

/** Every bridge of a floor: its track, and the gap below it. */
const bridgesOf = world => {
  const gaps = world.PITS.filter(p => p.gap);
  return gaps.map((gap, i) => ({ gap, track: world.tracks[i] }));
};

/** Roll at it from beside the rails, leaning sideways all the way over. True if you end in a room, having been over the gap. */
function crosses(track, way) {
  resetRide();
  const { x, z, tx, tz } = placeAt(track, way > 0 ? 0.5 : track.length - 0.5);
  const [ux, uz] = [tx * way, tz * way];
  const M = marbleAt(x - uz * 1.8, z + ux * 1.8, ux * 9, uz * 9);
  M.y = level.ground(M.x, M.z).h + RADIUS;
  let wasOver = false;
  for (let t = 0; t < 3 && (t < 0.05 || isRiding()); t += DT) {
    const isOver = level.isGap(M.x, M.z);
    lean(isOver ? uz : 0, isOver ? -ux : 0);
    stepRide(M, DT, now);
    wasOver ||= level.isGap(M.x, M.z);
  }
  return wasOver && !level.inPit(M.x, M.z) && level.roomAt(M.x, M.z) >= 0;
}

test('every mine floor has a bridge into the exit room, and every bridge carries you over both ways', () => {
  for (let n = 0; n < 300; n++) {
    const world = mineWorld(1 + (n % 12));
    level.enterWorld(world);
    const bridges = bridgesOf(world);
    const isIn = ([x, z]) => level.roomAt(x, z) === world.D.exit.id;
    assert.ok(bridges.some(({ track }) => isIn(track.points[0]) || isIn(track.points.at(-1))));
    for (const { track } of bridges) assert.ok(crosses(track, 1) && crosses(track, -1), 'over, and in the next room');
  }
});

test('tracks keep clear of columns, and carts stand on loops', () => {
  for (let n = 0; n < 40; n++) {
    const world = mineWorld(4 + (n % 6));
    level.enterWorld(world);
    for (const track of world.tracks)
      for (const [x, z] of track.points) {
        assert.ok(level.isFloor(x, z));
        assert.ok(!level.inCol(x, z, 1));
      }
    assert.ok(world.PILLARS.every(column => !column.vine));
    assert.ok(world.carts.every(c => world.tracks[c.track].isLoop));
  }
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

test('rails lie on the ground everywhere, also over bumps and slopes', () => {
  for (const kind of [mineRoom(), mineWorld(5), mineWorld(8)]) {
    level.enterWorld(kind);
    const groundY = (x, z) => level.ground(x, z).h;
    const { position } = trackShape(level.tracks(), { groundY, isHole: () => false }).attributes;
    for (let i = 0; i < position.count; i++) {
      const up = position.getY(i) - groundY(position.getX(i), position.getZ(i));
      assert.ok(up > -0.06 && up < 0.2, 'never sunk in, never floating');
    }
  }
});
