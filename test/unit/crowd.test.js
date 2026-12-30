// The crowd: who is here, what a hit does, and how they walk, fly, shoot and touch you. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as attacks from '../../src/enemies/attacks/attacks.js';
import * as bombs from '../../src/enemies/attacks/bombs.js';
import { touch } from '../../src/enemies/contact.js';
import { stepCrowd } from '../../src/enemies/crowd.js';
import { ALONE, hit, smash } from '../../src/enemies/damage.js';
import { fly } from '../../src/enemies/flying.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import * as roster from '../../src/enemies/roster.js';
import { arenaWorld } from '../../src/world/arena.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';

const DT = 1 / 60;
const UP = { vx: 0, vy: 5, vz: 0 };
let game;
let said;

/** @returns {any} */
const add = (x, z, more = {}) => {
  const { depth = 1, ...wish } = more;
  const e = addEnemy({ x, z, rm: -1, plain: true, ...wish }, { depth, floorOrWave: 1 });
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
    floorOrWave: () => 1, home: () => null,
    groundY: () => 0,
    enemies: roster.all,
    useDoubles: () => 1,
    effect: say('effect'), hurt: say('hurt'), clang: say('clang'), breakUp: say('breakUp'), reward: say('reward'),
    score: say('score'), roomEmpty: say('roomEmpty'), dropHeart: say('dropHeart'), bossDown: say('bossDown'), meetBoss: say('meetBoss'),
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
  const many = depth =>
    Array.from({ length: 300 }, () => addEnemy({ x: 0, z: 0, rm: 0 }, { depth, floorOrWave: depth }));
  const shallow = many(3);
  const deep = many(8);
  assert.ok(shallow.every(e => !e.el && !e.arm && e.body === 'imp'));
  assert.ok(deep.some(e => e.el) && deep.some(e => e.arm) && deep.some(e => e.body === 'bones'));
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

test('a hit that hurts a boss sounds different from one that bounces off', () => {
  const at = st => {
    said.length = 0;
    const e = Object.assign(add(0, 0), { kind: 'boss', hp: 50, mhp: 50, st, b: { move: 'charge', attack: 'rings', weak: 'dizzy', twist: 'rage' } }); // prettier-ignore
    hit(e, 2, UP, 9, game);
    return said.filter(([what]) => what === 'effect').map(([, name]) => name);
  };
  assert.deepEqual([at('rest'), at('dizzy')], [['armor'], ['sore']]);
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

test('thrown into the edge hard enough it is hurt, and a charging minotaur is dazed', () => {
  let edge = 0;
  while (level.isFloor(edge, 0)) edge -= 0.25;
  const e = Object.assign(add(edge + 0.8, 0), { kx: -20 });
  step();
  assert.equal(e.mode, 1);
  const minotaur = Object.assign(add(edge + 0.8, 0, { kind: 'minotaur' }), { st: 'run', tm: 1, ax: -1, az: 0, kx: -5 });
  step(0.1);
  assert.ok(minotaur.stun > 1.4 && minotaur.st === null);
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

test('a charging minotaur has to be hit from the side', () => {
  const minotaur = () => Object.assign(add(0, 0, { kind: 'minotaur' }), { st: 'run', ax: -1, az: 0 });
  meet(minotaur(), 14);
  assert.deepEqual(names(), ['hurt']);
  meet(Object.assign(minotaur(), { ax: 0, az: 1 }), 14);
  assert.equal(names().includes('score'), true);
});

/* ---------- When the run ends ---------- */

test('one that your Second wind smashes as it lands on you still stops you', () => {
  const e = add(0.9, 0, { kind: 'spider' });
  Object.assign(e, { awake: true, st: 'leap', tm: 0.001, gone: true, x0: 0.9, z0: 0, x1: 0.9, z1: 0 });
  Object.assign(game.marble, { x: 0, y: e.y + 0.5, z: 0, vx: 2 });
  game.pound = () => smash(e, UP, ALONE, game);
  step();
  assert.deepEqual([e.mode, game.marble.vx], [1, 0]);
});

test('when a touch ends the run nobody after it moves', () => {
  Object.assign(game.marble, { x: 0, y: add(0.8, 0).y + 0.5, z: 0 });
  const later = add(-5, 0);
  game.hurt = () => (game.flags.on = false);
  step();
  assert.equal(later.x, -5);
});

test('a toad lobs and a turret warns before it fires', () => {
  Object.assign(add(0, 0, { kind: 'toad' }), { atk: 0 });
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

/* ---------- Rules that are easy to lose ---------- */

const inDungeon = () => {
  const w = dungeonWorld(3);
  level.enterWorld(w);
  return level.rooms().find(r => r.id !== level.exitRoom().id && r.kind !== 'start');
};

test('a room is empty only when both halves of a split one are gone too', t => {
  const room = inDungeon();
  const e = Object.assign(add(room.cx, room.cz, { rm: room.id }), { el: 'split', mhp: 1 });
  while (!level.isClear(room.id)) level.enemyLeft(room.id);
  level.enemyJoined(room.id);
  Object.assign(e, { x: spot(room).x, z: spot(room).z });
  t.mock.method(Math, 'random', () => 0.5); // a plain grunt's pace would be 1
  smash(e, UP, 0, game);
  const halves = roster.all().filter(o => !o.mode);
  assert.equal(halves.length, 2);
  assert.ok(
    halves.every(o => Math.abs(o.sp - 1.25) < 1e-9),
    'quicker',
  );
  smash(halves[0], UP, 0, game);
  assert.equal(names().includes('roomEmpty'), false);
  smash(halves[1], UP, 0, game);
  assert.deepEqual(said.filter(x => x[0] === 'roomEmpty'), [['roomEmpty', room.id]]); // prettier-ignore
});

/** Somewhere in the room with floor on both sides and no pit. */
function spot(room) {
  for (let x = room.cx - 6; x < room.cx + 6; x += 0.5)
    for (let z = room.cz - 6; z < room.cz + 6; z += 0.5)
      if (level.isFloor(x - 1, z) && level.isFloor(x + 1, z) && !level.nearPit(x, z, 1.5)) return { x, z };
  throw new Error('no room');
}

const boss = (more = {}) => {
  const b = { move: 'hop', attack: 'rings', weak: 'dizzy', twist: 'mines' };
  const m = { id: -1, cx: 0, cz: 0, hx: 15, hz: 15 };
  return Object.assign(add(0, 0, { kind: 'boss' }), { b, m, st: 'dizzy', tm: 9, hp: 100, mhp: 100, s: 3 }, more);
};

test('the hearts come at two thirds and one third, and a half boss has none', () => {
  const e = boss();
  const at = [];
  while (!e.mode) {
    const before = names().filter(n => n === 'dropHeart').length;
    hit(e, 0.5, UP, 1, game);
    if (names().filter(n => n === 'dropHeart').length > before) at.push(Math.round((e.hp / e.mhp) * 100));
  }
  assert.equal(at.length, 2);
  assert.ok(Math.abs(at[0] - 67) <= 2 && Math.abs(at[1] - 33) <= 2, String(at));
  said = [];
  const half = boss({ half: true });
  while (!half.mode) hit(half, 2, UP, 1, game);
  assert.equal(names().includes('dropHeart'), false);
});

test("a boss's shield takes the hit until it breaks", () => {
  const e = boss({ b: { move: 'hop', attack: 'rings', weak: 'shield', twist: 'mines' }, shieldHp: 1 });
  assert.equal(hit(e, 5, UP, 0, game), false);
  assert.equal(e.hp, 100);
  assert.equal(said.at(-1)[0], 'clang');
  assert.match(said[0][1], /^shield/);
});

test('your level makes every hit harder', () => {
  const e = Object.assign(add(0, 0), { hp: 10 });
  game.power = () => 2;
  hit(e, 3, UP, 1, game);
  assert.equal(e.hp, 4);
});

test('one you shove into a pit counts as yours', () => {
  enter({ PITS: [{ x0: 1, x1: 9, z0: -2, z1: 2 }] });
  const e = Object.assign(add(0.7, 0), { kx: 12 });
  step(0.2);
  assert.deepEqual([e.mode, e.fell], [2, false]);
});

test('the same enemy takes one hit at a time, and a double is used up by it', () => {
  let doubles = 0;
  game.useDoubles = () => (doubles++, 2);
  const e = Object.assign(add(0, 0), { hp: 50, big: true });
  meet(e, 8);
  const { hp } = e;
  assert.ok(Math.abs(50 - hp - (2 * 8) / 5.5) < 1e-9);
  meet(e, 8);
  assert.deepEqual([e.hp, doubles], [hp, 1]);
});

test('nothing hurts you while you are immune', () => {
  game.flags.immune = true;
  meet(add(0, 0), 1);
  assert.deepEqual(names(), []);
});

test('it is easier to smash downhill, when just hurt, in a rush, and with a shield', () => {
  const smashesAt = (speed, flag) => {
    roster.clear();
    if (flag) game.flags[flag] = true;
    const e = add(0, 0);
    meet(e, speed);
    if (flag) game.flags[flag] = false;
    return e.mode === 1;
  };
  assert.equal(smashesAt(5.4), false);
  assert.equal(smashesAt(5.6), true);
  assert.deepEqual([smashesAt(1.8, 'racing'), smashesAt(2, 'racing')], [false, true]);
  assert.deepEqual([smashesAt(2.6, 'safe'), smashesAt(2.8, 'safe')], [false, true]);
  assert.deepEqual([smashesAt(1.4, 'rushing'), smashesAt(1.6, 'rushing')], [false, true]);
  assert.equal(smashesAt(0.1, 'shielded'), true);
});

test('Heavy lets bodies bowl over one more', () => {
  const next = add(0.5, 0);
  game.you.heavy = 1;
  fly(Object.assign(add(0, 0), { mode: 1, t: 0, gen: 2, vx: 9 }), DT, game);
  assert.equal(next.mode, 1);
});

test('nobody after a boss, or after an attack that ended the run, takes a step', () => {
  game.flags.on = false; // the slow motion after you died
  boss();
  const later = add(-5, 0);
  step(0.2);
  assert.equal(later.x, -5);
  roster.clear();
  add(0, 0, { kind: 'knight' });
  const other = add(-5, 0);
  step(0.2);
  assert.equal(other.x, -5);
});

test('slowed or in mud it walks slower, on ice a shove carries it further', () => {
  const walked = (change = () => {}) => {
    enter();
    roster.clear();
    const e = Object.assign(add(0, 0), { sp: 1 });
    change(e);
    step(0.4);
    return e.x;
  };
  const patch = { x: 0, z: 0, r: 5, rx: 5, rz: 5 };
  const plain = walked();
  assert.ok(walked(() => enter({ muds: [patch] })) < plain * 0.6, 'mud');
  assert.ok(walked(() => (game.isSlowed = () => true)) < plain * 0.5, 'slowed');
  const shoved = change => walked(e => (Object.assign(e, { kx: 6, sp: 0 }), change?.()));
  assert.ok(shoved(() => enter({ ices: [patch] })) > shoved() * 1.3, 'ice');
});

test('a toad backs away when you are close', () => {
  game.marble.x = 4;
  const e = add(0, 0, { kind: 'toad' });
  step(0.4);
  assert.ok(e.x < -0.3);
});

/** The left edge of the arena at z = 0, as a vine or a web. */
function edgeOf(web) {
  let x = 0;
  while (level.isFloor(x, 0)) x -= 0.25;
  const at = Math.ceil(x);
  enter({ strips: [{ a: 'x', at, in: 1, from: -4, to: 4, vine: true, web }] });
  return at;
}

test('a vine throws them back and a web holds them, walking or flying', () => {
  const at = edgeOf(false);
  const walker = Object.assign(add(at + 0.6, 0), { kx: -15 });
  step();
  assert.ok(walker.kx > 5 && walker.mode === 0);
  const flyer = Object.assign(add(at + 0.35, 0), { mode: 1, t: 0.4, gen: ALONE, vx: -9 });
  fly(flyer, DT, game);
  assert.ok(flyer.vx > 5 && flyer.t < 0.2);
  edgeOf(true);
  const caught = Object.assign(add(at + 0.6, 0), { kx: -15 });
  step();
  assert.deepEqual([caught.kx, caught.stun], [0, 3]);
  const stuck = Object.assign(add(at + 0.35, 0), { mode: 1, t: 0.4, gen: ALONE, vx: -9 });
  fly(stuck, DT, game);
  const { x } = stuck;
  fly(stuck, DT, game);
  assert.deepEqual([stuck.hung, stuck.x], [true, x]);
});

test('at a gap a walker stops, a charging minotaur is dazed, and one that is thrown falls in', () => {
  enter({ PITS: [{ x0: 4, x1: 12, z0: -24, z1: 24, y: 0, gap: true }] });
  game.marble.x = 16;
  const walker = add(0, 0);
  const minotaur = Object.assign(add(0, 9, { kind: 'minotaur' }), { st: 'run', tm: 1.2, ax: 1, az: 0 });
  step(0.5);
  assert.ok(minotaur.st === null && minotaur.stun > 1 && minotaur.x < 4, 'dazed at the edge');
  step(3);
  assert.ok(walker.x > 2 && walker.x < 4 && !walker.mode, 'waits at the edge');
  walker.kx = 15;
  step(0.5);
  assert.equal(walker.mode, 2, 'thrown in');
});

test('a boss never pushes you into a gap, but back into its room', () => {
  enter({ PITS: [{ x0: 4, x1: 12, z0: -24, z1: 24, y: 0, gap: true }] });
  const e = boss({ x: 2.4, m: { id: -1, cx: -8, cz: 0, hx: 12, hz: 15 }, st: 'walk' });
  Object.assign(game.marble, { x: 3.6, z: 0, vx: 0, vz: 0 });
  touch(e, 0, game);
  assert.ok(!level.isGap(game.marble.x, game.marble.z) && game.marble.vx < 1, `${game.marble.x}`);
});
