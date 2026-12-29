// Which colours and which stone a level gets.

export const STONES = ['floor.cracked', 'floor.flagstone', 'floor.mossy']; // a new stone after each boss, then round again
/** Background, tile, tile, side, ramp, ramp. */
export const PALETTES = [
  ['#ffc531', '#d9f5f0', '#a6e0d8', '#1c8f8a', '#5b7bff', '#7d97ff'],
  ['#ff9e80', '#fff1dc', '#ffd9a8', '#c2553f', '#5b7bff', '#7d97ff'],
  ['#8fb8ff', '#eaf0ff', '#bccfff', '#3f5fc0', '#ffab2e', '#ffc661'],
  ['#c9a6ff', '#f5ecff', '#dcc6ff', '#6b46b8', '#ffab2e', '#ffc661'],
].map(p => Object.freeze(p));
