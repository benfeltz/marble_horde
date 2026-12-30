// Where a run ends: the way down from this floor leads to the duel for the Heart of the Mountain.

export const LAST_FLOOR = 12;

/** A run that started deeper down, to try something, ends after its first floor. @param {number} floor */
export const isLastFloor = floor => floor >= LAST_FLOOR;
