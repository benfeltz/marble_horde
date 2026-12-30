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
  const assets = { texture: () => (loaded ? new THREE.Texture() : null), manifest: { assets: {} } };
  const art = new BossArt({ scene, assets, shadow: (...a) => shadows.push(a) });
  return { scene, art, shadows };
}
const everyTrait = Object.entries(TRAITS).flatMap(([list, kinds]) => Object.keys(kinds).map(kind => ({ [list]: kind }))); // prettier-ignore

test('every trait can be drawn, painted or in 3D, in every state', () => {
  for (const loaded of [true, false])
    for (const traits of everyTrait)
      for (const st of ['rest', 'aim', 'run', 'leap', 'dizzy', 'wind', 'cast']) {
        const { art, scene } = newArt(loaded);
        const e = { ...boss(traits), st, T: 1 };
        art.draw([e], now);
        assert.ok(loaded ? art.sheet.n + art.armour.n === 1 : scene.children.some(o => o.type === 'Group'), JSON.stringify([traits, st])); // prettier-ignore
      }
});

test('a skeleton without its skull has it lying elsewhere, and a wave is only a wave', () => {
  const draw = (move, more) => {
    const { art } = newArt(true);
    art.draw([{ ...boss({ move }), ...more }], now);
    const cells = Array.from({ length: art.parts.n }, (_, i) => art.parts.cell.getX(i));
    return [art.sheet.n, cells.includes(1), art.parts.n];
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
  assert.equal(art.sheet.n, 5);
  const depth = i => (art.sheet.mesh.getMatrixAt(i, place), place.elements[14]);
  for (let i = 0; i < 4; i++) {
    assert.ok(depth(i) < depth(4), 'behind the body');
    assert.equal(art.sheet.cell.getX(i), art.sheet.cell.getX(4));
  }
  art.draw([boss({})], now);
  assert.equal(art.sheet.n, 1);
});

test('armour is part of the picture: its own sheet, a row for each boss, and the same edge', () => {
  const { art } = newArt(true);
  const rows = weak =>
    Object.keys(TRAITS.move).map(move => {
      art.draw([boss({ move, weak })], { ...now, isOpen: () => true });
      const sheet = art.armour.n ? art.armour : art.sheet;
      assert.deepEqual([sheet.n, art.sheet.n + art.armour.n, art.parts.n], [5, 5, 0]);
      return [sheet === art.armour, sheet.rows - 1 - sheet.cell.getY(4)];
    });
  assert.deepEqual(rows('dizzy'), [0, 1, 2, 3, 4, 5].map(row => [false, row])); // prettier-ignore
  const worn = weak => rows(weak).map(([isWorn, row]) => (isWorn ? row : null));
  // charge, hop, roll, blink, throw, flow; the boulder and the ghost are never open from behind only
  assert.deepEqual(worn('back'), [0, 1, null, null, 2, 3]);
  assert.deepEqual(worn('thick'), [4, 5, 6, 7, 8, 9]);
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
  assert.deepEqual([art.sheet.n, art.parts.n, shadows.length], [0, 0, 0]);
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
