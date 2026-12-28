// The medals of a downhill run: how fast you must be, and what each one gives.

/** `col`: its colour, `prize`: what it gives in a dungeon run, `gold`: what it pays. */
export const MEDALS = Object.freeze(
  [
    { name: 'Gold', col: '#ffc531', prize: 'a relic', gold: 60 },
    { name: 'Silver', col: '#dfe5f2', prize: 'a level', gold: 40 },
    { name: 'Bronze', col: '#d98d4a', prize: 'a heart', gold: 25 },
  ].map(m => Object.freeze(m)),
);
/** For just finishing. */
const NONE = Object.freeze({ name: 'Good', col: '#8d8aa6', prize: '', gold: 10 });

/** By its place in MEDALS; -1 is none. */
export const medalOf = place => MEDALS[place] || NONE;

/** The slowest time for each, in seconds, from the one for gold. */
export const timesFrom = gold => [1, 1.6, 2.3].map(k => Math.round(gold * k * 2) / 2);
/** The place in MEDALS that a time earns, -1 for none. */
export const placeFor = (time, times) => times.findIndex(t => time <= t);

/** Seconds as `1:05.3`. */
export const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
