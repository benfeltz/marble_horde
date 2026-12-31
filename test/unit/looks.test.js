// What the pictures show, as far as it can be checked without a screen. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { BossArt } from '../../src/enemies/boss/art.js';
import { TRAITS } from '../../src/enemies/boss/traits.js';
import { hop } from '../../src/sprites.js';

const now = { light: () => 1, time: 3, frozen: false, facing: new THREE.Quaternion(), isOpen: () => false };
const room = { id: 0, cx: 0, cz: 0, hx: 15, hz: 15, y: 0, kind: '', depth: 0, rot: 0 };

/** @returns {any} */
const boss = traits => ({
  kind: 'boss', b: { move: 'charge', attack: 'rings', weak: 'dizzy', twist: 'split', ...traits }, m: room,
  x: 0, y: 0, z: 0, s: 3.3, hp: 20, mhp: 20, mode: 0, t: 5, flash: 0, face: 0, ph: 1, st: 'rest', tm: 1, yo: 0, shieldHp: 3, ux: 1, uz: 0, stun: 0,
}); // prettier-ignore

function newArt(loaded) {
  const scene = new THREE.Scene();
  const shadows = [];
  const picture = new THREE.Texture();
  const listed = new Proxy({}, { get: () => (loaded ? {} : undefined) });
  const assets = { texture: () => (loaded ? picture : null), manifest: { assets: listed }, load: async () => {}, has: () => loaded, release() {} }; // prettier-ignore
  const art = new BossArt({ scene, assets, shadow: (...a) => shadows.push(a) });
  return { scene, art, shadows };
}
/** How many cut-outs of bosses it drew. */
const drawn = art => art.pictures.sheets().reduce((n, sheet) => n + sheet.n, 0);
const everyTrait = Object.entries(TRAITS).flatMap(([list, kinds]) => Object.keys(kinds).map(kind => ({ [list]: kind }))); // prettier-ignore

test('every trait can be drawn, painted or in 3D, in every state', () => {
  for (const loaded of [true, false])
    for (const traits of everyTrait)
      for (const st of ['rest', 'aim', 'run', 'leap', 'dizzy', 'wind', 'cast']) {
        const { art, scene } = newArt(loaded);
        const e = { ...boss(traits), st, T: 1 };
        art.draw([e], now);
        assert.ok(loaded ? drawn(art) === 1 : scene.children.some(o => o.type === 'Group'), JSON.stringify([traits, st])); // prettier-ignore
      }
});

test('a skeleton without its skull has it lying elsewhere, and a wave is only a wave', () => {
  const draw = (move, more) => {
    const { art } = newArt(true);
    art.draw([{ ...boss({ move }), ...more }], now);
    const cells = Array.from({ length: art.parts.n }, (_, i) => art.parts.cell.getX(i));
    return [drawn(art), cells.includes(1), art.parts.n];
  };
  const skull = { x: 5, z: 5, ux: 1, uz: 0, bounces: 0, isBack: false, isStruck: false };
  assert.deepEqual(draw('throw', { st: 'rest' }).slice(0, 2), [1, false]);
  assert.deepEqual(draw('throw', { st: 'thrown', skull }).slice(0, 2), [1, true]);
  for (const st of ['flow', 'rise']) assert.deepEqual(draw('flow', { st }), [1, false, 0], st);
});

test('its edge is its own picture, a little behind it, and only when a hit would hurt', () => {
  const { art } = newArt(true);
  const place = new THREE.Matrix4();
  art.draw([boss({})], { ...now, isOpen: () => true });
  const [sheet] = art.pictures.sheets();
  assert.equal(sheet.n, 5);
  const depth = i => (sheet.mesh.getMatrixAt(i, place), place.elements[14]);
  for (let i = 0; i < 4; i++) {
    assert.ok(depth(i) < depth(4), 'behind the body');
    assert.equal(sheet.cell.getX(i), sheet.cell.getX(4));
  }
  art.draw([boss({})], now);
  assert.equal(sheet.n, 1);
});

test('armour is part of the picture: a sheet of its own, with the same edge', () => {
  const { art } = newArt(true);
  for (const weak of ['dizzy', 'back']) art.draw([boss({ weak })], { ...now, isOpen: () => true });
  const [plain, armoured] = art.pictures.sheets();
  assert.deepEqual([plain.n, armoured.n, art.parts.n], [0, 5, 0]);
});

test('its bubble shows while its shield holds, and stars only when dizzy', () => {
  const { art, scene } = newArt(true);
  const bubbles = () => scene.children.filter(o => o.geometry?.type === 'SphereGeometry' && o.visible).length;
  const e = boss({ weak: 'shield' });
  art.draw([e], now);
  const worn = art.parts.n;
  assert.equal(bubbles(), 1);
  Object.assign(e, { shieldHp: 0, st: 'dizzy' });
  art.draw([e], now);
  assert.deepEqual([bubbles(), art.parts.n - worn], [0, 4]);
});

test('a boss that has blinked away leaves no picture and no shadow', () => {
  const { art, shadows } = newArt(true);
  art.draw([{ ...boss({ move: 'blink' }), st: 'gone' }], now);
  assert.deepEqual([drawn(art), art.parts.n, shadows.length], [0, 0, 0]);
});

test('in 3D it vanishes too when it blinks away, and shows again when it lands', () => {
  const { art, scene } = newArt(false);
  const e = { ...boss({ move: 'blink' }), st: 'gone' };
  art.draw([e], now);
  const body = scene.children.find(o => o.type === 'Group');
  assert.equal(body.visible, false);
  e.st = 'dizzy';
  art.draw([e], now);
  assert.equal(body.visible, true);
});

test('3D bodies are cleared away with their boss, and when the pictures arrive', () => {
  const { art, scene } = newArt(false);
  const groups = () => scene.children.filter(o => o.type === 'Group').length;
  art.draw([boss({}), boss({ move: 'hop' })], now);
  assert.equal(groups(), 2);
  art.draw([], now);
  assert.equal(groups(), 0);
});

test('a hop gathers, flies and lands', () => {
  assert.deepEqual([hop(0), hop(3.9)], [[1, 0], [0, 0]]); // prettier-ignore
  const [frame, up] = hop(2.08);
  assert.ok(frame === 2 && up > 0.5);
  assert.deepEqual(hop(-4), hop(0));
});
