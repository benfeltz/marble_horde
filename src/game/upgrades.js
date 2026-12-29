// The cards that make you stronger: a skill for each level, and relics from boss chests, gold medals and the arena.
import * as ability from '../classes/ability.js';
import * as cards from '../menus/cards.js';
import { relicIcon, skillIcon } from '../menus/icons.js';
import * as pause from '../menus/pause.js';
import { grow, marble, radiusNow } from '../marble/marble.js';
import { RELIC, addRelic, pickThree, relic } from '../pickups/relics.js';
import { addHeart, keepSafe, run, setMostHearts } from '../run/run.js';
import { save } from '../save.js';
import * as skills from '../skills/levels.js';
import { skill } from '../skills/levels.js';
import * as minis from '../skills/minis.js';
import { UP } from '../skills/table.js';
import { sfx, thump } from '../sound/play.js';
import { offer } from './offer.js';
import { refreshBoard } from './report.js';
import { ball } from './stage.js';

const HEARTS = 5;
const SAFE_AFTER = 2; // seconds, to find your marble again

/** What happens once you have chosen. @type {() => void} */
let afterSkill = () => {};
/** @type {() => void} */
let afterRelic = () => {};

/** Makes the marble what your skills and relics say. */
export function applyUpgrades() {
  grow(skill.heavy);
  ball.resize(radiusNow());
  minis.matchSkill(marble);
  setMostHearts(HEARTS + skill.tough - (relic.glass ? 2 : 0));
  ability.matchSkill();
  pause.listFound();
  refreshBoard();
}

export const skillsLeft = () => skills.offers(save);

/** @param {string} k */
const skillCard = k => ({
  id: 'up-' + k,
  icon: skillIcon(k),
  name: UP[k].name + (skill[k] ? ' ' + (skill[k] + 1) : ''),
  say: UP[k].say[Math.min(skill[k], UP[k].say.length - 1)],
  go: () => takeSkill(k),
});

/** `then` follows your choice, or comes at once if you have them all. @param {() => void} [then] */
export function offerSkills(then = () => {}) {
  if (!skillsLeft().length) return then();
  afterSkill = then;
  const title = run.mode === 'dungeon' ? `Level ${run.level}! Pick one.` : `Wave ${run.wave} cleared. Pick one.`;
  offer(title, skills.pickThree(save).map(skillCard));
}

/** A level of a skill, and what it gives at once. @param {string} k */
export function learn(k) {
  skills.raise(k);
  if (k === 'tough') addHeart();
  if (k === 'twin') ability.addCharge();
}

/** @param {string} k */
export function takeSkill(k) {
  learn(k);
  cards.closeCards();
  keepSafe(SAFE_AFTER);
  applyUpgrades();
  sfx('pickup', 0.5) || thump(420, 0.25, 0.25);
  const then = afterSkill;
  afterSkill = () => {};
  then();
}

/** @param {string} title @param {() => void} then */
export function offerRelics(title, then) {
  afterRelic = then;
  const left = pickThree();
  if (!left.length) return then();
  const card = k => ({
    id: 're-' + k,
    icon: relicIcon(k),
    name: RELIC[k].name,
    say: RELIC[k].say,
    go: () => takeRelic(k),
  });
  offer(title, left.map(card));
}

/** @param {string} k */
export function takeRelic(k) {
  addRelic(k);
  cards.closeCards();
  keepSafe(SAFE_AFTER);
  applyUpgrades();
  sfx('level', 0.5) || thump(520, 0.3, 0.4);
  afterRelic();
}
