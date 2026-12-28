// The daily downhill. The date picks the track, so everyone in the world gets the same one and no server is needed.
// You race your own best time, kept per class. A day pays out once: a better medal only pays what it adds, and coins stop at DAYCOINS.
import { MEDALS, clock, medalOf } from './medals.js';

const DAY = 864e5; // milliseconds
const DAYCOINS = 60;

/** `best`: seconds, by class. `paid`: gold for medals. `coins`: how many you picked up. @typedef {{day: number, best: Record<string, number>, paid: number, coins: number}} Book */

/** The day of the track you are on, unset until you open one; it stays the same if midnight passes while you race. */
let day;

export const dayNow = () => Math.floor(Date.now() / DAY);

/** Opens today's track. `floor` gives each day another stone, colour and length. */
export function openDay() {
  day = dayNow();
  return { floor: 3 + 3 * (day % 3), seed: day * 7 + 1 };
}

/** A day's book in the save. Puts a new one there if it is another day's or damaged. @returns {Book} */
export function bookOf(save, n = dayNow()) {
  const d = save.daily;
  if (!d || d.day !== n || !d.best || typeof d.best !== 'object') save.daily = { day: n, best: {}, paid: 0, coins: 0 };
  return save.daily;
}

/** You picked up a coin. True if it still pays. */
export const countCoin = save => bookOf(save, day).coins++ < DAYCOINS;

/**
 * Writes down a finished run. Gives the gold it pays, and what to say about it.
 * @param {any} save @param {{cls: string, time: number, place: number}} run
 */
export function writeDown(save, { cls, time, place }) {
  const book = bookOf(save, day);
  const was = book.best[cls];
  const t = Math.round(time * 100) / 100;
  const worth = medalOf(place).gold;
  const pay = Math.max(0, worth - book.paid);
  book.paid = Math.max(book.paid, worth);
  if (!(was <= t)) book.best[cls] = t;
  return { pay, best: compare(t, was), gold: goldSoFar(book), hoursLeft: Math.ceil((DAY - (Date.now() % DAY)) / 36e5) };
}

function compare(t, was) {
  if (!was) return 'Your first time today.';
  return t < was ? `New best! ${(was - t).toFixed(1)}s faster.` : `Your best is ${clock(was)}.`;
}

function goldSoFar(book) {
  const got = book.paid + Math.min(book.coins, DAYCOINS);
  const most = MEDALS[0].gold + DAYCOINS;
  return got < most ? `Gold today: ${got} of ${most}.` : "You have all of today's gold.";
}
