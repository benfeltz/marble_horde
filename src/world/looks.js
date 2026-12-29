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
