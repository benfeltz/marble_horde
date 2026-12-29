// Winning gold. It buys looks, never strength.
import { countGold, run, isDuel, isTest } from '../run/run.js';
import { earnGold } from '../save.js';
import { showRunGold } from '../screen/board.js';
import { showPurse } from './report.js';

/** Yours the moment you touch it, whatever happens to the run after. None in the test room. @param {number} n */
export function gainGold(n) {
  if (isTest(run.mode) || isDuel(run.mode) || !n) return;
  earnGold(n);
  countGold(n);
  showRunGold(run.gold);
  showPurse();
}
