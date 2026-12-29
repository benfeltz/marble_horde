// The two editions on the website, and where each keeps its save. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const world = /** @type {any} */ (globalThis);
let times = 0;
/** @param {any} document @returns {Promise<typeof import('../../src/edition.js')>} */
async function on(document) {
  world.document = document;
  const url = `../../src/edition.js?page=${times++}`;
  return import(url);
}

test('the experimental edition keeps its own save; everyone else keeps the name saves have always had', async () => {
  const next = await on({ documentElement: { dataset: { next: '' } } });
  assert.deepEqual([next.IS_NEXT, next.keyFor('marble-save')], [true, 'marble-save-next']);
  for (const page of [
    { documentElement: { dataset: {} } },
    { documentElement: { dataset: { debug: '' } } },
    undefined,
  ]) {
    const { IS_NEXT, keyFor } = await on(page);
    assert.deepEqual([IS_NEXT, keyFor('marble-save')], [false, 'marble-save']);
  }
});
