// The depths: rims round the platforms, breaking them, and what you see of it. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RimArt } from '../../src/depths/rim-art.js';
import { depthsWorld } from '../../src/depths/platforms.js';
import { DROP } from '../../src/depths/rims.js';
import { STEP } from '../../src/depths/staircase.js';
import { rocksShape } from '../../src/depths/sea.js';
import { rimShape, rockShape } from '../../src/depths/shapes.js';
import * as paths from '../../src/enemies/paths.js';
import * as flight from '../../src/pickups/flight.js';
import * as powerups from '../../src/pickups/powerups.js';
import * as boost from '../../src/marble/boost.js';
import { bounceOffEdges } from '../../src/marble/bumps.js';
import { seeded } from '../../src/util.js';
import { isBossFloor } from '../../src/world/boss-floors.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { wallHeights } from '../../src/world/walls.js';

const FLOORS = [10, 11, 12, 13, 14, 15, 1, 3];
const enter = (floor, seed = 1) => seeded(seed * 100 + floor, () => level.enterWorld(depthsWorld(floor)));
/** A place `by` metres onto the platform from a rim's line; below 0 is past it. */
const across = ({ a, at, in: way }, along, by) => (a === 'x' ? [at + way * by, along] : [along, at + way * by]);
const breakable = () => level.rims().flatMap((rim, i) => (rim.holds ? [] : [i]));

/** The middle of every cell at the edge of the floor, and which way is off it. */
function edges() {
  const half = level.size() / 2;
  const at = Array.from({ length: level.size() }, (_, i) => i - half + 0.5);
  const cells = at.flatMap(x => at.map(z => [x, z])).filter(([x, z]) => level.isFloor(x, z));
  const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore
  return cells.flatMap(([x, z]) => ways.filter(([a, b]) => !level.isFloor(x + a, z + b)).map(([a, b]) => [x, z, a, b]));
}

test('every edge of every platform has one piece of rim, on the edge', () => {
  for (const [seed, floor] of FLOORS.entries()) {
    enter(floor, seed);
    for (const [x, z, dx, dz] of edges()) {
      const i = dx ? level.rimAt('x', x + dx / 2, z) : level.rimAt('z', z + dz / 2, x);
      assert.ok(i >= 0, `floor ${floor}: nothing at ${x + dx / 2}, ${z + dz / 2}`);
      assert.equal(level.rims()[i].in, -(dx || dz));
    }
    for (const rim of level.rims()) {
      const middle = (rim.from + rim.to) / 2;
      const [inside, outside] = [across(rim, middle, 0.5), across(rim, middle, -0.9)];
      const isWall =
        !level.isFloor(...outside) ||
        level.isUpLedge({ x: inside[0], z: inside[1] }, ...outside, level.ground(...inside).h);
      assert.ok(level.isFloor(...inside) && isWall);
    }
  }
});

test('the ends of a ledge hold, and so does the whole rim round a boss', () => {
  for (const [seed, floor] of FLOORS.entries()) {
    enter(floor, seed);
    for (const i of breakable()) {
      const rim = level.rims()[i];
      if (isBossFloor(floor)) assert.notEqual(rim.rm, level.exitRoom().id);
      for (const { flat, x0, x1, z0, z1 } of level.halls()) {
        const [at, lo, hi] = flat ? [x0, z0, z1] : [z0, x0, x1];
        const isBeside = (rim.a === 'x') === flat && rim.at === at && rim.to > lo - 1 && rim.from < hi + 1;
        assert.ok(!isBeside, 'only a post stands right beside a ledge');
      }
    }
    assert.ok(breakable().length > 40);
    assert.equal(level.breakRim(level.rims().findIndex(rim => rim.holds)), false);
  }
});

test('break them all: you can fall beside every platform, and still not cross to another', () => {
  for (const [seed, floor] of FLOORS.entries()) {
    enter(floor, seed);
    const before = level.bookmark();
    const was = level.pits().length;
    const all = breakable();
    const [first] = all;
    const y = level.ground(...across(level.rims()[first], level.rims()[first].from + 0.5, 0.01)).h;
    for (const i of all) assert.equal(level.breakRim(i), true);
    assert.equal(level.breakRim(first), false, 'only once');
    assert.equal(level.pits().length, was + all.length);
    assert.ok(Math.abs(level.pits()[was].y - y) < 0.3);
    for (const i of all) {
      const rim = level.rims()[i];
      const middle = (rim.from + rim.to) / 2;
      const over = across(rim, middle, -1);
      assert.ok(rim.broken && level.isFloor(...over) && level.inPit(...over)?.overLava);
      assert.ok(!level.inPit(...across(rim, middle, 0.5))?.overLava);
      const beyond = across(rim, middle, -DROP - 0.5);
      assert.ok(!level.isFloor(...beyond) || level.inPit(...beyond)?.overLava, 'never onto another platform');
    }
    enter(floor, seed);
    assert.equal(level.pits().length, was, 'a new floor is whole');
    level.enterWorld(/** @type {any} */ (before));
    assert.equal(level.pits().length, was + all.length, 'one you come back to is as you left it');
  }
});

test('nothing hangs on or grows by a rim: no walls, vines, webs, mud or ice, and there are bowls', () => {
  for (const floor of FLOORS) {
    enter(floor);
    assert.equal(wallHeights().size, 0);
    assert.equal(level.strips().length + level.muds().length + level.ices().length + level.tracks().length, 0);
    assert.ok(!level.columns().some(column => column.vine));
    assert.ok(level.bowls().length > 3);
  }
  level.enterWorld(dungeonWorld(4));
  assert.equal(level.rims().length, 0);
  assert.equal(level.rimAt('x', 0, 0), -1);
  assert.equal(level.breakRim(0), false);
});

test('platforms are level to their edge', () => {
  enter(10);
  for (const i of breakable()) {
    const rim = level.rims()[i];
    const at = by => level.ground(...across(rim, (rim.from + rim.to) / 2, by)).h;
    assert.ok(at(0.01) < at(1.5) + 0.6, 'no bank to climb');
  }
});

test('a boost counts for one hit, soon after the flick', () => {
  const M = /** @type {any} */ ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
  let now = 10;
  const rolling = /** @type {any} */ ({ settings: { top: 14, boost: 1.2 }, time: () => now, feel: { boost() {} } });
  const flick = () => {
    boost.refill();
    assert.ok(boost.fire(M, 1, 0, rolling));
  };
  boost.refill();
  assert.equal(boost.spendHit(now), false, 'without one');
  flick();
  now += 0.5;
  assert.equal(boost.spendHit(now), true);
  assert.equal(boost.spendHit(now), false, 'the bounce after it');
  flick();
  now += 1.5;
  assert.equal(boost.spendHit(now), false, 'long after it');
  flick();
  boost.refill();
  assert.equal(boost.spendHit(now), false, 'on a new floor');
});

test('a broken piece falls out of the rim and is gone, also when the level is drawn again', () => {
  enter(10);
  const scene = new THREE.Scene();
  const art = new RimArt({ scene, material: new THREE.MeshBasicMaterial() });
  art.build();
  const lowest = () => {
    art.mesh.geometry.computeBoundingBox();
    return art.mesh.geometry.boundingBox.min.y;
  };
  const i = breakable().find(k => level.rims()[k].rm === level.exitRoom().id); // the lowest platform
  const [whole, corners] = [lowest(), art.mesh.geometry.attributes.position.count];
  level.breakRim(i);
  art.drop(i, 5);
  art.draw(6);
  assert.ok(lowest() < whole - 1);
  art.draw(9);
  assert.ok(lowest() > whole - 0.01);
  art.build();
  assert.ok(art.mesh.geometry.attributes.position.count < corners);
  assert.equal(scene.children.length, 1);
  level.enterWorld(dungeonWorld(2));
  art.build();
  assert.deepEqual([art.mesh, scene.children.length], [null, 0]);
});

test('the rock hangs below the floor, and the rocks in the lava never reach it', () => {
  enter(10);
  const rock = rockShape();
  rock.computeBoundingBox();
  const lowest = Math.min(...level.rooms().map(room => room.y));
  assert.ok(rock.boundingBox.min.y < lowest - 1.1 && rock.boundingBox.min.y > lowest - 3);
  const rocks = rocksShape();
  assert.ok(rocks.attributes.position.count > 200);
  assert.ok([...rocks.attributes.position.array].every(Number.isFinite));
});

/** The marble with its edge just past a rim, going `into` it, and what it would touch off. */
function hitting(rim, into, by = 0.4) {
  const [x, z] = across(rim, (rim.from + rim.to) / 2, by);
  const speed = -rim.in * into;
  const M = /** @type {any} */ ({ x, y: 0, z, vx: 0, vy: 0, vz: 0, [rim.a === 'x' ? 'vx' : 'vz']: speed });
  const did = [];
  const feel = {
    wall: () => did.push('wall'),
    rimHit: (_at, _off, isBroken) => did.push(isBroken ? 'broke' : 'cracked'),
  };
  const now = /** @type {any} */ ({
    radius: 0.45,
    time: () => 5,
    feel,
    doing: { rimHit() {} },
    settings: { top: 14, smash: 5.5 },
  });
  bounceOffEdges(M, now);
  return { M, did };
}

test('two smashing hits or one boost break a rim, and a graze does nothing', () => {
  enter(10);
  const [i, j] = breakable();
  const rim = k => level.rims()[k];
  boost.refill();
  assert.deepEqual(hitting(rim(i), 5).did, ['wall'], 'too slow to smash');
  assert.ok(!rim(i).cracked);
  assert.deepEqual(hitting(rim(i), 6).did, ['wall', 'cracked']);
  assert.ok(rim(i).cracked && !rim(i).broken);
  boost.forTests.boosted(5);
  assert.deepEqual(hitting(rim(j), 3).did, ['wall'], 'nor does it use up the boost');
  assert.deepEqual(hitting(rim(j), 20).did, ['wall', 'broke']);
  assert.deepEqual(hitting(rim(i), 6).did, ['wall', 'broke']);
  assert.ok(rim(i).broken && rim(j).broken);
  enter(12);
  const holds = level.rims().find(({ holds: isFirm, to, from }) => isFirm && to - from > 3); // round the boss
  boost.forTests.boosted(5);
  assert.deepEqual(hitting(holds, 20).did, ['wall']);
});

test('a cracked rim still holds, glows, and is as you left it when you come back', () => {
  enter(10);
  const [i] = breakable();
  assert.equal(level.strikeRim(i, false), 'cracked');
  const rim = level.rims()[i];
  assert.ok(!level.isFloor(...across(rim, (rim.from + rim.to) / 2, -1)));
  const before = level.bookmark();
  const plain = rimShape(level.rims().map(r => ({ ...r, cracked: false }))).shape.attributes.color.array;
  const glowing = rimShape(level.rims()).shape.attributes.color.array;
  assert.ok(Math.max(...glowing) > 2 && Math.max(...plain) <= 1);
  enter(11);
  level.enterWorld(/** @type {any} */ (before));
  assert.equal(level.strikeRim(i, false), 'broke');
});

test('past a broken rim there is no wall in the air', () => {
  enter(10);
  const [i] = breakable();
  level.breakRim(i);
  const rim = level.rims()[i];
  const { M, did } = hitting(rim, 25, 0.4 - DROP);
  assert.deepEqual([did, Math.abs(M.vx), Math.abs(M.vz)], [[], 0, 0]);
});

test('over a drop the grid goes on, as high as the platform and in the same room', () => {
  enter(10);
  const [i] = breakable();
  const rim = level.rims()[i];
  const middle = (rim.from + rim.to) / 2;
  const edge = level.ground(...across(rim, middle, 0.01)).h;
  level.breakRim(i);
  for (const by of [-0.5, -2, -3.5]) {
    assert.ok(Math.abs(level.ground(...across(rim, middle, by)).h - edge) < 0.05);
    assert.equal(level.roomAt(...across(rim, middle, by)), rim.rm);
  }
});

test('every platform lies right against the last, a storey lower, and down the screen', () => {
  for (const [seed, floor] of FLOORS.entries()) {
    enter(floor, seed);
    const rooms = level.rooms();
    assert.equal(rooms.length, 8);
    assert.equal(level.exitRoom(), rooms[7]);
    assert.deepEqual(level.halls().map(({ a, b }) => [a.id, b.id]), rooms.slice(1).map(({ id }) => [id - 1, id])); // prettier-ignore
    for (const { a, b, flat, x0, x1, z0, z1 } of level.halls()) {
      assert.equal(a.y - b.y, STEP);
      assert.ok(flat ? b.cx > a.cx : b.cz > a.cz, 'never up the screen, where it would be hidden');
      const wide = flat ? z1 - z0 : x1 - x0;
      assert.ok(wide >= 16, `${wide} metres of ledge`);
      const [x, z] = [(x0 + x1) / 2 + 0.5, (z0 + z1) / 2 + 0.5];
      const [upper, lower] = flat ? [[x - 1, z], [x, z]] : [[x, z - 1], [x, z]]; // prettier-ignore
      assert.deepEqual([level.roomAt(...upper), level.roomAt(...lower)], [a.id, b.id]);
    }
  }
});

/** Just below the first ledge that has nothing lying in front of it, and which way is up. */
function underLedge() {
  const { flat, x0, z0, x1, z1 } = level.halls()[0];
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  return { flat, at: by => (flat ? [x + by, z + 0.5] : [x + 0.5, z + by]) };
}

test('from below a ledge is a wall, from above it is open', () => {
  enter(10);
  const { flat, at } = underLedge();
  const roll = (by, height, speed) => {
    const [x, z] = at(by);
    const M = /** @type {any} */ ({ x, z, y: level.ground(x, z).h + height, vx: 0, vz: 0, vy: 0 });
    M[flat ? 'vx' : 'vz'] = speed;
    const now = { radius: 0.6, time: () => 5, feel: { wall() {} }, doing: { readyDouble() {} }, settings: { top: 14, smash: 5.5 } }; // prettier-ignore
    bounceOffEdges(M, /** @type {any} */ (now));
    return M[flat ? 'vx' : 'vz'];
  };
  assert.ok(roll(0.5, 0.6, -10) > 0, 'thrown back');
  assert.equal(roll(0.5, 9, -10), -10, 'over it');
  assert.equal(roll(-0.3, 0.6, 10), 10, 'off it');
});

test('enemies follow you down a ledge, but never find a way up', () => {
  enter(10);
  const { at } = underLedge();
  const [up, down] = [at(-3), at(4)];
  paths.resetPaths();
  paths.stepPaths(1, down[0], down[1]);
  assert.ok(paths.canReach(up[0], up[1]));
  paths.resetPaths();
  paths.stepPaths(1, up[0], up[1]);
  assert.ok(!paths.canReach(down[0], down[1]));
});

test('every pit but the way out drops you onto the next platform, clear of holes and columns', () => {
  let count = 0;
  for (let seed = 0; seed < 40; seed++) {
    enter(seed % 2 ? 12 : 10, seed);
    for (const pit of level.pits()) {
      if (pit.exit) {
        assert.equal(pit.below, undefined);
        continue;
      }
      count++;
      const [x, z] = pit.below;
      const from = level.roomAt((pit.x0 + pit.x1) / 2, (pit.z0 + pit.z1) / 2);
      assert.equal(level.roomAt(x, z), from + 1);
      assert.ok(!level.nearPit(x, z, 1.5));
      const { cx, cz } = level.rooms()[from + 1];
      assert.ok(Math.hypot(x - cx, z - cz) < 9, 'in the middle');
    }
  }
  assert.ok(count > 40);
  enter(10);
  level.breakRim(breakable()[0]);
  assert.equal(level.pits().at(-1).below, undefined, 'beside a platform there is only lava');
  level.enterWorld(dungeonWorld(4));
  assert.ok(level.pits().every(pit => !pit.below));
});

test('the platforms float: air under each edge, and a rim at the foot of every ledge', () => {
  enter(10);
  const { position } = rockShape().attributes;
  for (const { flat, a, b, x0, x1, z0, z1 } of level.halls()) {
    let lowest = Infinity;
    for (let k = 0; k < position.count; k++) {
      const [x, z] = [position.getX(k), position.getZ(k)];
      const isHere = flat ? x === x0 && z > z0 && z < z1 : z === z0 && x > x0 && x < x1;
      if (isHere) lowest = Math.min(lowest, position.getY(k));
    }
    assert.ok(lowest < a.y - 1 && lowest > b.y + 4, `${a.y - lowest} metres of rock`);
    const foot = level.rims()[flat ? level.rimAt('x', x0, z0 + 2) : level.rimAt('z', z0, x0 + 2)];
    assert.ok(foot.holds && foot.rm === b.id);
  }
});

test('no stone sticks up beside a ledge: rims and rock are as high as their own platform', () => {
  enter(10);
  const { shape, parts } = rimShape(level.rims());
  level.rims().forEach((rim, i) => {
    const { y } = level.rooms()[rim.rm];
    for (let k = parts[i].first; k < parts[i].first + parts[i].count; k++)
      assert.ok(Math.abs(shape.attributes.position.getY(k) - y) < 1.2);
  });
  for (const i of breakable()) level.breakRim(i);
  for (const pit of level.pits().filter(({ overLava }) => overLava))
    assert.ok(level.rooms().some(room => room.y === pit.y));
});

test('breaking a rim beside a ledge leaves the next platform as it was', () => {
  for (let seed = 0; seed < 12; seed++) {
    enter(10, seed);
    const half = level.size() / 2;
    const line = Array.from({ length: level.size() }, (_, i) => i - half);
    const cells = line.flatMap(x => line.map(z => [x, z])).filter(([x, z]) => level.isFloor(x + 0.5, z + 0.5));
    const around = [[0, 0], [1, 0], [0, 1], [1, 1]]; // prettier-ignore
    const corners = cells.flatMap(([x, z]) => around.map(([a, b]) => [x + half + a, z + half + b]));
    const heights = () => corners.map(([i, j]) => level.corner(i, j));
    const was = heights();
    for (const i of breakable()) level.breakRim(i);
    assert.deepEqual(heights(), was);
  }
});

test('nothing gets up a ledge: not loot, not small marbles, not a power-up, not a blast', () => {
  enter(10);
  const { at } = underLedge();
  const [[x, z], [upX, upZ]] = [at(2), at(-2)];
  const y = level.ground(x, z).h;
  const groundY = (a, b) => level.ground(a, b).h;
  const upstairs = level.roomAt(upX, upZ);
  const coin = /** @type {any} */ ({ x, z, y: y + 0.5, vx: (upX - x) * 4, vz: (upZ - z) * 4, vy: 3, t: 0 });
  for (let i = 0; i < 90; i++)
    flight.fly(
      coin,
      1 / 60,
      1,
      /** @type {any} */ ({ marble: { x: 999, y: 0, z: 999, fall: 0 }, you: { radius: 0.6 }, groundY }),
    );
  assert.notEqual(level.roomAt(coin.x, coin.z), upstairs);
  assert.ok(coin.y < y + 1, 'nor hangs in the air');
  assert.ok(level.areApart({ x, z }, { x: upX, z: upZ }) && !level.areApart({ x, z }, { x: x + 0.5, z }));
  seeded(3, () => {
    for (let i = 0; i < 60; i++) {
      powerups.clearPowerups();
      if (!powerups.appear(/** @type {any} */ ({ x, z }), { isLow: false })) continue;
      for (const lying of powerups.views()) assert.ok(!level.isUpLedge({ x, z }, lying.x, lying.z, y));
    }
  });
});

test('a ledge is a clean drop: right beside it the lower platform is level', () => {
  enter(10);
  const { at } = underLedge();
  const [{ a, b }] = level.halls();
  assert.ok(Math.abs(level.ground(...at(-0.05)).h - a.y) < 0.01);
  for (const by of [0.05, 0.5, 0.95]) {
    const { h, gx, gz } = level.ground(...at(by));
    assert.deepEqual([h, gx, gz], [b.y, 0, 0]);
  }
});

test('gaps on two platforms that lie side by side both open, whichever breaks first', () => {
  const overlaps = (p, q) => p.x0 < q.x1 && q.x0 < p.x1 && p.z0 < q.z1 && q.z0 < p.z1;
  let count = 0;
  for (let seed = 0; seed < 8; seed++) {
    enter(10, seed);
    const all = breakable().map(i => ({ i, ...level.rims()[i] }));
    const pairs = all.flatMap(p => all.filter(q => q.rm > p.rm && overlaps(p.drop, q.drop)).map(q => [p, q]));
    for (const pair of pairs)
      for (const order of [pair, [...pair].reverse()]) {
        enter(10, seed);
        for (const { i } of order) assert.ok(level.breakRim(i));
        count++;
        const [, low] = pair;
        const [inside, over] = [0.5, -0.5].map(by => across(low, (low.from + low.to) / 2, by));
        const from = { x: inside[0], z: inside[1] };
        assert.ok(level.isFloor(...over) && !level.isUpLedge(from, ...over, level.ground(...inside).h));
      }
  }
  assert.ok(count > 10);
});

test('out through a gap beside a higher platform you stop at its side, and are not lifted onto it', () => {
  let count = 0;
  for (let seed = 0; seed < 8; seed++) {
    enter(10, seed);
    for (const i of breakable()) level.breakRim(i);
    for (const { x0, x1, z0, z1 } of level.pits().filter(p => p.overLava))
      for (const [x, z, vx, vz] of [
        [x0, z0, -1, 0],
        [x1, z0, 1, 0],
        [x0, z0, 0, -1],
        [x0, z1, 0, 1],
      ]) {
        const from = { x: x + (vx ? -0.3 * vx : 0.5), z: z + (vz ? -0.3 * vz : 0.5) };
        const y = level.ground(from.x, from.z).h;
        if (!level.isUpLedge(from, from.x + 0.6 * vx, from.z + 0.6 * vz, y)) continue;
        const M = /** @type {any} */ ({ ...from, y: y + 0.6, vx: vx * 9, vy: 0, vz: vz * 9 });
        bounceOffEdges(M, /** @type {any} */ ({ radius: 0.6 }));
        assert.ok(M.vx * vx + M.vz * vz <= 0);
        count++;
      }
  }
  assert.ok(count > 5, `${count}`);
});

test('a gap that begins below a higher platform never lifts you either, though it is all one platform', () => {
  let count = 0;
  const check = (x, z) => {
    const [here, there] = [level.ground(x, z).h, level.ground(x + 1, z).h];
    if (Math.abs(here - there) < 3) return;
    const [low, high] = here < there ? [x, x + 1] : [x + 1, x];
    assert.ok(level.isUpLedge({ x: low, z }, high, z, Math.min(here, there)));
    count++;
  };
  for (let seed = 0; seed < 8; seed++) {
    enter(10, seed);
    for (const i of breakable()) level.breakRim(i);
    for (const { x0, x1, z0, z1 } of level.pits().filter(p => p.overLava))
      for (let x = x0 + 0.5; x < x1 - 1; x++) for (let z = z0 + 0.5; z < z1; z++) check(x, z);
  }
  assert.ok(count > 5, `${count}`);
});
