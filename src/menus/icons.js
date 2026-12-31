// The round medals that stand for skills, relics and classes, and a few signs of their own. Drawing only.
import { CLS } from '../classes/table.js';
import { RELIC } from '../pickups/relics.js';
import { BR, UP } from '../skills/table.js';

/* Signs for cards that aren't a skill or a relic. */
export const STAR = '<path d="M26 14l4 8 9 1-6.500 6 1.500 9-8-4.500-8 4.500 1.500-9-6.500-6 9-1z"/>';
export const HOUSE = '<path d="M12 27l14-13 14 13h-4v12h-7v-8h-6v8h-7V27z"/>';

const HEART =
  '<path d="M26 40C11 30 12 16 19.500 16c3.500 0 5.500 2 6.500 4.500 1-2.500 3-4.500 6.500-4.500C40 16 41 30 26 40z"/>';
const GEM = '<path d="M26 11l10 13-10 17-10-17z"/>';
const RING =
  '<path d="M26 20a10.500 10.500 0 1 0 0 21 10.500 10.500 0 0 0 0-21zm0 4.500a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM20 11h12l-6 8z"/>';
const CROWN = '<path d="M12 18l7 6 7-11 7 11 7-6-3 19H15z"/>';

const CREAM_RIM = ['#fff3d8', '#c9b88a'];

/** A coloured disc with a white sign on it. `sign`: what is inside an svg of 52 by 52. `lip`: the edge under the rim. */
export const medal = (fill, sign, rim = '#ffc531', lip = '#c98200') =>
  `<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="25.500" fill="${lip}"/><circle cx="26" cy="25" r="24.500" fill="${rim}"/><circle cx="26" cy="26" r="20.500" fill="${fill}"/><path d="M8 22a18.500 18.500 0 0 1 36 0c-8-7-28-7-36 0z" fill="#fff" opacity=".2"/><g transform="translate(5.200 5.200) scale(.8)" fill="#fff" stroke-linecap="round" stroke-linejoin="round">${sign}</g></svg>`;

/** `off`: grey, for one you don't have yet. */
export const skillIcon = (k, off = false) =>
  off ? medal('#6b6592', UP[k].g, '#a9a4c4', '#6f6a8f') : medal(BR[UP[k].b][1], UP[k].g);

export const relicIcon = k => medal('#a86f00', RELIC[k].g, ...CREAM_RIM);
export const classIcon = k => medal(CLS[k].col, CLS[k].g, ...CREAM_RIM);

/** What a wave in the arena can win, and something to wear. */
const PRIZES = Object.freeze({
  xp: ['#1f8dff', GEM],
  heart: ['#e8324b', HEART],
  level: ['#2f9e63', STAR],
  relic: ['#a86f00', RING],
  trophy: ['#7a3fe0', CROWN],
});
export const prizeIcon = kind => medal(PRIZES[kind][0], PRIZES[kind][1]);
export const coinIcon = '<i class="coin"></i>';
