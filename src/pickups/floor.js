// Everything to pick up on a floor at once: cleared for the next floor, or kept while you are in the arena behind a gate.
import { clearChests, keepChests, restoreChests } from './chests.js';
import { clearCoins, keepCoins, resetCoins, restoreCoins } from './coins.js';
import { clearGems, keepGems, restoreGems } from './gems.js';
import { clearPowerups, keepPowerups, resetPowerups, restorePowerups } from './powerups.js';
import { resetRelics } from './relics.js';

/** @typedef {import('../../types/pickups').Kept} Kept */

export function clearPickups() {
  clearGems();
  clearCoins();
  clearPowerups();
  clearChests();
}

/** @returns {Kept} */
export const keepPickups = () => ({
  gems: keepGems(),
  coins: keepCoins(),
  powerups: keepPowerups(),
  chests: keepChests(),
});

/** Onto a floor you have cleared. @param {Kept} kept */
export function restorePickups({ gems, coins, powerups, chests }) {
  restoreGems(gems);
  restoreCoins(coins);
  restorePowerups(powerups);
  restoreChests(chests);
}

/** For a new run: relics, timers and all. */
export function resetPickups() {
  clearPickups();
  resetCoins();
  resetPowerups();
  resetRelics();
}
