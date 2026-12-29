// The champion you are playing in a duel, if you are in one. Its class is the one you chose; its name, skills and looks are its own.

/** @typedef {import('../../types/duel').Character} Character */

/** @type {Character | null} */
let playing = null;

/** @param {Character | null} who null: yourself again */
export const playAs = who => void (playing = who);
export const championNow = () => playing;
