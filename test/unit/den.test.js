// The arena behind the gates: waves, the way out, prizes and the card at the end. `just unit`.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { cardFor, goldOf, inWords, isBossWave, keptFrom, prizeAt, prizesOf, sumUp } from '../../src/den/prizes.js';
import * as den from '../../src/den/visit.js';
import { bossSpot, landingSpot, planWave } from '../../src/den/waves.js';
import { SPECIALS } from '../../src/enemies/kinds/index.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import * as roster from '../../src/enemies/roster.js';
import { denWorld } from '../../src/world/arena.js';
import * as level from '../../src/world/level.js';

const DT = 1 / 60;
const home = {
  hp: 3,
  world: {},
  enemies: [],
  pickups: { gems: [], coins: [], powerups: [], chests: [] },
  graves: [],
  slime: [],
};
const away = { x: 9, z: 0 };
let said;
let doing;
let plan;

const step = (seconds, marble = away) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) den.stepVisit(DT, marble, doing);
};
const add = (more = {}) =>
  Object.assign(addEnemy({ x: 5, z: 5, rm: 0, plain: true }, { depth: 1, floorOrWave: 1 }), more);

beforeEach(() => {
  level.enterWorld(denWorld(2));
  roster.clear();
  said = [];
  plan = { kinds: ['toad', 'minotaur'], count: 5, boss: false };
  den.enter(home);
  doing = {
    openWayOut: () => den.setWayOut(true) && said.push('open'),
    startWave: wave => (said.push(`wave ${wave}`), plan),
    land: kind => said.push(kind()),
    clearWave: () => said.push(`won ${den.winWave().won}`),
  };
});

afterEach(() => mock.restoreAll());

/* ---------- Waves ---------- */

test('when a wave is planned, the visit already counts it', () => {
  const at = [];
  doing.startWave = wave => (at.push([wave, den.waveNow(), den.floorsDeeper()]), plan);
  doing.land = () => {};
  step(9);
  assert.deepEqual(at.slice(0, 2), [[1, 1, 0], [2, 2, 1]]); // prettier-ignore
});

test('the rests and the gaps between landings, to the frame', () => {
  const times = [];
  let t = 0;
  doing.startWave = wave => (times.push([`wave ${wave}`, t]), plan);
  doing.land = () => times.push(['land', t]);
  doing.clearWave = () => (times.push(['won', t]), den.winWave());
  for (; den.waveNow() < 2 && t < 2000; t++) den.stepVisit(0.01, away, doing);
  const near = (what, frames) => {
    const [, at] = times.find(([k]) => k === what);
    assert.ok(Math.abs(at - frames) <= 1, `${what} at ${at}, not ${frames}`);
  };
  near('wave 1', 160);
  const [, won] = times.find(([k]) => k === 'won');
  near('wave 2', won + 350);
  const lands = times.filter(([k]) => k === 'land').map(([, at]) => at);
  assert.ok(Math.abs(lands[4] - lands[0] - 20) <= 1);
});

test('after a slow frame everyone who is due lands, but never more than the wave', () => {
  step(1.7);
  said.length = 0;
  den.stepVisit(0.1, away, doing);
  assert.ok(said.length >= 2);
  den.stepVisit(5, away, doing);
  assert.equal(den.forTests.visit.queue, 0);
});

test('a boss wave is won as one, whatever the number of waves cleared', () => {
  plan = { kinds: [], count: 0, boss: true };
  den.forTests.visit.wave = 9;
  step(1.7);
  const won = den.winWave();
  assert.deepEqual(won, { wave: 10, boss: true, won: ['relic', 'level'] });
  assert.throws(() => Object.assign(won, { wave: 1 }));
});

test('a rest, then everyone lands one after another, grunts last', () => {
  step(1.5);
  assert.deepEqual([said, den.waveNow()], [[], 0]);
  step(0.15);
  assert.deepEqual([said[0], den.waveNow()], ['wave 1', 1]);
  step(0.1);
  assert.ok(said.length > 1 && said.length < 6, 'not all at once');
  step(0.3);
  assert.deepEqual(said.slice(1, 6), ['minotaur', 'toad', 'grunt', 'grunt', 'grunt']);
});

test('a wave is done when nobody is left standing, and the next comes after a rest', () => {
  const e = add();
  step(3);
  assert.equal(said.at(-1), 'grunt');
  e.mode = 1;
  step(DT);
  assert.equal(said.at(-1), 'won xp');
  step(3.4);
  assert.equal(den.waveNow(), 1);
  step(0.2);
  assert.equal(den.waveNow(), 2);
});

test('one that finds no room to land is not waited for', () => {
  doing.land = () => {};
  step(3);
  assert.equal(den.forTests.visit.queue, 0);
  assert.ok(said.includes('won xp'));
  assert.equal(den.forTests.visit.kinds.length, 2, 'and its kind is still to come');
});

test('each wave after the first plays a floor deeper', () => {
  const depths = [0, 1, 2, 5].map(wave => {
    den.forTests.visit.wave = wave;
    return den.floorsDeeper();
  });
  assert.deepEqual(depths, [0, 0, 1, 4]);
  den.resetVisit();
  assert.deepEqual([den.isInside(), den.waveNow(), den.floorsDeeper(), den.isWayOutOpen()], [false, 0, 0, false]);
});

test('how many come: more each wave and floor, a hundred at most, and eight with a boss', () => {
  const count = (wave, floor = 2) => planWave({ wave, floor, depth: 1 }).count;
  assert.deepEqual([count(1), count(2), count(1, 5), count(9), count(13), count(10)], [18, 26, 24, 82, 100, 8]);
});

test('what comes: toads from wave two, specials by depth, twice as many from wave five', () => {
  const kinds = (wave, depth) => {
    const all = planWave({ wave, floor: 2, depth }).kinds;
    return [all.filter(k => k === 'toad').length, all.filter(k => k in SPECIALS).length];
  };
  assert.deepEqual(kinds(1, 9), [0, 0]);
  assert.deepEqual(kinds(2, 3), [1, 0]);
  assert.deepEqual(kinds(2, 4), [1, 1]);
  assert.deepEqual(kinds(4, 7), [3, 3]);
  assert.deepEqual(kinds(5, 7), [4, 6]);
  assert.deepEqual(kinds(9, 7), [5, 6]);
  const draw = mock.method(Math, 'random', () => 0);
  const packs = planWave({ wave: 6, floor: 2, depth: 7 }).kinds.slice(5);
  assert.deepEqual(packs.slice(0, 3), packs.slice(3));
  const draws = draw.mock.callCount();
  planWave({ wave: 10, floor: 2, depth: 7 });
  assert.equal(draw.mock.callCount(), draws * 2, 'a boss wave draws its packs too, or the recorded runs change');
  draw.mock.restore();
  assert.deepEqual(planWave({ wave: 10, floor: 2, depth: 11 }), { kinds: [], count: 8, boss: true });
});

test('they land in the arena, away from you and off the pits', () => {
  for (let i = 0; i < 40; i++) {
    level.enterWorld(denWorld(2));
    for (let k = 0; k < 40; k++) {
      const marble = { x: 8, z: -5 };
      const { x, z } = landingSpot(marble);
      assert.ok(Math.hypot(x - 8, z + 5) >= 11 && !level.nearPit(x, z, 1.2) && Math.abs(x) <= 22 && Math.abs(z) <= 22);
    }
  }
  const stuck = mock.method(Math, 'random', () => 0.5);
  assert.equal(landingSpot({ x: 0, z: 0 }), null, 'no room');
  stuck.mock.restore();
});

test('a boss lands as far from you as it can', () => {
  const spots = [[12, -4], [-12, 4], [4, 14], [-4, -14]].map(([x, z]) => bossSpot({ x, z })); // prettier-ignore
  assert.deepEqual(spots, [{ x: -12, z: 4 }, { x: 12, z: -4 }, { x: -4, z: -14 }, { x: 4, z: 14 }]); // prettier-ignore
});

/* ---------- The way out ---------- */

test('it opens after a wave, but never under you, and stays open when the next one comes', () => {
  den.winWave();
  step(0.5, { x: 3, z: 3 });
  assert.equal(den.isWayOutOpen(), false);
  step(DT, { x: 3.3, z: 3.3 });
  assert.deepEqual([den.isWayOutOpen(), level.isExitOpen()], [true, true]);
  step(3.5);
  assert.deepEqual([den.waveNow(), den.isWayOutOpen()], [1, true]);
  assert.equal(said.filter(x => x === 'open').length, 1);
});

test('committing keeps it from opening until the next wave is done', () => {
  den.winWave();
  den.commit();
  step(1);
  assert.equal(den.isWayOutOpen(), false);
  den.winWave();
  step(DT);
  assert.equal(den.isWayOutOpen(), true);
  assert.deepEqual([den.setWayOut(true), den.setWayOut(false), den.setWayOut(false)], [false, true, false]);
  assert.equal(level.isExitOpen(), false);
});

/* ---------- Prizes ---------- */

test('one prize a wave, round and round, and a boss adds a level and pays five times the gold', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 10].map(prizeAt), ['xp', 'heart', 'level', 'xp', 'relic', 'xp', 'relic']); // prettier-ignore
  assert.deepEqual([prizesOf(3, false), prizesOf(10, true)], [['level'], ['relic', 'level']]);
  assert.deepEqual([9, 10, 11, 20].map(isBossWave), [false, true, false, true]);
  assert.deepEqual([goldOf(false), goldOf(true)], [10, 50]);
  assert.equal(inWords(['relic', 'level']), 'a relic and a level');
});

test('rolling out keeps everything, dropping keeps the first half', () => {
  const bank = ['xp', 'heart', 'level', 'xp', 'relic'];
  assert.deepEqual([keptFrom(bank, true), keptFrom(bank, false), keptFrom(['xp'], false)], [bank, ['xp', 'heart'], []]); // prettier-ignore
});

test('the end: what you won, what you keep, and the floor you came from', () => {
  den.enter(home);
  for (let i = 0; i < 3; i++) {
    den.forTests.visit.wave++;
    den.winWave();
  }
  den.winTrophy('Crown');
  assert.deepEqual(den.endVisit(false), { alive: false, wave: 3, done: 3, keep: ['xp'], trophy: 'Crown' });
  assert.equal(den.isInside(), true, 'until you press the card');
  const end = den.leave();
  assert.equal(end.back, home);
  assert.deepEqual([end.keep, den.isInside()], [['xp'], false]);
  den.enter(home);
  assert.deepEqual(den.endVisit(true), { alive: true, wave: 0, done: 0, keep: [], trophy: '' });
});

test('what the card says', () => {
  const card = (alive, done, keep, trophy = '') => cardFor({ alive, wave: done + 1, done, keep, trophy });
  assert.deepEqual(card(true, 1, ['xp']), { title: 'Out alive! 1 wave', button: 'Take it all', say: 'You keep bonus XP.' }); // prettier-ignore
  assert.deepEqual(card(false, 8, ['xp', 'heart', 'level', 'xp', 'level']), {
    title: 'Thrown out on wave 9',
    button: 'Take what is left',
    say: 'You keep bonus XP, a heart, 2 levels. You lost the rest of 8 waves.',
  });
  assert.equal(
    card(true, 1, ['xp'], 'Crown').say,
    'The crown is yours: put it on under Your marble. You keep bonus XP.',
  );
  assert.equal(card(false, 0, []).say, 'Clear a wave to win a prize.');
  assert.deepEqual(card(false, 1, [], 'Crown'), {
    title: 'Thrown out on wave 2',
    button: 'Back to the dungeon',
    say: 'The crown is yours: put it on under Your marble. One wave is not enough to keep a prize. Leave by the hole next time.',
  });
});

test('what you bring home: a relic you already have them all of becomes a level', () => {
  const keep = ['xp', 'heart', 'level', 'xp', 'relic', 'relic'];
  assert.deepEqual(sumUp(keep, 9), { hearts: 1, bonuses: 2, relics: 2, levels: 1 });
  assert.deepEqual(sumUp(keep, 1), { hearts: 1, bonuses: 2, relics: 1, levels: 2 });
  assert.deepEqual(sumUp([], 9), { hearts: 0, bonuses: 0, relics: 0, levels: 0 });
});

test('you go into the arena only by pushing into its gate', () => {
  const you = { radius: 0.6, push: { x: -1, z: 0 } };
  const gate = { x: 10, y: 0, z: 4, left: true };
  const at = { x: 10.8, y: 0.6, z: 4 };
  assert.equal(den.isGoingIn(gate, at, you), true);
  assert.equal(den.isGoingIn(gate, at, { ...you, push: { x: 0.2, z: 1 } }), false, 'only bouncing off it');
  assert.equal(den.isGoingIn(gate, { ...at, x: 11.1 }, you), false, 'too far');
  assert.equal(den.isGoingIn(gate, { ...at, z: 6 }, you), false, 'next to it');
  assert.equal(den.isGoingIn(gate, { ...at, y: 4 }, you), false, 'over it');
  const right = { x: 4, y: 0, z: 10 };
  assert.equal(den.isGoingIn(right, { x: 4, y: 0.6, z: 10.8 }, { radius: 0.6, push: { x: 0, z: -1 } }), true);
});
