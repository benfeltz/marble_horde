// What the marble wears, carried along: the hat rides on top without rolling, turns the way you go, leans into speed and lifts off in a fall; capes and banners hang from the middle. What there is to wear is in gear.js and the packs.
import * as THREE from 'three';
import { Gear, Rack } from '../wardrobe/gear.js';
import { clamp } from '../util.js';
import { ground, inPit, isFloor } from '../world/level.js';

/** `hat`: its id. `gear`: what else, as gear.js wants it. `cls`: your class, and its `colour`. @typedef {{hat: any, gear: any, cls: string, colour: string}} Look */
/** @typedef {{x: number, y: number, z: number, vx: number, vy: number, vz: number, air: boolean}} Marble */

const floorAt = (x, z) => (isFloor(x, z) && !inPit(x, z) ? ground(x, z).h : -1e3);

export class Outfit {
  /** The hat's place, and one at the marble's middle; neither ever rolls. */
  #head = new THREE.Group();
  #rack;
  #middle = new THREE.Group();
  #gear;
  #yaw = Math.PI / 4;
  #lean = 0;
  #lift = 0;
  #last = 0; // when it was last drawn
  #wind = 0; // how fast it looks, 0 to 1

  /** @param {THREE.Scene} scene @param {import('./ball.js').Ball} ball @param {any} closet */
  constructor(scene, ball, closet) {
    this.#rack = new Rack(this.#head, closet);
    scene.add(this.#head);
    this.#gear = new Gear(this.#middle, scene, ball.mesh, closet);
    scene.add(this.#middle);
  }

  get gear() {
    return this.#gear;
  }
  get rack() {
    return this.#rack;
  }
  get groups() {
    return { head: this.#head, middle: this.#middle };
  }

  /** The marble was put somewhere else: tails start afresh. */
  moved() {
    this.#gear.moved();
  }

  /** `size`: 1 without upgrades. `glow`: the marble's. @param {Marble} marble @param {Look} look @param {{time: number, size: number, glow: number}} now */
  draw(marble, { hat, gear, cls, colour }, { time, size, glow }) {
    this.#rack.set(hat, cls, colour);
    const v = Math.hypot(marble.vx, marble.vz);
    this.#sway(marble, v);
    this.#placeHat(marble, size);
    this.#gear.set(gear, cls, colour);
    if (this.#gear.parts.length) {
      const dt = clamp(time - this.#last, 0, 0.05);
      this.#wind += (Math.min(1, v / 13) - this.#wind) * Math.min(1, dt * 6);
      this.#middle.scale.setScalar(size);
      this.#middle.position.set(marble.x, marble.y, marble.z);
      this.#middle.rotation.set(this.#lean * 0.7, this.#yaw, 0, 'YXZ');
      this.#gear.tick({ t: time, dt, v: this.#wind, k: size, floor: floorAt, hot: glow });
    }
    this.#last = time;
  }

  /** @param {Marble} marble @param {number} v */
  #sway({ vx, vy, vz, air }, v) {
    if (v > 0.6) {
      const turn = Math.atan2(vx, vz) - this.#yaw;
      this.#yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.14;
    }
    this.#lean += (Math.min(v, 18) * 0.02 - this.#lean) * 0.12;
    this.#lift += (clamp(-vy * 0.03, 0, 0.4) * (air ? 1 : 0) - this.#lift) * 0.25;
  }

  #placeHat({ x, y, z }, size) {
    const out = Math.sin(this.#lean) * 0.4 * size;
    this.#head.scale.setScalar(size);
    this.#head.rotation.set(this.#lean, this.#yaw, 0, 'YXZ');
    this.#head.position.set(
      x + Math.sin(this.#yaw) * out,
      y + (0.4 + this.#lift) * size,
      z + Math.cos(this.#yaw) * out,
    );
  }
}
