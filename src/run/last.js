// Where a run ends: after the boss of this floor comes the last downhill, and then the duel for the Heart of the Mountain.
import { isBossFloor } from '../world/boss-floors.js';

export const LAST_FLOOR = 12;

/** Whether the boss of this floor is the last one. A run that started deeper down, to try something, ends at the next boss. @param {number} floor */
export const isLastFloor = floor => isBossFloor(floor) && floor >= LAST_FLOOR;
