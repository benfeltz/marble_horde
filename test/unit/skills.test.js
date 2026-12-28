// Skills: which are offered, and what flames, small marbles and the rest do. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { blast } from '../../src/enemies/damage.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import * as roster from '../../src/enemies/roster.js';
import { resetSkills, stepSkills } from '../../src/skills/effects.js';
import * as fires from '../../src/skills/fires.js';
import * as levels from '../../src/skills/levels.js';
import * as minis from '../../src/skills/minis.js';
import { BR, UP } from '../../src/skills/table.js';
import { arenaWorld } from '../../src/world/arena.js';
import * as level from '../../src/world/level.js';

const DT = 1 / 60;
let game;
let effects;
let now;

/** @returns {any} */
const add = (x, z, more = {}) =>
  Object.assign(addEnemy({ x, z, rm: -1, plain: true }, { depth: 1, stage: 1 }), { t: 1, s: 1, hp: 50, y: 0 }, more);
const learn = wish => {
  for (const [k, n] of Object.entries(wish)) for (let i = 0; i < n; i++) levels.raise(k);
};
/** Rolls the marble along with its speed. */
const roll = seconds => {
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    now += DT;
    game.marble.x += game.marble.vx * DT;
    game.marble.z += game.marble.vz * DT;
    stepSkills(DT, game);
  }
};

beforeEach(() => {
  level.enterWorld({ ...arenaWorld(false), PITS: [], PILLARS: [] });
  roster.clear();
  resetSkills();
  effects = [];
  now = 10;
  const nothing = () => {};
  game = {
    marble: { x: 0, y: 0.6, z: 0, vx: 0, vz: 0, fall: 0, air: false },
    you: { radius: 0.6, smashSpeed: 5.5, topSpeed: 16, heavy: 0, power: 0 },
    time: () => now,
    speed: () => Math.hypot(game.marble.vx, game.marble.vz),
    power: () => 1,
    stage: () => 1,
    groundY: () => 0,
    effect: name => effects.push(name),
    clang: nothing, breakUp: nothing, reward: nothing, score: nothing, roomEmpty: nothing,
  }; // prettier-ignore
});

/* ---------- What is offered ---------- */

const all = { own: Object.keys(UP) };

test('a branch starts with its core, then its side skills, then the big one', () => {
  assert.deepEqual(levels.offers(all), ['heavy', 'split', 'fire', 'magnet', 'power']);
  learn({ fire: 1 });
  assert.ok(levels.offers(all).includes('embers') && !levels.offers(all).includes('loop'));
  learn({ fire: 1 });
  assert.ok(levels.offers(all).includes('loop'));
  learn({ power: 1 });
  assert.ok(levels.offers(all).includes('twin'), "the class's big one only needs its core");
  learn({ fire: 1 });
  assert.equal(levels.offers(all).includes('fire'), false, 'already at its highest');
});

test('without points only the cores turn up, and the big one needs a side skill first', () => {
  const save = { own: [] };
  learn({ fire: 3 });
  assert.ok(levels.offers(save).every(k => !UP[k].cost));
  assert.deepEqual([levels.canBuy(save, 'embers'), levels.canBuy(save, 'loop')], [true, false]);
  save.own.push('embers');
  assert.deepEqual([levels.canBuy(save, 'embers'), levels.canBuy(save, 'loop')], [false, true]);
  assert.equal(levels.canBuy({ own: [] }, 'twin'), true);
});

test('levels can be read but only raised or reset', () => {
  learn({ heavy: 2 });
  assert.equal(levels.skill.heavy, 2);
  assert.throws(() => /** @type {any} */ (levels.skill.heavy = 9), TypeError);
  resetSkills();
  assert.equal(levels.skill.heavy, 0);
});

test('every skill has a branch, words and a picture', () => {
  for (const [k, u] of Object.entries(UP)) assert.ok(BR[u.b] && u.say.length && u.say.length <= u.max && u.g, k);
});

/* ---------- Fire ---------- */

test('a trail is laid only at smashing speed, on the ground, with Fire', () => {
  Object.assign(game.marble, { vx: 8 });
  roll(0.5);
  assert.equal(fires.views().length, 0);
  learn({ fire: 1 });
  game.marble.vx = 5;
  roll(0.5);
  assert.equal(fires.views().length, 0);
  Object.assign(game.marble, { vx: 8, air: true });
  roll(0.2);
  assert.equal(fires.views().length, 0);
  game.marble.air = false;
  roll(0.5);
  assert.ok(fires.views().length >= 3);
});

test('flames burn who stands in them through armor, and go out', () => {
  fires.light(0, 0, 0.5);
  const inside = add(0.3, 0, { arm: 9 });
  const outside = add(2, 0);
  const flying = add(0.2, 0, { gone: true });
  roll(0.25);
  assert.ok(Math.abs(inside.hp - (50 - 3.4 * 0.25)) < 1e-6);
  assert.deepEqual([outside.hp, flying.hp], [50, 50]);
  roll(0.5);
  assert.equal(fires.views().length, 0);
});

test('a boss feels little of it, and nothing through its shield', () => {
  fires.light(0, 0, 9);
  const boss = (weak, shieldHp) => add(0, 0, { kind: 'boss', b: { weak }, shieldHp });
  const [open, shielded] = [boss('dizzy', 0), boss('shield', 2)];
  roll(DT);
  assert.ok(Math.abs(50 - open.hp - 3.4 * 0.3 * DT) < 1e-9);
  assert.equal(shielded.hp, 50);
});

test('there are never more flames than can be drawn, and none over a pit', () => {
  for (let i = 0; i < 200; i++) fires.light(0, 0, 9);
  assert.equal(fires.views().length, fires.MOST);
  fires.resetFires();
  level.enterWorld({ ...arenaWorld(false), PITS: [{ x0: -2, x1: 2, z0: -2, z1: 2 }], PILLARS: [] });
  fires.light(0, 0, 9);
  assert.equal(fires.views().length, 0);
});

test('a ring of fire hits those inside it once, then needs a second', () => {
  const inside = add(0, 0);
  const outside = add(6, 0);
  const ring = () => {
    fires.resetFires();
    for (let i = 0; i < 20; i++) fires.light(Math.cos(i * 0.314) * 3, Math.sin(i * 0.314) * 3, 9, true);
  };
  Object.assign(game.marble, { x: 3, z: 0 });
  ring();
  fires.closeLoop(game);
  assert.deepEqual([inside.hp, outside.hp, effects.at(-1)], [45, 50, 'loop']);
  ring();
  fires.closeLoop(game);
  assert.equal(inside.hp, 45);
  roll(1.1);
  const { hp } = inside;
  ring();
  fires.closeLoop(game);
  assert.equal(inside.hp, hp - 5);
});

test('Afterburner pushes you on through flames that are not fresh', () => {
  learn({ after: 1 });
  const speedAfter = age => {
    fires.resetFires();
    fires.light(0, 0, 9);
    fires.forTests[0].t = age;
    Object.assign(game.marble, { x: 0, vx: 6 });
    roll(DT);
    return game.marble.vx;
  };
  assert.equal(speedAfter(0.1), 6);
  assert.ok(speedAfter(1) > 6.4);
});

/* ---------- Small marbles ---------- */

test('Split gives two, then three, then four, and they follow you', () => {
  for (const count of [2, 3, 4]) {
    learn({ split: 1 });
    minis.matchSkill(game.marble);
    assert.equal(minis.views().length, count);
  }
  game.marble.vx = 8;
  roll(1);
  assert.ok(minis.views().every(m => Math.abs(m.x - game.marble.x) < 4 && Math.abs(m.z) < 5));
  minis.moveTo(-9, 2);
  assert.ok(minis.views().every(m => m.x === -9 && m.z === 2 && m.vx === 0));
});

test('they hit small enemies, and big ones only with Steel shot', () => {
  learn({ split: 1 });
  const struck = big => {
    minis.resetMinis();
    roster.clear();
    minis.matchSkill({ x: 0, y: 0.4, z: 0 });
    for (const m of minis.forTests) m.vx = 12;
    const e = add(0.7, 0, { big });
    roll(DT);
    return 50 - e.hp;
  };
  assert.ok(Math.abs(struck(false) - 1.1) < 1e-9, 'both touch it, one counts');
  assert.equal(struck(true), 0);
  learn({ shell: 1 });
  assert.equal(struck(true), 2);
});

test('with Pinball each hunts its own enemy', () => {
  learn({ split: 1, pinball: 1 });
  minis.matchSkill(game.marble);
  const [a, b] = [add(3, 0), add(4, 0)];
  roll(DT);
  assert.deepEqual(new Set(minis.views().map(m => m.tgt)), new Set([a, b]));
});

/* ---------- The rest ---------- */

test('Undertow drags those ahead into your path, not those behind', () => {
  learn({ drag: 1 });
  game.marble.vx = 8;
  const [ahead, behind, boss] = [add(5, 2), add(-5, 2), add(5, -2, { kind: 'boss' })];
  roll(0.1);
  assert.ok(ahead.z < 1.5);
  assert.deepEqual([behind.z, boss.z], [2, -2]);
});

test('a blast hits near the middle and shoves the rest', () => {
  const [near, edge, far, turret] = [add(1, 0), add(6, 0), add(20, 0), add(0, 6, { kind: 'turret' })];
  blast({ x: 0, z: 0 }, { radius: 7, kill: 3, damage: 3 }, game);
  assert.deepEqual([near.hp, edge.hp, far.hp], [47, 50, 50]);
  assert.deepEqual([edge.kx, far.kx, turret.kz], [30, 0, 4]);
});
