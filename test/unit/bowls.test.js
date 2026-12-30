// The depths' fire bowls: where they go, when one lights, and the light they give. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { isLit, isRoomLit, burnedFor, launch, strike } from '../../src/bowls/bowls.js';
import { isFlying, throwUp } from '../../src/bowls/flight.js';
import { resetRoll, stepRoll } from '../../src/marble/roll.js';
import { BowlArt, lampOf } from '../../src/bowls/art.js';
import { RADIUS } from '../../src/bowls/placing.js';
import { brightnessAt } from '../../src/scenery/figure-light.js';
import { Stone } from '../../src/scenery/stone.js';
import { flatMesh } from '../../src/enemies/flat-mesh.js';
import { depthsWorld } from '../../src/depths/platforms.js';
import * as level from '../../src/world/level.js';
import * as chests from '../../src/pickups/chests.js';

const enter = floor => {
  const world = depthsWorld(floor);
  level.enterWorld(world);
  return world;
};
const FAST = { isFast: true, time: 5 };

test('every room but the first has bowls, on clear floor and apart from each other', () => {
  for (const floor of [4, 5, 6, 7, 8, 9, 4, 5, 6, 7, 8, 9]) {
    enter(floor);
    const [start] = level.rooms();
    for (const { x, z, rm } of level.bowls()) {
      assert.equal(level.roomAt(x, z), rm);
      assert.ok(!level.nearPit(x, z, RADIUS + 1), `floor ${floor}: by a pit or a column`);
      assert.notEqual(rm, start.id, 'the first room is plain');
      assert.ok(![...level.muds(), ...level.ices()].some(o => Math.hypot(o.x - x, o.z - z) < o.r + RADIUS));
      const near = level.bowls().filter(o => Math.hypot(o.x - x, o.z - z) < 8.9);
      assert.equal(near.length, 1, 'two bowls light the same spot');
    }
    for (const room of level.rooms().slice(1)) {
      const count = level.bowls().filter(b => b.rm === room.id).length;
      assert.ok(count >= 1 && count <= 3, `floor ${floor}, room ${room.id} (${room.kind}) has ${count}`);
    }
  }
});

test('only a fast roll over it lights a bowl, once, and it stays lit when you come back', () => {
  enter(5);
  const [bowl] = level.bowls();
  const over = { x: bowl.x + 0.5, z: bowl.z };
  assert.equal(strike(over, { isFast: false, time: 1 }), undefined);
  assert.equal(strike({ ...over, air: true }, FAST), undefined);
  assert.equal(strike({ ...over, fall: {} }, FAST), undefined);
  assert.equal(strike({ x: bowl.x + bowl.r + 0.1, z: bowl.z }, FAST), undefined);
  assert.equal(isLit(bowl), false);
  assert.equal(strike(over, FAST), bowl);
  assert.equal(strike(over, FAST), undefined);
  assert.equal(burnedFor(bowl, 7), 2);
  const back = level.bookmark();
  enter(5);
  assert.ok(!level.bowls().some(isLit), 'a new floor is dark');
  level.enterWorld(/** @type {any} */ (back));
  assert.ok(isLit(level.bowls()[0]));
});

test('a room is lit when all its bowls are, and one without bowls never is', () => {
  enter(5);
  const mine = level.bowls().filter(b => b.rm === 1);
  for (const bowl of mine) {
    assert.equal(isRoomLit(1), false);
    strike(bowl, FAST);
  }
  assert.equal(isRoomLit(1), true);
  assert.equal(isRoomLit(2), false);
  assert.equal(isRoomLit(0), false, 'the first room has none');
  assert.equal(isRoomLit(99), false);
});

test('enemies are dim away from the light, and bright beside a lamp or the marble', () => {
  const lamps = [lampOf({ x: 0, z: 0, r: 1, rm: 0 }, 0)];
  const light = { lamps, marble: { x: 50, z: 0 }, dark: 0.4 };
  assert.equal(brightnessAt({ x: 25, z: 0 }, light), 0.4);
  assert.equal(brightnessAt({ x: 1, z: 0 }, light), 1);
  assert.equal(brightnessAt({ x: 50, z: 1 }, light), 1);
  const [near, far] = [6, 11].map(x => brightnessAt({ x, z: 0 }, { ...light, dark: 0.1 }));
  assert.ok(near > far && far > 0.1);
});

test('a lamp lit later gives the stone the same light as one that was always there', () => {
  const lamps = [lampOf({ x: 0, z: 0, r: 1, rm: 0 }, 0), lampOf({ x: 8, z: 0, r: 1, rm: 0 }, 0)];
  const stone = new Stone();
  const floor = () => new THREE.Mesh(new THREE.PlaneGeometry(40, 40, 20, 20).rotateX(-Math.PI / 2));
  const [later, always] = [floor(), floor()];
  stone.light(later, lamps.slice(0, 1));
  stone.brighten(later, lamps[1], 1);
  stone.light(always, lamps);
  const glow = mesh => [...mesh.geometry.attributes.glow.array].map(v => v.toFixed(4));
  assert.deepEqual(glow(later), glow(always));
});

/** @param {boolean} hasPictures */
function drawn(hasPictures) {
  enter(5);
  const scene = new THREE.Scene();
  const assets = { texture: () => (hasPictures ? new THREE.Texture() : null) };
  const art = new BowlArt({ scene, assets, groundY: () => 0 });
  art.place();
  return { art, scene, draw: time => art.draw(time, new THREE.Quaternion(), false) };
}

test('flames burn in the lit ones only', () => {
  const { art, draw } = drawn(true);
  draw(5);
  assert.equal(art.meshes.flames.count, 0);
  strike(level.bowls()[0], FAST);
  draw(7);
  assert.equal(art.meshes.flames.count, 1);
  const [lit, cold] = art.meshes.dishes.map(dish => dish.material.emissive.r);
  assert.ok(lit > cold * 2);
});

test('a dish never covers the mark of an attack', () => {
  const { art, scene } = drawn(true);
  const mark = flatMesh(scene, new THREE.CircleGeometry(1), { color: '#f00', opacity: 1, max: 1 });
  assert.ok(art.meshes.dishes.every(dish => dish.renderOrder > 0 && dish.renderOrder < mark.renderOrder));
});

test('without its picture a dish is a dark disc, not a white one', () => {
  const { art, draw } = drawn(false);
  draw(1);
  assert.ok(art.meshes.dishes.every(({ material }) => material.emissive.r < 0.15));
});

test('a chest never stands on one', () => {
  for (let n = 0; n < 60; n++) {
    enter(4 + (n % 6));
    chests.forTests.length = 0;
    chests.addChest(level.rooms()[1], false, { x: 0, z: 0 });
    for (const { x, z } of chests.forTests) assert.ok(!level.nearBowl(x, z, 1.5));
  }
});

/** Everyone on a platform is beaten, or nobody was there. */
const crowd = (id, n) => {
  for (let i = 0; i < n; i++) level.enemyJoined(id);
};

test('a burning bowl throws you up at speed, once its platform is clear and not as you light it', () => {
  enter(10);
  const [bowl] = level.bowls();
  const over = { x: bowl.x, z: bowl.z };
  crowd(bowl.rm, 1);
  assert.equal(launch(over, { isFast: true, time: 9 }), undefined, 'it does not burn yet');
  strike(over, FAST);
  assert.equal(launch(over, { isFast: true, time: 9 }), undefined, 'there is a fight on');
  level.enemyLeft(bowl.rm);
  assert.equal(launch(over, { isFast: true, time: 5.5 }), undefined, 'only just lit');
  assert.equal(launch(over, { isFast: false, time: 9 }), undefined, 'too slow');
  assert.equal(launch({ ...over, air: true }, { isFast: true, time: 9 }), undefined, 'over it, not on it');
  assert.equal(launch(over, { isFast: true, time: 9 }), bowl);
});

test('it takes you to a clear spot on the platform above, from every bowl', () => {
  const feel = /** @type {any} */ (new Proxy({}, { get: () => () => {} }));
  const now = /** @type {any} */ ({ radius: 0.6, push: { sx: 0, sy: 0 }, settings: { top: 14, accel: 20, turn: 1 }, time: () => 0, groundY: (x, z) => level.ground(x, z).h, feel, doing: feel }); // prettier-ignore
  let [seen, fell] = [0, 0];
  for (const floor of [10, 11, 12, 13, 10, 11, 12, 13]) {
    enter(floor);
    for (const bowl of level.bowls()) {
      const [x, z] = bowl.above;
      assert.equal(level.roomAt(x, z), bowl.rm - 1);
      assert.ok(!level.nearPit(x, z, 1) && !level.nearBowl(x, z, 1));
      resetRoll();
      const M = /** @type {any} */ ({ x: bowl.x, z: bowl.z, y: level.ground(bowl.x, bowl.z).h + 0.6, vx: 12, vy: 0, vz: 0, fall: 0 }); // prettier-ignore
      const seconds = throwUp(M, bowl.above, 0.6);
      assert.ok(seconds > 1 && seconds < 2);
      for (let t = 0; t < seconds + 1; t += 1 / 120) stepRoll(M, 1 / 120, now);
      assert.ok(!isFlying() && level.roomAt(M.x, M.z) === bowl.rm - 1);
      if (M.fall) fell++;
      assert.ok(Math.abs(M.y - 0.6 - level.ground(M.x, M.z).h) < 1.5, 'on the floor, or just off it');
      seen++;
    }
  }
  assert.ok(fell / seen < 0.03, `without steering ${fell} of ${seen} rolled down a hole`);
});
