// How the marble looks: glow, turning, the beam, the boost's ring, hot stone and what it wears.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import * as level from '../../src/world/level.js';
import { arenaWorld } from '../../src/world/arena.js';

const drawing = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
globalThis.document ??= /** @type {any} */ ({ createElement: () => ({ getContext: () => drawing }) });
const { Ball, glowOf } = await import('../../src/marble/ball.js');
const { Beam } = await import('../../src/marble/beam.js');
const { Halo } = await import('../../src/marble/halo.js');
const { HotStone } = await import('../../src/marble/hot-stone.js');
const { Outfit } = await import('../../src/marble/outfit.js');

const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-5, `${why ?? ''} ${a} is not ${b}`);
const RADIUS = 0.6;

test('a rush outshines blinking, which outshines speed', () => {
  const now = { time: 0, isRushing: false, isBlinking: false, isFast: false };
  assert.equal(glowOf(now), 0);
  assert.equal(glowOf({ ...now, isFast: true }), 0.45);
  assert.equal(glowOf({ ...now, isFast: true, isBlinking: true }), 1.2);
  assert.equal(glowOf({ ...now, isFast: true, isBlinking: true, isRushing: true }), 0.8);
});

test('the marble rolls the way it goes, as far as it went', () => {
  const ball = new Ball(new THREE.Scene(), RADIUS);
  const top = () => new THREE.Vector3(0, 1, 0).applyQuaternion(ball.mesh.quaternion);
  ball.roll({ vx: 0, vz: 0 }, RADIUS, 1);
  near(top().y, 1, 'standing still');
  ball.roll({ vx: (RADIUS * Math.PI) / 2, vz: 0 }, RADIUS, 1);
  near(top().x, 1, 'a quarter turn');
});

test('growing scales the marble, and a shift only moves the picture of it', () => {
  const ball = new Ball(new THREE.Scene(), RADIUS);
  ball.resize(RADIUS * 1.5);
  near(ball.mesh.scale.x, 1.5);
  ball.moveTo(1, 2, 3);
  ball.shift(-1, 0, 1);
  assert.deepEqual(ball.mesh.position.toArray(), [0, 2, 4]);
});

test('the beam points where you push, longer the harder you do, and lies on the ground', () => {
  const beam = new Beam({ scene: new THREE.Scene(), groundY: () => 5 });
  const now = { radius: RADIUS, size: 1, isFast: false, isShown: true };
  const tip = push => {
    beam.draw({ x: 0, z: 0 }, { ...now, push });
    const { position } = beam.mesh.geometry.attributes;
    const i = position.count - 2;
    near(position.getY(i), 5.08);
    return [position.getX(i), position.getZ(i)];
  };
  const [x, z] = tip({ x: 0, y: 1 });
  near(x, z, 'up on screen is between the axes');
  assert.ok(x < 0);
  near(Math.hypot(x, z), RADIUS * 0.7 + 5.2);
  assert.ok(Math.hypot(...tip({ x: 0, y: 0.3 })) < Math.hypot(x, z));
  tip({ x: 0, y: 1 });
  assert.equal(beam.mesh.visible, true);
  beam.draw({ x: 0, z: 0 }, { ...now, push: { x: 0, y: 0 } });
  assert.equal(beam.mesh.visible, false);
  beam.draw({ x: 0, z: 0 }, { ...now, push: { x: 0, y: 1 }, isShown: false });
  assert.equal(beam.mesh.visible, false);
});

test('the ring pulses, unless you asked for less motion', () => {
  const halo = new Halo(new THREE.Scene());
  const sizeAt = (time, calm) => {
    halo.draw({ x: 0, y: 0, z: 0 }, { radius: RADIUS, time, isShown: true, calm });
    return halo.mesh.scale.x;
  };
  assert.notEqual(sizeAt(0, false), sizeAt(0.3, false));
  assert.equal(sizeAt(0, true), sizeAt(0.3, true));
  assert.equal(halo.mesh.visible, true);
});

/** Hot stone on the arena's floor, and how many strips were laid. */
function stone() {
  level.enterWorld(arenaWorld());
  const hot = new HotStone({ scene: new THREE.Scene(), groundY: () => 0 });
  const laid = () => {
    const { array } = hot.mesh.geometry.attributes.hot;
    return Array.from({ length: array.length / 15 }, (_, i) => array[i * 15]).filter(t => t > 0).length;
  };
  hot.clear();
  const roll = (x, more = {}) => {
    const y = level.ground(x, 0).h + RADIUS + (more.above ?? 0);
    hot.lay({ x, y, z: 0, vx: 15, vz: 0 }, { radius: RADIUS, time: 1, isFast: true, ...more });
  };
  return { hot, laid, roll };
}

test('the floor glows only where a fast marble touches it', () => {
  const { hot, laid, roll } = stone();
  roll(0, { isFast: false });
  roll(0, { above: 1 });
  assert.equal(laid(), 0);
  roll(0);
  roll(0.1);
  assert.equal(laid(), 1, 'not again until it has rolled a little');
  roll(0.5);
  assert.equal(laid(), 2);
  hot.clear();
  assert.equal(laid(), 0);
});

test('a jump leaves a gap in the glow', () => {
  const { hot, roll } = stone();
  const tied = strip => hot.mesh.geometry.index.array.slice(strip * 24, strip * 24 + 24).some(Boolean);
  roll(0);
  roll(0.5);
  roll(1, { above: 1 });
  roll(1.5);
  roll(2);
  assert.deepEqual([0, 1, 2, 3].map(tied), [false, true, false, true]);
});

test('the hat grows with the marble, turns the way it goes and never rolls', () => {
  const scene = new THREE.Scene();
  const ball = new Ball(scene, RADIUS);
  const closet = /** @type {any} */ ({ opened: false, on() {}, get: () => null, has: () => false, load() {} });
  const outfit = new Outfit(scene, ball, closet);
  const { head } = outfit.groups;
  const marble = { x: 3, y: 1, z: 4, vx: 10, vy: 0, vz: 0, air: false };
  const look = { hat: null, gear: [], cls: 'archer', colour: '#fff' };
  for (let i = 0; i < 200; i++) outfit.draw(marble, look, { time: i / 60, size: 2, glow: 0 });
  near(head.rotation.y, Math.PI / 2);
  near(head.scale.x, 2);
  near(head.position.y, 1.8);
  assert.ok(head.position.x > 3, 'leaning into its speed');
});

test('a trail does not reach across a jump to another place, and cools with time', () => {
  const { hot, laid, roll } = stone();
  const tied = strip => hot.mesh.geometry.index.array.slice(strip * 24, strip * 24 + 24).some(Boolean);
  roll(-6);
  roll(6);
  assert.deepEqual([laid(), tied(1)], [2, false]);
  const picture = new THREE.Texture();
  hot.draw(4, picture);
  const { now, map } = hot.mesh.material.uniforms;
  assert.deepEqual([now.value, map.value === picture], [4, true]);
  hot.draw(5, null);
  assert.ok(map.value && map.value !== picture, 'plain grey without a picture');
});

test('the oldest strip is cut loose, so the ring never joins its own tail', () => {
  const { hot, roll } = stone();
  for (let i = 0; i < 140; i++) roll(i % 2 ? 0.4 : 0);
  const { array } = hot.mesh.geometry.index;
  const next = 140 % 128;
  assert.ok(!array.slice(next * 24, next * 24 + 24).some(Boolean));
  assert.ok(array.slice((next + 1) * 24, (next + 1) * 24 + 24).some(Boolean));
});

test('the beam turns to ember once you are fast enough to smash', () => {
  const beam = new Beam({ scene: new THREE.Scene(), groundY: () => 0 });
  const green = isFast => {
    const now = { push: { x: 0, y: 1 }, radius: RADIUS, size: 1, isFast, isShown: true };
    for (let i = 0; i < 60; i++) beam.draw({ x: 0, z: 0 }, now);
    return beam.mesh.material.color.g;
  };
  assert.ok(green(true) < green(false) / 2);
});

test('the hat lifts only in a fall', () => {
  const scene = new THREE.Scene();
  const closet = /** @type {any} */ ({ opened: false, on() {}, get: () => null, has: () => false, load() {} });
  const outfit = new Outfit(scene, new Ball(scene, RADIUS), closet);
  const look = { hat: null, gear: [], cls: 'archer', colour: '#fff' };
  const lift = air => {
    for (let i = 0; i < 60; i++)
      outfit.draw({ x: 0, y: 0, z: 0, vx: 0, vy: -12, vz: 0, air }, look, { time: i / 60, size: 1, glow: 0 });
    return outfit.groups.head.position.y;
  };
  near(lift(false), 0.4);
  assert.ok(lift(true) > 0.7);
});
