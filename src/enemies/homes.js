// Which monsters live in which part of a run. Each floor of a part brings a new one, and those from its earlier floors stay.
// A run without parts, and the arena mode, have no homes: there the floor number alone decides, as in kinds/index.js.

/** Where you are: a part of the run, and which floor of it, from 1. @typedef {{kind: import('../run/biomes.js').Part['kind'], nth: number}} Home */
/** What the crowd is: looks only. @typedef {'imp' | 'bones' | 'slime' | 'miner'} Body */
/** For each floor of a part. `crowd`: more of the crowd, `others`: more of the kinds in kinds/. @typedef {{crowd: Body[], others: string[]}} Arrivals */

/** @type {Readonly<Record<Home['kind'], readonly Arrivals[]>>} */
const HOMES = Object.freeze({
  dungeon: [
    { crowd: ['bones'], others: [] },
    { crowd: [], others: ['gong'] },
    { crowd: [], others: ['turret', 'hookhand'] },
  ],
  mine: [
    { crowd: ['miner'], others: ['mole', 'wheelback'] },
    { crowd: [], others: ['spider', 'goblin'] },
    { crowd: [], others: ['minotaur'] },
  ],
  sewers: [
    { crowd: ['slime'], others: ['toad', 'leech'] },
    { crowd: [], others: ['snake', 'plugfish'] },
  ],
  depths: [
    { crowd: ['imp'], others: ['knight'] },
    { crowd: [], others: ['caller'] },
    { crowd: [], others: ['minotaur'] },
  ],
});

/** @param {Home} home */
const arrivedBy = ({ kind, nth }) => HOMES[kind].slice(0, nth);

/** Every body in the crowd there. @param {Home} home */
export const bodiesOf = home => arrivedBy(home).flatMap(({ crowd }) => crowd);

/** Every other kind there, the newest last. @param {Home} home */
export const othersOf = home => arrivedBy(home).flatMap(({ others }) => others);

/** The one that is new on that very floor. @param {Home} home */
export const newestOf = ({ kind, nth }) => HOMES[kind][nth - 1]?.others ?? [];
