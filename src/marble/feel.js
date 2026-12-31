// What you see, hear and feel when something happens to the marble.
// Careful: the pitch of a wall is drawn from `Math.random`, like the rest of the run, so one draw more or less here changes how a run plays.
import * as THREE from 'three';
import { HORN, PUFF, STONE } from '../bits.js';
import { rnd } from '../util.js';

const LEAF = new THREE.Color('#7fe03a');
const SILK = new THREE.Color('#e8f4ff');
const GOLD = new THREE.Color('#ffc531');
const MUD = new THREE.Color('#7a4a26');
const WATER = new THREE.Color('#a9dcee');
const SPARK_EVERY = 7; // steps of the marble
const DUST = new THREE.Color('#e8d3b0');

/** @type {[number, number]} */
const WALL_PITCH = [0.94, 1.06];
/** @type {[number, number]} */
const COLUMN_PITCH = [0.8, 0.9];

/** @typedef {{x: number, y: number, z: number}} Point */
/** Which way is off what it hit, length 1. @typedef {{nx: number, nz: number}} Off */
/**
 * `bits`: the flying pieces, null until their picture is in. `sfx` plays a sound and says whether it could, `thump` is the beep instead.
 * `shake(by, most)` shakes the view, `say` puts words on the screen.
 * @typedef {{bits: () => any, sfx: (name: string, volume: number, rate?: number) => any, thump: (pitch: number, volume?: number, seconds?: number) => void,
 *   haptic: (style: string) => void, shake: (by: number, most: number) => void, say: (text: string, seconds: number) => void}} Senses
 */

export class Feel {
  #senses;
  #said = new Set();
  #sparked = 0; // steps since the last sparks

  /** @param {Senses} senses */
  constructor(senses) {
    this.#senses = senses;
  }

  /** The flying pieces, at ordinary strength. */
  get #bits() {
    const bits = this.#senses.bits();
    if (bits) bits.power = 1;
    return bits;
  }
  /** A hint, given once. */
  #hint(text, seconds) {
    if (this.#said.has(text)) return;
    this.#said.add(text);
    this.#senses.say(text, seconds);
  }

  /** @param {Point} at @param {Off} off @param {number} v how hard */
  chip({ x, y, z }, { nx, nz }, v) {
    if (v < 4) return;
    const bits = this.#bits;
    if (!bits) return;
    const k = Math.min(1.8, v / 8);
    if (v > 8) bits.flash(x, y, z, 1.1 * k);
    bits.chunks([STONE], 4 * k, x, y, z, nx, nz, 5 * k, 0.5);
    bits.sparks(6 * k, x, y, z, nx, nz, 8 * k);
    bits.dust(3 * k, x, y - 0.2, z, 2.5, 1, DUST);
  }

  /** @param {Point} at @param {Off} off @param {number} v how hard */
  wall(at, off, v) {
    this.#stone(at, off, v, WALL_PITCH);
  }
  /** @param {Point} at @param {Off} off @param {number} v how hard */
  column(at, off, v) {
    this.#stone(at, off, v, COLUMN_PITCH);
  }
  /** @param {Point} at @param {Off} off @param {number} v @param {[number, number]} pitch from and to */
  #stone(at, off, v, pitch) {
    const { sfx, thump } = this.#senses;
    this.chip(at, off, v);
    if (v > 3) sfx('wall', Math.min(0.6, v * 0.035), rnd(...pitch)) || thump(70, 0.2, 0.1);
  }

  /** A piece of rim cracks, or breaks off and falls. @param {Point} at @param {Off} off @param {boolean} isBroken */
  rimHit({ x, y, z }, { nx, nz }, isBroken) {
    const { sfx, thump, haptic, shake } = this.#senses;
    const bits = this.#bits;
    if (!isBroken) {
      bits?.chunks([STONE], 4, x, y, z, nx, nz, 5, 0.4);
      sfx('crumble', 0.4, 1.35) || thump(60, 0.3, 0.2);
      haptic('MEDIUM');
      shake(0.2, 0.6);
      return;
    }
    bits?.chunks([STONE], 12, x, y, z, -nx, -nz, 8, 0.7);
    bits?.dust(9, x, y, z, 4, 1.3, DUST, 0.8);
    sfx('crumble', 1) || thump(60, 0.5, 0.35);
    haptic('HEAVY');
    shake(0.5, 0.9);
  }

  /** Vines threw it back. @param {Point} at @param {Off} off @param {number} v */
  vines({ x, y, z }, { nx, nz }, v) {
    const { sfx, thump, haptic, shake } = this.#senses;
    const bits = this.#bits;
    bits?.chunks([HORN], 4 + v * 0.4, x, y + 0.4, z, nx, nz, 6, 0.42, LEAF);
    bits?.dust(4, x, y, z, 3, 1, LEAF, 0.8);
    sfx('boing', Math.min(0.7, 0.3 + v * 0.03), 0.9 + Math.min(20, v) * 0.015) || thump(190 + v * 9, 0.4, 0.22);
    haptic('MEDIUM');
    shake(0.12, 0.5);
  }
  /** You flicked away from them just in time. @param {Point} at @param {Off} off */
  vineShot({ x, y, z }, { nx, nz }) {
    const { sfx, thump, haptic } = this.#senses;
    const bits = this.#bits;
    bits?.flash(x, y, z, 2, GOLD);
    bits?.sparks(9, x, y, z, nx, nz, 10, GOLD);
    sfx('vineshot', 0.6) || thump(640, 0.25, 0.25);
    haptic('HEAVY');
  }

  /** @param {Point} at */
  webCatch({ x, y, z }) {
    const { sfx, thump, haptic } = this.#senses;
    this.#bits?.dust(6, x, y, z, 3, 0.9, SILK, 0.9);
    sfx('web', 0.6) || thump(110, 0.35, 0.3);
    haptic('MEDIUM');
    this.#hint('Tap to launch!', 1.2);
  }
  /** @param {Point} at @param {{x: number, z: number, pow: number}} shot which way, and how hard */
  webShot({ x, y, z }, shot) {
    const { sfx, thump, haptic, shake } = this.#senses;
    const bits = this.#bits;
    bits?.dust(7, x, y, z, 4, 1, SILK, 0.9);
    bits?.sparks(8, x, y, z, shot.x, shot.z, 9, SILK);
    sfx('twang', 0.65, 0.75 + shot.pow * 0.3) || thump(180 + shot.pow * 90, 0.4, 0.25);
    haptic('HEAVY');
    shake(0.2, 0.5);
  }

  /** @param {{x: number, y: number, z: number, vx: number, vz: number}} marble @param {number} v how fast */
  mudSplash({ x, y, z, vx, vz }, v) {
    this.#bits?.chunks([PUFF], 1 + v * 0.15, x, y - 0.3, z, -vx / v, -vz / v, 3, 0.4, MUD);
  }
  intoMud() {
    this.#senses.sfx('mud', 0.5) || this.#senses.thump(80, 0.35, 0.2);
    this.#senses.haptic('LIGHT');
  }
  /** @param {Point} marble @param {number} v how fast */
  intoWater({ x, y, z }, v) {
    const { sfx, thump, haptic } = this.#senses;
    this.#bits?.dust(3 + v * 0.4, x, y - 0.2, z, 3, 0.7, WATER, 0.9);
    sfx('splash', Math.min(0.7, 0.2 + v * 0.03)) || thump(320, 0.2, 0.15);
    haptic('LIGHT');
  }
  ontoIce() {
    this.#senses.sfx('ice', 0.35) || this.#senses.thump(900, 0.12, 0.2);
    this.#senses.haptic('LIGHT');
  }
  /** `isDeep`: nothing down there, not even lava, and it costs you a heart. @param {boolean} isDeep */
  intoPit(isDeep) {
    const { sfx, thump } = this.#senses;
    sfx(isDeep ? 'fall' : 'drop', isDeep ? 0.7 : 0.5) || thump(200, 0.3, 0.6);
  }

  /** A hard landing: first the ring of dust, then the thud. Apart, because the Quake blast comes between them. @param {Point} at */
  landingDust({ x, y, z }) {
    this.#bits?.dust(9, x, y, z, 0, 1.3, DUST, 0.8, 6.5);
  }
  landingThud() {
    const { sfx, thump, shake } = this.#senses;
    sfx('wall', 0.45, 0.55) || thump(60, 0.35, 0.14);
    shake(0.2, 0.6);
  }

  /** The rails caught it. @param {Point} at */
  ontoRail({ x, y, z }) {
    const { sfx, thump, haptic } = this.#senses;
    this.#bits?.flash(x, y - 0.4, z, 1.2, GOLD);
    sfx('rail', 0.5) || thump(520, 0.3, 0.2);
    haptic('MEDIUM');
  }
  offRail({ x, y, z }) {
    this.#bits?.dust(5, x, y - 0.3, z, 3, 0.8, DUST, 0.8);
    this.#senses.sfx('offrail', 0.4) || this.#senses.thump(300, 0.2, 0.12);
    this.#senses.haptic('LIGHT');
  }
  /** @param {{x: number, y: number, z: number, vx: number, vz: number}} marble */
  offBrokenRail({ x, y, z, vx, vz }) {
    const v = Math.hypot(vx, vz) || 1;
    this.#bits?.sparks(12, x, y - 0.4, z, vx / v, vz / v, 8, GOLD);
    this.#bits?.dust(8, x, y - 0.3, z, 4, 0.9, DUST, 0.8);
    this.#senses.sfx('snap', 0.5) || this.#senses.thump(260, 0.4, 0.25);
    this.#senses.haptic('HEAVY');
  }
  /** Steel on steel, now and then. @param {{x: number, y: number, z: number, vx: number, vz: number}} marble */
  railSparks({ x, y, z, vx, vz }) {
    this.#sparked = (this.#sparked + 1) % SPARK_EVERY;
    if (this.#sparked) return;
    const v = Math.hypot(vx, vz) || 1;
    this.#bits?.sparks(2, x, y - 0.5, z, -vx / v, -vz / v, 5, GOLD);
  }

  boostReady() {
    this.#senses.sfx('boostready', 0.4) || this.#senses.thump(880, 0.14, 0.14);
    this.#senses.haptic('LIGHT');
  }
  /** Off it goes, `x`, `z` being the way. `isBank`: right after a bounce. @param {Point} at @param {{x: number, z: number}} way @param {boolean} isBank */
  boost({ x, y, z }, way, isBank) {
    const { sfx, thump, haptic, shake } = this.#senses;
    const bits = this.#bits;
    bits?.flash(x, y, z, isBank ? 2.6 : 1.8, GOLD);
    bits?.sparks(isBank ? 16 : 9, x, y, z, -way.x, -way.z, 10, GOLD);
    bits?.dust(7, x, y - 0.3, z, 3, 1, DUST, 0.8);
    sfx('arrow', 0.6, isBank ? 0.9 : 0.7) || thump(isBank ? 620 : 420, 0.35, 0.25);
    haptic('HEAVY');
    shake(0.2, 0.5);
  }
}
