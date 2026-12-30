// Skills: which are offered, and what flames, small marbles and the rest do. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { blast } from '../../src/enemies/damage.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import * as roster from '../../src/enemies/roster.js';
import { resetSkills, stepSkills } from '../../src/skills/step.js';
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
  Object.assign(
    addEnemy({ x, z, rm: -1, plain: true }, { depth: 1, floorOrWave: 1 }),
    { t: 1, s: 1, hp: 50, y: 0 },
    more,
  );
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
    floorOrWave: () => 1, home: () => null,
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

/* ---------- Rules that are easy to lose ---------- */

/** Goes round a circle of 2.5 m at 9 m/s. */
const circle = seconds => {
  for (let t = 0; t < seconds; t += DT) {
    const a = now * 3.6;
    Object.assign(game.marble, { vx: Math.cos(a) * 9, vz: Math.sin(a) * 9 });
    roll(DT);
  }
};
const middle = () => {
  const a = now * 3.6;
  return [game.marble.x - Math.sin(a) * 2.5, game.marble.z + Math.cos(a) * 2.5];
};

test('rolling a loop closes a ring only with the skill, and only after a full round', () => {
  learn({ fire: 3 });
  add(...middle(), { hp: 999 });
  circle(2.2);
  assert.equal(effects.includes('loop'), false);
  learn({ loop: 1 });
  fires.resetFires();
  roster.clear();
  const e = add(...middle(), { hp: 999 });
  circle(1.2);
  assert.equal(effects.includes('loop'), false);
  circle(1);
  assert.deepEqual([effects.filter(x => x === 'loop').length, e.hp < 996], [1, true]);
});

test('embers do not count as trail, and a second ring needs a full second', () => {
  const e = add(0, 0);
  const ring = trail => {
    fires.resetFires();
    for (let i = 0; i < 20; i++) fires.light(Math.cos(i * 0.314) * 3, Math.sin(i * 0.314) * 3, 9, trail);
  };
  const close = () => {
    Object.assign(game.marble, { x: 3, z: 0, vx: 0, vz: 0 });
    fires.closeLoop(game);
    return effects.filter(x => x === 'loop').length;
  };
  ring(false);
  assert.equal(close(), 0);
  ring(true);
  assert.equal(close(), 1);
  e.hp = 50;
  roll(0.8);
  ring(true);
  assert.equal(close(), 1);
  roll(0.3);
  ring(true);
  assert.equal(close(), 2);
  resetSkills();
  ring(true);
  assert.equal(close(), 3, 'a new run can ring at once');
});

test('flames smash at no health, and burn wider and harder with level and power', () => {
  const lost = (x, fire, power = 1) => {
    resetSkills();
    roster.clear();
    learn({ fire });
    game.power = () => power;
    fires.light(0, 0, 9);
    const e = add(x, 0);
    roll(DT);
    return (50 - e.hp) / DT;
  };
  assert.ok(Math.abs(lost(0, 0) - 3.4) < 1e-6);
  assert.ok(Math.abs(lost(0, 3) - 7.6) < 1e-6);
  assert.ok(Math.abs(lost(0, 0, 2) - 6.8) < 1e-6);
  assert.deepEqual([lost(0.9, 0), lost(0.9, 1) > 0], [0, true]);
  const weak = add(0, 0, { hp: 0.01 });
  const thrown = add(0, 0, { mode: 1 });
  roll(DT);
  assert.deepEqual([weak.mode, thrown.hp], [1, 50]);
});

test('a trail stops over a pit, is evenly spaced, and lasts longer with level', () => {
  learn({ fire: 1 });
  Object.assign(game.marble, { x: -8, vx: 8, fall: 1 });
  roll(0.3);
  assert.equal(fires.views().length, 0);
  game.marble.fall = 0;
  roll(1);
  const [a, b] = fires.views();
  assert.ok(b.x - a.x > 0.85 && b.x - a.x < 1.1);
  assert.ok(Math.abs(a.life - 1.7) < 1e-9);
  learn({ fire: 1 });
  roll(0.3);
  assert.ok(Math.abs(fires.views().at(-1).life - 2.3) < 1e-9);
});

test('Afterburner does nothing in the air or near top speed, and pushes the way you go', () => {
  learn({ after: 1 });
  const push = (vx, vz, air = false) => {
    fires.resetFires();
    fires.light(0, 0, 9);
    fires.forTests[0].t = 1;
    Object.assign(game.marble, { x: 0, z: 0, vx, vz, air });
    stepSkills(DT, game);
    return [game.marble.vx - vx, game.marble.vz - vz];
  };
  assert.deepEqual([push(6, 0, true), push(28, 0)], [[0, 0], [0, 0]]); // prettier-ignore
  const [x, z] = push(3, 4);
  assert.ok(x > 0 && Math.abs(z / x - 4 / 3) < 1e-9);
});

test('small marbles swing to both sides, wider with Long leash, never too fast, and they roll', () => {
  const width = () => {
    minis.resetMinis();
    minis.matchSkill(Object.assign(game.marble, { x: 0, z: 0, vx: 8, vz: 0 }));
    roll(1.5);
    game.marble.vx = 0;
    const [a, b] = minis.views().map(m => m.z);
    assert.ok(a < -1 && b > 1);
    return b - a;
  };
  learn({ split: 1 });
  const plain = width();
  assert.ok(minis.views()[0].q.w < 0.9999);
  learn({ wide: 2 });
  assert.ok(width() > plain * 1.5);
  minis.moveTo(-20, 0);
  roll(0.1);
  assert.ok(minis.views().every(m => Math.hypot(m.vx, m.vz) < 26.001 && Math.hypot(m.vx, m.vz) > 20));
});

test('Pinball goes after enemies near you, and big ones only with Steel shot', () => {
  learn({ split: 1, pinball: 1 });
  minis.matchSkill(game.marble);
  const far = add(9.5, 0);
  const big = add(3, 0, { big: true });
  roll(DT);
  assert.ok(minis.views().every(m => !m.tgt));
  learn({ shell: 1 });
  const small = add(-5, 0);
  roll(0.4);
  assert.deepEqual([far.hp, big.hp < 50, small.hp < 50], [50, true, true]);
});

test('Undertow needs smashing speed, has a reach, and never drags anyone off the floor', () => {
  learn({ drag: 1 });
  const dragged = (x, z, vx = 8) => {
    roster.clear();
    const e = add(x, z);
    Object.assign(game.marble, { x: 0, z: 0, vx });
    stepSkills(DT, game);
    return e.z !== z;
  };
  assert.equal(dragged(5, 2), true);
  assert.deepEqual([dragged(5, 2, 5), dragged(9.5, 2), dragged(5, 3.6), dragged(5, 0.2)], [false, false, false, false]); // prettier-ignore
  game.speed = () => 9; // falling straight down
  assert.equal(dragged(5, 2, 0), false);
});

test('a blast wakes and stuns, and starts no chain', () => {
  const smashed = [];
  game.reward = (e, gen) => smashed.push(gen);
  const [edge, dead] = [add(6, 0, { awake: false }), add(1, 0, { hp: 1 })];
  const [gone, thrown] = [add(1, 1, { gone: true }), add(1, 1, { mode: 1 })];
  blast({ x: 0, z: 0 }, { radius: 7, kill: 3, damage: 3 }, game);
  assert.deepEqual([edge.awake, edge.stun, dead.mode, smashed], [true, 0.5, 1, [9]]);
  assert.deepEqual([gone.kx, thrown.kx], [0, 0]);
});

test('a new run forgets levels, flames and small marbles', () => {
  learn({ split: 2, fire: 1 });
  minis.matchSkill(game.marble);
  fires.light(0, 0, 9);
  resetSkills();
  assert.deepEqual([levels.skill.split, fires.views().length, minis.views().length], [0, 0, 0]);
});

test('a level-up picks up to three different ones from what is on offer', () => {
  const save = { own: Object.keys(UP) };
  for (let i = 0; i < 50; i++) {
    const three = levels.pickThree(save);
    assert.equal(new Set(three).size, 3);
    assert.ok(three.every(k => levels.offers(save).includes(k)));
  }
  learn(Object.fromEntries(Object.entries(UP).map(([k, u]) => [k, u.max])));
  assert.deepEqual(levels.pickThree(save), []);
});

test('you can unlock a skill only with the points for it, once, and in order', () => {
  const save = { own: [], pts: UP.embers.cost };
  assert.equal(levels.canAfford({ ...save, pts: save.pts - 1 }, 'embers'), false);
  assert.equal(levels.canAfford(save, 'loop'), false, 'needs another first');
  assert.equal(levels.canSpend(save), true);
  assert.equal(levels.canSpend({ own: [], pts: 0 }), false);
  assert.equal(levels.canAfford(save, 'embers'), true);
  assert.equal(levels.canAfford({ own: ['embers'], pts: 99 }, 'embers'), false);
});
