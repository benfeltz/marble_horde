// The menus: what they say and when, without a browser: `document` here is a handful of plain objects. `just unit`.
import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import * as cards from '../../src/menus/cards.js';
import * as opening from '../../src/menus/opening.js';
import * as saveTools from '../../src/menus/save-tools.js';
import { skillIcon } from '../../src/menus/icons.js';
import * as pause from '../../src/menus/pause.js';
import * as settings from '../../src/menus/settings.js';
import * as tree from '../../src/menus/skill-tree.js';
import { addRelic, resetRelics } from '../../src/pickups/relics.js';
import * as levels from '../../src/skills/levels.js';
import { UP } from '../../src/skills/table.js';

/** @type {any} */
const page = globalThis;
const real = { document: page.document, addEventListener: page.addEventListener };
let found;
let now;
let keys;
/** An element that remembers what it was told. */
function element(id) {
  const classes = new Set();
  return {
    id, hidden: false, textContent: '', innerHTML: '', className: '', dataset: {}, focused: 0,
    focus() { this.focused++; },
    querySelectorAll: () => [], querySelector: () => null,
    classList: {
      has: c => classes.has(c),
      add: c => classes.add(c),
      remove: c => classes.delete(c),
      toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
    },
  }; // prettier-ignore
}
const $ = id => (found[id] ??= element(id));
const some = {};

before(() => {
  page.document = { getElementById: $, body: element('body'), querySelectorAll: q => some[q] ?? [] };
  page.addEventListener = (name, act) => name === 'keydown' && keys.push(act);
});
after(() => Object.assign(page, real));
const clock = performance.now;
beforeEach(() => {
  found = {};
  keys = [];
  for (const q in some) delete some[q];
  now = 1000;
  performance.now = () => now;
  levels.resetLevels();
  resetRelics();
});
afterEach(() => (performance.now = clock));

/* ---------- Cards ---------- */

test('cards stop the game until one is chosen, and ignore a tap that was already on its way', () => {
  const chosen = [];
  const card = id => ({ id, icon: '', name: id, say: '', go: () => chosen.push(id) });
  assert.equal(cards.isChoosing(), false);
  cards.showCards('Pick one', [card('a'), card('b')]);
  assert.deepEqual([cards.isChoosing(), $('pick').hidden, $('pickT').textContent], [true, false, 'Pick one']);
  assert.match($('cards').innerHTML, /id="a".*id="b"/);
  now += 350;
  $('b').onclick();
  assert.deepEqual(chosen, []);
  now += 1;
  $('b').onclick();
  assert.deepEqual(chosen, ['b']);
  assert.ok(cards.isChoosing(), 'what you chose says when the game goes on');
  cards.closeCards();
  assert.deepEqual([cards.isChoosing(), $('pick').hidden], [false, true]);
});

/* ---------- Pause ---------- */

function pausing(more = {}) {
  const did = [];
  const note = name => () => did.push(name);
  pause.connectPause({
    isPlaying: () => true, canPause: () => true, canStartOver: () => false, isTilting: () => false,
    letGo: note('letGo'), resumed: note('resumed'), startOver: note('startOver'), recenter: note('recenter'), quit: note('quit'), ...more,
  }); // prettier-ignore
  pause.resetPause();
  return did;
}

test('pausing lets go of the controls and going on says so, once each', () => {
  const did = pausing();
  pause.rest(true);
  pause.rest(true);
  assert.deepEqual([pause.isResting(), $('rest').hidden, did], [true, false, ['letGo']]);
  assert.equal($('resume').focused, 1);
  assert.deepEqual([$('again').hidden, $('center').hidden, $('centerSay').hidden], [true, true, true]);
  $('resume').onclick();
  assert.deepEqual([pause.isResting(), $('rest').hidden, did], [false, true, ['letGo', 'resumed']]);
});

test('there is no pausing without a run, and a new run is never paused', () => {
  let playing = false;
  const did = pausing({ canPause: () => playing });
  pause.rest(true);
  assert.deepEqual([pause.isResting(), did], [false, []]);
  playing = true;
  pause.rest(true);
  pause.resetPause();
  assert.deepEqual([pause.isResting(), $('rest').hidden, did], [false, true, ['letGo']]);
});

test('starting over is for the daily, recentering for tilt', () => {
  const did = pausing({ canStartOver: () => true, isTilting: () => true });
  pause.rest(true);
  assert.deepEqual([$('again').hidden, $('center').hidden, $('centerSay').hidden], [false, false, false]);
  $('center').onclick();
  assert.equal($('center').textContent, 'Centered');
  $('again').onclick();
  assert.deepEqual([pause.isResting(), did], [false, ['letGo', 'recenter', 'resumed', 'startOver']]);
  pause.rest(true);
  assert.equal($('center').textContent, 'Recenter tilt');
});

test('quitting takes a second tap within three seconds', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const did = pausing();
  pause.rest(true);
  $('quitRun').onclick();
  assert.equal($('quitRun').textContent, 'Tap again to quit');
  t.mock.timers.tick(3000);
  assert.equal($('quitRun').textContent, 'Quit run');
  $('quitRun').onclick();
  assert.ok(!did.includes('quit'));
  $('quitRun').onclick();
  assert.deepEqual([did, pause.isResting()], [['letGo', 'resumed', 'quit'], false]);
  pause.rest(true);
  assert.equal($('quitRun').className, '', 'asks again next time');
});

test('Escape and P pause and go on, but Escape closes the settings first', () => {
  let playing = true;
  pausing({ isPlaying: () => playing });
  const press = (code, repeat = false) => keys[0]({ code, repeat, preventDefault() {} });
  $('set').hidden = true;
  press('Escape');
  assert.ok(pause.isResting());
  press('KeyP', true);
  assert.ok(pause.isResting(), 'a key held down counts once');
  $('set').hidden = false;
  press('KeyP');
  assert.ok(pause.isResting(), 'not behind the open settings');
  press('Escape');
  assert.deepEqual([pause.isResting(), $('set').hidden], [true, true]);
  press('KeyP');
  assert.equal(pause.isResting(), false);
  playing = false;
  press('KeyP');
  assert.equal(pause.isResting(), false);
});

test('the pause menu lists relics, then skills with their level', () => {
  levels.raise('heavy');
  levels.raise('tough');
  levels.raise('tough');
  addRelic('glass');
  pause.listFound();
  const names = [...$('ups').innerHTML.matchAll(/<span>(.*?)<\/span>/g)].map(m => m[1]);
  assert.equal(names.length, 3);
  assert.ok(names.includes(UP.heavy.name) && names.includes(`${UP.tough.name} <b>2</b>`));
  assert.ok(![UP.heavy.name, `${UP.tough.name} <b>2</b>`].includes(names[0]), 'the relic comes first');
});

/* ---------- Settings ---------- */

test('the button side and the sound switches follow the save, and are kept', () => {
  const button = data => ({ ...element(''), dataset: data, words: element(''), querySelector() { return this.words; } }); // prettier-ignore
  const [left, right, music, fx] = [{ hand: 'left' }, { hand: 'right' }, { snd: 'music' }, { snd: 'fx' }].map(button);
  const gear = button({});
  Object.assign(some, { '[data-hand]': [left, right], '[data-snd]': [music, fx], '.setGo': [gear] });
  const save = {};
  const heard = [];
  let kept = 0;
  const choose = (name, value) => {
    save[name] = value;
    kept++;
  };
  settings.connectSettings(save, { choose, setSound: (...on) => heard.push(on) });
  assert.deepEqual([left.ariaPressed, right.ariaPressed, heard, kept], ['true', 'false', [[true, true]], 0]);
  right.onclick();
  assert.deepEqual([left.ariaPressed, right.ariaPressed, save, kept], ['false', 'true', { hand: 'right' }, 1]);
  assert.ok(page.document.body.classList.has('right'));
  music.onclick();
  assert.deepEqual([save.music, music.ariaPressed, music.words.textContent], [false, 'false', 'Music off']);
  assert.deepEqual([fx.words.textContent, heard.at(-1)], ['Effects on', [false, true]]);
  music.onclick();
  assert.deepEqual([save.music, heard.at(-1), kept], [true, [true, true], 3]);
  gear.onclick();
  assert.ok(settings.isOpen());
  $('setX').onclick();
  assert.deepEqual([settings.isOpen(), gear.focused], [false, 1]);
});

/* ---------- Opening page ---------- */

test('the opening page says what the mode is, and your best time on the daily', () => {
  assert.match(opening.modeText('dungeon', 70), /hole/);
  assert.match(opening.modeText('daily'), /Combos/);
  assert.match(opening.modeText('daily', 70), /Your best: 1:10/);
});

test('the purse shows once there is gold in it, or always with the debug flag', () => {
  opening.showGold(0, false);
  assert.equal($('purse').hidden, true);
  opening.showGold(0, true);
  assert.equal($('purse').hidden, false);
  opening.showGold(3, false);
  assert.deepEqual([$('purse').hidden, $('purseN').textContent], [false, '3']);
});

test('wiping takes a second tap', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let wiped = 0;
  saveTools.connectSaveTools({ giveGold() {}, wipe: () => wiped++ });
  $('wipe').onclick();
  t.mock.timers.tick(3000);
  $('wipe').onclick();
  assert.equal(wiped, 0);
  $('wipe').onclick();
  assert.equal(wiped, 1);
});

/* ---------- Skill tree ---------- */

test('after a run the tree says what it brought', () => {
  const run = { reached: 'Floor 4', points: 1, gold: 0, hat: '' };
  assert.equal(tree.runSummary(run), '+1 point');
  assert.equal(tree.runSummary({ ...run, points: 7, gold: 40 }), '+7 points   +40 gold');
  assert.equal(tree.runSummary({ ...run, points: 0, hat: 'Archer' }), '+0 points\nArcher hat is yours!');
  assert.equal(tree.runSummary({ ...run, prize: 'Mountain heart' }), '+1 point\nMountain heart is yours!');
});

test('the tree opens on what you can pay for, and says the price', () => {
  const rich = { own: [], pts: 99 };
  const poor = { own: [], pts: 0 };
  const [first] = Object.keys(UP).filter(k => levels.canBuy(poor, k));
  assert.deepEqual([tree.firstChoice(rich), tree.firstChoice(poor)], [first, first]);
  const cheap = Math.min(...Object.values(UP).filter(u => u.cost).map(u => u.cost)); // prettier-ignore
  const choice = tree.firstChoice({ own: [], pts: cheap });
  assert.equal(UP[choice].cost, cheap);
  assert.equal(tree.firstChoice({ own: Object.keys(UP), pts: 9 }), 'heavy');
  assert.equal(tree.priceTag(rich, first), `Unlock for ${UP[first].cost} points`);
  assert.equal(tree.priceTag(poor, first), `Costs ${UP[first].cost} points`);
  assert.match(tree.priceTag(rich, 'loop'), /before it first/);
});

test('buying costs points once, is kept, and playing again starts from the tree', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const save = { own: [], pts: 99 };
  const did = [];
  const note = name => () => did.push(name);
  const buy = (id, cost) => {
    save.own.push(id);
    save.pts -= cost;
    did.push('buy');
  };
  tree.connectTree(save, { buy, play: note('play'), closed: note('closed') });
  tree.openTree();
  assert.deepEqual([$('treeT').textContent, $('treeGo').hidden, $('treeX').textContent], ['Skill tree', true, 'Done']);
  const k = tree.firstChoice(save);
  $('buy').onclick();
  assert.deepEqual([save, did], [{ own: [k], pts: 99 - UP[k].cost }, ['buy']]);
  assert.deepEqual([$('buy').hidden, $('selO').textContent], [true, 'Unlocked! Now in your runs']);
  $('buy').onclick();
  assert.deepEqual([save.own, did.length], [[k], 1]);
  tree.openTree({ reached: 'Floor 4', points: 2, gold: 0, hat: '' });
  assert.deepEqual([$('treeT').textContent, $('treeGo').hidden, $('treeX').textContent], ['Floor 4', false, 'Menu']);
  assert.ok($('tree').classList.has('wait'), 'taps left over from the run do nothing');
  assert.ok($('treeSay').classList.has('won'));
  assert.equal($('selO').textContent !== 'Unlocked! Now in your runs', true, 'no longer news');
  t.mock.timers.tick(499);
  assert.ok($('tree').classList.has('wait'));
  t.mock.timers.tick(1);
  assert.ok(!$('tree').classList.has('wait'));
  $('treeGo').onclick();
  $('treeX').onclick();
  assert.deepEqual([did.slice(1), $('tree').hidden], [['play', 'closed'], true]);
});

test('tapping a skill selects it, and you can only buy what you can pay for', () => {
  const save = { own: ['embers'], pts: 0 };
  const nothing = () => {};
  tree.connectTree(save, { buy: nothing, play: nothing, closed: nothing });
  const buttons = ['embers', 'loop', 'tough'].map(k => ({ ...element(''), dataset: { k } }));
  /** @type {any} */ ($('branches')).querySelectorAll = () => buttons;
  tree.openTree();
  for (const b of buttons) {
    /** @type {any} */ (b).onclick();
    assert.equal($('selT').textContent, UP[b.dataset.k].name);
    assert.match($('branches').innerHTML, new RegExp(`data-k="${b.dataset.k}"[^>]*aria-pressed="true"`));
  }
  /** @type {any} */ (buttons[0]).onclick();
  assert.deepEqual([$('buy').hidden, $('selO').hidden, $('selO').textContent], [true, false, 'In your runs']);
  /** @type {any} */ (buttons[1]).onclick();
  assert.deepEqual([$('buy').hidden, /** @type {any} */ ($('buy')).disabled], [false, true]);
  save.pts = 99;
  /** @type {any} */ (buttons[1]).onclick();
  assert.equal(/** @type {any} */ ($('buy')).disabled, false);
});

test('a skill you do not have is grey', () => {
  assert.notEqual(skillIcon('heavy'), skillIcon('heavy', true));
  assert.match(skillIcon('heavy', true), /#6b6592/);
});

test('the opening page shows which class and mode you chose, and what there is to spend', () => {
  const chosen = [];
  opening.connectOpening({ setMode: m => chosen.push(m), setClass: c => chosen.push(c), hasLab: false });
  assert.equal($('mLab').hidden, true);
  $('mDaily').onclick();
  $('c-mage').onclick();
  assert.deepEqual(chosen, ['daily', 'mage']);
  opening.showClass('mage');
  opening.showMode('daily');
  const pressed = Object.keys(found).filter(id => found[id].ariaPressed === true);
  assert.deepEqual(pressed.sort(), ['c-mage', 'mDaily']);
  opening.showPoints(12, true);
  assert.equal($('treeA').textContent, 'Skill tree: 12 to spend');
  opening.showPoints(1, false);
  assert.equal($('treeA').textContent, 'Skill tree');
});

test('pausing again soon after a first tap on quit starts the three seconds afresh', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  pausing();
  pause.rest(true);
  $('quitRun').onclick();
  t.mock.timers.tick(2000);
  pause.rest(false);
  pause.rest(true);
  $('quitRun').onclick();
  t.mock.timers.tick(2000);
  assert.equal($('quitRun').className, 'sure');
});
