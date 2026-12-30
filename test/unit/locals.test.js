// The monsters that live in one part of a run only: what each does to you, and what you can do with it. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as attacks from '../../src/enemies/attacks/attacks.js';
import { hit } from '../../src/enemies/damage.js';
import { fly } from '../../src/enemies/flying.js';
import { think } from '../../src/enemies/kinds/index.js';
import * as tethers from '../../src/enemies/kinds/tethers.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import * as roster from '../../src/enemies/roster.js';
import { arenaWorld } from '../../src/world/arena.js';
import * as level from '../../src/world/level.js';

const DT = 1 / 60;
let game;

beforeEach(() => {
  level.enterWorld({ ...arenaWorld(false), PILLARS: [], PITS: [] });
  attacks.resetAttacks();
  tethers.resetTethers();
  roster.clear();
  const nothing = () => {};
  game = {
    marble: { x: 0, y: level.ground(0, 0).h + 0.6, z: 0, vx: 0, vz: 0, fall: 0 },
    you: { radius: 0.6, topSpeed: 17, smashSpeed: 5.5, heavy: 0 },
    clock: 0, jump: 0, immune: false, fast: false, trampled: [], effects: [], bursts: [],
    time: () => game.clock,
    isSlowed: () => false, isFrozen: () => false, isRushing: () => false, isShielded: () => false,
    isImmune: () => game.immune, isFast: () => game.fast,
    depth: () => 1, floorOrWave: () => 1, home: () => null, power: () => 1,
    groundY: (x, z) => level.ground(x, z).h,
    enemies: roster.all,
    pull(vx, vz) { game.marble.vx += vx; game.marble.vz += vz; },
    trample: (e, o) => { game.trampled.push(o); o.mode = 1; },
    burst: (at, how) => game.bursts.push({ ...at, ...how }),
    effect: name => game.effects.push(name),
    breakUp: nothing, reward: nothing, score: nothing, clang: nothing, roomEmpty: nothing,
  }; // prettier-ignore
});

/** One of a kind, awake and ready to act. */
function add(kind, x, z = 0, more = {}) {
  const e = addEnemy({ x, z, rm: -1, kind, plain: true }, { depth: 1, floorOrWave: 1 });
  return Object.assign(e, { t: 1, tm: 0, ph: 1, y: level.ground(x, z).h }, more);
}

/** Everyone thinks and walks, the marble rolls, for `seconds` or until `done`. */
function live(seconds, done = () => false) {
  const { marble: M } = game;
  for (let i = 0; i < seconds * 60 && !done(); i++) {
    game.clock += DT;
    for (const e of roster.all()) {
      e.stun -= DT;
      if (e.mode || e.kind === 'grunt' || e.stun > 0) continue;
      const [dx, dz] = [M.x - e.x, M.z - e.z];
      const d = Math.hypot(dx, dz) || 1;
      const dir = [dx / d, dz / d];
      const speed = think(e, { dx, dz, d, dir, speed: 3 }, DT, game);
      e.x += dir[0] * speed * DT;
      e.z += dir[1] * speed * DT;
    }
    tethers.stepTethers(DT, game, (o, damage, way, gen) => hit(o, damage, way, gen, game));
    attacks.stepAttacks(DT, null); // only marks here, and they ask nothing
    M.x += M.vx * DT;
    M.z += M.vz * DT;
    M.y = level.ground(M.x, M.z).h + 0.6 + game.jump;
  }
}
const push = { vx: 10, vy: 5, vz: 0 };
const speed = () => Math.hypot(game.marble.vx, game.marble.vz);

test('a gong you ring throws everyone near and sends you on faster, up to a limit', () => {
  game.marble.vx = 10;
  hit(add('gong', 2), 1, push, 0, game);
  assert.equal(game.bursts.length, 1);
  assert.ok(Math.abs(speed() - 12) < 1e-9);
  game.marble.vx = 22;
  hit(add('gong', 2), 1, push, 0, game);
  assert.equal(speed(), 22, 'fast enough already');
});

test('a body you throw rings a gong too, without speeding you up, and a blast does not ring it', () => {
  game.marble.vx = 10;
  hit(add('gong', 2), 1, push, 1, game);
  assert.deepEqual([game.bursts.length, speed()], [1, 10]);
  hit(add('gong', 2), 1, push, 9, game);
  assert.equal(game.bursts.length, 1);
});

for (const kind of ['wheelback', 'leech'])
  test(`a smashed ${kind} rolls on, bounces off the edge and bowls over whoever it meets, then is gone`, () => {
    const e = add(kind, 0);
    const [near, far] = [add('grunt', 5), add('grunt', 5, 9)];
    hit(e, 1, push, 0, game);
    assert.ok(e.mode === 1 && e.rolls > 2 && e.vx > 14);
    let [bounced, most] = [false, 0];
    for (let i = 0; i < 60 * 6 && !e.dead; i++) {
      e.t += DT;
      fly(e, DT, game);
      bounced ||= e.vx < 0;
      if (e.rolls > 0) most = Math.max(most, e.t);
      if (e.rolls > 0) assert.ok(level.isFloor(e.x, e.z));
    }
    assert.ok(near.mode === 1 && !far.mode, 'only the one in its way');
    assert.ok(bounced && most < 0.1 && e.dead);
  });

test('a wheelback marks its line before it rolls', () => {
  const e = add('wheelback', 8);
  live(0.1);
  assert.ok(e.wind > 0.5 && e.len > 5 && e.x === 8);
  live(1.2, () => e.st === 'run');
  live(0.3);
  assert.ok(e.x < 6, 'on its way');
});

test('a plugfish warns, then pulls you and the crowd in, and the crowd goes down', () => {
  const e = add('plugfish', 4);
  const [near, far] = [add('grunt', 6), add('grunt', 14)];
  live(0.9);
  assert.equal(attacks.views().length, 1);
  assert.deepEqual([speed(), near.kx], [0, 0]);
  live(0.4);
  assert.ok(e.st === 'whirl' && game.marble.vx > 3 && near.kx < 0 && !far.kx);
  near.x = 4.5;
  live(DT);
  assert.deepEqual(game.trampled, [near]);
  game.marble.x = -30;
  live(1.2);
  assert.ok(e.st === null && e.stun > 0, 'tired');
});

test('a hook marks its line, goes through the crowd and reels you in fast enough to smash him', () => {
  const e = add('hookhand', 9);
  const grunt = add('grunt', 5);
  live(0.8);
  assert.ok(e.wind > 0 && !speed());
  live(1, () => e.st === 'reel');
  assert.ok(e.st === 'reel' && game.trampled.includes(grunt));
  live(0.4);
  assert.ok(game.marble.vx > 7);
  live(1, () => e.st === null);
  assert.ok(e.st === null && game.marble.x < e.x);
});

test('step aside and the hook misses; jump and it goes under you; shielded it bounces off', () => {
  const miss = change => {
    roster.clear();
    Object.assign(game.marble, { x: 0, z: 0, y: level.ground(0, 0).h + 0.6, vx: 0, vz: 0 });
    Object.assign(game, { immune: false, jump: 0 });
    const e = add('hookhand', 9);
    live(0.5);
    change();
    let caught = false;
    live(1.5, () => (caught ||= e.st === 'reel'));
    return !caught && !speed();
  };
  assert.ok(!miss(() => {}), 'standing still it has you');
  assert.ok(miss(() => (game.marble.z = 3)));
  assert.ok(miss(() => (game.jump = 3)));
  assert.ok(miss(() => (game.immune = true)) && game.effects.includes('blocked'));
});

/** Two goblins with their chain tight, straight in front of the marble. */
function tight() {
  const pair = [add('goblin', 6, -3), add('goblin', 6, 3)];
  live(6, () => tethers.views()[0]?.st === 'tight');
  assert.equal(tethers.views()[0]?.st, 'tight');
  return pair;
}

test('goblins stretch their chain in front of you after a warning, and it throws you back', () => {
  let warned = 0;
  add('goblin', 6, -3);
  add('goblin', 6, 3);
  live(6, () => ((warned += tethers.views()[0]?.st === 'warn' ? DT : 0), tethers.views()[0]?.st === 'tight'));
  assert.ok(warned > 0.7);
  game.marble.vx = 10;
  live(1.5, () => game.marble.vx < 0);
  assert.ok(game.marble.vx < 0 && game.marble.vx > -5 && game.effects.includes('caught'));
  assert.equal(tethers.views()[0].st, 'slack', 'so it has you once');
});

test('fast enough you snap it, and take both and the crowd beside it along', () => {
  const [a, b] = tight();
  const [near, far] = [add('grunt', 8), add('grunt', 20)];
  Object.assign(game.marble, { vx: 15 });
  game.fast = true;
  live(1, () => a.mode === 1);
  assert.deepEqual([a.mode, b.mode, near.mode, far.mode, tethers.views().length], [1, 1, 1, 0, 0]);
  assert.equal(game.marble.vx, 15);
});

test('jump over a chain, or smash one of them, and it does nothing', () => {
  const [a, b] = tight();
  Object.assign(game.marble, { vx: 10 });
  game.jump = 3;
  live(1);
  assert.ok(game.marble.vx === 10);
  a.mode = 1;
  live(DT);
  assert.equal(tethers.views().length, 0);
  live(1);
  assert.ok(!tethers.of(b), 'one on its own has no chain');
});

test('chains are still there when you come back from the arena', () => {
  tight();
  const kept = tethers.keepTethers();
  tethers.resetTethers();
  assert.equal(tethers.views().length, 0);
  tethers.restoreTethers(kept);
  assert.equal(tethers.views().length, 1);
});

/** The arena with one pit, 6 metres across, between x 2 and 8. */
const withPit = () => level.enterWorld({ ...arenaWorld(false), PILLARS: [], PITS: [{ x0: 2, x1: 8, z0: -3, z1: 3 }] });

test('a hookhand never throws across a pit, and stops you short of one', () => {
  withPit();
  const e = add('hookhand', 11);
  live(4, () => e.st === 'reel');
  assert.ok(e.st !== 'throw' && e.st !== 'reel' && !speed());
  Object.assign(e, { st: 'reel', tm: 0.8, wind: 0 });
  live(1);
  assert.ok(game.marble.x < 2 && !speed());
});

test('he lets go of you far away, and slowed time does not hold you longer', () => {
  const e = add('hookhand', 9, 0, { st: 'reel', tm: 0.8 });
  game.marble.x = -8;
  live(DT);
  assert.ok(e.st === null && !speed());
  game.isSlowed = () => true;
  Object.assign(game.marble, { x: 0 });
  Object.assign(e, { st: 'reel', tm: 0.8, x: 30 });
  e.x = 12;
  let held = 0;
  live(2, () => ((held += DT), e.st === null));
  assert.ok(held < 0.9);
});

test('fire and blasts leave no ball behind', () => {
  const e = add('wheelback', 0);
  hit(e, 9, push, 9, game);
  assert.ok(e.mode === 1 && !e.rolls);
});

test('a rolling body that meets a pit falls in', () => {
  withPit();
  const e = add('wheelback', -2);
  hit(e, 1, push, 0, game);
  for (let i = 0; i < 60 && e.mode === 1; i++) fly(e, DT, game);
  assert.equal(e.mode, 2);
});

test('no chain is pulled tight across a pit, and whirl and chain leave bosses alone', () => {
  withPit();
  add('goblin', 5, -4);
  add('goblin', 5, 4);
  tethers.join(roster.all()[0], roster.all());
  for (let i = 0; i < 240; i++) tethers.stepTethers(DT, game, () => {});
  assert.equal(tethers.views()[0].st, 'slack');
  roster.clear();
  const boss = add('grunt', -1, 0, { kind: 'boss' });
  add('plugfish', -2, 0, { st: 'whirl', tm: 1 });
  const { kx } = boss;
  boss.stun = 9; // it doesn't think here
  live(0.3);
  assert.ok(boss.kx === kx && !game.trampled.length);
});
