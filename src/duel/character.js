// Makes up who meets in a duel: an evil rival, and the champion you play.
import { CLS } from '../classes/table.js';
import { UP } from '../skills/table.js';

const NAMES = ['Grimble', 'Morga', 'Old Knuckle', 'Vesk', 'Brannoch', 'Sister Ash', 'Tull', 'Ozric', 'Hobb', 'Marrow'];
const TITLES = ['the Molten', 'the Unbroken', 'Chainbiter', 'the Heavy', 'of the Deep', 'Rimcracker', 'the Patient', 'Lavaborn']; // prettier-ignore
/** The skills it knows how to use, by their id in the skills table. What each does for it is in rival.js and powers.js. */
export const USES = ['heavy', 'tough', 'power', 'twin', 'fire', 'after'];
const SKILLS = 3; // unless you ask for more
/** The ones a champion can have: there are no gems to pull and no crowd to plough through. */
export const CHAMPIONS_USE = [
  'heavy',
  'tough',
  'split',
  'wide',
  'shell',
  'pinball',
  'fire',
  'after',
  'loop',
  'power',
  'twin',
];

/** @template T @param {readonly T[]} list @returns {T} */
const pick = list => list[(Math.random() * list.length) | 0];

const CHAMPIONS = ['Bram', 'Isolde', 'Pip', 'Rowan', 'Marigold', 'Tobin', 'Wren', 'Hazel', 'Alder', 'Juniper'];
/** What a marble is called for its best skill. */
export const EARNED = Object.freeze({
  heavy: 'the Unmoved',
  tough: 'the Stout',
  plow: 'the Unstoppable',
  quake: 'Earthshaker',
  split: 'the Many',
  wide: 'the Encircled',
  shell: 'Ironfriend',
  pinball: 'the Restless',
  fire: 'Emberborn',
  embers: 'Sparkmaker',
  after: 'the Swift',
  loop: 'Ringmaker',
  magnet: 'the Hoarder',
  drag: 'of the Undertow',
  recharge: 'the Tireless',
  hole: 'the Devourer',
  power: 'the Masterful',
  twin: 'Twice-Ready',
});

/** What your own marble is called, at first. */
export const championName = () => pick(CHAMPIONS);

/** @param {{hats: readonly string[], backs: readonly string[]}} wardrobe ids to choose from @param {number} [many] how many skills @returns {import('../../types/duel').Character} */
export function newCharacter({ hats, backs }, many = SKILLS) {
  const cls = pick(Object.keys(CLS));
  const left = USES.filter(k => k !== 'twin' || cls !== 'bruiser'); // two knockbacks from one spot are no use
  const skills = [];
  while (skills.length < many && left.length) skills.push(...left.splice((Math.random() * left.length) | 0, 1));
  const called = pick(NAMES);
  return Object.freeze({
    name: `${called} ${pick(TITLES)}`,
    called,
    cls,
    skills: Object.freeze(skills),
    hat: hats.length ? pick(hats) : null,
    back: backs.length ? pick(backs) : null,
  });
}

/** The skill with the most levels; the first of them when several do. @param {Record<string, number>} levels */
export const titleOf = levels => EARNED[Object.keys(levels).sort((a, b) => levels[b] - levels[a])[0]];

/** The champion you play. It wears its class's hat, so you know at a glance what a tap does. @param {string} cls the one you chose @param {Record<string, number>} levels its skills @param {readonly string[]} backs @returns {import('../../types/duel').Character} */
export function newChampion(cls, levels, backs) {
  const called = championName();
  const name = `${called} ${titleOf(levels)}`;
  return Object.freeze({ name, called, cls, skills: Object.freeze(Object.keys(levels)), hat: cls, back: backs.length ? pick(backs) : null }); // prettier-ignore
}

/** On its card. @param {import('../../types/duel').Character} who */
export const describe = ({ cls, skills }) => `${CLS[cls].name}: ${skills.map(id => UP[id].name).join(', ')}`;
