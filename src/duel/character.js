// Makes up a rival: a name, one of the four classes, three skills and something to wear.
import { CLS } from '../classes/table.js';

const NAMES = ['Grimble', 'Morga', 'Old Knuckle', 'Vesk', 'Brannoch', 'Sister Ash', 'Tull', 'Ozric', 'Hobb', 'Marrow'];
const TITLES = ['the Molten', 'the Unbroken', 'Chainbiter', 'the Heavy', 'of the Deep', 'Rimcracker', 'the Patient', 'Lavaborn']; // prettier-ignore
/** The skills it knows how to use, by their id in the skills table. What each does for it is in rival.js and powers.js. */
export const USES = ['heavy', 'tough', 'power', 'twin', 'fire', 'after'];
const SKILLS = 3;
/** The ones that do something for you in a duel: there are no gems to pull and no crowd to plough through. */
export const YOURS = ['heavy', 'tough', 'split', 'wide', 'shell', 'pinball', 'fire', 'after', 'loop', 'power', 'twin'];

/** @template T @param {readonly T[]} list @returns {T} */
const pick = list => list[(Math.random() * list.length) | 0];

/** @param {{hats: readonly string[], backs: readonly string[]}} wardrobe ids to choose from @returns {import('../../types/duel').Character} */
export function newCharacter({ hats, backs }) {
  const cls = pick(Object.keys(CLS));
  const left = USES.filter(k => k !== 'twin' || cls !== 'bruiser'); // two knockbacks from one spot are no use
  const skills = [];
  while (skills.length < SKILLS) skills.push(...left.splice((Math.random() * left.length) | 0, 1));
  return Object.freeze({
    name: `${pick(NAMES)} ${pick(TITLES)}`,
    cls,
    skills: Object.freeze(skills),
    hat: hats.length ? pick(hats) : null,
    back: backs.length ? pick(backs) : null,
  });
}
