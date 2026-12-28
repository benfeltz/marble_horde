// Playing sounds and music from anywhere in the game. How they are mixed is in mixer.js.
import { Sound } from './mixer.js';

/** @type {Sound | null} */
let sound = null;

/** Once, at the start. */
export function connectSound(assets) {
  sound = new Sound(assets);
}

/** Browsers only allow sound after a tap or a key, so call this from one. */
export const startSound = () => sound.start();

/** The files are in: get the effects ready, so the first smash isn't silent. */
export function readySound() {
  sound.prime();
  sound.set();
}

/** False when it couldn't, so that you can beep instead: `sfx('hit') || thump(220)`. `wait`: seconds to hold it back. @param {string} name @param {number} [volume] @param {number} [rate] @param {number} [wait] */
export const sfx = (name, volume, rate, wait) => !!sound?.play('sfx.' + name, volume, rate, wait);

/** A falling beep, instead of a missing sound. @param {number} pitch Hz @param {number} [volume] @param {number} [seconds] */
export function thump(pitch, volume = 0.3, seconds = 0.16) {
  if (!sound?.on || !sound.fx) return;
  const { ac } = sound;
  const now = ac.currentTime;
  const tone = ac.createOscillator();
  const loud = ac.createGain();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(pitch, now);
  tone.frequency.exponentialRampToValueAtTime(pitch * 0.35, now + seconds);
  loud.gain.setValueAtTime(volume, now);
  loud.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  tone.connect(loud).connect(sound.fxOut);
  tone.start(now);
  tone.stop(now + seconds);
}

/** The switches in the settings. @param {boolean} music @param {boolean} fx */
export function setSound(music, fx) {
  Object.assign(sound, { music, fx });
  sound.set();
}

const PLACES = { 'back.crystal': 'music.crystal', 'back.forge': 'music.forge', 'back.ruins': 'music.ruins' };

/** Which music fits, or null for silence. `isFight`: a boss, a race or the arena. `view`: the picture under the floor. @param {{isOver: boolean, isPlaying: boolean, isFight: boolean, view: string}} now @returns {string | null} */
export function musicFor({ isOver, isPlaying, isFight, view }) {
  if (isOver) return null;
  if (!isPlaying) return 'music.menu';
  return isFight ? 'music.boss' : PLACES[view];
}

/** Say what should be playing, as often as you like: only a change does anything. `isQuiet`: a menu is open over the game. @param {string | null} music @param {boolean} isQuiet */
export function playMusic(music, isQuiet) {
  sound.track(music);
  sound.duck(isQuiet);
}

export const forTests = {
  get sound() {
    return sound;
  },
};
