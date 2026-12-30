// The special enemies: what each asks of you. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import * as attacks from '../../src/enemies/attacks/attacks.js';
import { poseOf } from '../../src/enemies/kinds/poses.js';
import * as graves from '../../src/enemies/kinds/graves.js';
import { SHOOTERS, SPECIALS, pickSpecials, think } from '../../src/enemies/kinds/index.js';
import { block } from '../../src/enemies/kinds/knight.js';
import { quit } from '../../src/enemies/kinds/shared.js';
import * as slime from '../../src/enemies/kinds/slime.js';
import { TINT } from '../../src/enemies/tints.js';
import { arenaWorld } from '../../src/world/arena.js';
import * as level from '../../src/world/level.js';

const DT = 1 / 60;
let game;
let enemies;

beforeEach(() => {
  level.enterWorld({ ...arenaWorld(false), PILLARS: [], PITS: [] });
  attacks.resetAttacks();
  graves.resetGraves();
  slime.resetSlime();
  enemies = [];
  game = {
    marble: { x: 0, z: 0, vx: 0, vz: 0, fall: 0 },
    clock: 0, slowed: false, pounds: [], trampled: [], effects: [],
    time: () => game.clock,
    isSlowed: () => game.slowed,
    depth: () => 8,
    enemies: () => enemies,
    pound: (e, r) => game.pounds.push([e.x, e.z, r]),
    trample: (e, o) => game.trampled.push(o),
    effect: name => game.effects.push(name),
  }; // prettier-ignore
});

/** One in the arena, ready to act, `x` metres from the marble. */
function enemy(kind, x, more = {}) {
  const s = SPECIALS[kind]?.s ?? 1;
  const e = { kind, x, y: 0, z: 0, rm: -1, s, hp: 1, mhp: 1, mode: 0, kx: 0, kz: 0, face: 0, ph: 1, awake: true, stun: 0, st: null, tm: 0, yo: 0, wind: 0, guard: 3, ...more }; // prettier-ignore
  enemies.push(e);
  return e;
}

/** Think and walk, until `done` or for `seconds`. Returns the last speed. */
function live(e, seconds, done = () => false) {
  let speed = 0;
  for (let i = 0; i < seconds * 60 && !done(); i++) {
    game.clock += DT;
    const [dx, dz] = [game.marble.x - e.x, game.marble.z - e.z];
    const d = Math.hypot(dx, dz) || 1;
    const dir = [dx / d, dz / d];
    speed = think(e, { dx, dz, d, dir, speed: 3 }, DT, game);
    e.x += dir[0] * speed * DT;
    e.z += dir[1] * speed * DT;
    attacks.stepAttacks(DT, null); // only marks here, and they ask nothing
  }
  return speed;
}
const marks = () => attacks.views().filter(a => !a.dead);

test('a room gets the newest kind on its first floor, and never the same twice', () => {
  for (const [kind, { from }] of Object.entries(SPECIALS))
    if (from < Infinity) assert.ok(pickSpecials(from).includes(kind), kind);
  assert.deepEqual(pickSpecials(3), []);
  for (let floor = 4; floor < 20; floor++) {
    const pack = pickSpecials(floor);
    assert.equal(new Set(pack).size, pack.length);
    assert.ok(pack.every(k => SPECIALS[k].from <= floor));
  }
  assert.throws(() => { SPECIALS.minotaur.s = 9; }, TypeError); // prettier-ignore
});

test('a knight blocks from the front, not from behind, and its guard breaks at the third', () => {
  const e = enemy('knight', 5); // faces +z
  const front = { dmg: 1, vx: 0, vz: -10, gen: 0 };
  assert.equal(block(e, { ...front, vz: 10 }, 0), '');
  assert.equal(block(e, { ...front, dmg: 3 }, 0), '', 'a very hard hit');
  assert.equal(block(e, { ...front, gen: 9 }, 0), '', 'fire and blasts');
  assert.deepEqual([1, 2, 3].map(() => block(e, front, 0)), ['blocked', 'blocked', 'broken']); // prettier-ignore
  assert.ok(e.stun > 0 && e.kz < 0);
  assert.equal(block(e, front, 0), '', 'stunned');
});

test('a knight turns slowly, so you can get round it', () => {
  const e = enemy('knight', 5, { face: Math.PI / 2 }); // you are behind it
  live(e, 0.5);
  assert.ok(Math.abs(e.face - Math.PI / 2) < 0.9);
});

test('a minotaur warns, charges straight on and tires', () => {
  const e = enemy('minotaur', 10);
  live(e, DT);
  assert.ok(e.wind > 0 && e.len > 9 && game.effects[0] === 'charge');
  const small = enemy('grunt', 4);
  const brute = enemy('grunt', 2, { big: true });
  assert.equal(live(e, 2, () => e.st === 'run'), 0, 'it stands still while it warns'); // prettier-ignore
  game.marble.z = 9; // stepping aside is enough
  assert.equal(live(e, 0.6), 17);
  assert.ok(Math.abs(e.z) < 0.01 && game.trampled.includes(small) && !game.trampled.includes(brute));
  live(e, 1, () => e.st !== 'run');
  assert.ok(e.stun > 0);
});

test('a spider lands where it marked, out of reach on the way, and is open afterwards', () => {
  const e = enemy('spider', 8);
  live(e, DT);
  const [mark] = marks();
  live(e, 1, () => e.st === 'leap');
  assert.equal(e.gone, true);
  game.marble.x = -9;
  live(e, 1, () => e.stun > 0);
  assert.deepEqual([e.gone, e.yo, game.pounds], [false, 0, [[mark.x, mark.z, mark.r]]]);
});

test('hitting an enemy takes its mark back', () => {
  const e = enemy('spider', 8);
  live(e, DT);
  assert.equal(marks().length, 1);
  quit(e);
  assert.deepEqual([marks().length, e.st, e.mk], [0, null, null]);
  assert.ok(e.tm >= 1.4 && e.tm <= 2.6);
});

test('a mole comes up at its mark and goes back down', () => {
  const e = enemy('mole', 6);
  live(e, DT);
  assert.deepEqual([e.gone, e.st, marks().length], [true, 'rise', 1]);
  live(e, 2, () => e.st === 'up');
  assert.deepEqual([e.gone, e.x, game.pounds.length], [false, 0, 1]);
  live(e, 3, () => e.gone);
  assert.equal(e.gone, true);
});

test('nothing lands off the floor when you race along the edge', () => {
  const edge = level.size() / 2 - 2;
  let x = 0;
  while (level.isFloor(x + 1, 0) && x < edge) x++;
  Object.assign(game.marble, { x: x - 1, vx: 30 });
  const e = enemy('spider', x - 8);
  live(e, DT);
  assert.equal(level.isFloor(e.x1, e.z1), true);
});

test('a snake leaves slime that sticks after a moment and dries up', () => {
  const e = enemy('snake', 7);
  live(e, 1);
  const [first] = slime.views();
  assert.ok(slime.views().length >= 5);
  assert.equal(slime.stepSlime(DT, first.x, first.z), false, 'still fresh');
  assert.equal(slime.stepSlime(0.3, first.x, first.z), true);
  assert.equal(slime.stepSlime(DT, first.x + 20, first.z), false);
  slime.stepSlime(5, 0, 0);
  assert.equal(slime.views().length, 0);
});

test('a caller raises three at a time from fresh graves in its own room', () => {
  const e = enemy('caller', 10);
  for (let i = 0; i < 4; i++) graves.bury(enemy('grunt', 8 + i));
  graves.bury(enemy('grunt', 9, { rm: 5 }));
  live(e, DT);
  assert.deepEqual([e.st, graves.views().length, graves.forTests.graves.length], ['cast', 3, 2]);
  assert.deepEqual(graves.stepRises(1.2), []);
  const up = graves.stepRises(0.2);
  assert.ok(up.length === 3 && up.every(r => r.by === e));
  assert.deepEqual(graves.stepRises(9), [], 'only once');
});

test('hitting the caller breaks the spell, and old graves are no use', () => {
  const e = enemy('caller', 10);
  graves.bury(enemy('grunt', 8));
  live(e, DT);
  quit(e);
  assert.deepEqual(graves.stepRises(2), []);
  graves.bury(enemy('grunt', 8));
  graves.ageGraves(12.1);
  e.tm = 0;
  live(e, DT);
  assert.equal(e.st, null);
});

test('graves and slime are still there when you come back from the arena', () => {
  graves.bury(enemy('grunt', 8));
  slime.layPuddle(1, 1);
  const kept = [graves.keepGraves(), slime.keepSlime()];
  graves.resetGraves();
  slime.resetSlime();
  assert.equal(slime.views().length, 0);
  graves.restoreGraves(kept[0]);
  slime.restoreSlime(kept[1]);
  assert.deepEqual([graves.forTests.graves.length, slime.views().length], [1, 1]);
});

test('slowed, they think at half speed', () => {
  const e = enemy('minotaur', 10, { tm: 1 });
  game.slowed = true;
  live(e, 1);
  assert.ok(Math.abs(e.tm - 0.5) < 0.01);
});

test('every kind can be drawn: a colour, and for a special one a pose and a picture row of its own', () => {
  for (const kind of [...Object.keys(SPECIALS), ...Object.keys(SHOOTERS)])
    assert.ok(TINT[kind], `${kind} has no colour`);
  const manifest = JSON.parse(readFileSync(new URL('../../assets/manifest.json', import.meta.url), 'utf8'));
  for (const [name, id] of [
    [undefined, 'sprite.deep'],
    ['locals', 'sprite.locals'],
  ]) {
    // prettier-ignore
    const rows = Object.values(SPECIALS).filter(s => s.sheet === name).map(s => s.row); // prettier-ignore
    assert.deepEqual(rows.toSorted(), [...manifest.assets[id].zoom.keys()], id);
  }
  for (const kind of [...Object.keys(SPECIALS), ...Object.keys(SHOOTERS)]) {
    const e = { kind, atk: 1, x: 0, z: 0, s: 1, ph: 0, wind: 0, stun: 0, tm: 0, st: null, awake: true, mode: 0 };
    const pose = poseOf(e, { dt: DT, time: 0, frozen: false, marble: { x: 0, z: 0 } });
    assert.ok(pose.length === 3 && pose.every(Number.isFinite), `${kind} has no pose: ${pose}`);
  }
});
