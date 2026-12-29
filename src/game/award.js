// Something to wear, won by playing.
import { save, winItems } from '../save.js';
import { earnedBy } from '../wardrobe/owning.js';
import { ITEMS } from '../wardrobe/packs.js';

/** Everything that is earned with this feat. Gives back the names of what is new. @param {string} feat @returns {string[]} */
export function award(feat) {
  const won = earnedBy(save, feat);
  if (won.length) winItems(won);
  return won.map(id => ITEMS[id].name);
}
