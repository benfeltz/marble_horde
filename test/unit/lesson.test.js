// The first lesson: who gets it, where its pictures and dummies go, and when it is over. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { isWanted, layOut } from '../../src/lesson/layout.js';
import { Lesson } from '../../src/lesson/lesson.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

/** A lesson on a new first floor, and what it did to the button and the scene. */
function started({ isTilting = true, picture = new THREE.Texture() } = {}) {
  level.enterWorld(dungeonWorld(1));
  const scene = new THREE.Scene();
  const beckoned = [];
  const assets = { texture: () => picture };
  const lesson = new Lesson({ scene, assets, groundY: () => 0, beckon: on => beckoned.push(on) });
  return { lesson, scene, beckoned, room: lesson.begin(isTilting) };
}
const far = { x: 500, z: 500 };
const moment = more => ({ time: 0, marble: far, isTilting: true, hasFired: false, calm: false, ...more });
/** Opacity of the lit layer of a picture. */
const light = carving => carving.children[2].material.opacity;

test('only a new player gets it, on the first floor of the dungeon', () => {
  const first = { mode: 'dungeon', floor: 1 };
  assert.equal(isWanted(first, {}, false), true);
  assert.equal(isWanted(first, { stats: { runs: 0 } }, false), true);
  assert.equal(isWanted(first, { taught: true }, false), false);
  assert.equal(isWanted(first, { stats: { runs: 1 } }, false), false);
  assert.equal(isWanted(first, { taught: true, stats: { runs: 9 } }, true), true, 'asked for in the address');
  assert.equal(isWanted({ mode: 'dungeon', floor: 2 }, {}, true), false);
  assert.equal(isWanted({ mode: 'arena', floor: 1 }, {}, true), false);
});

test('you start in the room, the pictures lead to the way out, and the pins stand beyond them', () => {
  for (let n = 0; n < 40; n++) {
    level.enterWorld(dungeonWorld(1));
    const [room, next] = level.rooms();
    const { way, start, lean, tap, flick, dummies } = layOut(level.rooms(), level.halls());
    assert.equal(Math.abs(way.x) + Math.abs(way.z), 1);
    assert.deepEqual([way.x, way.z], [Math.sign(next.gx - room.gx), Math.sign(next.gz - room.gz)]);
    assert.ok(Math.abs(start[0] - room.cx) <= room.hx - 4.2 + 1e-9);
    assert.ok(Math.abs(start[1] - room.cz) <= room.hz - 4.2 + 1e-9);
    near(start[0] - lean[0], 2.9);
    near(start[1] - lean[1], 2.9);
    const along = ([x, z]) => (x - room.cx) * way.x + (z - room.cz) * way.z;
    const aside = ([x, z]) => (way.x ? z : x);
    const long = way.x ? room.hx : room.hz;
    near(along(tap), 1);
    near(along(flick), long - 3);
    near(aside(tap), aside(flick));
    assert.equal(dummies.length, 7);
    near(along(dummies[0]), 5.2);
    assert.ok(dummies.slice(1).every(d => along(d) > long && Math.abs(aside(d) - aside(flick)) <= 1.5));
    const hall = level.halls().find(h => [h.a, h.b].includes(room) && [h.a, h.b].includes(next));
    near(aside(tap), way.x ? (hall.z0 + hall.z1) / 2 : (hall.x0 + hall.x1) / 2);
  }
});

test('no pictures, no lesson', () => {
  const { lesson, room, scene } = started({ picture: null });
  assert.deepEqual([room, lesson.isOn, scene.children.length], [null, false, 0]);
  lesson.draw(moment());
  lesson.end();
});

test('dummies stand only on the floor', () => {
  const { room } = started();
  assert.ok(room.dummies.length >= 4 && room.dummies.every(([x, z]) => level.isFloor(x, z)));
});

test('the button beckons near the second picture, until you fire', () => {
  const { lesson, beckoned } = started();
  const [x, z] = lesson.pictures.tap.at;
  lesson.draw(moment());
  lesson.draw(moment({ marble: { x, z } }));
  const before = light(lesson.pictures.tap);
  lesson.draw(moment({ marble: { x, z }, hasFired: true }));
  const after = light(lesson.pictures.tap);
  lesson.draw(moment({ marble: { x, z } }));
  assert.deepEqual(beckoned, [false, true, false, false], 'and not again when it has charged');
  assert.ok(after < before);
  assert.equal(light(lesson.pictures.tap), after);
});

test('a picture shines brighter when you are near it', () => {
  const { lesson } = started();
  const { lean, flick } = lesson.pictures;
  for (const picture of [lean, flick]) {
    lesson.draw(moment({ time: 0.4 }));
    const dim = light(picture);
    lesson.draw(moment({ time: 0.4, marble: { x: picture.at[0], z: picture.at[1] } }));
    assert.ok(light(picture) > dim);
  }
});

test('with tilt the phone rocks in place; without it the hand slides', () => {
  for (const isTilting of [true, false]) {
    const { lesson } = started({ isTilting });
    const { lean } = lesson.pictures;
    const turned = lean.rotation.y;
    lesson.draw(moment({ time: 0.6, isTilting }));
    assert.equal(lean.rotation.y !== turned, isTilting);
    assert.equal(lean.position.x !== lean.at[0], !isTilting);
  }
});

test('with less motion nothing moves', () => {
  const { lesson } = started();
  const look = () =>
    Object.values(lesson.pictures).map(p => [...p.position.toArray(), p.rotation.y, p.scale.x, light(p)]);
  lesson.draw(moment({ time: 0.3, calm: true }));
  const before = look();
  lesson.draw(moment({ time: 0.8, calm: true }));
  assert.deepEqual(look(), before);
});

test('it is over once you have been in another room', () => {
  const { lesson } = started();
  assert.equal(lesson.hasLeft(), false);
  level.wakeRoom(1);
  assert.equal(lesson.hasLeft(), true);
});

test('ending it clears the floor and the button, once', () => {
  const { lesson, scene, beckoned } = started();
  assert.deepEqual([lesson.isOn, scene.children.length], [true, 1]);
  lesson.end();
  lesson.end();
  assert.deepEqual([lesson.isOn, scene.children.length, beckoned], [false, 0, [false]]);
});
