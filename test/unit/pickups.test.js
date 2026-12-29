// Gems, coins, power-ups, chests and relics: where they land, when you catch them, and what is kept. `just unit`.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import * as den from '../../src/den/visit.js';
import * as race from '../../src/downhill/race.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import * as roster from '../../src/enemies/roster.js';
import * as chests from '../../src/pickups/chests.js';
import * as coins from '../../src/pickups/coins.js';
import { clearPickups, keepPickups, resetPickups, restorePickups } from '../../src/pickups/all.js';
import * as gems from '../../src/pickups/gems.js';
import { fly, toss } from '../../src/pickups/flight.js';
import * as powerups from '../../src/pickups/powerups.js';
import * as relics from '../../src/pickups/relics.js';
import { countGem, resetSkills } from '../../src/skills/step.js';
import { raise } from '../../src/skills/levels.js';
import { arenaWorld } from '../../src/world/arena.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { slopeWorld } from '../../src/world/slope.js';

const DT = 1 / 60;
const { lying, timers } = powerups.forTests;
let game;
let racing;
let now;

const near = (a, b, within = 1e-9) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);
const learn = (k, times = 1) => {
  for (let i = 0; i < times; i++) raise(k);
};
/** A gem or coin lying still. @returns {any} */
const loose = (x, z, more = {}) => ({ x, y: 0.6, z, vx: 0, vy: 0, vz: 0, t: 0.4, go: 0, ...more });
const steps = (seconds, step) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    now += DT;
    step();
  }
};
const flat = (more = {}) => ({ ...arenaWorld(false), PITS: [], PILLARS: [], ...more });
const pit = { x0: 4, x1: 6, z0: -1, z1: 1, y: -4 };

beforeEach(() => {
  level.enterWorld(flat());
  roster.clear();
  race.resetRace();
  den.resetVisit();
  resetSkills();
  resetPickups();
  racing = false;
  now = 100;
  game = {
    marble: { x: 3, y: 0.6, z: -2, vx: 0, vz: 0, fall: 0 },
    you: { radius: 0.6 },
    time: () => now,
    isRacing: () => racing,
    groundY: (x, z) => level.ground(x, z).h,
  };
});
afterEach(() => mock.restoreAll());

/* ---------- Relics ---------- */

test('you own a relic once you take it, and nobody else can hand you one', () => {
  relics.addRelic('greed');
  relics.addRelic('clock');
  assert.ok(relics.relic.greed && relics.relic.clock && !relics.relic.glass);
  assert.deepEqual(Object.keys(relics.relic), ['greed', 'clock'], 'in the order you took them');
  assert.throws(() => /** @type {any} */ (relics.relic.glass = 1));
  relics.resetRelics();
  assert.deepEqual(Object.keys(relics.relic), []);
});

test('three different relics to choose from, never one you have, fewer when few are left', () => {
  const all = Object.keys(relics.RELIC);
  assert.equal(all.length, 9);
  for (const k of all.slice(0, 5)) relics.addRelic(k);
  for (let i = 0; i < 40; i++) {
    const three = relics.pickThree();
    assert.equal(new Set(three).size, 3);
    assert.ok(three.every(k => all.indexOf(k) >= 5));
  }
  const seen = new Set(Array.from({ length: 200 }, () => relics.pickThree()[0]));
  assert.equal(seen.size, 4, 'any of them can come first');
  for (const k of all.slice(5, 8)) relics.addRelic(k);
  assert.deepEqual(relics.pickThree(), [all[8]]);
  relics.addRelic(all[8]);
  assert.deepEqual([relics.pickThree(), relics.unowned()], [[], []]);
});

test('Second wind saves you once, and still counts as owned', () => {
  assert.equal(relics.spendSecondWind(), false, 'you do not have it');
  relics.addRelic('wind');
  assert.deepEqual([relics.spendSecondWind(), relics.spendSecondWind()], [true, false]);
  assert.ok(!relics.unowned().includes('wind'));
});

/* ---------- Flying to you ---------- */

test('a toss goes out and up at the speeds asked for', () => {
  for (let i = 0; i < 50; i++) {
    const b = toss({ x: 1, y: 2, z: 3 }, [2, 5], [6, 11]);
    const out = Math.hypot(b.vx, b.vz);
    assert.ok(out >= 2 && out <= 5 && b.vy >= 6 && b.vy <= 11);
    assert.deepEqual([b.x, b.y, b.z, b.t, b.go], [1, 2, 3, 0, 0]);
  }
  mock.method(Math, 'random', () => 0);
  const b = toss({ x: 0, y: 0, z: 0 }, [2, 5], [6, 11]);
  assert.deepEqual([b.vx, b.vy, b.vz], [2, 6, 0]);
});

test('it comes to you from 4.6 m and your own radius, 2.4 m further for each Magnet', () => {
  const comes = d => {
    const b = loose(3 + d, -2);
    fly(b, DT, 4.6, game);
    return b.go > 0;
  };
  assert.deepEqual([comes(5.1), comes(5.3)], [true, false]);
  learn('magnet', 2);
  assert.deepEqual([comes(9.9), comes(10.1)], [true, false]);
});

test('not in its first moments, and not while you fall', () => {
  const young = loose(4, -2, { t: 0.2 });
  fly(young, DT, 4.6, game);
  assert.equal(young.go, 0);
  game.marble.fall = 1;
  const b = loose(4, -2);
  fly(b, DT, 4.6, game);
  assert.equal(b.go, 0);
});

test('once it is coming it speeds up, straight at you, until you have it', () => {
  const b = loose(3 + 3, -2 + 4, { go: 0.1 });
  assert.equal(fly(b, DT, 4.6, game), false);
  const v = 6 + (0.1 + DT) * 46;
  near(b.x, 6 - 0.6 * v * DT);
  near(b.z, 2 - 0.8 * v * DT);
  let caught = 0;
  steps(1, () => {
    if (b.t < 99 && fly(b, DT, 4.6, game)) caught++;
  });
  assert.equal(caught, 1);
});

test('it falls, bounces lower, and comes to rest on the floor', () => {
  const b = loose(-10, 0, { y: 3, vx: 2 });
  let bounces = 0;
  steps(4, () => {
    const before = b.vy;
    fly(b, DT, 4.6, game);
    if (before < 0 && b.vy > 0) bounces++;
    assert.ok(b.y >= 0.4 + level.ground(b.x, b.z).h - 1e-9);
  });
  assert.ok(bounces >= 1);
  assert.ok(b.x > -10 && Math.abs(b.vx) < 0.01 && b.vy === 0);
});

test('it turns back at a pit and at the edge of the floor', () => {
  level.enterWorld(flat({ PITS: [pit] }));
  const b = loose(3.6, 0, { y: 9, vx: 9 });
  game.marble.x = -15;
  fly(b, DT, 4.6, game);
  assert.deepEqual([b.x, b.vx], [3.6, -4.5]);
  const edge = level.size() / 2;
  const out = loose(0, edge - 0.01, { y: 9, vz: 9 });
  fly(out, DT, 4.6, game);
  assert.deepEqual([out.z, out.vz], [edge - 0.01, -4.5]);
});

test('one that was laid down stays where it is', () => {
  const b = loose(-10, 0, { y: 5, lie: true });
  steps(1, () => fly(b, DT, 1.1, game));
  assert.deepEqual([b.x, b.y, b.z], [-10, 5, 0]);
});

/* ---------- Gems ---------- */

test('small ones drop one gem, big ones four, and the oldest go when there are too many', () => {
  const enemy = (/** @type {any} */ more) => ({ x: 8, y: 1, z: 9, ...more });
  gems.dropGems(enemy({}));
  assert.equal(gems.forTests.length, 1);
  near(gems.forTests[0].y, 1.6);
  gems.dropGems(enemy({ big: true }));
  assert.equal(gems.forTests.length, 5);
  const [, , third] = gems.forTests;
  gems.burstOfGems({ x: 0, y: 0, z: 0 }, { count: 257, out: [1, 2], up: [1, 2] });
  assert.equal(gems.forTests.length, 262);
  gems.dropGems(enemy({}));
  assert.equal(gems.forTests.length, 260);
  assert.equal(gems.forTests.indexOf(third), -1);
});

test('gems count once each, and those you leave are gone after 11 seconds', () => {
  let caught = 0;
  const step = () => gems.stepGems(DT, game, () => caught++);
  gems.forTests.push(loose(4, -2), loose(5, -2), loose(-15, 0, { t: 0 }));
  steps(1, step);
  assert.deepEqual([caught, gems.forTests.length], [2, 1]);
  steps(9.9, step);
  assert.equal(gems.forTests.length, 1);
  steps(0.3, step);
  assert.deepEqual([caught, gems.forTests.length], [2, 0]);
});

test('what others get to see cannot be changed', () => {
  gems.forTests.push(loose(9, 9));
  coins.forTests.push(loose(9, 9));
  powerups.layPowerup('rush', { x: 9, y: 0, z: 9 }, 5);
  chests.addChest(/** @type {any} */ ({ id: 0, cx: 0, cz: 0, hx: 9, hz: 9 }), false, game.marble);
  for (const { views } of [gems, coins, powerups, chests]) {
    const [seen] = /** @type {any[]} */ (views());
    assert.equal(typeof seen.x, 'number');
    assert.throws(() => (seen.x = 0));
    views().length = 0;
    assert.equal(views().length, 1);
  }
});

/* ---------- Collapse ---------- */

test('every 25th gem pulls in those within 10 metres, awake or not', () => {
  const add = (x, z) => addEnemy({ x, z, rm: -1, plain: true }, { depth: 1, floorOrWave: 1 });
  const [close, far, thrown] = [add(6, 2), add(3, 9), add(4, -2)];
  const nearly = add(3 + 9.5, -2);
  Object.assign(nearly, { kx: 0, kz: 0 });
  Object.assign(close, { awake: false, kx: 0, kz: 0 });
  Object.assign(far, { kx: 0, kz: 0 });
  Object.assign(thrown, { mode: 1, kx: 0, kz: 0 });
  for (let i = 0; i < 30; i++) assert.equal(countGem(game.marble), false, 'you have not learned it');
  learn('hole');
  const went = Array.from({ length: 50 }, () => countGem(game.marble));
  assert.deepEqual(went.flatMap((yes, i) => (yes ? [i + 1] : [])), [25, 50]); // prettier-ignore
  near(close.kx, -12);
  near(close.kz, -16);
  near(nearly.kx, -38);
  assert.deepEqual([close.awake, far.kx, far.kz, thrown.kx], [true, 0, 0, 0]);
  for (let i = 0; i < 24; i++) countGem(game.marble);
  resetSkills();
  learn('hole');
  assert.equal(countGem(game.marble), false, 'a new run counts from the start');
});

/* ---------- Coins ---------- */

test('coins spill, but not downhill, not in the arena, and never more than 160', () => {
  coins.spill({ x: 1, y: 2, z: 3 }, 5);
  assert.equal(coins.forTests.length, 5);
  assert.ok(coins.forTests.every(c => Math.hypot(c.vx, c.vz) <= 4 && c.vy >= 5 && c.vy <= 10));
  den.enter({ hp: 1, world: {}, enemies: [], pickups: keepPickups(), graves: [], slime: [] });
  coins.spill({ x: 1, y: 2, z: 3 }, 5);
  den.resetVisit();
  race.startRace({ length: 100, count: 10, smashed: 0 });
  coins.spill({ x: 1, y: 2, z: 3 }, 5);
  race.resetRace();
  assert.equal(coins.forTests.length, 5);
  coins.spill({ x: 1, y: 2, z: 3 }, 500, 9);
  assert.equal(coins.forTests.length, 160);
  assert.ok(coins.forTests.some(c => Math.hypot(c.vx, c.vz) > 6));
});

test('each coin in a row rings higher, up to a point, and a pause starts over', () => {
  const heard = [];
  const catchOne = () => {
    coins.forTests.push(loose(3, -2, { go: 1 }));
    coins.stepCoins(DT, game, chime => heard.push(chime));
  };
  for (let i = 0; i < 12; i++) {
    catchOne();
    now += 0.5;
  }
  now += 0.2;
  catchOne();
  catchOne();
  assert.deepEqual(heard, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 0, 1]);
  assert.equal(coins.forTests.length, 0);
  coins.resetCoins();
  catchOne();
  assert.equal(heard.at(-1), 0, 'a new run starts low');
  catchOne();
  resetPickups();
  catchOne();
  assert.equal(heard.at(-1), 0, 'also when everything is reset at once');
});

test('spilled coins fade; laid ones wait, and you must roll over them', () => {
  coins.forTests.push(loose(-15, 0), loose(5.5, -2, { lie: true }));
  let caught = 0;
  const step = () => coins.stepCoins(DT, game, () => caught++);
  steps(20, step);
  assert.deepEqual([coins.forTests.length, caught], [1, 0]);
  game.marble.x = 4;
  steps(0.5, step);
  assert.deepEqual([coins.forTests.length, caught], [0, 1]);
});

test('coins lie above the fast way down the hill', () => {
  level.enterWorld(slopeWorld(3));
  coins.layCoins(game.groundY);
  assert.ok(coins.forTests.length > 25 && coins.forTests.length <= 160);
  for (const c of coins.forTests) {
    assert.ok(c.lie && level.isFloor(c.x, c.z));
    near(c.y, level.ground(c.x, c.z).h + 0.75);
  }
});

/* ---------- Power-ups ---------- */

const doing = { bringOne: () => {}, take: () => {} };
const stepPowerups = () => powerups.stepPowerups(DT, game, doing);

test('Rush lasts 5 seconds and Freeze 4.5', () => {
  powerups.start('rush');
  powerups.start('freeze');
  assert.deepEqual([powerups.isRushing(), powerups.isFrozen(), powerups.shareLeft('rush')], [true, true, 1]);
  steps(4.4, stepPowerups);
  assert.deepEqual([powerups.isRushing(), powerups.isFrozen()], [true, true]);
  near(powerups.shareLeft('rush'), 0.12, 0.001);
  steps(0.2, stepPowerups);
  assert.deepEqual([powerups.isRushing(), powerups.isFrozen()], [true, false]);
  steps(0.5, stepPowerups);
  assert.deepEqual([powerups.isRushing(), powerups.shareLeft('rush')], [false, 0]);
});

test('Blast and Heart start no timer, and a short Rush never cuts a long one', () => {
  powerups.start('blast');
  powerups.start('heart');
  assert.deepEqual(Object.keys(timers), ['rush', 'freeze', 'next']);
  powerups.rushFor(1.6);
  assert.equal(timers.rush, 1.6);
  powerups.start('rush');
  powerups.rushFor(1.6);
  assert.equal(timers.rush, 5);
  powerups.start('freeze');
  powerups.stopEffects();
  assert.deepEqual([timers.rush, timers.freeze], [0, 0]);
});

test('one comes after 6 seconds, then every 7 to 11, but not a third, and none downhill', () => {
  const at = [];
  const come = { ...doing, bringOne: () => at.push(now - 100) };
  const step = () => powerups.stepPowerups(DT, game, come);
  steps(40, step);
  near(at[0], 6, 0.05);
  assert.ok(at.length >= 4 && at.slice(1).every((t, i) => t - at[i] >= 6.95 && t - at[i] <= 11.05));
  powerups.layPowerup('rush', { x: -15, y: 0, z: 0 }, 99);
  const before = at.length;
  steps(12, step);
  assert.ok(at.length > before, 'a second one does come');
  const count = at.length;
  powerups.layPowerup('blast', { x: -15, y: 0, z: 0 }, 99);
  steps(20, step);
  assert.equal(at.length, count);
  powerups.clearPowerups();
  racing = true;
  powerups.waitForNext(1);
  steps(20, step);
  assert.deepEqual([at.length, timers.next], [count, 1]);
});

test('you take it by rolling over it, once', () => {
  const taken = [];
  const step = () => powerups.stepPowerups(DT, game, { ...doing, take: k => taken.push(k) });
  powerups.layPowerup('blast', { x: 3 + 1.5, y: 0, z: -2 }, 9);
  powerups.layPowerup('rush', { x: 3 + 1.7, y: 0, z: -2 }, 9);
  game.marble.fall = 1;
  step();
  assert.deepEqual(taken, []);
  Object.assign(game.marble, { fall: 0, y: 3.1 });
  step();
  assert.deepEqual(taken, [], 'you are above it');
  game.marble.y = -3.1;
  step();
  assert.deepEqual(taken, [], 'or below it');
  game.marble.y = 2.9;
  step();
  step();
  assert.deepEqual([taken, lying.map(d => d.kind)], [['blast'], ['rush']]);
});

test('one you leave is gone when its time is up', () => {
  powerups.layPowerup('rush', { x: -15, y: 0, z: 0 }, 2);
  steps(1.9, stepPowerups);
  assert.equal(lying.length, 1);
  steps(0.2, stepPowerups);
  assert.equal(lying.length, 0);
});

test('Magnet slides it to you, over floor only', () => {
  const place = d => {
    lying.length = 0;
    powerups.layPowerup('rush', { x: 3 + d, y: 7, z: -2 }, 9);
    stepPowerups();
    return lying[0];
  };
  assert.equal(place(4).x, 7);
  learn('magnet');
  near(place(4).x, 7 - 7 * DT);
  near(place(4).y, level.ground(lying[0].x, -2).h);
  assert.equal(place(6.4).x < 9.4, true);
  assert.equal(place(6.6).x, 9.6);
  level.enterWorld(flat());
  const edge = level.size() / 2;
  Object.assign(game.marble, { x: edge + 3, z: 0 }); // out over the void
  lying.length = 0;
  powerups.layPowerup('rush', { x: edge - 0.2, y: 0, z: 0 }, 9);
  stepPowerups();
  assert.equal(lying[0].x, edge - 0.2);
});

test('a new one lands 8 to 24 metres from you, clear of pits and edges', () => {
  level.enterWorld(flat({ PITS: [{ x0: -14, x1: -6, z0: -8, z1: 8, y: -4 }] }));
  for (let i = 0; i < 300; i++) {
    lying.length = 0;
    if (!powerups.appear(game.marble, { isLow: false })) continue;
    const [d] = lying;
    const far = Math.hypot(d.x - 3, d.z + 2);
    assert.ok(far >= 8 && far <= 24 && !level.nearPit(d.x, d.z, 1.5));
    assert.ok([-1.5, 1.5].every(a => level.isFloor(d.x + a, d.z) && level.isFloor(d.x, d.z + a)));
    assert.equal(d.life, 12);
    near(d.y, level.ground(d.x, d.z).h);
  }
});

test('a heart only when you are low, never two of a kind, or just what was asked for', () => {
  const kinds = isLow => {
    const seen = new Set();
    for (let i = 0; i < 300; i++) {
      lying.length = 0;
      powerups.layPowerup('rush', { x: 0, y: 0, z: 0 }, 9);
      if (powerups.appear(game.marble, { isLow })) seen.add(lying[1].kind);
    }
    return [...seen].sort();
  };
  assert.deepEqual(
    [kinds(false), kinds(true)],
    [
      ['blast', 'freeze'],
      ['blast', 'freeze', 'heart'],
    ],
  );
  let hearts = 0;
  for (let i = 0; i < 2000; i++) {
    lying.length = 0;
    if (powerups.appear(game.marble, { isLow: true }) && lying[0].kind === 'heart') hearts++;
  }
  assert.ok(hearts > 700 && hearts < 900, `two in five when you are low, not ${hearts} in 2000`);
  lying.length = 0;
  while (!powerups.appear(game.marble, { isLow: false, kind: 'heart' }));
  assert.equal(lying[0].kind, 'heart');
});

test('in a dungeon it lands near you, wherever you are, and not without room', () => {
  level.enterWorld(dungeonWorld(2));
  const { cx: x, cz: z } = level.exitRoom();
  let came = 0;
  for (let i = 0; i < 50; i++) {
    lying.length = 0;
    if (!powerups.appear({ x, z }, { isLow: false })) continue;
    came++;
    assert.ok(Math.hypot(lying[0].x - x, lying[0].z - z) <= 24);
  }
  assert.ok(came > 25);
  lying.length = 0;
  assert.equal(powerups.appear({ x: 999, z: 999 }, { isLow: false }), false);
  assert.equal(lying.length, 0);
});

test('a cleared room leaves a heart if you are hurt, else one of the others, for 25 seconds', () => {
  level.enterWorld(flat({ PITS: [pit] }));
  const room = /** @type {any} */ ({ id: 1, cx: 5, cz: 3, hx: 12, hz: 12 });
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    lying.length = 0;
    powerups.rewardRoom(room, i % 2 === 0);
    const [d] = lying;
    assert.ok(lying.length === 1 && Math.abs(d.x - 5) <= 8 && Math.abs(d.z - 3) <= 8 && !level.nearPit(d.x, d.z, 1.5));
    assert.equal(d.life, 25);
    near(d.y, level.ground(d.x, d.z).h);
    if (i % 2) seen.add(d.kind);
    else assert.equal(d.kind, 'heart');
  }
  assert.deepEqual([...seen].sort(), ['blast', 'freeze', 'rush']);
});

/* ---------- Chests ---------- */

const room = (id, more = {}) => /** @type {any} */ ({ id, cx: 0, cz: 0, hx: 14, hz: 12, ...more });
const chestAt = (x, z, more = {}) => {
  const c = { m: room(0), gold: false, x, y: 0, z, shut: false, open: 0, ...more };
  chests.forTests.push(c);
  return c;
};

test('a small chest is shut until its own room is clear; a golden one is not', () => {
  chests.addChest(room(1), false, game.marble);
  chests.addChest(room(2), false, game.marble);
  chests.addChest(room(2), true, game.marble);
  assert.deepEqual(chests.forTests.map(c => c.shut), [true, true, false]); // prettier-ignore
  chests.unlock(2);
  assert.deepEqual(chests.forTests.map(c => c.shut), [true, false, false]); // prettier-ignore
});

test('chests stand inside the room, clear of pits, a golden one not on top of you', () => {
  level.enterWorld(flat({ PITS: [pit] }));
  for (let i = 0; i < 200; i++) {
    chests.clearChests();
    chests.addChest(room(0), false, game.marble);
    chests.addChest(room(0), true, game.marble);
    const [small, gold] = chests.forTests;
    assert.ok(Math.abs(small.x) <= 10 && Math.abs(small.z) <= 8 && !level.nearPit(small.x, small.z, 1.8));
    assert.ok(Math.abs(gold.x) <= 9 && Math.abs(gold.z) <= 9 && !level.nearPit(gold.x, gold.z, 4));
    assert.ok(Math.hypot(gold.x - 3, gold.z + 2) >= 4);
    near(small.y, level.ground(small.x, small.z).h);
  }
});

test('you open a chest by touching it: not a shut one, not from above, not while you fall', () => {
  const opened = [];
  const step = () => chests.stepChests(DT, game, c => opened.push(c));
  const c = chestAt(3 + 1.8, -2, { shut: true });
  step();
  c.shut = false;
  game.marble.fall = 1;
  step();
  Object.assign(game.marble, { fall: 0, y: 2.5 });
  step();
  assert.equal(opened.length, 0);
  game.marble.y = 0.6;
  c.x = 3 + 2;
  step();
  assert.equal(opened.length, 0);
  c.x = 3 + 1.8;
  step();
  step();
  assert.equal(opened.length, 1);
  assert.throws(() => (opened[0].gold = true));
  near(c.open, 0.01 + DT);
  chestAt(3, -2);
  game.marble.y = 2.3; // its underside is below the lid
  step();
  assert.equal(opened.length, 2);
});

test('a golden chest holds up any other in the same step', () => {
  const opened = [];
  const step = () => chests.stepChests(DT, game, c => opened.push(c.gold));
  chestAt(3, -2);
  chestAt(3, -2, { gold: true });
  chestAt(3, -2);
  step();
  assert.deepEqual(opened, [false, true]);
  step();
  assert.deepEqual(opened, [false, true, false]);
});

/* ---------- The whole floor ---------- */

const leaveOneOfEach = () => {
  gems.forTests.push(loose(1, 1));
  coins.forTests.push(loose(2, 2));
  powerups.layPowerup('rush', { x: 3, y: 0, z: 3 }, 9);
  chestAt(4, 4);
};
const counts = () => [gems, coins, powerups, chests].map(k => k.views().length);

test('the floor is put back exactly as you left it', () => {
  leaveOneOfEach();
  const things = [gems.forTests[0], coins.forTests[0], lying[0], chests.forTests[0]];
  const kept = keepPickups();
  clearPickups();
  assert.deepEqual(counts(), [0, 0, 0, 0]);
  assert.deepEqual([kept.gems.length, kept.chests.length], [1, 1], 'clearing the floor leaves what you kept');
  restorePickups(kept);
  assert.deepEqual([gems.forTests[0], coins.forTests[0], lying[0], chests.forTests[0]], things);
  assert.deepEqual(counts(), [1, 1, 1, 1]);
});

test('the next floor keeps your relics and timers, a new run nothing', () => {
  leaveOneOfEach();
  relics.addRelic('echo');
  powerups.start('rush');
  powerups.start('freeze');
  powerups.waitForNext(3);
  clearPickups();
  assert.deepEqual([relics.relic.echo, timers.rush, timers.next], [1, 5, 3]);
  leaveOneOfEach();
  resetPickups();
  assert.deepEqual([counts(), relics.relic.echo], [[0, 0, 0, 0], undefined]);
  assert.deepEqual(timers, { rush: 0, freeze: 0, next: 6 });
});
