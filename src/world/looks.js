// Which colours and which stone a level gets.

export const STONES = ['floor.cracked', 'floor.flagstone', 'floor.mossy']; // a new stone after each boss, then round again
/** Background, tile, tile, side, ramp, ramp. */
export const PALETTES = [
  ['#ffc531', '#d9f5f0', '#a6e0d8', '#1c8f8a', '#5b7bff', '#7d97ff'],
  ['#ff9e80', '#fff1dc', '#ffd9a8', '#c2553f', '#5b7bff', '#7d97ff'],
  ['#8fb8ff', '#eaf0ff', '#bccfff', '#3f5fc0', '#ffab2e', '#ffc661'],
  ['#c9a6ff', '#f5ecff', '#dcc6ff', '#6b46b8', '#ffab2e', '#ffc661'],
].map(p => Object.freeze(p));

/** The mines' floors, and the colours that go with each: wood and earth above, black rock over the lava below. In the same order as PALETTES, but the two tiles are almost alike: a checker shows through floors that aren't square slabs. */
export const MINES = Object.freeze(
  [
    { tex: 'floor.planks', pal: ['#2b1d18', '#e8bd8a', '#e1b581', '#6b4a32', '#ffab2e', '#ffc661'] },
    { tex: 'floor.earth', pal: ['#2b1d18', '#d9b48c', '#d5af87', '#5f4636', '#ffab2e', '#ffc661'] },
    { tex: 'floor.basalt', pal: ['#3a1410', '#a79fb5', '#a39bb1', '#3d3148', '#ffab2e', '#ffc661'] },
  ].map(({ tex, pal }) => Object.freeze({ tex, pal: Object.freeze(pal) })),
);

/** Whether a floor of this stone is a mine, with timber on its walls. @param {string} stone */
export const isMine = stone => MINES.some(look => look.tex === stone);

/** The dark dungeon wears the same stones as the upper one, in cold colours and with few fires. In the same order as PALETTES. */
export const COLD = Object.freeze(['#10182b', '#b4c3e6', '#a3b3da', '#3a4668', '#ffab2e', '#ffc661']);

/** How a level is lit. Without its fires, 1 for the upper dungeon: `air` lights everything solid, `below` the view into the void, `timber` the wood on the walls, `columns` the painted columns, `figures` enemies away from any light. Its fires: one of every `torchOf` places for a torch has one, and at most `braziers` a room. `view`: the picture far below, if it isn't the one that goes with the stone.
 * @typedef {{air: number, below: number, timber: number, columns: number, figures: number, torchOf: number, braziers: number, view?: string}} Mood */

/** @type {Readonly<Mood>} */
const BRIGHT = Object.freeze({ air: 1, below: 1, timber: 1, columns: 1, figures: 1, torchOf: 1, braziers: 3 });
/** No braziers: with bridges and open drops beside the rooms they would hang in the air. @type {Readonly<Mood>} */
const MINE = Object.freeze({ air: 0.5, below: 0.5, timber: 0.62, columns: 1, figures: 1, torchOf: 1, braziers: 0 });
/** Never the glowing forge below: it would warm the whole level. @type {Readonly<Mood>} */
const DARK = Object.freeze({
  air: 0.45,
  below: 0.4,
  timber: 1,
  columns: 0.6,
  figures: 0.4,
  torchOf: 2,
  braziers: 1,
  view: 'back.crystal',
});

/** @param {string} stone @param {boolean} [isDark] the dark dungeon */
export const moodOf = (stone, isDark = false) => (isMine(stone) ? MINE : isDark ? DARK : BRIGHT);
