// The rules of a run: hearts, combo, levels, points, timers and the arena mode's waves. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { isLastFloor } from '../../src/run/last.js';
import * as running from '../../src/run/run.js';
import * as shaking from '../../src/screen/shake.js';

const { run } = running;
/** Something that isn't quite a step, to be sure to pass a limit. */
const BIT = 0.01;

beforeEach(() => {
  running.chooseMode('dungeon');
  running.startRun();
});

/** @param {number} n @param {() => void} act */
const times = (n, act) => {
  for (let i = 0; i < n; i++) act();
};

test('a new run forgets the last one, but not the mode', () => {
  running.chooseMode('arena');
  running.countSmash();
  running.addXp(9);
  running.countGold(3);
  running.stopRun();
  assert.deepEqual([run.on, run.dead], [false, true]);
  running.startRun();
  assert.deepEqual(
    [run.on, run.dead, run.mode, run.ko, run.xp, run.gold, run.combo],
    [true, false, 'arena', 0, 0, 0, 0],
  );
});

test('nobody else can write to the run', () => {
  assert.throws(() => void (/** @type {any} */ (run.hp = 99)), TypeError);
});

test('hearts: never more than you can have, and the last one is the end', () => {
  assert.equal(run.lost, 0);
  running.heal();
  assert.equal(run.hp, 5);
  times(4, () => assert.equal(running.loseHeart(), false));
  assert.equal(running.loseHeart(), true);
  running.setHearts(3);
  running.addHeart();
  assert.deepEqual([run.hp, run.max], [4, 6]);
  running.healAll();
  running.setMostHearts(4);
  assert.deepEqual([run.hp, run.max], [4, 4], 'a relic that takes hearts');
});

test('being safe wears off, and is never cut short', () => {
  running.makeSafe('hurt');
  running.keepSafe(1);
  assert.equal(run.safe, 1.6);
  running.keepSafe(3);
  running.stepRun(2.9);
  assert.ok(run.safe > 0);
  running.stepRun(0.2);
  assert.equal(run.safe, 0);
});

test('a combo lasts 1.3 seconds from the last smash; a flick off vines counts as one, but not without a combo', () => {
  running.stretchCombo();
  assert.equal(run.comboLeft, 0);
  running.countSmash();
  running.stepRun(1.2);
  running.countSmash();
  running.stepRun(1.2);
  running.stretchCombo();
  running.stepRun(1.2);
  assert.equal(run.combo, 2);
  running.stepRun(0.2);
  assert.deepEqual([run.combo, run.best, run.ko], [0, 2, 2]);
});

test('a double hit is used up by asking, and does not wait for ever', () => {
  running.readyDouble();
  assert.deepEqual([running.useDouble(), running.useDouble()], [true, false]);
  running.readyDouble();
  running.stepTimers(2.5 + BIT);
  assert.equal(running.useDouble(), false);
});

test('quakes need half a second between them', () => {
  assert.deepEqual([running.startQuake(), running.startQuake()], [true, false]);
  running.stepTimers(0.5 + BIT);
  assert.equal(running.startQuake(), true);
});

test('levels take 7 XP more each time, and what is left over counts', () => {
  assert.equal(running.levelUp(), false);
  running.addXp(17);
  assert.equal(running.levelUp(), true);
  assert.deepEqual([run.level, run.xp, running.xpNeed()], [2, 2, 22]);
});

test('a level gives a heart; from floor 4 only every other one does', () => {
  /** @param {number} floor */
  const healed = floor => {
    running.startRun();
    running.setFloor(floor);
    running.setHearts(1);
    return [2, 3, 4, 5].map(() => {
      const before = run.hp;
      running.addXp(running.xpNeed());
      running.levelUp();
      return run.hp - before;
    });
  };
  assert.deepEqual(healed(3), [1, 1, 1, 1]);
  assert.deepEqual(healed(4), [1, 0, 1, 0]);
});

test('points: 2 a floor, 1 a wave, 1 for 40 smashed, 3 a boss, and none in the test room', () => {
  running.setFloor(5);
  times(85, running.countSmash);
  running.countBoss();
  assert.equal(running.pointsEarned(), 8 + 2 + 3);
  running.chooseMode('lab');
  assert.equal(running.pointsEarned(), 0);
  running.chooseMode('arena');
  running.startRun();
  times(3, () => running.startWave(10, 100));
  assert.equal(running.pointsEarned(), 2);
});

test('a big hit makes everything stand still for a moment', () => {
  assert.equal(running.stepStandstill(0.02), false);
  running.standStill(0.05);
  let still = 0;
  while (running.stepStandstill(0.02)) still++;
  assert.equal(still, 3);
});

test('waves grow by 12 up to the most there can be, and come in bit by bit', () => {
  running.startWave(50, 70);
  assert.equal(run.queue, 50);
  let inside = 0;
  const arena = { letIn: () => void inside++, isEmpty: () => inside === 0 };
  running.stepWave(0.1, arena);
  assert.equal(inside, 3);
  running.startWave(50, 70);
  running.startWave(50, 70);
  assert.equal(run.queue, 70);
});

test('a wave is won a second after the last one falls, once', () => {
  running.startWave(1, 70);
  let inside = 0;
  const arena = { letIn: () => void inside++, isEmpty: () => inside === 0 };
  assert.equal(running.stepWave(0.1, arena), false);
  assert.equal(running.stepWave(5, arena), false, 'one is still standing');
  inside = 0;
  assert.equal(running.stepWave(0.9, arena), false);
  assert.equal(running.stepWave(0.2, arena), true);
  assert.equal(running.stepWave(0.1, arena), false);
});

test('shaking adds up to a limit, never gets less from a smaller hit, and settles', () => {
  shaking.shakeTo(0);
  times(9, () => shaking.shake(0.1, 0.6));
  assert.equal(shaking.howShaken(), 0.6);
  shaking.shakeAtLeast(0.2);
  assert.equal(shaking.howShaken(), 0.6);
  shaking.stepShake(1);
  assert.equal(shaking.howShaken(), 0);
});

test('XP for some levels at once is just what those levels take', () => {
  for (const levels of [0, 1, 4]) {
    running.startRun();
    running.addXp(running.xpFor(levels));
    times(levels, () => assert.equal(running.levelUp(), true));
    assert.deepEqual([run.level, run.xp], [1 + levels, 0]);
  }
});

test('a new run keeps where you were put down and how long you are safe, but not what the last one won', () => {
  running.setStart(4, -7);
  running.keepSafe(2);
  running.takeHome({ points: 12, hat: 'mage' });
  running.startRun();
  assert.deepEqual([run.startX, run.startZ, run.safe], [4, -7, 2]);
  assert.deepEqual([run.points, run.hat], [0, '']);
});

test('back in the menus a run is neither going on nor just over', () => {
  running.stopRun();
  running.leaveRun();
  assert.deepEqual([run.on, run.dead], [false, false]);
});

test('what you take home is kept for the screen after the run', () => {
  running.takeHome({ points: 9, hat: 'archer' });
  assert.deepEqual([run.points, run.hat], [9, 'archer']);
});

test('a won run stays won until the next one starts', () => {
  running.startRun();
  running.winRun('Mountain heart');
  running.stopRun();
  assert.deepEqual([run.isWon, run.prize], [true, 'Mountain heart']);
  running.startRun();
  assert.deepEqual([run.isWon, run.prize], [false, '']);
});

test('a run ends with floor 12, or the floor it started on below that', () => {
  const ends = Array.from({ length: 16 }, (_, i) => i).filter(isLastFloor);
  assert.deepEqual(ends, [12, 13, 14, 15]);
});

test('the daily downhill earns no points', () => {
  running.chooseMode('daily');
  running.countBoss();
  assert.equal(running.pointsEarned(), 0);
});

test('a smashed boss is counted, and its bar goes', () => {
  running.setBoss(/** @type {any} */ ({ kind: 'boss' }));
  running.countBoss();
  assert.deepEqual([run.boss, run.bosses], [null, 1]);
});

test('put down after a fall you are safe for 2 seconds', () => {
  running.startRun();
  running.makeSafe('placed');
  assert.equal(run.safe, 2);
});

test('a double hit waits 2.5 seconds', () => {
  running.readyDouble();
  running.stepTimers(2.5 - BIT);
  assert.equal(running.useDouble(), true);
  running.readyDouble();
  running.stepTimers(2.5 + BIT);
  assert.equal(running.useDouble(), false);
});

test('slow motion wears off, and neither it nor a double hit goes to the next floor', () => {
  running.slowOthers(2);
  running.stepTimers(1.5);
  assert.equal(run.slow, 0.5);
  running.stepTimers(1);
  assert.equal(run.slow, 0);
  running.slowOthers(2);
  running.readyDouble();
  running.clearTimers();
  assert.equal(run.slow, 0);
  assert.equal(running.useDouble(), false);
});

test('a level as a prize costs no XP', () => {
  running.addXp(5);
  running.giveLevel();
  assert.deepEqual([run.level, run.xp], [2, 5]);
});

test('a new wave starts coming at once, whatever was left of the last', () => {
  let came = 0;
  const arena = { letIn: () => void came++, isEmpty: () => false };
  running.startWave(1, 100);
  running.stepWave(BIT, arena); // the next one would be 0.04 seconds away
  assert.equal(came, 1);
  running.startWave(1, 100);
  running.stepWave(BIT, arena);
  assert.ok(came > 1);
});

test('test rooms and runs that skipped floors are not counted', () => {
  const counted = mode => {
    running.chooseMode(mode);
    running.startRun();
    return running.isCounted();
  };
  assert.deepEqual(['dungeon', 'arena', 'lab', 'mine'].map(counted), [true, true, false, false]);
  counted('dungeon');
  running.startAt(7);
  assert.equal(running.nextFloor(), 7);
  assert.deepEqual([running.isCounted(), running.pointsEarned()], [false, 0]);
  assert.equal(counted('dungeon'), true, 'a new run is');
});
