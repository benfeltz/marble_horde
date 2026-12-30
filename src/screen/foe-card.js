// The card of whoever you are up against, a boss or a rival: name, hearts and what it can do, at the top right, across from yours.
import { bossName } from '../enemies/boss/traits.js';
import { describe } from '../duel/character.js';
import { clamp } from '../util.js';

/** `hearts`: a part of one counts. `isRival`: yours looks the same as theirs. `isOpen`: a hit would hurt it now. @typedef {{name: string, hearts: number, most: number, can?: string, isRival?: boolean, isOpen?: boolean}} Card */

const STEPS = 20; // a heart empties in this many

const $ = id => document.getElementById(id);
let shown = '';

/** @param {number} left of this heart, 0 to 1 */
function heart(left) {
  if (left >= 1) return '<i class=""></i>';
  return left > 0 ? `<i class="part" style="--left:${Math.round(left * 100)}%"></i>` : '<i class="off"></i>';
}

/** @param {Card} card */
function show({ name, hearts, most, can = '', isRival = false, isOpen = false }) {
  $('boss').hidden = false;
  $('boss').classList.toggle('rival', isRival);
  $('boss').classList.toggle('open', isOpen);
  const left = Math.ceil(hearts * STEPS) / STEPS;
  const now = [name, left, most, can].join();
  if (now === shown) return;
  shown = now;
  $('bossN').textContent = name;
  $('bossL').innerHTML = Array.from({ length: most }, (_, i) => heart(left - i)).join('');
  $('bossW').textContent = can;
}

/** Tougher ones have more, but not in step with their health: it has to fit the card. @param {number} health when whole */
const heartsFor = health => clamp(Math.round(health / 12) + 3, 3, 8);

/** Once it has seen you. The two halves of one that split share a card. @param {import('../../types/enemies').Boss} boss @param {{health: number, isOpen: boolean}[]} alive it, or its halves */
export function showBoss(boss, alive) {
  if (!boss.seen) return hideCard();
  const whole = boss.half ? 2 * boss.mhp : boss.mhp;
  const most = heartsFor(whole);
  const left = alive.reduce((sum, { health }) => sum + Math.max(0, health), 0);
  show({ name: bossName(boss.b), hearts: clamp(left / whole, 0, 1) * most, most, isOpen: alive.some(b => b.isOpen) });
}

/** @param {{who: Readonly<import('../../types/duel').Character>, hearts: number, most: number}} rival */
export const showRival = ({ who, hearts, most }) =>
  show({ name: who.name, hearts, most, can: describe(who), isRival: true });

export const hideCard = () => void ($('boss').hidden = true);
