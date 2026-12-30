// What the cards say at the end of a downhill run.
import { clock, medalOf } from './medals.js';

/**
 * `goals`: how many to smash for each medal, null when the clock decided. `place`: the medal, -1 for none. `times`: the slowest time for each medal. `pits`, `combos`: seconds they added and took off.
 * @typedef {{goals?: readonly number[] | null, time: number, place: number, times: readonly number[], smashed: number, count: number, pits: number, combos: number}} Run
 */

/** @param {Run} run */
function nextGoal({ place, times, goals }) {
  if (place === 0) return 'Best medal there is!';
  const better = place < 0 ? times.length - 1 : place - 1;
  return `${medalOf(better).name} was ${goals ? goals[better] : clock(times[better])}.`;
}

/** What made up the time, and what to beat. @param {Run} run */
function story(run) {
  if (run.goals) return nextGoal(run);
  const parts = [`${run.smashed} of ${run.count} smashed`];
  if (run.combos) parts.push(`Combos: -${run.combos}s`);
  if (run.pits) parts.push(`Pits: +${run.pits}s`);
  return `${parts.join('. ')}. ${nextGoal(run)}`;
}

/** @param {Run} run */
export const titleOf = ({ place, time, smashed, count, goals }) =>
  `${medalOf(place).name} run! ${goals ? `${smashed} of ${count}` : clock(time)}`;

/** Gold: a relic, silver: a level, bronze: a heart. If there is none left, the next best. @param {number} place the medal, -1 for none @param {{relics: number, skills: number}} left */
export function prizeFor(place, left) {
  if (place < 0) return null;
  if (place === 0 && left.relics) return 'relic';
  return place < 2 && left.skills ? 'level' : 'heart';
}

/** Between two floors: your prize, and on you go. @param {Run} run @param {string} prize what you get, from `prizeFor`, or null */
export function prizeCard(run, prize) {
  const { gold } = medalOf(run.place);
  return { name: prize ? `Claim a ${prize}` : 'Onwards', say: `+${gold} gold. ${story(run)}` };
}

/** The daily: once more, or back to the menu. @param {Run} run @param {{pay: number, best: string, gold: string, hoursLeft: number}} day */
export function dailyCards(run, { pay, best, gold, hoursLeft }) {
  const paid = pay ? ` +${pay} gold.` : '';
  return {
    again: { name: 'Go again', say: `${best} ${story(run)}${paid}` },
    menu: { name: 'Menu', say: `A new track in ${hoursLeft} hour${hoursLeft === 1 ? '' : 's'}. ${gold}` },
  };
}
