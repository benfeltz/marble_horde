// Which colours and which stone a level gets.

export const STONES = ['floor.cracked', 'floor.flagstone', 'floor.mossy']; // a new stone after each boss, then round again
/** Background, tile, tile, side, ramp, ramp. */
export const PALETTES = [
  ['#ffc531', '#d9f5f0', '#a6e0d8', '#1c8f8a', '#5b7bff', '#7d97ff'],
  ['#ff9e80', '#fff1dc', '#ffd9a8', '#c2553f', '#5b7bff', '#7d97ff'],
  ['#8fb8ff', '#eaf0ff', '#bccfff', '#3f5fc0', '#ffab2e', '#ffc661'],
  ['#c9a6ff', '#f5ecff', '#dcc6ff', '#6b46b8', '#ffab2e', '#ffc661'],
].map(p => Object.freeze(p));

/** The mines' floors, and the colours that go with each: wood and earth. In the same order as PALETTES, but the two tiles are almost alike: a checker shows through floors that aren't square slabs. */
export const MINES = Object.freeze(
  [
    { tex: 'floor.planks', pal: ['#2b1d18', '#e8bd8a', '#e1b581', '#6b4a32', '#ffab2e', '#ffc661'] },
    { tex: 'floor.earth', pal: ['#2b1d18', '#d9b48c', '#d5af87', '#5f4636', '#ffab2e', '#ffc661'] },
  ].map(({ tex, pal }) => Object.freeze({ tex, pal: Object.freeze(pal) })),
);

/** Whether a floor of this stone is a mine, with timber on its walls. @param {string} stone */
export const isMine = stone => MINES.some(look => look.tex === stone);

/** The sewers' floors and the cold colours that go with each. As in the mines, the two tiles are almost alike. */
export const SEWERS = Object.freeze(
  [
    { tex: 'floor.slabs', pal: ['#10182b', '#aebbdc', '#a8b5d6', '#3a4668', '#ffab2e', '#ffc661'] },
    { tex: 'floor.ironbound', pal: ['#10182b', '#b9c0d2', '#b2b9cc', '#3c4358', '#ffab2e', '#ffc661'] },
    { tex: 'floor.crypt', pal: ['#10182b', '#a9c4cf', '#a2bdc9', '#34505e', '#ffab2e', '#ffc661'] },
  ].map(({ tex, pal }) => Object.freeze({ tex, pal: Object.freeze(pal), dark: true })),
);

/** The depths, over lava: obsidian, and the stone of the final duel, which the upper dungeon has too. Cool colours, because everything that burns there is warm. */
export const DEPTHS = Object.freeze(
  [
    { tex: 'floor.obsidian', pal: ['#2a0d0c', '#8b7d92', '#86788d', '#4c4258', '#7a6e88', '#87799a'] },
    { tex: 'floor.flagstone', pal: ['#2a0d0c', '#8d7cc4', '#8877be', '#4a3d78', '#7d6cb4', '#8a79c0'] },
  ].map(({ tex, pal }) => Object.freeze({ tex, pal: Object.freeze(pal), deep: true })),
);

/** How a level is lit. Without its fires, 1 for the upper dungeon: `air` lights everything solid, `below` the view into the void, `timber` the wood on the walls, `fittings` the iron on a sewer's walls, `columns` the painted columns, `figures` enemies away from any light. Its fires: one of every `torchOf` places for a torch has one, and at most `braziers` a room.
 * @typedef {{air: number, below: number, timber: number, fittings: number, columns: number, figures: number, torchOf: number, braziers: number}} Mood */

/** @type {Readonly<Mood>} */
const BRIGHT = Object.freeze({
  air: 1,
  below: 1,
  timber: 1,
  fittings: 1,
  columns: 1,
  figures: 1,
  torchOf: 1,
  braziers: 3,
});
/** No braziers: with bridges and open drops beside the rooms they would hang in the air. @type {Readonly<Mood>} */
const MINE = Object.freeze({
  air: 0.5,
  below: 0.5,
  timber: 0.62,
  fittings: 1,
  columns: 1,
  figures: 1,
  torchOf: 1,
  braziers: 0,
});
/** Few torches, and enemies you hardly see between them. The view below is painted dark already. @type {Readonly<Mood>} */
const DARK = Object.freeze({
  air: 0.28,
  below: 0.4,
  timber: 1,
  fittings: 0.5,
  columns: 0.45,
  figures: 0.35,
  torchOf: 2,
  braziers: 0,
});

/** No torches: the lava below, and the bowls you light. @type {Readonly<Mood>} */
const DEEP = Object.freeze({
  air: 0.42,
  below: 0.8,
  timber: 1,
  fittings: 1,
  columns: 0.8,
  figures: 0.5,
  torchOf: 3,
  braziers: 0,
});

/** @param {{tex: string, dark?: boolean, deep?: boolean}} look `dark`: the sewers, `deep`: the depths */
export const moodOf = ({ tex, dark, deep }) => (deep ? DEEP : isMine(tex) ? MINE : dark ? DARK : BRIGHT);
