// The crowd: who is here, what a hit does, and how they walk, fly, shoot and touch you. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as attacks from '../../src/enemies/attacks.js';
import * as bombs from '../../src/enemies/bombs.js';
import { touch } from '../../src/enemies/contact.js';
import { stepCrowd } from '../../src/enemies/crowd.js';
import { ALONE, hit, smash } from '../../src/enemies/damage.js';
import { fly } from '../../src/enemies/flying.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import * as roster from '../../src/enemies/roster.js';
import { arenaWorld } from '../../src/world/arena.js';
import * as level from '../../src/world/level.js';

const DT = 1 / 60;
const UP = { vx: 0, vy: 5, vz: 0 };
let game;
let said;

/** @returns {any} */
const add = (x, z, more = {}) => {
  const { depth = 1, ...wish } = more;
  const e = addEnemy({ x, z, rm: -1, plain: true, ...wish }, { depth, stage: 1 });
  return Object.assign(e, { t: 1, atk: 9, s: 1 });
};
const step = (seconds = DT) => {
  for (let t = 0; t < seconds - 1e-9; t += DT) stepCrowd(DT, game);
};
const enter = (more = {}) => level.enterWorld({ ...arenaWorld(false), PITS: [], PILLARS: [], ...more });

beforeEach(() => {
  enter();
  roster.clear();
  attacks.resetAttacks();
  bombs.resetBombs();
  said = [];
  const say = name => (...a) => void said.push([name, ...a]); // prettier-ignore
  const flags = {
    on: true,
    frozen: false,
    shielded: false,
    rushing: false,
    racing: false,
    safe: false,
    immune: false,
    hole: false,
  };
  game = {
    flags,
    marble: { x: 8, y: 0.6, z: 0, vx: 0, vz: 0, fall: 0 },
    you: { radius: 0.6, smashSpeed: 5.5, heavy: 0, power: 0 },
    time: () => 10,
    isOn: () => flags.on,
    isSlowed: () => false,
    isFrozen: () => flags.frozen,
    isShielded: () => flags.shielded,
    isRushing: () => flags.rushing,
    isRacing: () => flags.racing,
    isSafe: () => flags.safe,
    isImmune: () => flags.immune,
    isWayOutOpen: () => flags.hole,
    isFast: () => false,
    speed: () => Math.hypot(game.marble.vx, game.marble.vz),
    power: () => 1,
    enemySpeed: () => 3,
    depth: () => 1,
    stage: () => 1,
    groundY: () => 0,
    enemies: roster.all,
    useDoubles: () => 1,
    effect: say('effect'), hurt: say('hurt'), clang: say('clang'), breakUp: say('breakUp'), reward: say('reward'),
    score: say('score'), roomEmpty: say('roomEmpty'), dropHeart: say('dropHeart'), bossDown: say('bossDown'),
  }; // prettier-ignore
});
const names = () => said.map(s => s[0]);

/* ---------- Who is here ---------- */

test('leaving for the arena and coming back restores the same enemies', () => {
  const e = add(0, 0);
  const kept = roster.keep();
  roster.clear();
  add(1, 1);
  assert.equal(roster.all().length, 1);
  roster.restore(kept);
  assert.deepEqual([roster.all().length, roster.all()[0] === e], [1, true]);
});

test('depth makes them tougher, and brings elites and armor only from floor 4', () => {
  const many = depth => Array.from({ length: 300 }, () => addEnemy({ x: 0, z: 0, rm: 0 }, { depth, stage: depth }));
  const shallow = many(3);
  const deep = many(8);
  assert.ok(shallow.every(e => !e.el && !e.arm && !e.sk));
  assert.ok(deep.some(e => e.el) && deep.some(e => e.arm) && deep.some(e => e.sk));
  assert.ok(
    deep.every(e => !(e.el && e.arm)),
    'never both',
  );
  assert.ok(deep[0].hp > shallow[0].hp);
});

/* ---------- Hits ---------- */

test('armor takes a flat bite, but something always gets through', () => {
  const e = add(0, 0);
  Object.assign(e, { hp: 5, arm: 1 });
  hit(e, 3, UP, 1, game);
  assert.equal(e.hp, 3);
  hit(e, 1, UP, 1, game);
  assert.ok(Math.abs(e.hp - 2.88) < 1e-9);
  assert.deepEqual(said, [['effect', 'hit'], ['effect', 'armor']]); // prettier-ignore
});

test('a smash breaks it up, rewards you and scores, in that order, once', () => {
  const e = add(0, 0);
  assert.equal(hit(e, 2, UP, 0, game), true);
  assert.deepEqual([names(), e.mode, e.vy], [['breakUp', 'reward', 'score'], 1, 5]);
  assert.equal(hit(e, 2, UP, 0, game), false, 'already flying');
  assert.equal(said.length, 3);
});

test('a bomb elite leaves a bomb, a split one two quick halves, and a pit swallows both', () => {
  smash(Object.assign(add(0, 0), { el: 'bomb' }), UP, 0, game);
  assert.equal(bombs.views().length, 1);
  const parent = Object.assign(add(4, 0), { el: 'split', mhp: 3 });
  smash(parent, UP, 0, game);
  const halves = roster.all().filter(e => !e.mode);
  assert.deepEqual(halves.map(e => [e.hp, e.s]), [[1.5, 0.75], [1.5, 0.75]]); // prettier-ignore
  enter({ PITS: [{ x0: -2, x1: 2, z0: -2, z1: 2 }] });
  const before = roster.all().length;
  smash(Object.assign(add(0, 0), { el: 'split' }), UP, 0, game);
  assert.equal(roster.all().length, before + 1);
});

test('raised bones fall apart with their caller', () => {
  const caller = add(0, 0, { kind: 'caller' });
  const mine = Object.assign(add(2, 0), { raised: caller });
  const other = add(4, 0);
  smash(caller, UP, 0, game);
  assert.deepEqual([mine.mode, mine.gen, other.mode], [1, ALONE, 0]);
});

test("a knight's guard stops you from the front, but not in a rush", () => {
  const knight = Object.assign(add(0, 0, { kind: 'knight' }), { awake: true, face: 0 });
  assert.equal(hit(knight, 2, { vx: 0, vy: 5, vz: -9 }, 0, game), false);
  assert.deepEqual([knight.hp, said[0]], [knight.mhp, ['effect', 'blocked']]);
  game.flags.rushing = true;
  hit(knight, 2, { vx: 0, vy: 5, vz: -9 }, 0, game);
  assert.ok(knight.hp < knight.mhp);
});

test('a boss sheds two hearts as it wears down', () => {
  const m = { id: -1, cx: 0, cz: 0 };
  const b = { move: 'hop', attack: 'rings', weak: 'dizzy', twist: 'rage' };
  const e = Object.assign(add(0, 0, { kind: 'boss' }), { b, m, st: 'dizzy', hp: 100, mhp: 100 });
  while (!e.mode) hit(e, 5, UP, 1, game);
  assert.equal(names().filter(n => n === 'dropHeart').length, 2);
  assert.equal(names().filter(n => n === 'bossDown').length, 1);
});

/* ---------- Walking ---------- */

test('it walks at you, waits when stunned or frozen, and a turret never moves', () => {
  const e = add(0, 0);
  step(0.5);
  const x = e.x;
  assert.ok(x > 0.5);
  e.stun = 1;
  step(0.5);
  assert.equal(e.x, x);
  e.stun = 0;
  game.flags.frozen = true;
  step(0.5);
  assert.equal(e.x, x);
  game.flags.frozen = false;
  const turret = add(-4, 0, { kind: 'turret' });
  step(0.5);
  assert.equal(turret.x, -4);
});

test('two in one place push apart', () => {
  const a = add(0, 0);
  const b = add(0, 0.2);
  step(0.5);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.7);
});

test('it goes round a column and the open way out', () => {
  enter({ PILLARS: [{ x: 3, z: 0, r: 1, y: 0 }] });
  const e = add(0, 0.05);
  for (let i = 0; i < 240; i++) {
    step();
    assert.ok(Math.hypot(e.x - 3, e.z) > 1.39);
  }
  enter();
  roster.clear();
  game.flags.hole = true;
  const other = add(-6, 0.05);
  for (let i = 0; i < 300; i++) {
    step();
    assert.ok(Math.hypot(other.x, other.z) > 3.39);
  }
  assert.ok(other.x > 0, 'it gets past');
});

test('thrown into the edge hard enough it is hurt, and a charging ram is dazed', () => {
  let edge = 0;
  while (level.isFloor(edge, 0)) edge -= 0.25;
  const e = Object.assign(add(edge + 0.8, 0), { kx: -20 });
  step();
  assert.equal(e.mode, 1);
  const ram = Object.assign(add(edge + 0.8, 0, { kind: 'ram' }), { st: 'run', tm: 1, ax: -1, az: 0, kx: -5 });
  step(0.1);
  assert.ok(ram.stun > 1.4 && ram.st === null);
});

test('one that walks into a pit falls without a mess', () => {
  enter({ PITS: [{ x0: 1, x1: 4, z0: -2, z1: 2 }] });
  const e = add(0.5, 0);
  step(0.5);
  assert.deepEqual([e.mode, e.fell], [2, true]);
});

/* ---------- Thrown bodies ---------- */

test('a thrown body bowls over the next one, but not after two', () => {
  const e = add(0, 0);
  const next = add(0.5, 0);
  Object.assign(e, { mode: 1, t: 0, gen: 2, vx: 9 });
  fly(e, DT, game);
  assert.equal(next.mode, 0);
  Object.assign(e, { gen: 0, vx: 9 });
  fly(e, DT, game);
  assert.deepEqual([next.mode, next.gen], [1, 1]);
});

test('it fades after a while and leaves the list', () => {
  Object.assign(add(0, 0), { mode: 1, gen: ALONE });
  step(0.5);
  assert.equal(roster.all().length, 0);
});

/* ---------- Meeting the marble ---------- */

const meet = (e, vx) => {
  Object.assign(game.marble, { x: e.x - 0.9, y: e.y + 0.5, z: e.z, vx });
  touch(e, Math.abs(vx), game);
};

test('fast enough and it is smashed, too slow and you are hurt', () => {
  meet(add(0, 0), 8);
  assert.equal(names().includes('hurt'), false);
  assert.equal(roster.all()[0].mode, 1);
  meet(add(0, 0), 2);
  assert.equal(names().at(-1), 'hurt');
  assert.equal(game.marble.vx, 0, 'you stop against it');
});

test('straw, turrets, the stunned and the frozen never hurt you', () => {
  meet(Object.assign(add(0, 0), { dummy: true }), 1);
  meet(add(0, 0, { kind: 'turret' }), 1);
  meet(Object.assign(add(0, 0), { stun: 1 }), 1);
  game.flags.frozen = true;
  meet(add(0, 0), 1);
  assert.deepEqual(names(), []);
});

test('a charging ram has to be hit from the side', () => {
  const ram = () => Object.assign(add(0, 0, { kind: 'ram' }), { st: 'run', ax: -1, az: 0 });
  meet(ram(), 14);
  assert.deepEqual(names(), ['hurt']);
  meet(Object.assign(ram(), { ax: 0, az: 1 }), 14);
  assert.equal(names().includes('score'), true);
});

/* ---------- When the run ends ---------- */

test('dying in the arena swaps the list halfway, and the step goes on with the right one', () => {
  const floor = [add(-8, -8), add(-8, 8), add(-6, 0)];
  const kept = roster.keep();
  roster.clear();
  Object.assign(game.marble, { x: 0, y: add(0.8, 0).y + 0.5, z: 0 });
  add(-3, -3);
  game.hurt = () => {
    roster.restore(kept);
    game.marble.x = 8;
  };
  const before = floor.map(e => e.t);
  step();
  assert.equal(roster.all().length, 3);
  assert.deepEqual(roster.all().map(e => e.kind), ['grunt', 'grunt', 'grunt']); // prettier-ignore
  assert.deepEqual(floor.map((e, i) => e.t > before[i]), [false, true, true]); // prettier-ignore
});

test('when a touch ends the run nobody after it moves', () => {
  Object.assign(game.marble, { x: 0, y: add(0.8, 0).y + 0.5, z: 0 });
  const later = add(-5, 0);
  game.hurt = () => (game.flags.on = false);
  step();
  assert.equal(later.x, -5);
});

test('a toad lobs and a turret warns before it fires', () => {
  Object.assign(add(0, 0, { kind: 'spit' }), { atk: 0 });
  step();
  assert.equal(attacks.views().filter(a => a.k === 'lob').length, 1);
  attacks.resetAttacks();
  roster.clear();
  const turret = Object.assign(add(0, 0, { kind: 'turret' }), { atk: 0 });
  step();
  assert.deepEqual([turret.wind > 0.8, attacks.views().length], [true, 0]);
  step(0.9);
  assert.ok(attacks.views().length > 0);
});
