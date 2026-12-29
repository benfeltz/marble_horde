// Puts up cards to choose from. The game waits, and the finger that was steering is let go.
import * as finger from '../input/finger.js';
import * as cards from '../menus/cards.js';

/** @param {string} title @param {import('../menus/cards.js').Card[]} list */
export function offer(title, list) {
  finger.drop();
  cards.showCards(title, list);
}
