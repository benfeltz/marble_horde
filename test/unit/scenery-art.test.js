// The scenery as it is drawn, without a screen: what is shown when, what stands still, and what arrives late. `just unit`.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import * as THREE from 'three';
import { Columns } from '../../src/scenery/columns.js';
import { floorShape } from '../../src/scenery/floor.js';
import { Gate } from '../../src/scenery/gate.js';
import { Hatch } from '../../src/scenery/hatch.js';
import { Scenery } from '../../src/scenery/scenery.js';
import { Shadows } from '../../src/scenery/shadows.js';
import { Torches, torchSpots } from '../../src/scenery/torches.js';
import { arenaWorld } from '../../src/world/arena.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { TALL, gateSpots, tallPieces, wallHeights } from '../../src/world/walls.js';

/** @type {any} */
const page = globalThis;
const real = page.document;
const canvas = () => ({ getContext: () => ({ fillRect() {}, createRadialGradient: gradient, createLinearGradient: gradient }) }); // prettier-ignore
const gradient = () => ({ addColorStop() {} });
before(() => (page.document = { createElement: canvas }));
after(() => (page.document = real));
beforeEach(() => level.enterWorld(dungeonWorld(1)));

/** Pictures by id. Those in `late` load only when `arrive` is called. */
function pictures({ none = false, late = [] } = {}) {
  const made = new Map();
  const waiting = [];
  const texture = id => {
    if (none || late.includes(id)) return null;
    if (!made.has(id)) made.set(id, Object.assign(new THREE.Texture(), { image: { width: 1, height: 1 } }));
    return made.get(id);
  };
  const load = id => new Promise(done => waiting.push(() => done(late.splice(late.indexOf(id), 1).length > 0)));
  const arrive = async () => {
    for (const go of waiting.splice(0)) go();
    await new Promise(done => setTimeout(done));
  };
  return { ready: true, texture, has: id => !!texture(id), cache: new Map(), geometry: () => null, load, arrive };
}
const shown = (assets = pictures()) => ({ scene: new THREE.Scene(), assets, groundY: () => 0, shadow() {} });
const moment = more => ({
  time: 1, marble: { x: 0, y: 0, z: 0, radius: 0.5, speed: 5 }, push: { sx: 0, sy: 0 }, camera: new THREE.PerspectiveCamera(), isExitLit: true, calm: false, ...more,
}); // prettier-ignore

/** A floor where a gate can hang. */
function floorWithGate() {
  for (let n = 0; n < 200; n++) {
    level.enterWorld(dungeonWorld(2));
    const pieces = tallPieces(wallHeights());
    if (gateSpots(pieces).length) return pieces;
  }
  throw new Error('no floor with room for a gate');
}

test('with less motion the light over the hole, the gate and the fires stand still', () => {
  floorWithGate();
  const scenery = new Scenery(shown());
  scenery.build(true);
  const look = calm => {
    const seen = [1, 1.13, 1.31].map(time => {
      scenery.draw(moment({ time, calm }));
      const { gems, halo } = /** @type {any} */ (scenery.gate.parts);
      const glow = /** @type {any} */ (scenery.hatch.meshes.light).material.opacity;
      return [glow, gems.material.color.r, halo.material.opacity].join();
    });
    return new Set(seen).size;
  };
  assert.deepEqual([look(true), look(false)], [1, 3]);
});

test('the hole is covered until the exit opens, and only where there is one', () => {
  const hatch = new Hatch(shown());
  hatch.place();
  assert.equal(hatch.meshes.lid.visible, true);
  const { x0, x1, z0, z1 } = level.exitPit();
  assert.deepEqual([hatch.meshes.lid.position.x, hatch.meshes.lid.position.z], [(x0 + x1) / 2, (z0 + z1) / 2]);
  hatch.open();
  assert.equal(hatch.meshes.lid.visible, false);
  level.openExit();
  hatch.place();
  assert.equal(hatch.meshes.lid.visible, false);
  level.enterWorld(arenaWorld(false));
  hatch.place();
  assert.equal(hatch.meshes.lid.visible, false);
});

test('three gates take turns, and a floor never gets a second one', () => {
  const gate = new Gate(shown());
  const looks = [0, 1, 2, 3].map(() => {
    const pieces = floorWithGate();
    gate.hang(false, pieces);
    assert.equal(level.door(), null);
    gate.hang(true, pieces);
    const { x, z, look } = level.door();
    gate.hang(true, pieces);
    assert.deepEqual([level.door().x, level.door().z, level.door().look], [x, z, look]);
    return look;
  });
  assert.equal(new Set(looks.slice(0, 3)).size, 3);
  assert.equal(looks[3], looks[0]);
});

test('torches: left ones on left walls, and each flame on the side of the room', () => {
  const torches = new Torches(shown());
  const pieces = tallPieces(wallHeights());
  const spots = torchSpots(pieces);
  const lamps = torches.hang(pieces);
  const count = left => spots.filter(s => s.left === left).length;
  const [left, right] = /** @type {any[]} */ (torches.cards.children);
  assert.deepEqual([left.count, right.count, lamps.length], [count(true), count(false), spots.length]);
  spots.forEach(({ at, left: isLeft }, i) => {
    const { fire } = lamps[i];
    const onScreen = (fire.x - at.x - (fire.z - at.z)) * Math.SQRT1_2; // to the right
    assert.ok(Math.abs(onScreen - (isLeft ? 0.6 : -0.6)) < 0.01, 'on the side away from the wall');
    assert.ok(fire.y > at.y && fire.distanceTo(at) < 2);
  });
});

test('columns are taken down with their level, fade only in front of you, and only vines sway', () => {
  level.enterWorld(arenaWorld(false));
  const parts = shown();
  const columns = new Columns(parts);
  columns.build('floor.tile');
  columns.build('floor.tile');
  const total = level.columns().length;
  assert.ok(total > 0);
  assert.deepEqual([columns.posts.length, parts.scene.children.length], [total, total]);
  const [post] = columns.posts;
  const draw = by => {
    for (let i = 0; i < 80; i++) columns.draw(1, { x: post.column.x - by, z: post.column.z - by });
    return post.seen;
  };
  assert.ok(Math.abs(draw(1.5) - 0.45) < 0.01);
  assert.ok(draw(-3) > 0.99);
  assert.ok(columns.posts.every(p => p.column.vine || p.mesh.scale.x === 1));
});

test('a stone that loads after you have left its floor is not worn', async () => {
  const assets = pictures({ late: ['floor.mossy'] });
  const scenery = new Scenery(shown(assets));
  const go = stone => {
    level.enterWorld({ ...dungeonWorld(1), tex: stone });
    scenery.build(false);
  };
  go('floor.mossy');
  assert.equal(scenery.stonePicture, assets.texture('floor.tile'), 'plain tiles until then');
  go('floor.cracked');
  await assets.arrive();
  assert.equal(scenery.stonePicture, assets.texture('floor.cracked'));
  go('floor.mossy');
  assert.equal(scenery.stonePicture, assets.texture('floor.mossy'));
});

test('a stone that loads while you are there is put on', async () => {
  const assets = pictures({ late: ['floor.mossy'] });
  const scenery = new Scenery(shown(assets));
  level.enterWorld({ ...dungeonWorld(1), tex: 'floor.mossy' });
  scenery.build(false);
  await assets.arrive();
  assert.equal(scenery.stonePicture, assets.texture('floor.mossy'));
});

test('shadows start afresh every picture, stop when full, and skip holes', () => {
  const scene = new THREE.Scene();
  const shadows = new Shadows(scene);
  const count = () => /** @type {any} */ (scene.children[0]).count;
  const { cx, cz } = level.rooms()[0];
  const hole = level.exitPit();
  level.openExit();
  shadows.begin();
  shadows.add((hole.x0 + hole.x1) / 2, (hole.z0 + hole.z1) / 2, 1);
  shadows.add(9999, 0, 1);
  shadows.end();
  assert.equal(count(), 0);
  shadows.begin();
  for (let i = 0; i < 400; i++) shadows.add(cx, cz, 1);
  shadows.end();
  assert.equal(count(), 360);
  shadows.begin();
  shadows.add(cx, cz, 1);
  shadows.end();
  assert.equal(count(), 1);
});

test('walls are knee-high or taller than you, and low where they would hide the marble', () => {
  const heights = wallHeights();
  assert.deepEqual([...new Set(heights.values())].sort(), [0.55, TALL]);
  const HALF = level.size() / 2;
  const floor = (i, j) => level.isFloor(i - HALF + 0.5, j - HALF + 0.5);
  for (const [key, h] of heights) {
    const [i, j] = key.split(',').map(Number);
    if (floor(i - 1, j - 1) || floor(i - 2, j - 2)) assert.equal(h, 0.55);
  }
});

test('ramps have their own colours, the way out glows below, and the picture repeats every four metres', () => {
  const hasRamp = () => {
    const HALF = level.size() / 2;
    for (let x = 0.5 - HALF; x < HALF; x++)
      for (let z = 0.5 - HALF; z < HALF; z++) if (level.isFloor(x, z) && level.isRamp(x, z)) return true;
    return false;
  };
  do level.enterWorld(dungeonWorld(3));
  while (!hasRamp()); // not every floor has one
  const { color, position, uv } = floorShape({ slabs: ['#000', '#000'], ramps: ['#fff', '#fff'] }).attributes;
  const exit = level.exitPit();
  let [ramps, glows] = [0, 0];
  for (let i = 0; i < position.count; i += 6) {
    const middle = axis => (position.getComponent(i, axis) + position.getComponent(i + 2, axis)) / 2;
    const [x, y, z] = [middle(0), middle(1), middle(2)];
    if (color.getX(i) === 1 && color.getZ(i) === 1) {
      ramps++;
      assert.ok(level.isRamp(x, z));
    }
    const inExit = x > exit.x0 && x < exit.x1 && z > exit.z0 && z < exit.z1;
    if (inExit && y < exit.y - 5) glows += color.getX(i) > 0.9 ? 1 : 0;
  }
  assert.ok(ramps > 0);
  assert.equal(glows, 1);
  assert.deepEqual([uv.getX(0) * 4, uv.getY(0) * 4], [position.getX(0), position.getZ(0)]);
});
