// The screen fades to white when you take the Heart, and back once the next page is there. index.html says how fast.
import { CALM } from '../flags.js';

const white = () => document.getElementById('white');

export const FADES = 2300; // milliseconds until it is all white, a little more than in index.html

/** Not if you asked for less movement: without the fade it would be a flash. */
export const fadeToWhite = () => void (CALM || white().classList.add('on'));
export const fadeBack = () => white().classList.remove('on');
