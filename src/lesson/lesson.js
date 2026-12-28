// The first lesson, as it goes on: pictures in the floor that show how to lean, tap and flick, without words. Nothing blocks the way.
import * as THREE from 'three';
import * as level from '../world/level.js';
import { CELLS, Carving, ON_SCREEN } from './carving.js';
import { layOut } from './layout.js';

/** `hasFired`: the ability was used. `calm`: less motion. @typedef {{time: number, marble: {x: number, z: number}, isTilting: boolean, hasFired: boolean, calm: boolean}} Moment */

const DIM = 0.45; // of the light, once you know how to tap

export class Lesson {
  #shown;
  #group = null;
  #hasFired = false;
  /** @type {Record<'lean' | 'sides' | 'tap' | 'rings' | 'flick', Carving> | null} */
  #pictures = null;

  /** `beckon(on)`: the ability button asks to be pressed. @param {{scene: THREE.Scene, assets: any, groundY: (x: number, z: number) => number, beckon: (on: boolean) => void}} shown */
  constructor(shown) {
    this.#shown = shown;
  }

  get pictures() {
    return this.#pictures;
  }

  get isOn() {
    return !!this.#pictures;
  }

  /** Carve the pictures. Says where the marble starts and where the dummies stand, or nothing if the pictures haven't loaded. @param {boolean} isTilting */
  begin(isTilting) {
    const map = this.#shown.assets.texture('sprite.lesson');
    if (!map) return null;
    const { way, start, lean, tap, flick, dummies } = layOut(level.rooms(), level.halls());
    this.#group = new THREE.Group();
    this.#hasFired = false;
    this.#shown.scene.add(this.#group);
    /** @param {number} cell @param {import('./layout.js').Spot} at @param {[number, number]} size @param {number} [turn] */
    const carve = (cell, at, size, turn) => {
      const carving = new Carving({ map, cell, at, size, y: this.#shown.groundY(...at), turn });
      this.#group.add(carving);
      return carving;
    };
    this.#pictures = {
      sides: carve(CELLS.arrows, lean, [13, 9]),
      lean: carve(isTilting ? CELLS.phone : CELLS.hand, lean, [5, 6.4]),
      rings: carve(CELLS.rings, tap, [5, 6.4]),
      tap: carve(CELLS.hand, tap, [4.2, 5.4]),
      flick: carve(CELLS.flick, flick, [6, 8], Math.atan2(-way.x, -way.z)),
    };
    return { start, dummies: dummies.filter(([x, z]) => level.isFloor(x, z)) };
  }

  /** Whether you have been in another room: then you've had it. */
  hasLeft() {
    return level.rooms().some(room => room.id && level.isAwake(room.id));
  }

  /** @param {Moment} moment */
  draw(moment) {
    if (!this.#pictures) return;
    if (moment.hasFired) this.#hasFired = true;
    this.#drawLean(moment);
    this.#drawTap(moment);
    this.#drawFlick(moment);
  }

  /** The phone rocks, or the hand slides, from side to side. */
  #drawLean({ time, marble, isTilting, calm }) {
    const { lean, sides } = this.#pictures;
    const sway = calm ? 0 : Math.sin(time * 2.4);
    const light = 0.35 + 0.65 * lean.nearness(marble, 7);
    if (isTilting) lean.rotation.y = ON_SCREEN + sway * 0.3;
    else lean.shift(sway * 0.8, -sway * 0.8);
    lean.shine(light);
    sides.shine(light * (0.5 + 0.5 * Math.abs(sway)));
  }

  /** The finger presses, the ripple spreads. */
  #drawTap({ time, marble, calm }) {
    const { tap, rings } = this.#pictures;
    const beat = calm ? 0.6 : (time * 1.1) % 1;
    const near = tap.nearness(marble, 6);
    const light = (0.35 + 0.65 * near) * (this.#hasFired ? DIM : 1);
    tap.scale.setScalar(1 - 0.1 * Math.max(0, 1 - beat * 4));
    tap.shine(light);
    rings.scale.setScalar(0.55 + 0.55 * beat);
    rings.shine(light * (1 - beat), 1 - beat);
    this.#shown.beckon(!this.#hasFired && near > 0.2);
  }

  /** The hand slides towards the dummies, and fades at both ends. */
  #drawFlick({ time, marble, calm }) {
    const { flick } = this.#pictures;
    const go = calm ? 0.5 : (time * 0.9) % 1;
    const along = (go - 0.5) * 2.4;
    const seen = Math.sin(Math.PI * go);
    flick.shift(-Math.sin(flick.rotation.y) * along, -Math.cos(flick.rotation.y) * along);
    flick.shine((0.45 + 0.55 * flick.nearness(marble, 6)) * seen, seen);
  }

  end() {
    if (!this.#pictures) return;
    this.#shown.scene.remove(this.#group);
    for (const carving of Object.values(this.#pictures)) carving.dispose();
    this.#pictures = null;
    this.#shown.beckon(false);
  }
}
