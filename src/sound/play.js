// Playing sounds and music from anywhere in the game. How they are mixed is in mixer.js.
import { Mixer } from './mixer.js';

/** @type {Mixer | null} */
let mixer = null;

/** Once, at the start. */
export function connectSound(assets) {
  mixer = new Mixer(assets);
}

/** Browsers only allow sound after a tap or a key, so call this from one. */
export const startSound = () => mixer.start();

/** The files are in: get the effects ready, so the first smash isn't silent. */
export function readySound() {
  mixer.prime();
  mixer.set();
}

/** False when it couldn't, so that you can beep instead: `sfx('hit') || thump(220)`. `wait`: seconds to hold it back. @param {string} name @param {number} [volume] @param {number} [rate] @param {number} [wait] */
export const sfx = (name, volume, rate, wait) => !!mixer?.play('sfx.' + name, volume, rate, wait);

/** A falling beep, instead of a missing sound. @param {number} pitch Hz @param {number} [volume] @param {number} [seconds] */
export const thump = (pitch, volume = 0.3, seconds = 0.16) => mixer?.beep(pitch, volume, seconds);

/** The switches in the settings. @param {boolean} music @param {boolean} fx */
export function setSound(music, fx) {
  Object.assign(mixer, { music, fx });
  mixer.set();
}

const PLACES = {
  'back.crystal': 'music.crystal',
  'back.forge': 'music.forge',
  'back.ruins': 'music.ruins',
  'back.mine': 'music.forge', // until the mines have their own
  'back.sewers': 'music.crystal', // and the sewers
};

/** Which music fits, or null for silence. `isFight`: a boss, a race or the arena. `view`: the picture under the floor. @param {{isOver: boolean, isPlaying: boolean, isFight: boolean, view: string}} now @returns {string | null} */
export function musicFor({ isOver, isPlaying, isFight, view }) {
  if (isOver) return null;
  if (!isPlaying) return 'music.menu';
  return isFight ? 'music.boss' : (PLACES[view] ?? null);
}

/** Say what should be playing, as often as you like: only a change does anything. `isQuiet`: a menu is open over the game. @param {string | null} music @param {boolean} isQuiet */
export function playMusic(music, isQuiet) {
  mixer.track(music);
  mixer.duck(isQuiet);
}

export const forTests = {
  get sound() {
    return mixer;
  },
};
