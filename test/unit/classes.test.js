// Class abilities: charges, the shield, aiming, and what each one does. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as attacks from '../../src/enemies/attacks/attacks.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import * as roster from '../../src/enemies/roster.js';
import * as ability from '../../src/classes/ability.js';
import { aim, stepClass, useAbility } from '../../src/classes/cast.js';
import * as shots from '../../src/classes/shots.js';
import { CLS } from '../../src/classes/table.js';
import { resetSkills } from '../../src/skills/step.js';
import * as fires from '../../src/skills/fires.js';
import { raise } from '../../src/skills/levels.js';
import { arenaWorld } from '../../src/world/arena.js';
import * as level from '../../src/world/level.js';

const DT = 1 / 60;
let game;
let effects;
let bursts;

/** @returns {any} */
const add = (x, z, more = {}) =>
  Object.assign(
    addEnemy({ x, z, rm: -1, plain: true }, { depth: 1, floorOrWave: 1 }),
    { t: 1, s: 1, hp: 50, y: 0 },
    more,
  );
const learn = (k, times = 1) => {
  for (let i = 0; i < times; i++) raise(k);
};
const step = (seconds, cls = 'archer') => {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepClass(DT, cls, game);
};
const near = (a, b, within = 1e-6) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);

beforeEach(() => {
  level.enterWorld({ ...arenaWorld(false), PITS: [], PILLARS: [] });
  roster.clear();
  attacks.resetAttacks();
  resetSkills();
  ability.resetAbility();
  shots.resetShots();
  effects = [];
  bursts = [];
  const nothing = () => {};
  game = {
    marble: { x: 0, y: 0.6, z: 0, vx: 0, vz: 0, fall: 0 },
    tilt: { x: 0, z: 0 },
    push: () => game.tilt,
    burst: (at, how) => bursts.push({ ...at, ...how }),
    power: () => 1,
    floorOrWave: () => 1, home: () => null,
    time: () => 10,
    groundY: () => 0,
    effect: name => effects.push(name),
    clang: nothing, breakUp: nothing, reward: nothing, score: nothing, roomEmpty: nothing,
  }; // prettier-ignore
});

/* ---------- Charges ---------- */

test('an ability needs a charge, which comes back after its cooldown', () => {
  assert.equal(useAbility('archer', false, game), true);
  assert.equal(useAbility('archer', false, game), false);
  near(ability.readiness('archer'), 0);
  step(CLS.archer.cd / 2);
  near(ability.readiness('archer'), 0.5, 0.01);
  assert.equal(ability.charges(), 0);
  step(CLS.archer.cd / 2 + DT);
  assert.deepEqual([ability.charges(), ability.isFull(), ability.readiness('archer')], [1, true, 1]);
  assert.equal(effects.filter(x => x === 'recharged').length, 1);
});

test('Mastery brings it back 12% sooner a level', () => {
  learn('power', 2);
  useAbility('mage', false, game);
  near(ability.forTests.cooldown, 4 * 0.76);
});

test('Double tap holds two, spent and won back one at a time', () => {
  learn('twin');
  ability.addCharge();
  const { cd } = CLS.archer;
  const use = () => [useAbility('archer', false, game), ability.charges()];
  assert.deepEqual(use(), [true, 1]);
  step(1);
  const { cooldown } = ability.forTests;
  assert.deepEqual(use(), [true, 0]);
  assert.equal(ability.forTests.cooldown, cooldown, 'the second does not start the wait again');
  assert.deepEqual(use(), [false, 0]);
  step(cd - 1 + 2 * DT);
  assert.equal(ability.charges(), 1);
  step(cd - 0.2);
  assert.equal(ability.charges(), 1, 'the next takes a full wait');
  step(0.3);
  assert.equal(ability.charges(), 2);
});

test('picking a skill gives no charge, and losing Double tap takes the spare one', () => {
  learn('twin');
  ability.addCharge();
  ability.matchSkill();
  assert.equal(ability.charges(), 2);
  resetSkills();
  ability.matchSkill();
  assert.equal(ability.charges(), 1);
  useAbility('archer', false, game);
  ability.matchSkill();
  assert.equal(ability.charges(), 0);
});

test('how long each class waits, in seconds', () => {
  const waits = Object.fromEntries(Object.entries(CLS).map(([k, c]) => [k, c.cd]));
  assert.deepEqual(waits, { archer: 2.4, mage: 4, bruiser: 5, guardian: 9 });
});

test('gems only hurry a charge you are waiting for', () => {
  ability.hurry(1);
  assert.equal(ability.forTests.cooldown, 0);
  useAbility('archer', false, game);
  ability.hurry(1);
  near(ability.forTests.cooldown, CLS.archer.cd - 1);
});

test('a new run starts with one charge and no shield', () => {
  useAbility('guardian', true, game);
  ability.resetAbility();
  assert.deepEqual([ability.charges(), ability.shieldLeft(), ability.stepEcho(9)], [1, 0, false]);
});

/* ---------- Aiming ---------- */

test('it goes where you tilt, else where you roll, else up the screen', () => {
  const way = () => {
    const { x, z } = aim(game);
    return [x, z].map(v => Math.round(v * 100) / 100);
  };
  assert.deepEqual(way(), [-0.71, -0.71]);
  Object.assign(game.marble, { vx: 3 });
  assert.deepEqual(way(), [1, 0]);
  game.tilt = { x: 0, z: 0.1 };
  assert.deepEqual(way(), [1, 0], 'too little to count');
  game.tilt = { x: 0, z: 0.5 };
  assert.deepEqual(way(), [0, 1]);
});

test('it leans toward an enemy roughly that way: near, straight ahead, and one you can hit', () => {
  game.tilt = { x: 1, z: 0 };
  const behind = add(-2, 0);
  add(1, 3);
  add(18, 0);
  add(3, 0, { gone: true });
  add(3, 0, { mode: 1 });
  assert.equal(aim(game).e, null);
  const far = add(9, 0);
  assert.equal(aim(game).e, far);
  const close = add(5, 2);
  assert.equal(aim(game).e, close);
  near(aim(game).z, 2 / Math.hypot(5, 2));
  const straight = add(5, 0);
  assert.equal(aim(game).e, straight);
  assert.notEqual(aim(game).e, behind);
});

/* ---------- What they do ---------- */

test('the archer shoots one arrow more per level, spread out', () => {
  game.tilt = { x: 1, z: 0 };
  learn('power', 2);
  useAbility('archer', false, game);
  const angles = shots.views().map(s => Math.atan2(/** @type {any} */ (s).vz, /** @type {any} */ (s).vx));
  assert.equal(angles.length, 3);
  near(angles[0], -0.2);
  near(angles[1], 0);
  near(angles[2], 0.2);
});

test('an arrow goes through small ones, hits each once, and stops at a big one until Mastery 2', () => {
  const fly = () => {
    roster.clear();
    const [small, big, behind] = [add(3, 0), add(6, 0, { big: true, s: 1.7 }), add(12, 0)];
    shots.shootArrow(game.marble, 0);
    step(0.7);
    assert.equal(shots.views().length, 0);
    return [small, big, behind].map(e => Math.round((50 - e.hp) * 1000) / 1000);
  };
  assert.deepEqual(fly(), [1.6, 1.6, 0]);
  learn('power', 2);
  assert.deepEqual(fly(), [2.6, 2.6, 2.6]);
});

test('an arrow lands no further than its half second', () => {
  const [reached, not] = [add(18, 0), add(21.5, 0)];
  shots.shootArrow(game.marble, 0);
  step(1);
  assert.deepEqual([reached.hp < 50, not.hp], [true, 50]);
});

test('a fireball follows its target, bursts there and leaves flames', () => {
  game.tilt = { x: 1, z: 0 };
  const e = add(6, 0);
  learn('power');
  useAbility('mage', false, game);
  step(0.25);
  assert.ok(shots.views()[0].y > 2, 'high in the air');
  e.z = 3;
  step(0.3);
  assert.equal(bursts.length, 1);
  const { x, z, radius, kill, damage } = bursts[0];
  assert.deepEqual([x, z], [6, 3]);
  near(radius, 3.6);
  assert.deepEqual([kill === radius, damage], [true, 4.2]);
  assert.deepEqual([fires.views().length, shots.views().length], [6, 0]);
});

test('without a target the fireball goes eight metres, and one that dies does not drag it along', () => {
  game.tilt = { x: 0, z: 1 };
  useAbility('mage', false, game);
  step(0.6, 'mage');
  near(bursts[0].z, 8);
  ability.addCharge();
  const e = add(0, 5);
  useAbility('mage', false, game);
  step(0.1, 'mage');
  Object.assign(e, { mode: 1, z: 15 });
  step(0.5, 'mage');
  near(bursts[1].z, 5);
});

test('the bruiser throws everyone and clears shots, further with Mastery', () => {
  const lob = x => attacks.lob({ x, y: 1, z: 0 }, { x, z: 0 }, { r: 1, time: 9 });
  lob(7.5);
  const left = () => attacks.views().filter(a => !a.dead).length;
  useAbility('bruiser', false, game);
  assert.equal(left(), 1);
  assert.deepEqual([bursts[0].radius, bursts[0].kill, bursts[0].damage], [6.5, 3.4, 2.2]);
  learn('power');
  ability.addCharge();
  useAbility('bruiser', false, game);
  assert.equal(left(), 0);
  near(bursts[1].radius, 7.3);
});

test("the guardian's shield wears off, and a second one adds to it", () => {
  useAbility('guardian', false, game);
  near(ability.shieldLeft(), 2.6);
  step(1, 'guardian');
  near(ability.shieldLeft(), 1.6);
  ability.addCharge();
  learn('power');
  useAbility('guardian', false, game);
  near(ability.shieldLeft(), 4.8);
  step(5, 'guardian');
  assert.deepEqual([ability.isShielded(), ability.shieldLeft()], [false, 0]);
});

test('the echo fires once more after half a second, free, but not while you fall', () => {
  useAbility('bruiser', true, game);
  step(0.4, 'bruiser');
  assert.equal(bursts.length, 1);
  step(0.2, 'bruiser');
  assert.deepEqual([bursts.length, ability.charges()], [2, 0]);
  step(2, 'bruiser');
  assert.equal(bursts.length, 2);
  ability.addCharge();
  useAbility('bruiser', true, game);
  game.marble.fall = 1;
  step(1, 'bruiser');
  assert.equal(bursts.length, 3);
  game.marble.fall = 0;
  step(1, 'bruiser');
  assert.equal(bursts.length, 3, 'lost, not put off');
});

/* ---------- Exact numbers, away from the middle ---------- */

test('aiming reaches 17 metres and about 45 degrees to each side, and prefers straight ahead', () => {
  Object.assign(game.marble, { x: 5, z: -4 });
  game.tilt = { x: 0.2, z: 0 };
  const found = (x, z) => {
    roster.clear();
    const e = add(5 + x, -4 + z);
    return aim(game).e === e;
  };
  assert.deepEqual([found(16.8, 0), found(17.2, 0), found(5, 4.9), found(5, 5.3)], [true, false, true, false]);
  roster.clear();
  add(5 + 4, -4 + 3.6);
  const ahead = add(5 + 7, -4);
  assert.equal(aim(game).e, ahead, 'further, but straight ahead');
});

test('fireball and knockback start from the marble', () => {
  Object.assign(game.marble, { x: 5, z: -4 });
  game.tilt = { x: 0, z: 1 };
  useAbility('mage', false, game);
  step(0.1, 'mage');
  const { x, y, z } = shots.views()[0];
  near(x, 5);
  near(z, -4 + 8 * 0.2);
  near(y, 0.6 + (0.4 - 0.6) * 0.2 + Math.sin(Math.PI * 0.2) * 3);
  step(0.37, 'mage');
  assert.equal(bursts.length, 0, 'half a second in the air');
  step(0.1, 'mage');
  near(bursts[0].x, 5);
  near(bursts[0].y, 0.4);
  near(bursts[0].z, 4);
  for (const f of fires.views()) near(Math.hypot(f.x - 5, f.z - 4), 1.8);
  near(fires.views()[0].life, 1.8);
  ability.addCharge();
  learn('power', 2);
  attacks.lob({ x: 12, y: 1, z: -4 }, { x: 12, z: -4 }, { r: 1, time: 9 });
  useAbility('bruiser', false, game);
  assert.deepEqual([bursts[1].x, bursts[1].z, attacks.views().filter(a => !a.dead).length], [5, -4, 0]);
  near(bursts[1].kill, 4.6);
  near(bursts[1].damage, 3.8);
});

test('Mastery 1 is not enough to pierce a big one, but killing it is', () => {
  learn('power');
  const behind = () => {
    shots.resetShots();
    const e = add(12, 0);
    shots.shootArrow(game.marble, 0);
    step(0.7);
    return e.hp < 50;
  };
  const big = add(6, 0, { big: true, s: 1.7 });
  assert.equal(behind(), false);
  big.hp = 0.5;
  assert.equal(behind(), true);
  assert.equal(big.mode, 1);
});

test('an arrow hits as wide as the enemy, throws it on, and follows the floor', () => {
  const gens = [];
  game.reward = (e, gen) => gens.push(gen);
  const [small, large] = [add(5, 1.1), add(9, 1.1, { s: 1.7 })];
  const dead = add(7, 0, { hp: 1 });
  const thrown = add(3, 0, { mode: 1, big: true });
  game.groundY = () => 2;
  shots.shootArrow(game.marble, 0);
  step(0.3);
  near(shots.views()[0].y, 2.6, 0.05);
  assert.deepEqual([small.hp, large.hp < 50, thrown.hp], [50, true, 50]);
  assert.deepEqual([dead.mode, gens], [1, [1]]);
  near(dead.vx, 36 * 0.35, 3);
  const { hp } = large;
  shots.shootArrow(game.marble, 0);
  step(0.3);
  assert.ok(large.hp < hp, 'the next arrow hits it again');
});

test('each ability is heard', () => {
  for (const cls in CLS) {
    ability.resetAbility();
    useAbility(cls, false, game);
  }
  step(0.6);
  assert.deepEqual(effects, ['arrow', 'fireball', 'knockback', 'shieldUp', 'boom']);
});
