// The save: old, damaged and missing ones, what a run adds, and forgetting it all.
import test from 'node:test';
import assert from 'node:assert/strict';

/** @type {Map<string, string>} */
const drawer = new Map();
const storage = {
  getItem: key => drawer.get(key) ?? null,
  setItem: (key, text) => void drawer.set(key, text),
  removeItem: key => void drawer.delete(key),
};
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });

let times = 0;
/** The game starting, with this in the browser. Without it nothing is written until `bringBack` has looked in the app. */
async function start(text) {
  drawer.clear();
  if (text !== undefined) drawer.set('marble-save', text);
  const url = `../../src/save.js?start=${times++}`;
  return /** @type {typeof import('../../src/save.js')} */ (await import(url));
}
const written = () => JSON.parse(drawer.get('marble-save') ?? 'null');

/** Runs `fn` as if inside the iPhone app, whose own copy is `copy`. */
async function inTheApp(copy, fn) {
  const app = { copy };
  const Preferences = {
    get: async () => ({ value: app.copy }),
    set: async ({ value }) => void (app.copy = value),
    remove: async () => void (app.copy = null),
  };
  const world = /** @type {any} */ (globalThis);
  world.Capacitor = { isNativePlatform: () => true, Plugins: { Preferences } };
  try {
    await fn(app);
  } finally {
    delete world.Capacitor;
  }
}

test('a new player starts with nothing, as an archer', async () => {
  const { save } = await start();
  assert.deepEqual({ ...save }, { pts: 0, gold: 0, own: [], cls: 'archer', have: [], wear: {}, stats: {} });
});

test('a damaged save never stops the game', async () => {
  for (const text of ['{oops', 'null', '[]', '""']) assert.equal((await start(text)).save.cls, 'archer', text);
  const { save } = await start('{"pts":"many","own":null,"have":"hat","wear":[],"stats":3,"gold":-5}');
  assert.deepEqual([save.pts, save.own, save.have, save.wear, save.stats, save.gold], [0, [], [], {}, {}, 0]);
});

test('what a newer version wrote is kept', async () => {
  const { store } = await start('{"later":{"a":1}}');
  store();
  assert.deepEqual(written().later, { a: 1 });
});

test('others can read the save but not write to it', async () => {
  const { save } = await start();
  assert.throws(() => void (/** @type {any} */ (save.gold = 9)), TypeError);
});

test('gold is yours at once and written a moment later', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { save, earnGold, bringBack } = await start();
  await bringBack();
  drawer.clear();
  earnGold(2);
  t.mock.timers.tick(500);
  earnGold(3);
  assert.equal(save.gold, 5);
  t.mock.timers.tick(599);
  assert.equal(written(), null);
  t.mock.timers.tick(1);
  assert.equal(written().gold, 5);
});

test('a run adds to the sheet and keeps the bests; a race is no run', async () => {
  const { save, tally } = await start();
  tally({ ko: 10, combo: 7, floor: 4, bosses: 1 });
  tally({ ko: 5, combo: 3, floor: 2 });
  assert.deepEqual(save.stats, { ko: 15, combo: 7, floor: 4, bosses: 1, runs: 2 });
  tally({ ko: 6, combo: 20, isRace: true });
  assert.deepEqual(save.stats, { ko: 21, combo: 20, floor: 4, bosses: 1, runs: 2 });
});

test('points, class and the lesson', async () => {
  const { earnPoints, chooseClass, rememberLesson, bringBack } = await start();
  await bringBack();
  earnPoints(4);
  chooseClass('mage');
  assert.deepEqual([written().pts, written().cls, written().taught], [4, 'mage', undefined]);
  rememberLesson();
  assert.equal(written().taught, true);
});

test('the app brings a lost save back, but never over one that is there', async () => {
  await inTheApp('{"pts":7,"wear":null}', async () => {
    const lost = await start();
    assert.equal(await lost.bringBack(), true);
    assert.deepEqual([lost.save.pts, lost.save.wear], [7, {}]);
    const kept = await start('{"pts":1}');
    assert.equal(await kept.bringBack(), false);
    assert.equal(kept.save.pts, 1);
  });
  assert.equal(await (await start()).bringBack(), false, 'a browser has no copy');
});

test('a blank save at the start never overwrites the copy in the app before it is read', async () => {
  await inTheApp('{"pts":7,"gold":900}', async app => {
    const { save, store, bringBack } = await start();
    store();
    assert.deepEqual([JSON.parse(app.copy).pts, written()], [7, null], 'nothing is written until the copy is read');
    assert.equal(await bringBack(), true);
    assert.deepEqual([save.pts, save.gold, written().gold], [7, 900, 900]);
  });
});

test('a damaged save in the browser does not cost you the good copy in the app', async () => {
  await inTheApp('{"pts":7}', async app => {
    const { save, store, bringBack } = await start('{"pts":');
    store();
    assert.equal(await bringBack(), true);
    assert.deepEqual([save.pts, JSON.parse(app.copy).pts], [7, 7]);
  });
});

test('a damaged copy is no copy', async () => {
  await inTheApp('{oops', async () => {
    const { save, bringBack } = await start();
    assert.equal(await bringBack(), false);
    assert.deepEqual([save.cls, written().cls], ['archer', 'archer']);
  });
});

test('without a copy anywhere, what was saved at the start is written after all', async () => {
  await inTheApp(null, async app => {
    const { chooseClass, bringBack } = await start();
    chooseClass('mage');
    await bringBack();
    assert.deepEqual([written().cls, JSON.parse(app.copy).cls], ['mage', 'mage']);
  });
});

test('wiping forgets both copies, and nothing is written on the way out', async () => {
  await inTheApp(null, async app => {
    const { store, wipe } = await start('{"pts":3}');
    store();
    assert.equal(JSON.parse(app.copy).pts, 3);
    await wipe();
    store();
    assert.deepEqual([written(), app.copy], [null, null]);
  });
});

test('with storage full or switched off the game plays on', async () => {
  const { getItem, setItem, removeItem } = storage;
  const fail = () => {
    throw new Error('no storage');
  };
  try {
    Object.assign(storage, { getItem: fail, setItem: fail, removeItem: fail });
    const { save, store, wipe, earnPoints } = await import(`../../src/save.js?start=${times++}`);
    earnPoints(3);
    store();
    await wipe();
    assert.equal(save.pts, 3);
  } finally {
    Object.assign(storage, { getItem, setItem, removeItem });
  }
});

test('gold still waiting to be written goes with the next save, and not after a wipe', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { earnGold, store, wipe } = await start('{"gold":1}');
  earnGold(2);
  store();
  assert.equal(written().gold, 3);
  drawer.clear();
  t.mock.timers.tick(1000);
  assert.equal(written(), null, 'no second write');
  earnGold(2);
  await wipe();
  t.mock.timers.tick(1000);
  assert.equal(written(), null);
});

test('what you buy costs what it says, and is written at once', async () => {
  const { buySkill, buyItem } = await start('{"pts":9,"gold":100}');
  buySkill('plow', 4);
  assert.deepEqual([written().pts, written().own], [5, ['plow']]);
  buyItem('santa', 60);
  assert.deepEqual([written().gold, written().have], [40, ['santa']]);
});

test('what you win costs nothing', async () => {
  const { winItems } = await start('{"gold":7,"have":["cap"]}');
  winItems(['crown', 'mage']);
  assert.deepEqual([written().gold, written().have], [7, ['cap', 'crown', 'mage']]);
});

test('every marble that won is kept, and a damaged list is dropped', async () => {
  const win = { day: '2026-12-30', cls: 'mage', skills: { heavy: 2 }, relics: ['echo'], wear: { hat: 'cap' }, level: 20, floor: 12, ko: 900, rival: 'Tull Lavaborn' }; // prettier-ignore
  const { rememberWin } = await start('{"wins":"?"}');
  rememberWin(win);
  rememberWin({ ...win, cls: 'archer' });
  assert.deepEqual(written().wins, [win, { ...win, cls: 'archer' }]);
});

test('how to steer is said once, ever', async () => {
  const { rememberHint } = await start('{}');
  assert.deepEqual([rememberHint(), rememberHint(), written().hinted], [true, false, true]);
});

test('naming a marble that won changes the latest one only', async () => {
  const { rememberWin, renameWin } = await start('{}');
  for (const name of ['Pip', 'Wren']) rememberWin(/** @type {any} */ ({ name, cls: 'mage' }));
  renameWin('Rolly');
  assert.deepEqual(written().wins, [{ name: 'Pip', cls: 'mage' }, { name: 'Rolly', cls: 'mage' }]); // prettier-ignore
});

test('what you wear and choose is kept, and no choice leaves nothing behind', async () => {
  const { wearItem, chooseSetting } = await start('{}');
  wearItem('hat', 'cap');
  wearItem('back', 'cape_red');
  wearItem('hat', null);
  assert.deepEqual(written().wear, { back: 'cape_red' });
  chooseSetting('hand', 'right');
  chooseSetting('music', false);
  assert.deepEqual([written().hand, written().music, written().fx], ['right', false, undefined]);
});

test("the day's book is written with the next save", async () => {
  const { keepDay, save, store } = await start('{}');
  keepDay({ day: 3, best: {}, paid: 0, coins: 1 });
  assert.equal(save.daily.coins, 1);
  assert.equal(written().daily, undefined);
  store();
  assert.equal(written().daily.day, 3);
});

test('a day of many races and coins is still a plain save', async () => {
  const daily = await import('../../src/downhill/daily.js');
  const { save, store, keepDay } = await start('{}');
  daily.openDay();
  daily.writeDown(save, { cls: 'mage', time: 20, place: -1 }, keepDay);
  for (let i = 0; i < 8000; i++) daily.countCoin(save, keepDay);
  daily.writeDown(save, { cls: 'mage', time: 30, place: -1 }, keepDay);
  store();
  assert.deepEqual([written().daily.coins, written().daily.best], [8000, { mage: 20 }]);
});
