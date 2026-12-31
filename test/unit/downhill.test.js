// Downhill: the clock, speed pads, medals, scarecrows and the daily. `just unit`.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, mock, test } from 'node:test';
import * as daily from '../../src/downhill/daily.js';
import { MEDALS, clock, goalsFrom, medalOf, placeFor, placeForCount, timesFrom } from '../../src/downhill/medals.js';
import { resetPads, stepPads } from '../../src/downhill/pads.js';
import * as race from '../../src/downhill/race.js';
import { dailyCards, prizeCard, prizeFor, titleOf } from '../../src/downhill/result.js';
import { coinSpots, standLocals, standScarecrows, wakeStretch } from '../../src/downhill/layout.js';
import { themedSlope } from '../../src/downhill/themes.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import * as roster from '../../src/enemies/roster.js';
import { seeded } from '../../src/util.js';
import * as level from '../../src/world/level.js';
import { slopeWorld } from '../../src/world/slope.js';

const fast = { vx: 9, vz: 0, air: false };
const add = (x, z, big, rm) => addEnemy({ x, z, big, rm, plain: true }, { depth: 9, floorOrWave: 9 });

beforeEach(() => {
  roster.clear();
  race.resetRace();
});
afterEach(() => mock.timers.reset());

/* ---------- The clock ---------- */

test('the clock waits until you roll on the ground, then never stops', () => {
  race.startRace({ length: 100, count: 10, smashed: 0 });
  assert.equal(race.stepRace(1, { vx: 1, vz: 1, air: false }), false);
  assert.equal(race.stepRace(1, { vx: 9, vz: 0, air: true }), false);
  assert.equal(race.timeNow(), 0);
  assert.equal(race.stepRace(0.5, { vx: 0, vz: 1.6, air: false }), true);
  assert.equal(race.stepRace(0.5, { vx: 0, vz: 0, air: true }), true);
  assert.equal(race.timeNow(), 1);
});

test('a pit adds two seconds, every fifth in a row takes one off, and it never goes below zero', () => {
  race.startRace({ length: 100, count: 10, smashed: 0 });
  race.stepRace(3, fast);
  assert.equal(race.hitPit(), 2, 'the seconds it costs');
  race.hitPit();
  assert.equal(race.timeNow(), 7);
  const paid = Array.from({ length: 11 }, (_, i) => i + 1).filter(n => race.countCombo(n));
  assert.deepEqual(paid, [5, 10]);
  assert.equal(race.timeNow(), 5);
  assert.deepEqual(race.adjustments(), { pits: 4, combos: 2 });
  for (let i = 0; i < 8; i++) race.countCombo(5);
  assert.equal(race.timeNow(), 0);
});

test('smashed counts from the start of the race, and never past what stands there', () => {
  race.startRace({ length: 100, count: 10, smashed: 40 });
  assert.deepEqual(race.smashedOf(43), { smashed: 3, count: 10 });
  assert.deepEqual(race.smashedOf(60), { smashed: 10, count: 10 });
});

test('the end gives your time and medal, and a new race starts clean', () => {
  const run = seconds => {
    race.startRace({ length: 200, count: 1, smashed: 0 });
    race.stepRace(seconds, fast);
    const end = race.endRace();
    assert.equal(race.placeWon(), end.place);
    return end;
  };
  assert.deepEqual([9, 14, 20, 40].map(run), [
    { time: 9, place: 0 },
    { time: 14, place: 1 },
    { time: 20, place: 2 },
    { time: 40, place: -1 },
  ]);
  assert.equal(race.isRacing(), true);
  race.resetRace();
  assert.deepEqual([race.isRacing(), race.countCombo(5)], [false, false]);
});

test('the medal is for the final time, against a time that fits the length of the track', () => {
  race.startRace({ length: 300, count: 1, smashed: 0 });
  assert.deepEqual(race.medalTimes(), [15, 24, 34.5]);
  race.stepRace(14, fast);
  race.hitPit();
  assert.deepEqual(race.endRace(), { time: 16, place: 1 });
  race.countCombo(5);
  assert.deepEqual(race.endRace(), { time: 15, place: 0 });
});

/* ---------- Medals ---------- */

test('medal times are rounded to half a second, and reaching one exactly is enough', () => {
  assert.deepEqual(timesFrom(10.1), [10, 16, 23]);
  assert.deepEqual(timesFrom(10.3), [10.5, 16.5, 23.5]);
  assert.deepEqual([10, 10.01, 23, 23.01].map(t => placeFor(t, [10, 16, 23])), [0, 1, 2, -1]); // prettier-ignore
});

test('what each medal gives', () => {
  assert.deepEqual([0, 1, 2, -1].map(m => medalOf(m).gold), [60, 40, 25, 10]); // prettier-ignore
  assert.throws(() => Object.assign(MEDALS[0], { gold: 1 }));
  assert.deepEqual([clock(0), clock(9.96), clock(65.3)], ['0:00.0', '0:10.0', '1:05.3']);
});

/* ---------- Speed pads ---------- */

test('a pad shoots you down the hill, once a second, only on the ground and on top of it', () => {
  level.enterWorld(slopeWorld(3)); // always begins with a ramp, which has one
  resetPads();
  const [p] = level.pads();
  const said = [];
  const roll = (along, side, more = {}, dt = 1 / 60) => {
    const [x, z] = p.ax ? [p.x + along, p.z + side] : [p.x + side, p.z + along];
    const M = { x, z, vx: 0, vz: 0, fall: 0, air: false, ...more };
    stepPads(dt, { marble: M, you: { topSpeed: 10 }, effect: what => said.push(what) });
    return p.ax ? [M.vx, M.vz] : [M.vz, M.vx];
  };
  for (const missed of [roll(1.7, 0), roll(0, 2.1), roll(0, 0, { air: true }), roll(0, 0, { fall: 1 })])
    assert.deepEqual(missed, [0, 0]);
  assert.deepEqual(roll(1.5, 1.9), [13.5, 0]);
  assert.deepEqual(roll(0, 0, {}, 0.9), [0, 0], 'it rests');
  assert.deepEqual(roll(0, 0, { vx: 20, vz: 20 }, 0.2), [20, 20], 'never slower');
  assert.deepEqual(said, ['pad', 'pad']);
  resetPads();
  assert.deepEqual(roll(0, 0), [13.5, 0]);
});

test('each pad pushes along its own stretch, and rests on its own, wherever you are', () => {
  const facing = ax => level.pads().find(p => p.ax === ax);
  for (let seed = 1; !facing(true) || !facing(false); seed++) seeded(seed, () => level.enterWorld(slopeWorld(12)));
  resetPads();
  const [a, b] = [facing(true), facing(false)];
  const pushed = [];
  const on = ({ x, z }, dt = 1 / 60) => {
    let hit = false;
    const marble = { x, z, vx: 0, vz: 0, fall: 0, air: false };
    stepPads(dt, { marble, you: { topSpeed: 10 }, effect: () => (hit = true) });
    if (hit) pushed.push([marble.vx, marble.vz]);
    return hit;
  };
  assert.deepEqual([on(a), on(a), on(b), on(b)], [true, false, true, false]);
  assert.deepEqual(pushed, [[13.5, 0], [0, 13.5]]); // prettier-ignore
  on({ x: 999, z: 999 }, 1.1);
  assert.equal(on(a), true);
  on({ x: 999, z: 999 }, 1.1);
  for (const side of [-1, 1]) {
    const off = m => (b.ax ? { x: b.x + m * side, z: b.z } : { x: b.x, z: b.z + m * side });
    const beside = m => (b.ax ? { x: b.x, z: b.z + m * side } : { x: b.x + m * side, z: b.z });
    assert.deepEqual([on(off(1.62)), on(beside(2.02)), on(off(1.58))], [false, false, true]);
    on({ x: 999, z: 999 }, 1.1);
    assert.equal(on(beside(1.98)), true);
    on({ x: 999, z: 999 }, 1.1);
  }
});

/* ---------- The track ---------- */

/* Per kind of stretch, not whole tracks: which kinds a seed picks depends on how the browser sorts (`pickKinds` in slope.js). */
test('every scarecrow and coin keeps its exact place on its kind of stretch', () => {
  const seen = {};
  for (let seed = 1; seed < 30; seed++) {
    roster.clear();
    seeded(seed, () => level.enterWorld(slopeWorld(12)));
    standScarecrows(add);
    for (const g of level.stretches().slice(0, -1)) {
      const local = (x, z) => {
        const [t, l] = g.ax ? [x - g.x - 5, z - g.z] : [z - g.z - 5, x - g.x];
        return [t, l].map(v => Math.round(v * 1000) / 1000 + 0);
      };
      const crows = roster.all().filter(e => e.rm === g.i).map(e => [...local(e.x, e.z), e.big]); // prettier-ignore
      const coins = coinSpots().map(([x, z]) => local(x, z)).filter(([t, l]) => t > 0 && t < g.L && Math.abs(l) < 5); // prettier-ignore
      const text = JSON.stringify([crows.map(String).sort(), coins]);
      (seen[g.kind + (g.s ? (g.s < 0 ? 'Left' : 'Right') : '')] ??= new Set()).add(
        createHash('md5').update(text).digest('hex').slice(0, 8),
      );
    }
  }
  const kinds = Object.fromEntries(Object.entries(seen).map(([kind, looks]) => [kind, [...looks].join()]));
  assert.deepEqual(kinds, {
    jump: '691afc03',
    ramp: '018c5bca',
    slalomLeft: '4f26ef4d',
    slalomRight: 'a51a1415',
    stairs: '089a6292',
  });
});

test('everything on the track is a harmless scarecrow, on the floor, and counted in its room', () => {
  for (let seed = 1; seed < 25; seed++) {
    seeded(seed, () => {
      roster.clear();
      level.enterWorld(slopeWorld(3 + 3 * (seed % 4)));
      standScarecrows(add);
    });
    const all = roster.all();
    assert.ok(all.length > 60);
    for (const e of all) {
      assert.ok(e.dummy && e.body === 'imp' && level.isFloor(e.x, e.z) && !level.nearPit(e.x, e.z, 0.7));
      assert.deepEqual([e.hp, e.mhp, e.look === 3], e.big ? [2, 2, true] : [1, 1, false]);
      assert.equal(e.face, level.stretches()[e.rm].ax ? -Math.PI / 2 : Math.PI);
    }
    for (const r of level.forTests.D.rooms) assert.equal(r.alive, all.filter(e => e.rm === r.id).length);
  }
});

test('how many stand on each kind of stretch, and none in the last corner', () => {
  const want = { ramp: 16, stairs: 20, slalom: 12, jump: 5 };
  const seen = new Set();
  for (let seed = 1; seed < 40; seed++) {
    seeded(seed, () => {
      roster.clear();
      level.enterWorld(slopeWorld(12));
      standScarecrows(add);
    });
    const last = level.exitRoom().id;
    for (const g of level.stretches()) {
      const here = roster.all().filter(e => e.rm === g.i);
      assert.equal(here.length, want[g.kind] + (g.i === last ? 0 : 3), g.kind);
      assert.equal(here.filter(e => e.big).length, g.kind === 'ramp' ? 1 : 0);
      seen.add(g.kind);
    }
  }
  assert.equal(seen.size, 4);
});

test('coins lie on the floor, clear of columns and pits, and swing round a slalom', () => {
  let widest = 0;
  for (let seed = 1; seed < 30; seed++) {
    seeded(seed, () => level.enterWorld(slopeWorld(9)));
    const spots = coinSpots();
    assert.ok(spots.length > 50);
    for (const [x, z] of spots) assert.ok(level.isFloor(x, z) && !level.nearPit(x, z, 0.8));
    for (const g of level.stretches().filter(s => s.kind === 'slalom'))
      for (const [x, z] of spots.filter(([a, b]) => level.roomAt(a, b) === g.i))
        widest = Math.max(widest, Math.abs(g.ax ? z - g.z : x - g.x));
  }
  assert.ok(widest > 1.5 && widest <= 1.7);
});

/* ---------- The daily ---------- */

const noon = day => mock.timers.enable({ apis: ['Date'], now: (day + 0.5) * 864e5 });

test('everyone gets the same track, whatever browser they have', () => {
  const tracks = [20800, 20801, 20802].map(day => {
    noon(day);
    const { floor, seed } = daily.openDay();
    mock.timers.reset();
    level.enterWorld(seeded(seed, () => slopeWorld(floor)));
    return level.stretches().map(g => g.kind + (g.s ? (g.s > 0 ? '+' : '-') : '') + (g.ax ? 'x' : 'z')).join(' '); // prettier-ignore
  });
  // If this fails, the website and an older app have different dailies: change them only on purpose.
  assert.deepEqual(tracks, [
    'rampx stairsz slalom-x jumpz rampx slalom-z stairsx',
    'rampx stairsz slalom+x jumpz slalom-x stairsz jumpx rampz',
    'rampz stairsx jumpz slalom+x jumpz slalom+x',
  ]);
});

test('the date picks the track, and three days running have different floors', () => {
  const days = [20800, 20801, 20802].map(day => {
    noon(day);
    const open = daily.openDay();
    mock.timers.reset();
    return open;
  });
  assert.deepEqual(days, [
    { floor: 6, seed: 145601 },
    { floor: 9, seed: 145608 },
    { floor: 3, seed: 145615 },
  ]);
});

test('a better medal pays only what it adds, and each class keeps its best time', () => {
  noon(20800);
  daily.openDay();
  /** @type {any} */
  const save = {};
  const keep = book => void (save.daily = book);
  const run = (time, place, cls = 'mage') => daily.writeDown(save, { cls, time, place }, keep);
  assert.deepEqual(run(40, -1), { pay: 10, best: 'Your first time today.', gold: 'Gold today: 10 of 120.', hoursLeft: 12 }); // prettier-ignore
  const better = run(30.004, 1);
  assert.deepEqual([better.pay, better.best], [30, 'New best! 10.0s faster.']);
  const worse = run(35, 2);
  assert.deepEqual([worse.pay, worse.best], [0, 'Your best is 0:30.0.']);
  assert.equal(run(20, 0, 'archer').pay, 20);
  assert.deepEqual(save.daily, { day: 20800, best: { mage: 30, archer: 20 }, paid: 60, coins: 0 });
});

test('coins stop paying at sixty a day, and count towards the day', () => {
  noon(20800);
  daily.openDay();
  /** @type {any} */
  const save = {};
  const keep = book => void (save.daily = book);
  const paid = Array.from({ length: 75 }, () => daily.countCoin(save, keep)).filter(Boolean).length;
  assert.equal(paid, 60);
  const run = place => daily.writeDown(save, { cls: 'mage', time: 20, place }, keep).gold;
  assert.equal(run(1), 'Gold today: 100 of 120.');
  assert.equal(run(0), "You have all of today's gold.");
});

test('another day or a damaged save starts a new book, and today is kept', () => {
  noon(20800);
  const fresh = { day: 20800, best: {}, paid: 0, coins: 0 };
  for (const d of [
    undefined,
    'x',
    { day: 20800 },
    { day: 20800, best: null },
    { day: 20799, best: { mage: 1 } },
    { day: 20809, best: { mage: 1 } },
    { day: 20800, best: 'x' },
  ])
    assert.deepEqual(daily.bookOf({ daily: d }), fresh);
  const kept = { day: 20800, best: { mage: 9 }, paid: 25, coins: 3 };
  assert.equal(daily.bookOf({ daily: kept }), kept);
});

test('a race over midnight still counts for the day it began', () => {
  noon(20800);
  daily.openDay();
  mock.timers.reset();
  noon(20801);
  const save = { daily: { day: 20800, best: { mage: 50 }, paid: 10, coins: 0 } };
  const keep = book => void (save.daily = book);
  assert.equal(daily.writeDown(save, { cls: 'mage', time: 40, place: -1 }, keep).pay, 0);
  assert.deepEqual([save.daily.day, save.daily.best.mage], [20800, 40]);
  assert.equal(daily.countCoin(save, keep), true);
  assert.deepEqual([save.daily.day, save.daily.coins], [20800, 1]);
});

test('times are kept to a hundredth, and hours left are rounded up', () => {
  mock.timers.enable({ apis: ['Date'], now: 20800 * 864e5 + 5.5 * 36e5 });
  daily.openDay();
  /** @type {any} */
  const save = {};
  const keep = book => void (save.daily = book);
  const run = time => daily.writeDown(save, { cls: 'mage', time, place: -1 }, keep);
  assert.equal(run(31.236).hoursLeft, 19);
  assert.equal(save.daily.best.mage, 31.24);
  assert.equal(run(31.24).best, 'Your best is 0:31.2.');
});

/* ---------- Seeds ---------- */

test('a seed always gives the same numbers, and random is put back, even after an error', () => {
  const real = Math.random;
  const draw = seed => seeded(seed, () => [Math.random(), Math.random()]);
  assert.deepEqual(draw(5), draw(5));
  assert.deepEqual(
    draw(145601).map(v => v.toFixed(6)),
    ['0.167683', '0.253945'],
  );
  assert.notDeepEqual(draw(5), draw(6));
  assert.throws(() =>
    seeded(1, () => {
      throw Error('no');
    }),
  );
  assert.equal(Math.random, real);
});

/* ---------- The cards at the end ---------- */

const ended = { time: 40, place: 1, times: [30, 48, 69], smashed: 12, count: 40, pits: 0, combos: 0 };

test('the card says what made up your time and what to beat', () => {
  assert.equal(titleOf(ended), 'Silver run! 0:40.0');
  assert.deepEqual(prizeCard(ended, 'level'), {
    name: 'Claim a level',
    say: '+40 gold. 12 of 40 smashed. Gold was 0:30.0.',
  });
  const { say } = prizeCard({ ...ended, pits: 4, combos: 3 }, 'level');
  assert.equal(say, '+40 gold. 12 of 40 smashed. Combos: -3s. Pits: +4s. Gold was 0:30.0.');
  assert.match(prizeCard({ ...ended, place: 0 }, 'relic').say, /Best medal there is!$/);
  const none = prizeCard({ ...ended, place: -1 }, null);
  assert.equal(none.name, 'Onwards');
  assert.match(none.say, /Bronze was 1:09\.0\.$/);
});

test('the daily says what it paid, and nothing when it paid nothing', () => {
  const day = { pay: 0, best: 'Your best is 0:39.0.', gold: 'Gold today: 40 of 120.', hoursLeft: 1 };
  const { again, menu } = dailyCards(ended, day);
  assert.equal(again.say, 'Your best is 0:39.0. 12 of 40 smashed. Gold was 0:30.0.');
  assert.equal(menu.say, 'A new track in 1 hour. Gold today: 40 of 120.');
  assert.match(dailyCards(ended, { ...day, pay: 20, hoursLeft: 5 }).again.say, / \+20 gold\.$/);
  assert.match(dailyCards(ended, { ...day, hoursLeft: 5 }).menu.say, /in 5 hours/);
});

test('gold gives a relic, silver a level, bronze a heart, and what you have all of gives the next best', () => {
  const all = { relics: 3, skills: 3 };
  assert.deepEqual(
    [-1, 0, 1, 2].map(place => prizeFor(place, all)),
    [null, 'relic', 'level', 'heart'],
  );
  assert.equal(prizeFor(0, { ...all, relics: 0 }), 'level');
  assert.equal(prizeFor(0, { relics: 0, skills: 0 }), 'heart');
  assert.equal(prizeFor(1, { ...all, skills: 0 }), 'heart');
});

test('the card names what you really get, not what the medal usually gives', () => {
  assert.equal(prizeCard({ ...ended, place: 0 }, 'relic').name, 'Claim a relic');
  assert.equal(prizeCard({ ...ended, place: 0 }, 'heart').name, 'Claim a heart');
});

/* ---------- In a run with parts ---------- */

const PARTS = /** @type {const} */ (['dungeon', 'mine', 'sewers']);

test('without a clock the medal goes by how many you smash, and nothing takes seconds off', () => {
  const goals = goalsFrom(100, 'sewers');
  assert.deepEqual(goals, [68, 59, 50]);
  assert.deepEqual([68, 67, 50, 49].map(n => placeForCount(n, goals)), [0, 1, 2, -1]); // prettier-ignore
  race.startRace({ length: 100, count: 100, smashed: 40, goals });
  assert.deepEqual([race.isRacing(), race.isTimed(), race.countCombo(5)], [true, false, false]);
  race.stepRace(500, fast);
  assert.deepEqual(
    [49, 50, 60, 68].map(n => race.nextMedal(40 + n)?.at),
    [50, 59, 68, undefined],
  );
  assert.equal(race.nextMedal(40).name, 'Bronze');
  assert.equal(race.endRace(40 + 60).place, 1);
  const run = { time: 500, place: 1, goals, times: [], smashed: 60, count: 100, pits: 0, combos: 0 };
  assert.equal(titleOf(run), 'Silver run! 60 of 100');
  assert.equal(prizeCard(run, 'level').say, '+40 gold. Gold was 68.');
});

test('the water runs from the wall to the hole, over floor all the way and clear of columns', () => {
  for (let i = 0; i < 40; i++) {
    const world = themedSlope(3 + 3 * (i % 3), 'sewers');
    level.enterWorld(world);
    const [{ points }] = world.streams;
    const hole = world.PITS.find(pit => pit.exit);
    assert.deepEqual(world.PITS, [hole]);
    assert.ok(points.slice(1).every(([x, z]) => level.isFloor(x, z)));
    for (const c of world.PILLARS) assert.ok(points.every(([x, z]) => Math.hypot(x - c.x, z - c.z) > c.r + 1.2));
    const [x, z] = points.at(-1);
    assert.ok(Math.hypot(x - (hole.x0 + hole.x1) / 2, z - (hole.z0 + hole.z1) / 2) < 2.5);
  }
});

test('every bridge of a mine has rails from side to side, and ramps have none in the middle', () => {
  for (let i = 0; i < 40; i++) {
    const { D, PITS, tracks } = themedSlope(9, 'mine');
    const isOnRails = (x, z) => tracks.some(t => t.points.some(p => Math.hypot(p[0] - x, p[1] - z) < 0.6));
    for (const { x0, x1, z0, z1, flat } of PITS.filter(pit => pit.gap))
      for (let far = -3; far <= 13; far++)
        assert.ok(flat ? isOnRails(x0 + far, (z0 + z1) / 2) : isOnRails((x0 + x1) / 2, z0 + far));
    for (const g of D.segs.filter(({ kind }) => kind === 'ramp'))
      assert.ok(!(g.ax ? isOnRails(g.x + 14, g.z) : isOnRails(g.x, g.z + 14)));
  }
});

test('those who live there stand beside the line, clear of columns and pits, one hit each', () => {
  for (const kind of PARTS) {
    roster.clear();
    const world = themedSlope(9, kind);
    level.enterWorld(world);
    const home = { kind, nth: 3 };
    standLocals(
      (x, z, big, rm, other) => addEnemy({ x, z, big, rm, kind: other, plain: true }, { depth: 9, floorOrWave: 9, home }),
      home,
    ); // prettier-ignore
    const all = roster.all();
    assert.ok(all.length > 80 && all.every(e => !e.dummy && e.hp <= 2 && !level.nearPit(e.x, e.z, 0.5)));
    assert.equal(all.filter(e => e.kind !== 'grunt').length, level.stretches().length);
    assert.ok(all.every(e => !!e.stays === (e.kind !== 'grunt')));
    const lines = [...(world.streams ?? []), ...(world.tracks ?? [])].flatMap(({ points }) => points);
    assert.ok(all.every(e => lines.every(([x, z]) => Math.hypot(x - e.x, z - e.z) > 1.3)));
    wakeStretch(2);
    assert.ok(all.every(e => e.awake === (e.rm === 2)));
  }
});
