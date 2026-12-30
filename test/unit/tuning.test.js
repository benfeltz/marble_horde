// The Tune panel: what is remembered, only when debugging, and putting it all back.
import test from 'node:test';
import assert from 'node:assert/strict';

/** @type {Map<string, any>} */
const page = new Map();
const world = /** @type {any} */ (globalThis);
world.document = {
  getElementById(id) {
    if (!page.has(id)) page.set(id, {});
    return page.get(id);
  },
};
/** @type {string | null} */
let kept = null;
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: () => kept, setItem: (_, text) => void (kept = text), removeItem: () => void (kept = null) },
});

let times = 0;
/** @param {string | null} text @param {boolean} isDebug */
async function start(text, isDebug) {
  kept = text;
  const url = `../../src/tuning.js?start=${times++}`;
  const panel = /** @type {typeof import('../../src/tuning.js')} */ (await import(url));
  panel.connectTuning(isDebug);
  return panel.tuning;
}

test('what you tuned only counts when debugging', async () => {
  assert.equal((await start('{"top":20}', false)).top, 16);
  assert.equal((await start('{"top":20}', true)).top, 20);
});

test('damaged or unknown numbers are left out', async () => {
  const tuning = await start('{"top":"fast","gone":3}', true);
  assert.deepEqual([tuning.top, tuning.gone], [16, undefined]);
  const odd = await start('{"floor":1e9,"mines":7,"top":-4,"smash":5.3}', true);
  assert.deepEqual([odd.floor, odd.mines, odd.top, odd.smash], [15, 1, 8, 5.5], 'only what the panel could set');
  assert.equal((await start('{"floor":7.4}', true)).floor, 7);
  for (const text of ['{oops', 'null']) assert.equal((await start(text, true)).smash, 5.5);
});

test('a slider changes the number at once and is remembered; reset puts all back', async () => {
  const tuning = await start(null, true);
  page.get('t-top').oninput({ target: { value: '21' } });
  assert.deepEqual([tuning.top, page.get('o-top').textContent, JSON.parse(kept).top], [21, '21', 21]);
  page.get('reset').onclick();
  assert.deepEqual([tuning.top, kept], [16, null]);
  assert.match(page.get('sliders').innerHTML, /id="t-top" min="8" max="26" step="1" value="16"/);
});

test('the panel opens and closes, and says whether it is open', async () => {
  const panel = await import('../../src/tuning.js');
  panel.openTuning(true);
  assert.equal(panel.isTuning(), true);
  panel.openTuning(false);
  assert.equal(panel.isTuning(), false);
});

test('what a run is made of: all biomes from floor 1 unless you say so when debugging, and reset puts it back', async () => {
  const run = ({ upper, mines, dark, depths, lesson, floor }) => [upper, mines, dark, depths, lesson, floor];
  assert.deepEqual(run(await start('{"mines":0,"floor":7,"lesson":1}', false)), [1, 1, 1, 1, 0, 1]);
  const tuning = await start('{"mines":0,"floor":7,"lesson":1}', true);
  assert.deepEqual(run(tuning), [1, 0, 1, 1, 1, 7]);
  assert.match(page.get('switches').innerHTML, /id="t-upper" checked>Upper dungeon/);
  assert.match(page.get('switches').innerHTML, /id="t-mines">Mines/);
  page.get('t-dark').onchange({ target: { checked: false } });
  assert.deepEqual([tuning.dark, JSON.parse(kept).dark], [0, 0]);
  page.get('reset').onclick();
  assert.deepEqual(run(tuning), [1, 1, 1, 1, 0, 1]);
});

test('skills and boss rewards to start with: a tap is a level more, after the most none again', async () => {
  await start(null, true);
  const { startsWith } = await import(`../../src/tuning.js?start=${times - 1}`);
  const tap = (id, n = 1) => {
    for (let i = 0; i < n; i++) page.get('t-' + id).onclick();
  };
  assert.deepEqual(startsWith(), { skills: [], relics: [] });
  tap('skill-heavy', 2);
  tap('skill-quake');
  tap('relic-greed');
  assert.deepEqual(startsWith(), { skills: [{ id: 'heavy', levels: 2 }, { id: 'quake', levels: 1 }], relics: ['greed'] }); // prettier-ignore
  assert.deepEqual([page.get('t-skill-heavy').textContent, JSON.parse(kept)['skill-heavy']], ['Heavy 2/3', 2]);
  tap('skill-heavy', 2);
  tap('relic-greed');
  assert.deepEqual(startsWith(), { skills: [{ id: 'quake', levels: 1 }], relics: [] });
  await start('{"skill-heavy":9,"relic-greed":1,"skill-gone":1}', true);
  const again = await import(`../../src/tuning.js?start=${times - 1}`);
  assert.deepEqual(again.startsWith(), { skills: [{ id: 'heavy', levels: 3 }], relics: ['greed'] });
  page.get('reset').onclick();
  assert.deepEqual(again.startsWith(), { skills: [], relics: [] });
});
