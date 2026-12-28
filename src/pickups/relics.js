// The relics, and which you own. They last one run and bend a rule each; the rule is bent where it acts, search for `relic.<name>`.
import { readOnly } from '../util.js';

/** `g`: its icon, drawn on a medal. @typedef {{name: string, say: string, g: string}} Relic */

/** @type {Readonly<Record<string, Relic>>} */
export const RELIC = Object.freeze({
  rubber: {
    name: 'Rubber core',
    say: 'Bounce off an edge and your next hit does double.',
    g: '<circle cx="28" cy="24" r="10"/><path d="M10 12v28" stroke="#fff" stroke-width="5"/>',
  },
  glass: {
    name: 'Glass heart',
    say: 'Hit 60% harder, but lose two max health.',
    g: '<path d="M26 40C8 28 14 13 26 20c12-7 18 8 0 20z"/><path d="M26 18l-4 8 7 3-4 9" fill="none" stroke="#1f1a45" stroke-width="3"/>',
  },
  wind: {
    name: 'Second wind',
    say: 'The first time you would die, get back up with 3 health.',
    g: '<path d="M26 10v26M26 10l-10 10M26 10l10 10" stroke="#fff" stroke-width="6" fill="none"/>',
  },
  feather: {
    name: 'Feather',
    say: 'Jumps float further. Hits from the air do double.',
    g: '<path d="M12 40C14 20 26 10 40 11c0 14-9 25-24 25z"/>',
  },
  thirst: {
    name: 'Thirst',
    say: 'Every 30 smashed heals one health.',
    g: '<path d="M26 9c8 12 12 17 12 22a12 12 0 0 1-24 0c0-5 4-10 12-22z"/>',
  },
  clock: {
    name: 'Slow clock',
    say: 'Using your ability slows every enemy for 2 seconds.',
    g: '<circle cx="26" cy="26" r="14" fill="none" stroke="#fff" stroke-width="5"/><path d="M26 18v9l6 4" fill="none" stroke="#fff" stroke-width="4"/>',
  },
  echo: {
    name: 'Echo',
    say: 'Your ability fires again, free, half a second later.',
    g: '<circle cx="18" cy="26" r="7"/><path d="M29 14a17 17 0 0 1 0 24M36 9a25 25 0 0 1 0 34" fill="none" stroke="#fff" stroke-width="4"/>',
  },
  comet: {
    name: 'Comet',
    say: 'Near top speed, enemy shots break on you.',
    g: '<circle cx="33" cy="33" r="8"/><path d="M27 27L10 10M34 22L24 9M22 34L9 24" stroke="#fff" stroke-width="4"/>',
  },
  greed: { name: 'Greed', say: 'Every gem is worth double.', g: '<path d="M26 8l14 18-14 18-14-18z"/>' },
});

for (const r of Object.values(RELIC)) Object.freeze(r);

/** @type {Record<string, number>} in the order you took them; 1, or 2 for a Second wind that is spent */
const owned = {};

/** Do you own it: `relic.greed`. Always up to date. */
export const relic = readOnly(owned);

export const unowned = () => Object.keys(RELIC).filter(k => !owned[k]);

/** At most one of each. */
export function addRelic(k) {
  owned[k] = 1;
}

/** You were about to die. True the first time, if you have Second wind. */
export function spendSecondWind() {
  if (owned.wind !== 1) return false;
  owned.wind = 2;
  return true;
}

/** Up to three you don't have, at random. */
export function pickThree() {
  const all = unowned();
  const three = [];
  while (three.length < 3 && all.length) three.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]);
  return three;
}

/** A new run starts with none. */
export function resetRelics() {
  for (const k in owned) delete owned[k];
}

export const forTests = owned;
