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

/** A day's book in the save, or a new one if the save has another day's or a damaged one. @param {{daily?: any}} save @returns {Readonly<Book>} */
export function bookOf({ daily }, n = dayNow()) {
  const isGood = daily?.day === n && daily.best && typeof daily.best === 'object';
  return isGood ? daily : { day: n, best: {}, paid: 0, coins: 0 };
}

/** Puts a book in the save. @typedef {(book: Book) => void} Keep */

/** You picked up a coin. True if it still pays. @param {{daily?: any}} save @param {Keep} keep */
export function countCoin(save, keep) {
  const book = bookOf(save, day);
  keep({ ...book, coins: book.coins + 1 });
  return book.coins < DAYCOINS;
}

/**
 * Writes down a finished run. Gives the gold it pays, and what to say about it.
 * @param {{daily?: any}} save @param {{cls: string, time: number, place: number}} run @param {Keep} keep
 */
export function writeDown(save, { cls, time, place }, keep) {
  const book = bookOf(save, day);
  const was = book.best[cls];
  const t = Math.round(time * 100) / 100;
  const worth = medalOf(place).gold;
  const pay = Math.max(0, worth - book.paid);
  const best = was <= t ? book.best : { ...book.best, [cls]: t };
  const after = { ...book, best, paid: Math.max(book.paid, worth) };
  keep(after);
  return {
    pay,
    best: compare(t, was),
    gold: goldSoFar(after),
    hoursLeft: Math.ceil((DAY - (Date.now() % DAY)) / 36e5),
  };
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
