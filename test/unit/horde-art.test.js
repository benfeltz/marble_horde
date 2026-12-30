// How enemies are drawn, as far as it can be checked without a screen: poses, sizes, colours, helmets and health bars. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { widths } from '../../src/enemies/art/health-bars.js';
import { HordeArt, pictureOf, sizeOf, tintOf } from '../../src/enemies/art/horde.js';
import { SHOOTERS, SPECIALS } from '../../src/enemies/kinds/index.js';
import { hopOf, poseOf } from '../../src/enemies/kinds/poses.js';
import { HIT, ICE } from '../../src/enemies/tints.js';

const RED = new THREE.Color('#f00');
/** @returns {any} */
const foe = more => ({
  kind: 'grunt', x: 0, y: 0, z: 0, s: 1, sp: 1, hp: 1, mhp: 1, arm: 0, mode: 0, t: 5, spin: 2, flash: 0, face: 0, ph: 0, stun: 0, atk: 3, wind: 0, awake: true, el: null, c: RED, ...more,
}); // prettier-ignore
const now = {
  light: () => 1,
  time: 3,
  dt: 1 / 60,
  frozen: false,
  marble: { x: 4, z: 0 },
  facing: new THREE.Quaternion(),
};

function newArt(isLoaded, facts = {}) {
  const scene = new THREE.Scene();
  const [shadows, spat] = [[], []];
  const picture = new THREE.Texture();
  const assets = { texture: id => (isLoaded(id) ? picture : null), geometry: () => null, manifest: { assets: facts } };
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
  for (const kind of ['grunt', 'toad']) {
    for (const more of [{ awake: false }, { stun: 1 }])
      assert.ok(walk(foe({ kind, ...more })).every(p => p.join() === '0,0,0'));
    assert.ok(walk(foe({ kind }), { frozen: true }).every(p => p.join() === '0,0,0'));
  }
});

test('a toad hops, and fills its cheeks just before it spits at you', () => {
  assert.ok(walk(foe({ kind: 'toad' })).some(p => p[0] === 2 && p[1] > 0.4));
  const spits = (more, at = now) => poseOf(foe({ kind: 'toad', atk: 0.3, ...more }), at)[0] === 1;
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
  const kinds = [{ kind: 'grunt' }, { kind: 'grunt', body: 'bones' }, { kind: 'grunt', big: true }, { kind: 'grunt', big: true, body: 'bones' }]; // prettier-ignore
  for (const kind of [...Object.keys(SPECIALS), ...Object.keys(SHOOTERS)]) kinds.push({ kind });
  for (const body of ['slime', 'miner']) kinds.push({ kind: 'grunt', body }, { kind: 'grunt', big: true, body });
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

test('armour has a picture of its own, on the same row as without', () => {
  for (const e of [{}, { big: true }, { body: 'bones' }, { body: 'slime', big: true }]) {
    const [plain, armoured] = [0, 1].map(arm => pictureOf(foe({ ...e, arm })));
    assert.deepEqual(armoured, { ...plain, name: 'armoured' });
  }
  const others = [{ kind: 'turret' }, { body: 'miner' }, { body: 'miner', big: true }];
  const seen = others.flatMap(e => [0, 1].map(arm => pictureOf(foe({ ...e, arm })))).map(({ name, row }) => name + row);
  assert.deepEqual(seen, ['shooters1', 'armoured6', 'miners0', 'miners2', 'miners1', 'miners3']);
});

test('with pictures: one each, one more in armour, a shadow, and a bar for the hurt', () => {
  const { art, scene, shadows, spat } = newArt(() => true);
  const kinds = [...Object.keys(SPECIALS), ...Object.keys(SHOOTERS), 'grunt'];
  const all = kinds.map(kind => foe({ kind }));
  all.push(foe({ arm: 1, hp: 1, mhp: 2 }), foe({ kind: 'boss' }), foe({ kind: 'mole', gone: true }));
  art.draw(all, now);
  const { horde, armoured, shooters, specials, locals, extras, crows } = art.sheets;
  assert.deepEqual([horde.n, armoured.n, shooters.n, specials.n, locals.n, crows], [1, 1, 2, 6, 6, undefined]);
  assert.deepEqual(shapes(scene).slice(0, 6), [0, 0, 0, 0, 1, 1]);
  assert.equal(shadows.length, 16);
  assert.deepEqual(spat, [extras]);
  art.draw([], now);
  assert.deepEqual([horde.n, armoured.n, ...shapes(scene).slice(0, 6)], [0, 0, 0, 0, 0, 0, 0, 0]);
});

test('without pictures: shapes, and a steel cap', () => {
  const { art, scene, spat } = newArt(() => false);
  art.draw([foe(), foe({ kind: 'knight', arm: 1 }), foe({ kind: 'toad' }), foe({ kind: 'turret', arm: 2 })], now);
  assert.deepEqual(shapes(scene), [2, 1, 1, 2, 0, 0]);
  assert.deepEqual(spat, []);
});

test('until its armour has loaded one wears a cap', () => {
  const { art, scene } = newArt(id => id === 'sprite.horde');
  art.draw([foe({ arm: 1 }), foe()], now);
  assert.deepEqual([art.sheets.horde.n, shapes(scene)[3]], [2, 1]);
});

test('until the miners have loaded they are skeletons, never plain shapes', () => {
  const miners = [0, 1].map(arm => foe({ body: 'miner', arm }));
  const drawnBy = missing => {
    const { art, scene } = newArt(id => !missing.includes(id));
    art.draw(miners, now);
    const { horde, armoured, miners: own } = art.sheets;
    return [own?.n ?? 0, horde.n, armoured?.n ?? 0, shapes(scene)[0], shapes(scene)[3]];
  };
  assert.deepEqual(drawnBy([]), [2, 0, 0, 0, 0]);
  assert.deepEqual(drawnBy(['sprite.miners']), [0, 1, 1, 0, 0]);
  assert.deepEqual(drawnBy(['sprite.miners', 'sprite.armoured']), [0, 2, 0, 0, 1]);
});

test('every shooter that can have armour is painted in it', () => {
  for (const { stats } of Object.values(SHOOTERS)) assert.equal(stats.armored, stats.armourRow !== undefined);
});

test('straw dummies and scarecrows have their own sheets', () => {
  const { art, shadows } = newArt(() => true);
  art.draw([foe({ dummy: true }), foe({ dummy: true, look: 2 }), foe({ dummy: true, look: 0, mode: 2 })], now);
  assert.deepEqual([art.sheets.dummies.n, art.sheets.crows.n, art.sheets.horde.n], [1, 2, 0]);
  assert.equal(art.sheets.crows.cell.getX(0), 2);
  assert.equal(shadows.length, 2, 'none for one that lies flat');
});

test('each special shows what it is about to do', () => {
  const frame = more => poseOf(foe({ still: 1, wk: 0, tm: 0, ...more }), now)[0];
  assert.equal(frame({ kind: 'minotaur', wind: 0.3 }), 2, 'shakes');
  assert.deepEqual([frame({ kind: 'spider', st: 'crouch' }), frame({ kind: 'spider', st: 'leap' })], [1, 2]);
  assert.deepEqual([frame({ kind: 'mole', st: 'up', tm: 2 }), frame({ kind: 'mole', st: 'up', tm: 1 })], [1, 2]);
  assert.deepEqual([frame({ kind: 'caller', st: 'cast' }), frame({ kind: 'caller' })], [2, 0]);
  assert.ok(poseOf(foe({ kind: 'caller' }), now)[1] > 0, 'floats');
  for (const kind of ['knight', 'minotaur'])
    assert.notEqual(poseOf(foe({ kind, stun: 1 }), now)[2], 0, `${kind} reels`);
});

/** Where the first of a mesh is, and how big. */
function placed(mesh) {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(0, m);
  const at = new THREE.Vector3().setFromMatrixPosition(m);
  return { x: at.x, y: at.y, z: at.z, size: new THREE.Vector3().setFromMatrixScale(m).x };
}

test('a picture is as high as its enemy leaps, and as big as the manifest says', () => {
  const draw = (more, zoom) => {
    const { art } = newArt(() => true, { 'sprite.deep': { zoom } });
    art.draw([foe({ kind: 'spider', st: 'leap', ...more })], now);
    return placed(art.sheets.specials.mesh);
  };
  const flat = draw({ yo: 0 });
  assert.ok(Math.abs(draw({ yo: 3 }).y - flat.y - 3) < 1e-5);
  const { row } = SPECIALS.spider;
  const zoom = Object.values(SPECIALS).map(s => (s.row === row ? 2 : 1));
  assert.ok(Math.abs(draw({ yo: 0 }, zoom).size / flat.size - 2) < 1e-5);
});

test('health bars hang over the hurt, and never over the thrown or untouchable', () => {
  const bars = more => {
    const { art, scene } = newArt(() => true);
    art.draw([foe({ hp: 1, mhp: 2, ...more })], now);
    return scene.children.slice(4, 6);
  };
  const [dark, red] = bars({});
  assert.ok(placed(red).y > 2);
  assert.ok(placed(red).size < placed(dark).size);
  assert.ok(placed(dark).x < placed(red).x, 'the dark rim starts before the red');
  for (const more of [{ mode: 1 }, { gone: true }, { hp: 2 }])
    assert.deepEqual(
      bars(more).map(m => m.count),
      [0, 0],
    );
});

test('in the dark an enemy is dim, in armour or not, but a flash is as bright as ever', () => {
  const lightOf = more => {
    const { art } = newArt(() => true);
    art.draw([foe(more)], { ...now, light: () => 0.4 });
    return +art.sheets[more.arm ? 'armoured' : 'horde'].mesh.instanceColor.array[0].toFixed(2);
  };
  assert.deepEqual([lightOf({}), lightOf({ arm: 1 }), lightOf({ flash: 1 })], [0.4, 0.4, 1]);
});
