// What a marble that won is called: for something rare it did, or else for its best skill.
import { UP } from '../skills/table.js';
import { EARNED } from '../duel/character.js';

/** `seconds`: how long the run took. `lost`: hearts. `best`: the longest combo. @typedef {{skills: Record<string, number>, seconds: number, lost: number, best: number}} Deeds */

// A quick run takes about eleven minutes and an ordinary one costs dozens of hearts, going by the bot's.
const FAST = 9 * 60; // seconds
const LONG = 100; // in one combo
const HURT = 60; // hearts

/** The rarest first: you get the first one that fits. @type {[string, (did: Deeds) => boolean][]} */
const RARE = [
  ['the Untouched', did => did.lost === 0],
  ['Quicksilver', did => did.seconds < FAST],
  ['the Avalanche', did => did.best >= LONG],
  ['the Unkillable', did => did.lost >= HURT],
];
const PLAIN = 'the Bold'; // no skills at all

/** The big one at the end of a branch says most about you, then the one you took furthest. */
const worth = (id, level) => (UP[id].cap ? 2 : 0) + level / UP[id].max;

/** @param {Deeds} did */
export function titleFor(did) {
  const rare = RARE.find(([, fits]) => fits(did));
  if (rare) return rare[0];
  const [best] = Object.entries(did.skills).sort(([a, n], [b, m]) => worth(b, m) - worth(a, n));
  return best ? EARNED[best[0]] : PLAIN;
}
