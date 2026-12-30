// How bosses fight: every move and attack warns first, and every weakness is real. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as attacks from '../../src/enemies/attacks/attacks.js';
import * as bombs from '../../src/enemies/attacks/bombs.js';
import { isOpen, makeBoss, makeHalf, stepBoss, takeHit } from '../../src/enemies/boss/boss.js';
import { TRAITS } from '../../src/enemies/boss/traits.js';
import { arenaWorld } from '../../src/world/arena.js';
import * as level from '../../src/world/level.js';

const DT = 1 / 60;
const room = { id: -1, cx: 0, cz: 0, hx: 15, hz: 15, y: 0, kind: '', depth: 0, rot: 0 };
let game;
let enemies;

function enter(PILLARS) {
  level.enterWorld({ ...arenaWorld(false), PITS: [], PILLARS });
}

beforeEach(() => {
  enter([]);
  attacks.resetAttacks();
  bombs.resetBombs();
  enemies = [];
  game = {
    marble: { x: 8, y: 0.6, z: 3, vx: 0, vz: 0, fall: 0 },
    you: { radius: 0.6, smashSpeed: 5.5 }, hurts: 0, fast: false,
    isFast: () => game.fast,
    speed: () => (game.fast ? 6 : 5),
    isRushing: () => false,
    isShielded: () => false,
    isImmune: () => game.hurts > 0,
    hurt: () => void game.hurts++,
    met: 0, slams: [], pulled: 0, effects: [], frozen: false, depthNow: 9,
    time: () => 0,
    isSlowed: () => false,
    isFrozen: () => game.frozen,
    depth: () => game.depthNow,
    enemies: () => enemies,
    groundY: () => 0,
    effect: name => game.effects.push(name),
    pound() {},
    trample() {},
    meetBoss: () => game.met++,
    slam: (x, z, r) => game.slams.push([x, z, r]),
    pull: vx => (game.pulled += vx),
    addHelper: (x, z, rm) => enemies.push({ x, z, rm, mode: 0 }),
  }; // prettier-ignore
});

/** @param {Partial<import('../../src/enemies/boss/traits.js').Traits>} [traits] */
function boss(traits = {}, more = {}) {
  const b = { move: 'charge', attack: 'rings', weak: 'dizzy', twist: 'split', ...traits };
  const e = makeBoss({ x: -4, y: 0, z: -4, rm: -1, mode: 0, awake: true, stun: 0 }, b, room, 2); // prettier-ignore
  return Object.assign(e, more);
}

/** Fight for `seconds`, or until `done`. Returns the states it went through. */
function fight(e, seconds, done = () => false) {
  const states = [e.st];
  for (let i = 0; i < seconds * 60 && !done(); i++) {
    stepBoss(e, DT, game);
    if (states.at(-1) !== e.st) states.push(e.st);
  }
  return states;
}
const untilIn = (e, state) => fight(e, 20, () => e.st === state);

test('it sleeps until woken, and is announced once', () => {
  const e = boss({}, { awake: false });
  fight(e, 3);
  assert.deepEqual([e.st, e.tm, game.met], ['rest', 1.6, 0]);
  e.awake = true;
  fight(e, 1);
  assert.equal(game.met, 1);
});

test('every move is followed by a dizzy moment, then an attack, then a rest', () => {
  const middle = { charge: ['aim', 'run'], roll: ['aim', 'run'], hop: ['leap'], blink: ['gone'], throw: ['aim', 'thrown'], flow: ['melt', 'flow', 'rise'] }; // prettier-ignore
  assert.deepEqual(Object.keys(middle).sort(), Object.keys(TRAITS.move).sort());
  for (const [move, states] of Object.entries(middle)) {
    const e = boss({ move });
    const seen = fight(e, 30, () => e.cyc === 1 && e.st === 'rest');
    assert.deepEqual(seen, ['rest', ...states, 'dizzy', 'wind', 'cast', 'rest'], move);
  }
});

test('it lands where it marked, however far you have rolled', () => {
  for (const [move, state] of [
    ['hop', 'leap'],
    ['blink', 'gone'],
    ['flow', 'rise'],
  ]) {
    // prettier-ignore
    game.slams = [];
    attacks.resetAttacks();
    const e = boss({ move });
    untilIn(e, state);
    const [mark] = attacks.views();
    game.marble.x = -14;
    untilIn(e, 'dizzy');
    const [[x, z, reach]] = game.slams;
    assert.ok(Math.hypot(x - mark.x, z - mark.z) < 1e-9 && reach === mark.r, move);
    game.marble.x = 8;
  }
});

test('the skull comes back by itself: it bounces and stays in the room', () => {
  for (let n = 0; n < 40; n++) {
    attacks.resetAttacks();
    game.marble.x = Math.cos(n) * 9;
    game.marble.z = Math.sin(n) * 9;
    game.effects = [];
    const e = boss({ move: 'throw' });
    untilIn(e, 'thrown');
    game.marble.fall = 1; // out of its way
    const states = fight(e, 9, () => {
      if (e.skull) assert.ok(Math.abs(e.skull.x) <= 15 && Math.abs(e.skull.z) <= 15);
      return e.st === 'dizzy';
    });
    assert.deepEqual([states.at(-1), e.skull], ['dizzy', null]);
    assert.ok(game.effects.includes('bounce'));
    game.marble.fall = 0;
  }
});

test('its skull hurts you once, unless you are fast enough to send it back, which leaves it dizzy for longer', () => {
  const meet = fast => {
    game.fast = fast;
    game.hurts = 0;
    const e = boss({ move: 'throw' });
    untilIn(e, 'thrown');
    assert.ok(isOpen(e, game.marble, false), 'the body is open meanwhile');
    untilIn(e, 'dizzy');
    return [game.hurts, e.tm > 1.5];
  };
  assert.deepEqual([meet(false), meet(true)], [[1, false], [0, true]]); // prettier-ignore
});

test('the skull rolls over the ground where it is, not where its owner stands', () => {
  const flat = game.groundY;
  game.groundY = x => (x > 0 ? 3 : 0);
  const e = boss({ move: 'throw' }, { x: -4 });
  Object.assign(game.marble, { x: 8, y: 0.6, z: -4 }); // far below it: the skull goes by overhead
  Object.assign(game, { hurts: 0, fast: false });
  untilIn(e, 'thrown');
  const heights = new Set();
  fight(e, 9, () => {
    if (e.skull) heights.add(e.skull.y);
    return e.st === 'dizzy';
  });
  Object.assign(game, { groundY: flat });
  Object.assign(game.marble, { x: 8, y: 0.6, z: 3 });
  assert.deepEqual([[...heights].sort(), game.hurts], [[0, 3], 0]);
});

test('the wave carries you along but never hurts you, and warns before it rises', () => {
  const e = boss({ move: 'flow' });
  let warned = 0;
  untilIn(e, 'flow');
  fight(e, 9, () => {
    assert.ok(Math.abs(e.x) < 13.01 && Math.abs(e.z) < 13.01);
    if (e.st === 'rise') warned += DT;
    return e.st === 'dizzy';
  });
  assert.ok(game.pulled !== 0 && game.hurts === 0 && warned > 0.75, JSON.stringify([game.pulled, game.hurts, warned]));
  assert.equal(game.slams.length, 1);
});

test('only a boss that is away is out of reach: blinked, or a wave', () => {
  const wave = boss({ move: 'flow' });
  for (const [state, isAway] of [
    ['melt', false],
    ['flow', true],
    ['rise', true],
    ['dizzy', false],
  ]) {
    // prettier-ignore
    untilIn(wave, state);
    assert.equal(wave.gone, isAway, String(state));
  }
  const e = boss({ move: 'blink' });
  untilIn(e, 'gone');
  assert.equal(e.gone, true);
  untilIn(e, 'dizzy');
  assert.equal(e.gone, false);
});

test('each attack starts what its name says', () => {
  const kinds = { rings: ['ring', 2], lobs: ['lob', 6], fire: ['zone', 5], pull: ['mark', 1] };
  assert.deepEqual(Object.keys(kinds).sort(), Object.keys(TRAITS.attack).sort());
  for (const [attack, [kind, n]] of Object.entries(kinds)) {
    attacks.resetAttacks();
    untilIn(boss({ attack }), 'cast');
    assert.deepEqual(attacks.views().map(a => a.k), Array(n).fill(kind), attack); // prettier-ignore
  }
});

test('the void drags you in, then slams', () => {
  const e = boss({ attack: 'pull' }, { st: 'cast', tm: 1 });
  fight(e, 0.5);
  assert.ok(game.pulled < -5 && !game.slams.length);
  untilIn(e, 'rest');
  assert.equal(game.slams.length, 1);
});

test('a charge stops at the edge, and a column stops it too', () => {
  const e = boss({}, { st: 'aim', tm: 0, ux: 1, uz: 0, z: 0 });
  untilIn(e, 'dizzy');
  assert.ok(e.x > 12 && e.x < 13 && game.effects.includes('crash'));
  enter([{ x: 6, z: 0, r: 0.9 }]);
  const other = boss({}, { st: 'aim', tm: 0, ux: 1, uz: 0, z: 0 });
  untilIn(other, 'dizzy');
  assert.ok(other.x > 3 && other.x < 4);
});

test('a roll bounces and stays in the room', () => {
  const e = boss({ move: 'roll' }, { st: 'run', tm: 3.4, ux: 0.6, uz: 0.8 });
  fight(e, 3.3, () => {
    assert.ok(Math.abs(e.x) < 13 && Math.abs(e.z) < 13);
    return false;
  });
  assert.ok(game.effects.includes('bounce'));
});

test('it waits while you are away', () => {
  game.marble.fall = 1;
  const e = boss();
  assert.deepEqual(fight(e, 6), ['rest']);
  assert.deepEqual([e.x, e.z], [-4, -4]);
});

test('twists: helpers every other time and never a crowd, mines only while it moves', () => {
  const e = boss({ twist: 'summon' });
  fight(e, 120);
  assert.ok(enemies.length >= 9 && enemies.length < 12);
  bombs.resetBombs();
  const mines = boss({ twist: 'mines' });
  untilIn(mines, 'run');
  assert.equal(bombs.views().length, 0);
  untilIn(mines, 'dizzy');
  assert.ok(bombs.views().length >= 1);
});

test('a raging one speeds up when it is hurt, and the first boss gives you more time', () => {
  const warning = (hp, depth) => {
    game.depthNow = depth;
    const e = boss({ twist: 'rage' });
    e.hp *= hp;
    untilIn(e, 'aim');
    return +e.tm.toFixed(3);
  };
  assert.deepEqual([warning(1, 9), warning(0.5, 9), warning(1, 3)], [0.95, 0.589, 1.188]);
});

test('its shield takes three hits, then it is open for a while', () => {
  const e = boss({ weak: 'shield' }, { tm: 99 });
  const hit = () => takeHit(e, game.marble, true);
  assert.deepEqual([hit(), hit(), hit(), hit()], [0, 0, 0, 1.15]);
  fight(e, 6.9);
  assert.equal(hit(), 1.15);
  fight(e, 0.2);
  assert.equal(hit(), 0);
});

test('a boss that splits leaves two small ones that take turns', () => {
  const parent = boss({}, { x: 12 });
  const [a, b] = [boss(), boss()];
  makeHalf(a, parent, -1);
  makeHalf(b, parent, 1);
  assert.ok(a.half && b.half && a.s < parent.s && a.mhp < parent.mhp / 2);
  assert.deepEqual([a.x, b.x], [9, 12.5], 'inside the room');
  assert.notEqual(a.tm, b.tm);
});

test('frozen, it only creeps', () => {
  game.frozen = true;
  const e = boss();
  fight(e, 1);
  assert.ok(Math.abs(e.tm - (1.6 - 0.35)) < 0.01);
});

test('it has a golden edge exactly when a hit would hurt, for every weakness', () => {
  const front = { x: 0, z: 5 };
  const back = { x: 0, z: -5 };
  const seen = { open: 0, shut: 0 };
  for (const weak of Object.keys(TRAITS.weak))
    for (const you of [front, back])
      for (const isFast of [true, false])
        for (const more of [{}, { st: 'dizzy' }, { shieldHp: 0 }]) {
          const e = Object.assign(makeBoss(/** @type {any} */ ({ x: 0, z: 0, mode: 0 }), { move: 'charge', weak }, room, 1), { face: 0 }, more); // prettier-ignore
          const open = isOpen(e, you, isFast);
          assert.equal(open, takeHit(e, you, isFast) >= 1, JSON.stringify([weak, you, isFast, more]));
          seen[open ? 'open' : 'shut']++;
          assert.equal(isOpen(Object.assign(e, { gone: true }), you, isFast), false, 'not while it is away');
        }
  assert.ok(seen.open > 10 && seen.shut > 10, JSON.stringify(seen));
});

test('no golden edge while it leaps over you, where you roll under it', () => {
  const e = boss({ move: 'hop', weak: 'shield' }, { shieldHp: 0 });
  const open = () => isOpen(e, game.marble, true);
  assert.equal(open(), true);
  untilIn(e, 'leap');
  fight(e, 0.4);
  assert.deepEqual([e.st, open()], ['leap', false]);
  untilIn(e, 'dizzy');
  assert.equal(open(), true);
});
