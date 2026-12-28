// How enemies are drawn, as far as it can be checked without a screen: poses, sizes, colours, helmets and health bars. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { widths } from '../../src/enemies/art/health-bars.js';
import { fitOf } from '../../src/enemies/art/helmets.js';
import { HordeArt, pictureOf, sizeOf, tintOf } from '../../src/enemies/art/horde.js';
import { SHOOTERS, SPECIALS } from '../../src/enemies/kinds/index.js';
import { hopOf, poseOf } from '../../src/enemies/kinds/poses.js';
import { HIT, ICE } from '../../src/enemies/tints.js';

const RED = new THREE.Color('#f00');
/** @returns {any} */
const foe = more => ({
  kind: 'grunt', x: 0, y: 0, z: 0, s: 1, sp: 1, hp: 1, mhp: 1, arm: 0, mode: 0, t: 5, spin: 2, flash: 0, face: 0, ph: 0, stun: 0, atk: 3, wind: 0, awake: true, el: null, c: RED, ...more,
}); // prettier-ignore
const now = { time: 3, dt: 1 / 60, frozen: false, marble: { x: 4, z: 0 }, facing: new THREE.Quaternion() };

function newArt(isLoaded) {
  const scene = new THREE.Scene();
  const [shadows, spat] = [[], []];
  const picture = new THREE.Texture();
  const assets = { texture: id => (isLoaded(id) ? picture : null), geometry: () => null, manifest: { assets: {} } };
  const drawSpit = sheet => spat.push(sheet);
  const art = new HordeArt({ scene, assets, shadow: (...a) => shadows.push(a), drawSpit });
  art.dress();
  return { art, scene, shadows, spat };
}
/** Everything drawn as built-in shapes: bodies, caps, then the two strips of the bars. */
const shapes = scene => scene.children.map(m => m.count);

/** Frames seen while it walks on for a while. */
function walk(e, more = {}) {
  const poses = [];
  for (let i = 0; i < 90; i++) {
    e.x += 3 / 60;
    poses.push(poseOf(e, { ...now, marble: { x: 900, z: 0 }, ...more }));
  }
  return poses;
}

test('walking shows every step, and standing shows none', () => {
  const poses = walk(foe());
  assert.deepEqual([...new Set(poses.map(p => p[0]))].sort(), [0, 1, 2]);
  assert.ok(poses.some(p => p[1] > 0.05) && poses.every(p => p[1] <= 0.1 && Math.abs(p[2]) <= 0.07));
  assert.ok(
    walk(foe({ big: true })).some(p => Math.abs(p[2]) > 0.07),
    'big ones rock more',
  );
  const e = foe();
  walk(e);
  for (let i = 0; i < 10; i++) poseOf(e, now);
  assert.deepEqual(poseOf(e, now), [0, 0, 0]);
});

test('asleep, stunned or frozen it does not step, even when shoved', () => {
  for (const kind of ['grunt', 'spit']) {
    for (const more of [{ awake: false }, { stun: 1 }])
      assert.ok(walk(foe({ kind, ...more })).every(p => p.join() === '0,0,0'));
    assert.ok(walk(foe({ kind }), { frozen: true }).every(p => p.join() === '0,0,0'));
  }
});

test('a toad hops, and fills its cheeks just before it spits at you', () => {
  assert.ok(walk(foe({ kind: 'spit' })).some(p => p[0] === 2 && p[1] > 0.4));
  const spits = (more, at = now) => poseOf(foe({ kind: 'spit', atk: 0.3, ...more }), at)[0] === 1;
  assert.equal(spits({}), true);
  assert.equal(spits({ atk: 0.5 }), false);
  assert.equal(spits({ awake: false }), false);
  assert.equal(spits({}, { ...now, frozen: true }), false);
  assert.equal(spits({}, { ...now, marble: { x: 15.1, z: 0 } }), false, 'too far away');
});

test('a turret aims, fires and rests', () => {
  const frame = more => poseOf(foe({ kind: 'turret', ...more }), now)[0];
  assert.deepEqual([frame({}), frame({ wind: 0.2 }), frame({ shot: 2.9 }), frame({ shot: 2 })], [0, 1, 2, 0]);
});

test('without pictures they hop, unless they stand still', () => {
  assert.ok(hopOf(foe(), now) > 0 && hopOf(foe(), now) <= 0.16);
  for (const more of [{ kind: 'turret' }, { mode: 1 }, { stun: 1 }, { awake: false }])
    assert.equal(hopOf(foe(more), now), 0);
  assert.equal(hopOf(foe(), { ...now, frozen: true }), 0);
});

test('every kind has a picture of its own', () => {
  const kinds = [{ kind: 'grunt' }, { kind: 'grunt', sk: true }, { kind: 'grunt', big: true }, { kind: 'grunt', big: true, sk: true }]; // prettier-ignore
  for (const kind of [...Object.keys(SPECIALS), ...Object.keys(SHOOTERS)]) kinds.push({ kind });
  const seen = kinds.map(e => pictureOf(e)).map(({ name, row }) => name + row);
  assert.equal(new Set(seen).size, kinds.length);
  assert.deepEqual(seen.slice(0, 4), ['horde0', 'horde1', 'horde2', 'horde3']);
  assert.ok(kinds.every(e => pictureOf(e).tall > 1));
});

test('new ones grow, thrown ones shrink away', () => {
  assert.equal(sizeOf(foe({ s: 2 })), 2);
  assert.equal(sizeOf(foe({ t: 0.15 })), 0.5);
  assert.equal(sizeOf(foe({ t: 0, mode: 1 })), 1, 'thrown at once: no growing');
  assert.ok(sizeOf(foe({ t: 1.2, mode: 1 })) < 0.31);
  assert.equal(sizeOf(foe({ t: 9, mode: 1 })), 0.001);
});

test('white when hit, blue when frozen, blinking before it explodes', () => {
  const tint = (more, at = now) => tintOf(foe(more), at);
  assert.deepEqual(tint({}), [RED, 0]);
  assert.deepEqual(tint({ el: 'quick' }), [RED, 0.8]);
  assert.deepEqual(tint({ flash: 0.1 }, { ...now, frozen: true }), [HIT, 2]);
  assert.deepEqual(tint({}, { ...now, frozen: true }), [ICE, 0.75]);
  assert.deepEqual(tint({ mode: 1 }, { ...now, frozen: true }), [RED, 0]);
  const blinks = Array.from({ length: 60 }, (_, i) => tint({ el: 'bomb' }, { ...now, time: i / 60 })[1] === 2);
  assert.ok(blinks.includes(true) && blinks.includes(false));
  assert.equal(tint({ el: 'bomb', mode: 1 }, { ...now, time: 0.1 })[1], 0.8);
});

test('the bar shows how much health is left, never quite nothing', () => {
  const { full, red, dark } = widths({ s: 1, hp: 1, mhp: 4 });
  assert.ok(Math.abs(red - full / 4) < 1e-9 && dark > full);
  assert.equal(widths({ s: 1, hp: 0, mhp: 4 }).red, full * 0.05);
  assert.equal(widths({ s: 4, hp: 1, mhp: 1 }).full, full * 2);
});

test('helmets fit the body they are on', () => {
  const fits = [{}, { sk: true }, { big: true }, { big: true, sk: true }, { kind: 'turret' }].map(m => fitOf(foe(m))); // prettier-ignore
  assert.equal(new Set(fits).size, 5);
});

test('with pictures: one each, a helmet for armour, a shadow, and a bar for the hurt', () => {
  const { art, scene, shadows, spat } = newArt(() => true);
  const kinds = [...Object.keys(SPECIALS), ...Object.keys(SHOOTERS), 'grunt'];
  const all = kinds.map(kind => foe({ kind }));
  all.push(foe({ arm: 1, hp: 1, mhp: 2 }), foe({ kind: 'boss' }), foe({ kind: 'mole', gone: true }));
  art.draw(all, now);
  const { horde, shooters, specials, extras, crows } = art.sheets;
  assert.deepEqual([horde.n, shooters.n, specials.n, extras.n, crows], [2, 2, 6, 1, undefined]);
  assert.deepEqual(shapes(scene).slice(0, 6), [0, 0, 0, 0, 1, 1]);
  assert.equal(shadows.length, 10);
  assert.deepEqual(spat, [extras]);
  art.draw([], now);
  assert.deepEqual([horde.n, extras.n, ...shapes(scene).slice(0, 6)], [0, 0, 0, 0, 0, 0, 0, 0]);
});

test('without pictures: shapes, and a steel cap', () => {
  const { art, scene, spat } = newArt(() => false);
  art.draw([foe(), foe({ kind: 'knight', arm: 1 }), foe({ kind: 'spit' }), foe({ kind: 'turret', arm: 2 })], now);
  assert.deepEqual(shapes(scene), [2, 1, 1, 2, 0, 0]);
  assert.deepEqual(spat, []);
});

test('a picture without the helmet sheet still wears a cap', () => {
  const { art, scene } = newArt(id => id === 'sprite.horde');
  art.draw([foe({ arm: 1 }), foe()], now);
  assert.deepEqual([art.sheets.horde.n, shapes(scene)[3]], [2, 1]);
});

test('straw dummies and scarecrows have their own sheets', () => {
  const { art, shadows } = newArt(() => true);
  art.draw([foe({ dummy: true }), foe({ dummy: true, look: 2 }), foe({ dummy: true, look: 0, mode: 2 })], now);
  assert.deepEqual([art.sheets.dummies.n, art.sheets.crows.n, art.sheets.horde.n], [1, 2, 0]);
  assert.equal(art.sheets.crows.cell.getX(0), 2);
  assert.equal(shadows.length, 2, 'none for one that lies flat');
});
