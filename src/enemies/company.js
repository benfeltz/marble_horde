// Which kinds share a room, and how many of each, in a run that has parts. Without parts it is `pickSpecials` in kinds/index.js.
import { newestOf, othersOf } from './homes.js';
import { SPECIALS } from './kinds/index.js';

/** @typedef {import('./homes.js').Home} Home */
/** `isDry`: nobody who only lives in water. @typedef {{home: Home, floor: number, isDry?: boolean}} Place */

/** They can take your speed away. That is fine now and then, so a room has one of these kinds at most. */
const SPEED_TAKERS = Object.freeze(['toad', 'goblin', 'plugfish', 'hookhand']);
const COUNT = { goblin: 2, spider: 2, knight: 2, leech: 2, turret: 2 };

const oneOf = list => list[(Math.random() * list.length) | 0];
/** @param {string} kind */
export const takesSpeed = kind => SPEED_TAKERS.includes(kind);

/** From the second floor of a part there can be two. @param {string} kind @param {Home} home */
const countOf = (kind, { nth }) => COUNT[kind] ?? (takesSpeed(kind) && nth > 1 && Math.random() < 0.5 ? 2 : 1);

/** Those that are new on this floor come first. @param {Place} place @returns {{kind: string, count: number}[]} */
export function companyOf({ home, floor, isDry = false }) {
  const canLive = kind => !(isDry && SPECIALS[kind]?.isWet);
  const all = othersOf(home).filter(canLive);
  const fresh = newestOf(home).filter(canLive);
  const taker = oneOf(fresh.filter(takesSpeed)) ?? oneOf(all.filter(takesSpeed));
  const pack = fresh.filter(kind => !takesSpeed(kind));
  const rest = all.filter(kind => !takesSpeed(kind) && !pack.includes(kind));
  const most = floor < 7 ? 2 : 3;
  while (pack.length < most && rest.length) pack.push(...rest.splice((Math.random() * rest.length) | 0, 1));
  if (taker) pack.push(taker);
  return pack.map(kind => ({ kind, count: countOf(kind, home) }));
}
