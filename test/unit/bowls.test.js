// The dark dungeon's fire bowls: where they go, when one lights, and the light they give. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { isLit, isRoomLit, burnedFor, strike } from '../../src/bowls/bowls.js';
import { lampOf } from '../../src/bowls/art.js';
import { RADIUS, placeBowls } from '../../src/bowls/placing.js';
import { Stone, brightnessAt } from '../../src/scenery/stone.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';

const enter = floor => {
  const world = dungeonWorld(floor);
  world.bowls = placeBowls(world);
  level.enterWorld(world);
  return world;
};
const FAST = { isFast: true, time: 5 };

test('every room has bowls, on clear floor, apart from each other and from where you arrive', () => {
  for (const floor of [4, 5, 6, 7, 8, 9, 4, 5, 6, 7, 8, 9]) {
    enter(floor);
    const [start] = level.rooms();
    for (const { x, z, rm } of level.bowls()) {
      assert.equal(level.roomAt(x, z), rm);
      assert.ok(!level.nearPit(x, z, RADIUS + 1), `floor ${floor}: by a pit or a column`);
      assert.ok(Math.hypot(x - start.cx, z - start.cz) >= 6);
      assert.ok(![...level.muds(), ...level.ices()].some(o => Math.hypot(o.x - x, o.z - z) < o.r + RADIUS));
      const near = level.bowls().filter(o => Math.hypot(o.x - x, o.z - z) < 8.9);
      assert.equal(near.length, 1, 'two bowls light the same spot');
    }
    for (const room of level.rooms()) {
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
  assert.equal(isRoomLit(0), false);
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
