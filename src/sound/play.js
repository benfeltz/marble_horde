// Playing sounds and music from anywhere in the game. How they are mixed is in mixer.js.
import { Mixer } from './mixer.js';
import { takeOf } from './takes.js';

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

/** By part of the run. @type {Readonly<Record<import('../run/biomes.js').Part['kind'], string>>} */
const PARTS = Object.freeze({
  dungeon: 'music.dungeon',
  mine: 'music.mines',
  sewers: 'music.sewers',
  depths: 'music.depths',
});
/** By the picture under the floor, where there are no parts: a player's run, or a test room. */
const PLACES = {
  'back.crystal': 'music.crystal',
  'back.forge': 'music.forge',
  'back.ruins': 'music.ruins',
  'back.mine': 'music.mines',
  'back.sewers': 'music.sewers',
};

/** Which music fits, or null for silence. `isDuel`: against your rival. `isFight`: a boss, a race against the clock or the arena. `part`: of the run, if it has any. `view`: the picture under the floor. @param {{isOver: boolean, isPlaying: boolean, isDuel?: boolean, isFight: boolean, part?: keyof typeof PARTS, view: string}} now @returns {string | null} */
export function musicFor({ isOver, isPlaying, isDuel, isFight, part, view }) {
  if (isOver) return null;
  if (!isPlaying) return 'music.menu';
  if (isDuel) return 'music.duel';
  if (isFight) return 'music.boss';
  return PARTS[part] ?? PLACES[view] ?? null;
}

/** Say what should be playing, as often as you like: only a change does anything. `isQuiet`: a menu is open over the game. `floor`: a new one may bring another track for the same place. @param {string | null} music @param {boolean} isQuiet @param {number} [floor] */
export function playMusic(music, isQuiet, floor = 0) {
  mixer.track(takeOf(music, floor));
  mixer.duck(isQuiet);
}

export const forTests = {
  get sound() {
    return mixer;
  },
};
