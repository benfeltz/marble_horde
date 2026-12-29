// Shows cards to choose from, and knows whether any are up: the game stands still then. What they say comes from whoever shows them.
// During a run go through `offer` (src/game/offer.js), which also lets go of the finger that steers.
import { STAR, medal } from './icons.js';

/** `icon`: svg. `say`: the line under the name. `go`: what choosing it does. @typedef {{id: string, icon: string, name: string, say: string, go: () => void}} Card */

const $ = id => document.getElementById(id);
const ON_ITS_WAY = 350; // milliseconds in which a tap was meant for the game, not for a card

/** @type {{open: boolean, cards: Card[]}} */
const choice = { open: false, cards: [] };

export const isChoosing = () => choice.open;

/** @param {string} title @param {Card[]} cards */
export function showCards(title, cards) {
  Object.assign(choice, { open: true, cards });
  $('pickT').textContent = title;
  $('cards').innerHTML = cards
    .map(c => `<button id="${c.id}">${c.icon}<b>${c.name}</b><span>${c.say}</span></button>`)
    .join('');
  const shown = performance.now();
  for (const c of cards) {
    $(c.id).onclick = () => {
      if (performance.now() - shown > ON_ITS_WAY) c.go();
    };
  }
  $('pick').hidden = false;
}

export function closeCards() {
  choice.open = false;
  $('pick').hidden = true;
}

/** A card with a star in the colour of what you won. @returns {Card} */
export const starCard = (id, colour, { name, say, go }) => ({ id, icon: medal(colour, STAR), name, say, go });

export const forTests = choice;
