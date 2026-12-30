// The duel's rules: the rim that breaks, the chains, two marbles meeting, and how the rival thinks. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as brain from '../../src/duel/brain.js';
import * as chains from '../../src/duel/chains.js';
import { CHAMPIONS_USE, USES, describe, newChampion, newCharacter, titleOf } from '../../src/duel/character.js';
import { clash, winnerOf } from '../../src/duel/clash.js';
import { duelWorld } from '../../src/duel/platform.js';
import { dropSlam, resetPowers, stepPowers } from '../../src/duel/powers.js';
import { bringHeart, heart, resetHeart, stepHeart } from '../../src/duel/heart.js';
import * as rim from '../../src/duel/rim.js';
import * as rivals from '../../src/duel/rival.js';
import * as boost from '../../src/marble/boost.js';
import * as attacks from '../../src/enemies/attacks/attacks.js';
import { UP } from '../../src/skills/table.js';
import { seeded } from '../../src/util.js';
import * as level from '../../src/world/level.js';

const ball = (x, z, vx = 0, vz = 0, mass = 1) => ({ x, y: 1, z, vx, vy: 0, vz, radius: 0.6, mass });
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

beforeEach(() => {
  level.enterWorld(duelWorld());
  chains.resetChains();
  rim.resetRim(chains.isHeld);
});

const [ROLLS, BOOSTS] = [false, true].map(isBoost => ({ smash: 5.5, spendBoost: () => isBoost }));

test('the rim keeps a marble in, and gives some speed back', () => {
  const M = ball(rim.RADIUS, 0.5, 5);
  const hit = rim.strikeRim(M, 1, ROLLS);
  assert.equal(hit.end, 'held');
  assert.ok(M.vx < 0 && Math.hypot(M.x, M.z) <= rim.RADIUS - M.radius + 1e-9);
  assert.equal(rim.strikeRim(ball(3, 0, 20), 1, BOOSTS), null, 'nothing to hit in the middle');
});

test('between the chains two smashing hits or one boost open a gap, and only there', () => {
  const free = 11.3; // halfway between two chains, where x is z
  const hit = (speed, how, x = free) => rim.strikeRim(ball(x, free - 0.5, Math.sign(x) * speed, speed), 1, how).end;
  assert.deepEqual([hit(3, ROLLS), hit(3, BOOSTS)], ['held', 'held'], 'a graze');
  assert.deepEqual([hit(6, ROLLS), hit(6, ROLLS)], ['cracked', 'broke']);
  assert.equal(rim.isGap(free, free - 0.5), true);
  assert.equal(rim.isGap(-free, free), false);
  assert.equal(rim.strikeRim(ball(free, free - 0.5, 8, 8), 1, ROLLS), null, 'nothing stops you there now');
  assert.equal(hit(8, BOOSTS, -free), 'broke');
  assert.equal(rim.views().filter(p => p.isGone).length, 2);
});

test('your boost is not spent on nothing, or on a graze', () => {
  let asked = 0;
  const spend = { smash: 5.5, spendBoost: () => ++asked > 0 };
  rim.strikeRim(ball(3, 0, 20), 1, spend);
  rim.strikeRim(ball(rim.RADIUS, 0.5, 3), 1, spend);
  assert.equal(asked, 0);
  rim.strikeRim(ball(rim.RADIUS, 0.5, 20), 1, spend);
  assert.equal(asked, 1);
});

test('the rim holds where a chain does; the second boost breaks the chain and drops its corner', () => {
  const held = rim.strikeRim(ball(rim.RADIUS, 0.5, 20), 1, BOOSTS);
  assert.deepEqual([held.end, held.isBoost], ['held', true]);
  assert.equal(chains.strikeChain({ angle: 0.8, isBoost: true }, 1), null, 'no chain there');
  assert.equal(chains.strikeChain({ ...held, isBoost: false }, 1), null, 'only a boost');
  assert.deepEqual([chains.strikeChain(held, 1).end, chains.strikeChain(held, 1).end], ['cracked', 'broke']);
  assert.ok(rim.isGap(16, 0.1) && rim.isGap(16, -0.1));
  let lean = { x: 0, z: 0 };
  for (let i = 0; i < 300; i++) lean = chains.stepLean(1 / 60);
  assert.ok(lean.x < -0.1, 'down towards the gap');
  near(lean.z, 0);
});

test('the last chain never breaks', () => {
  for (let i = 0; i < 40; i++) chains.strikeChain({ angle: ((i % 4) * Math.PI) / 2, isBoost: true }, 1);
  assert.equal(chains.views().filter(c => c.strength > 0).length, 1);
});

test('a level leans about its middle, and the next one is flat again', () => {
  level.tip(-0.1, 0);
  near(level.ground(10, 3).h, -1);
  near(level.ground(10, 3).gx, -0.1);
  level.enterWorld(duelWorld());
  assert.deepEqual({ ...level.ground(10, 3) }, { h: 0, gx: 0, gz: 0 });
});

test('two marbles: both thrown, the light one further, none left inside the other', () => {
  const [a, b] = [ball(0, 0, 10), ball(1, 0, 0, 0, 2)];
  const hit = clash(a, b);
  near(hit.a, 10);
  near(hit.b, 0);
  near(hit.closing, 10);
  near(a.vx + 2 * b.vx, 10); // nothing gained in total
  assert.ok(a.vx < 0 && b.vx > 0 && b.x - a.x >= 1.2 - 1e-9);
  assert.equal(clash(ball(0, 0, -5), ball(1, 0, 5)), null, 'already leaving');
  assert.equal(clash(ball(0, 0, 9), ball(5, 0)), null, 'too far apart');
});

test('whoever comes in clearly faster wins it', () => {
  assert.equal(winnerOf({ a: 10, b: 2 }, 5.5), 'a');
  assert.equal(winnerOf({ a: 2, b: 10 }, 5.5), 'b');
  assert.equal(winnerOf({ a: 10, b: 9.5 }, 5.5), null);
  assert.equal(winnerOf({ a: 4, b: 0 }, 5.5), null);
});

test('a rival is a class and three different skills it can use', () => {
  for (let seed = 1; seed < 40; seed++) {
    const who = seeded(seed, () => newCharacter({ hats: ['crown'], backs: [] }));
    assert.equal(new Set(who.skills).size, 3);
    assert.ok(who.name && who.hat === 'crown' && who.back === null);
    assert.ok(who.cls !== 'bruiser' || !who.skills.includes('twin'), 'a skill it would not use');
  }
  for (const id of [...USES, ...CHAMPIONS_USE]) assert.ok(UP[id], id);
});

test('it takes aim, then charges the way it last aimed', () => {
  const mind = brain.newMind();
  const me = { x: 0, z: 0, vx: 0, vz: 0 };
  const you = { x: 6, z: 0, vx: 0, vz: 0 };
  const began = [];
  let charge = null;
  for (let i = 0; i < 240 && !charge; i++) {
    if (mind.doing === 'aim' && mind.left < 0.3) you.z = 6; // too late: it has locked on
    const now = brain.think(mind, me, you, 1 / 60);
    if (now.began) began.push(now.began);
    if (now.began === 'charge') charge = now.push;
  }
  assert.deepEqual(began, ['aim', 'charge']);
  near(charge.x, 1);
  near(charge.z, 0);
});

test('it keeps away from a gap, unless it is dazed', () => {
  rim.breakPiece(0, 1);
  const me = { x: 14, z: 1, vx: 4, vz: 0 };
  const mind = brain.newMind();
  brain.tire(mind, 1);
  assert.ok(brain.think(mind, me, { x: 0, z: 0, vx: 0, vz: 0 }, 0.01).push.x < -0.9);
  brain.daze(mind, 1);
  assert.deepEqual(brain.think(mind, me, { x: 0, z: 0, vx: 0, vz: 0 }, 0.01).push, { x: 0, z: 0 });
});

test('over the edge it falls, reaches the lava once, and comes back while it has hearts', () => {
  rivals.arrive({ name: 'Test', cls: 'mage', skills: ['tough'], hat: null, back: null });
  assert.equal(rivals.rival.hearts, 6);
  rim.breakPiece(0, 1);
  Object.assign(rivals.forTests, { x: 16.5, z: 1, y: 1, vx: 9 });
  const seen = [];
  const doing = {
    began() {},
    hitRim() {},
    wentOver: () => seen.push('over'),
    inLava: () => seen.push('lava', rivals.loseHearts(2)),
  };
  const now = {
    you: { x: 5, z: 0, vx: 0, vz: 0 },
    settings: { top: 16, accel: 20, turn: 3 },
    time: 1,
    isStill: false,
  };
  for (let i = 0; i < 90; i++) rivals.stepRival(1 / 60, now, doing);
  assert.deepEqual(seen, ['over', 'lava', false]);
  assert.ok(rivals.rival.x < 0 && rivals.rival.hearts === 4 && !rivals.canBeHurt());
  rivals.leave();
});

/** A bruiser at x 0, about to throw its knockback at you beside it. */
function aboutToSlam() {
  attacks.resetAttacks();
  resetPowers();
  rivals.arrive({ name: 'Test', cls: 'bruiser', skills: [], hat: null, back: null });
  Object.assign(rivals.forTests, { x: 0, z: 0, y: 1, falling: 0 });
  const landed = [];
  const step = seconds => {
    const doing = { used() {}, slammed: at => landed.push(at.x) };
    for (let t = 0; t < seconds; t += 0.01) stepPowers(0.01, { x: 2, z: 0, vx: 0, vz: 0 }, null, doing);
  };
  step(3.05);
  return { landed, step, marks: () => attacks.views().filter(a => a.k === 'mark' && !a.dead) };
}

test('its knockback lands where it was marked, not where it has rolled to', () => {
  const { landed, step, marks } = aboutToSlam();
  assert.deepEqual([marks().length, marks()[0].x, landed.length], [1, 0, 0]);
  rivals.forTests.x = 6;
  step(0.7);
  assert.deepEqual(landed, [0]);
});

test('no knockback without its mark: both go when you or the rival fall', () => {
  const you = aboutToSlam();
  dropSlam();
  assert.equal(you.marks().length, 0);
  you.step(0.7);
  assert.deepEqual(you.landed, []);
  const it = aboutToSlam();
  rivals.forTests.falling = 0.1;
  it.step(0.7);
  assert.deepEqual([it.landed.length, it.marks().length], [0, 0]);
});

test('a champion is named for its best skill and wears the hat of its class', () => {
  assert.equal(titleOf({ heavy: 1, fire: 2 }), 'Emberborn');
  assert.equal(titleOf({ heavy: 1, fire: 1 }), 'the Unmoved');
  for (const id of CHAMPIONS_USE) assert.ok(titleOf({ [id]: 1 }), id);
  const who = newChampion('mage', { split: 2, twin: 1 }, []);
  assert.match(who.name, /^\w+ the Many$/);
  assert.deepEqual([who.hat, who.cls, describe(who)], ['mage', 'mage', 'Mage: Split, Double tap']);
});

test('its charge and your boost carry it through the rim, its own rolling only cracks it', () => {
  const free = 11.3;
  const settings = { top: 14, accel: 20, turn: 2, smash: 5.5 };
  const doing = { began() {}, hitRim: hit => void ends.push(hit.end), wentOver() {}, inLava() {} };
  const ends = [];
  const into = (what, isThrown) => {
    chains.resetChains();
    rim.resetRim(chains.isHeld);
    rivals.arrive(newCharacter({ hats: [], backs: [] }));
    Object.assign(rivals.forTests, { x: free, z: free - 0.5, y: rivals.rival.radius, vx: 12, vz: 12 });
    Object.assign(rivals.forTests.mind, { doing: what, left: 5 });
    if (isThrown) rivals.carryBoost();
    rivals.stepRival(1 / 120, { you: ball(0, 0), settings, time: 1, isStill: false }, doing);
  };
  into('dazed', false);
  into('dazed', true);
  into('charge', false);
  assert.deepEqual(ends, ['cracked', 'broke', 'broke']);
  rivals.leave();
});

test('thrown by a charge, the next thing you hit is hit by a boost, once', () => {
  boost.refill();
  boost.carryHit(20);
  assert.deepEqual([boost.spendHit(20.3), boost.spendHit(20.4)], [true, false]);
});

test('the last rival can have more skills and hearts', () => {
  const who = newCharacter({ hats: [], backs: [] }, 5);
  assert.equal(new Set(who.skills).size, 5);
  rivals.arrive({ ...who, skills: ['fire'] }, 8);
  assert.deepEqual([rivals.rival.hearts, rivals.isBeaten()], [8, false]);
  rivals.loseHearts(8);
  assert.equal(rivals.isBeaten(), true);
  rivals.leave();
  assert.equal(rivals.isBeaten(), false);
});

test('the heart comes down first, then it is yours when you touch it, once', () => {
  const you = { x: 0, z: 0, fall: 0 };
  assert.equal(stepHeart(0.1, you), false, 'not there yet');
  bringHeart();
  assert.equal(stepHeart(1, you), false, 'still coming down');
  assert.equal(stepHeart(1, { ...you, x: 5 }), false, 'too far');
  assert.equal(stepHeart(0.1, { ...you, fall: 0.2 }), false, 'you are falling');
  assert.ok(heart.y < 2);
  assert.equal(stepHeart(0.1, you), true);
  assert.deepEqual([heart.isOut, heart.isTaken, stepHeart(0.1, you)], [false, true, false]);
  resetHeart();
  assert.equal(heart.isTaken, false);
});
