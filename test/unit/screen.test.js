// What is on the screen: the message, the board, the bars, the map, the ring of a blast and the pieces of a broken enemy, without a browser. `just unit`.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import * as THREE from 'three';
import { BONE, HORN, SHARD, SKULL, STONE, SPARK as STRAW } from '../../src/bits.js';
import { showBreak, showHit } from '../../src/enemies/art/pieces.js';
import * as powerups from '../../src/pickups/powerups.js';
import { drawPowerupBars, drawSpeedBar } from '../../src/screen/bars.js';
import { connectAbility } from '../../src/screen/ability-button.js';
import * as board from '../../src/screen/board.js';
import { hideCard, showBoss, showRival } from '../../src/screen/foe-card.js';
import { drawMap, forTests as map } from '../../src/screen/map.js';
import { hideMessage, say, sayNext, showPrizes, stepMessage } from '../../src/screen/message.js';
import { ShockRing } from '../../src/screen/shock-ring.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { slopeWorld } from '../../src/world/slope.js';

/** @type {any} */
const page = globalThis;
const real = page.document;
/** @type {Record<string, any>} */
let found;
/** @type {any[][]} */
let drawn;

/** Every dot the map draws, with its colour. */
const pen = {
  fillStyle: '',
  setTransform() {}, clearRect() {}, strokeRect() {}, beginPath() {}, fill() {}, stroke() {},
  fillRect: (...a) => void drawn.push(['rect', pen.fillStyle, ...a]),
  arc: (...a) => void drawn.push(['dot', pen.fillStyle, ...a]),
}; // prettier-ignore

function element() {
  const classes = new Set();
  return {
    hidden: false, textContent: '', innerHTML: '', style: {}, firstChild: { style: {} }, getContext: () => pen,
    classList: { has: c => classes.has(c), remove: c => classes.delete(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) },
  }; // prettier-ignore
}
const $ = id => (found[id] ??= element());

before(() => (page.document = { getElementById: $ }));
after(() => (page.document = real));
beforeEach(() => {
  found = {};
  drawn = [];
});

test('a message stays as long as it was told, and a new one takes its place', () => {
  say('Floor 3', 1);
  stepMessage(0.9);
  say('Wave 2', 1);
  stepMessage(0.9);
  assert.deepEqual([$('pop').textContent, $('pop').style.opacity], ['Wave 2', '1']);
  stepMessage(0.2);
  assert.equal($('pop').style.opacity, '0');
});

test('the end of a run is said in red, the next message is not', () => {
  say('Swarmed!', 9, true);
  assert.ok($('pop').classList.has('lost'));
  hideMessage();
  say('Floor 1');
  assert.ok(!$('pop').classList.has('lost'));
});

test('the board says where you are', () => {
  const place = { hasFloors: true, floor: 4, level: 7, wave: 0 };
  assert.equal(board.placeName(place), 'Floor 4, level 7');
  assert.equal(board.placeName({ ...place, arenaWave: 0 }), 'Arena');
  assert.equal(board.placeName({ ...place, arenaWave: 3 }), 'Wave 3');
  assert.equal(board.placeName({ ...place, race: { time: 61.25 } }), '1:01.3');
  assert.equal(board.placeName({ ...place, hasFloors: false, wave: 2 }), 'Wave 2');
});

test('one heart for each you can have, the lost ones empty', () => {
  board.showBoard({ hasFloors: true, floor: 1, level: 1, wave: 0 }, { hp: 2, max: 4, smashed: 12 });
  assert.deepEqual($('hp').innerHTML.match(/class="(off)?"/g), ['class=""', 'class=""', 'class="off"', 'class="off"']);
  assert.equal($('ko').textContent, '12');
});

test('the gold of a run comes up, stays while more comes in, and goes', () => {
  board.showRunGold(3);
  board.drawRunGold(2);
  assert.ok($('gold').classList.has('on'));
  board.showRunGold(4);
  board.drawRunGold(2);
  assert.ok($('gold').classList.has('on'));
  board.drawRunGold(0.6);
  assert.ok(!$('gold').classList.has('on'));
  assert.equal($('goldN').textContent, '4');
});

test('one can wait for the one that is up, unless something newer comes', () => {
  hideMessage();
  sayNext('Now', 1);
  sayNext('Later', 1);
  assert.equal($('pop').textContent, 'Now');
  stepMessage(1.1);
  assert.deepEqual([$('pop').textContent, $('pop').style.opacity], ['Later', '1']);
  sayNext('Never', 1);
  say('Wave 2', 1);
  stepMessage(1.1);
  assert.deepEqual([$('pop').textContent, $('pop').style.opacity], ['Wave 2', '0']);
});

test('what a wave won is shown in pictures, with words for a screen reader', () => {
  showPrizes(['trophy', 'heart', 'level'], { words: 'Crown, a heart and a level', gold: 50, seconds: 2 });
  const { innerHTML, style } = $('pop');
  assert.equal([...innerHTML.matchAll(/<svg/g)].length, 3);
  assert.match(innerHTML, /aria-label="Crown, a heart and a level, 50 gold".*\+50/);
  assert.equal(style.opacity, '1');
  stepMessage(2.1);
  assert.equal(style.opacity, '0');
});

test('a pit and a combo show at the clock what they do to it', () => {
  board.showClockChange(2);
  board.drawClockChange(1);
  assert.deepEqual([$('late').textContent, $('late').className], ['+2', 'on worse']);
  board.showClockChange(-1);
  assert.deepEqual([$('late').textContent, $('late').className], ['\u22121', 'on better']);
  $('late').classList.toggle('on', true); // on the page className does this
  board.drawClockChange(1);
  assert.ok($('late').classList.has('on'), 'a new one gets its full time');
  board.drawClockChange(0.5);
  assert.ok(!$('late').classList.has('on'));
});

test('the speed bar shows how fast, whether that smashes, and a full boost, without words', () => {
  const now = { speed: 4, top: 16, smash: 5.5, boost: 0.5, hasBoost: false };
  drawSpeedBar(now);
  assert.deepEqual([$('fill').style.background, $('fill').style.transform], ['#5b8cff', 'scaleX(0.25)']);
  drawSpeedBar({ ...now, speed: 30 });
  assert.deepEqual([$('fill').style.background, $('fill').style.transform], ['#f0364f', 'scaleX(1)']);
  drawSpeedBar({ ...now, hasBoost: true });
  assert.ok($('bar').classList.has('full'));
});

/** 1 for a whole heart, 0 for an empty one. */
const heartsOnCard = () =>
  [...$('bossL').innerHTML.matchAll(/class="(\w*)"(?: style="--left:(\d+)%")?/g)].map(([, kind, left]) =>
    left ? left / 100 : kind === 'off' ? 0 : 1,
  );

const card = (boss, isOpen = false) => showBoss(boss, [{ health: boss.hp, isOpen }]);

test('the halves of a boss that split share a card: all their hearts, and gold when either is open', () => {
  const half = /** @type {any} */ ({ b: { move: 'hop', attack: 'fire', weak: 'back', twist: 'split' }, mhp: 6, half: true, seen: true }); // prettier-ignore
  const at = (...alive) => {
    showBoss(half, alive.map(([health, isOpen]) => ({ health, isOpen }))); // prettier-ignore
    return [heartsOnCard().reduce((a, b) => a + b, 0), heartsOnCard().length, $('boss').classList.has('open')];
  };
  assert.deepEqual(at([6, false], [6, false]), [4, 4, false]);
  assert.deepEqual(at([3, false], [6, true]), [3, 4, true]);
  assert.deepEqual(at([6, false]), [2, 4, false], 'one of them is down');
  assert.deepEqual(at(), [0, 4, false]);
});

test("a boss's card waits until it has seen you, and its hearts empty bit by bit", () => {
  const boss = /** @type {any} */ ({ b: { move: 'charge', attack: 'rings', weak: 'back', twist: 'split' }, hp: 21, mhp: 21 }); // prettier-ignore
  card(boss);
  assert.equal($('boss').hidden, true);
  boss.seen = true;
  card(boss);
  assert.equal($('boss').hidden, false);
  assert.deepEqual(heartsOnCard(), [1, 1, 1, 1, 1]);
  card({ ...boss, hp: 10.5 });
  assert.deepEqual(heartsOnCard(), [1, 1, 0.5, 0, 0]);
  card({ ...boss, hp: 0.01 });
  assert.ok(heartsOnCard()[0] > 0, 'never empty while it stands');
  card({ ...boss, hp: 90, mhp: 90 });
  assert.equal(heartsOnCard().length, 8, 'a tougher one has more');
  hideCard();
  assert.equal($('boss').hidden, true);
});

test('a card turns gold when a hit would hurt, with no hint in words, and a rival never does', () => {
  const boss = /** @type {any} */ ({ b: { move: 'hop', attack: 'fire', weak: 'thick', twist: 'rage' }, hp: 21, mhp: 21, seen: true }); // prettier-ignore
  const isGold = () => $('boss').classList.has('open');
  card(boss);
  assert.deepEqual([isGold(), $('bossW').textContent], [false, '']);
  card(boss, true);
  assert.ok(isGold());
  const who = /** @type {any} */ ({ name: 'Vesk the Heavy', cls: 'mage', skills: ['heavy'] });
  showRival({ who, hearts: 2, most: 3 });
  assert.deepEqual([isGold(), $('bossN').textContent, heartsOnCard()], [false, 'Vesk the Heavy', [1, 1, 0]]);
  assert.ok($('bossW').textContent.length > 0, 'what it can do');
});

test('the map shows rooms you have seen and those next to them, and no others', () => {
  level.enterWorld(dungeonWorld(2));
  const [start, ...others] = level.rooms();
  level.wakeRoom(start.id);
  const next = level.halls().flatMap(h => (h.a === start ? [h.b] : h.b === start ? [h.a] : []));
  assert.ok(next.length > 0);
  for (const m of others) assert.equal(map.roomColour(m), next.includes(m) ? map.COLOURS.unseen : null);
  level.enemyJoined(start.id);
  assert.equal(map.roomColour(start), map.COLOURS.enemies);
  level.enemyLeft(start.id);
  assert.equal(map.roomColour(start), map.COLOURS.clear);
});

test('the exit is on the map once you have seen its room, dark while it is shut', () => {
  level.enterWorld(dungeonWorld(2));
  const colours = () => {
    drawn = [];
    for (let i = 0; i < 5; i++) drawMap({ x: 0, z: 0 }); // it draws once every few frames
    return drawn.filter(d => d[0] === 'dot').map(d => d[1]);
  };
  assert.deepEqual(colours(), [map.COLOURS.you]);
  level.wakeRoom(level.exitRoom().id);
  assert.ok(colours().includes(map.COLOURS.exitShut));
  level.openExit();
  assert.ok(colours().includes(map.COLOURS.exit));
  const sizes = draws => {
    drawn = [];
    for (let i = 0; i < draws; i++) drawMap({ x: 0, z: 0 });
    return new Set(drawn.filter(d => d[1] === map.COLOURS.exit).map(d => d[4])).size;
  };
  assert.equal(sizes(100), 2, 'it beats, in case you did not see it open');
  sizes(300);
  assert.equal(sizes(100), 1, 'and stops');
});

test('the whole downhill track fits on the map', () => {
  level.enterWorld(slopeWorld(3));
  const { scale, x, y } = map.fitLong();
  for (const m of level.rooms()) {
    for (const [u, v] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const [wx, wz] = [m.cx + u * m.hx, m.cz + v * m.hz];
      for (const at of [x + scale * (wx - wz), y + scale * (wx + wz)]) assert.ok(at >= 15.9 && at <= 208.1, `${at}`);
    }
  } // prettier-ignore
});

test('the ring of a blast grows to its size, fades and is gone', () => {
  const ring = new ShockRing(new THREE.Scene());
  ring.draw(1 / 60);
  assert.equal(ring.mesh.visible, false);
  ring.start({ x: 1, y: 2, z: 3 }, 8, '#ff0000');
  ring.draw(0.225);
  assert.deepEqual([ring.mesh.visible, ring.mesh.scale.x, ring.mesh.material.opacity], [true, 4.5, 0.5]);
  ring.draw(0.3);
  assert.equal(ring.mesh.visible, false);
  ring.start({ x: 0, y: 0, z: 0 }, 8, '#ff0000');
  ring.stop();
  ring.draw(0);
  assert.equal(ring.mesh.visible, false);
});

/** What flies when this enemy breaks or is hit: the names, and the kinds of chunks. */
function flying(act) {
  /** @type {any[][]} */
  const seen = [];
  const note = name => (...a) => void seen.push([name, ...a]); // prettier-ignore
  const bits = /** @type {any} */ ({
    power: 0,
    chunks: note('chunks'),
    dust: note('dust'),
    sparks: note('sparks'),
    flash: note('flash'),
  });
  act(bits);
  const kinds = seen.filter(s => s[0] === 'chunks' && s[2] > 0).flatMap(s => s[1]);
  return { names: seen.map(s => s[0]), kinds: [...new Set(kinds)], power: bits.power };
}
const enemy = more => /** @type {any} */ ({ x: 2, y: 0, z: 0, kind: 'grunt', arm: 0, ...more });
const YOU = { x: 0, z: 0 };

test('an enemy breaks into what it was made of', () => {
  const kinds = more => flying(bits => showBreak(bits, enemy(more), YOU, { vx: 5, vz: 0 }, 0)).kinds;
  assert.deepEqual(kinds({}), [HORN]);
  assert.deepEqual(kinds({ body: 'bones' }), [BONE, SKULL]);
  assert.deepEqual(kinds({ body: 'miner' }), [STONE]);
  assert.deepEqual(kinds({ dummy: true }), [STRAW]);
  assert.deepEqual(kinds({ arm: 1 }), [HORN, SHARD]);
});

test('only what you hit yourself flashes, and nothing flies far away or before the art is in', () => {
  const names = (more, gen) => flying(bits => showBreak(bits, enemy(more), YOU, { vx: 5, vz: 0 }, gen)).names;
  assert.ok(names({}, 0).includes('flash'));
  assert.ok(!names({}, 1).includes('flash'));
  assert.deepEqual(names({ x: 25 }, 0), []);
  showBreak(null, enemy({}), YOU, { vx: 5, vz: 0 }, 0);
  showHit(null, enemy({}), { ...YOU, radius: 0.6, isBoss: false });
});

test('a hard knock throws more', () => {
  const power = isBoss => flying(bits => showHit(bits, enemy({}), { ...YOU, radius: 0.6, isBoss })).power;
  assert.deepEqual([power(false), power(true)], [1, 1.8]);
});

test('Rush and Freeze have a bar only while they last', () => {
  const bars = { '.rush': element(), '.freeze': element() };
  $('fx').querySelector = name => bars[name];
  powerups.start('rush');
  drawPowerupBars();
  assert.deepEqual([bars['.rush'].hidden, bars['.freeze'].hidden], [false, true]);
  powerups.stopEffects();
  drawPowerupBars();
  assert.equal(bars['.rush'].hidden, true);
});

test('Space fires once a press, and only during a run', () => {
  let fired = 0;
  let isPlaying = false;
  let press;
  $('act').addEventListener = () => {};
  const listen = page.addEventListener;
  page.addEventListener = (kind, act) => void (press = act);
  connectAbility({ use: () => void fired++, isPlaying: () => isPlaying });
  page.addEventListener = listen;
  const space = { code: 'Space', repeat: false, target: { tagName: 'BODY' }, preventDefault() {} };
  press(space);
  assert.equal(fired, 0, 'in the menus');
  isPlaying = true;
  press(space);
  press({ ...space, repeat: true });
  press({ ...space, code: 'KeyA' });
  press({ ...space, target: { tagName: 'INPUT' } });
  assert.equal(fired, 1, 'and in Tune it ticks a box');
});
