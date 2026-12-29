// Bats round the mines' bridges: they circle in the dark below, and burst out to both sides when you ride on. Looks only.
import * as THREE from 'three';
import { SpriteSheet } from '../sprites.js';

/** @typedef {import('../../types/world').Pit} Pit */
/** `along`: which way the bridge runs. `side`: 1 or -1, the side of it they are on. @typedef {{x: number, y: number, z: number, along: {x: number, z: number}, side: number, burst: number}} Swarm */

const EACH = 5; // bats a side
const [WIDE, FRAMES] = [2.3, 4]; // metres from wing tip to wing tip, pictures in one beat
const MOST = 60;
const [OUT, DOWN] = [7, 5]; // metres from the middle of a bridge to where they circle
const NEAR = 3; // metres from a bridge where you wake them
const AWAY = 2.6; // seconds from waking to out of sight
const BACK = 9; // seconds until they are circling again
const GROW = 1; // seconds to come back out of the dark
const NEVER = -1000;

/** An even spread from 0 to 1 that is the same every time: never `Math.random`, or looks would change how a run plays. @param {number} n */
const spread = n => (n * 0.618034) % 1;

/** @param {readonly Pit[]} gaps @returns {Swarm[]} */
export const swarmsAt = gaps =>
  gaps.flatMap(({ x0, x1, z0, z1, y, flat }) =>
    [1, -1].map(side => {
      const along = flat ? { x: 1, z: 0 } : { x: 0, z: 1 };
      const [x, z] = [(x0 + x1) / 2 + along.z * side * OUT, (z0 + z1) / 2 + along.x * side * OUT];
      return { x, y: y - DOWN, z, along, side, burst: NEVER };
    }),
  );

/** Whether you are on this bridge, or nearly. @param {Pit} gap @param {{x: number, z: number}} marble */
export const isOnto = ({ x0, x1, z0, z1 }, { x, z }) =>
  x > x0 - NEAR && x < x1 + NEAR && z > z0 - NEAR && z < z1 + NEAR;

/** Where the k-th bat of a swarm is, and how big: 0 while it is out of sight. @param {Swarm} swarm @param {number} k @param {number} time seconds */
export function batAt({ x, y, z, along, side, burst }, k, time) {
  const turn = time * (1.1 + spread(k + 1) * 0.7) * side + k * 2.4;
  const wide = 1.4 + spread(k + 3) * 2.2;
  const at = { x: x + Math.cos(turn) * wide, y: y + Math.sin(time * 1.7 + k) * 0.8 - spread(k + 5) * 2, z: z + Math.sin(turn) * wide }; // prettier-ignore
  const since = time - burst - spread(k + 2) * 0.35; // not all at once
  if (since < 0 || since > BACK + GROW) return { ...at, size: 1 };
  if (since > AWAY) return { ...at, size: Math.max(0, (since - BACK) / GROW) };
  const [out, on] = [side * since * 6, (spread(k + 7) - 0.5) * since * 16]; // away from the bridge, and along it
  at.x += along.z * out + along.x * on;
  at.z += along.x * out + along.z * on;
  at.y += since * 4.5;
  return { ...at, size: Math.min(1, (AWAY - since) / 0.5) };
}

export class Bats {
  #shown;
  /** Made for the first mine you enter. @type {SpriteSheet | null} */
  #sheet = null;
  /** @type {readonly Pit[]} */
  #gaps = [];
  /** @type {Swarm[]} */
  #swarms = [];
  #at = new THREE.Vector3();

  /** @param {{scene: THREE.Scene, assets: any}} shown */
  constructor(shown) {
    this.#shown = shown;
  }

  get mesh() {
    return this.#sheet?.mesh ?? null;
  }

  /** @param {readonly Pit[]} gaps the bridges of this level, none for a level without bats */
  place(gaps) {
    this.#gaps = gaps;
    this.#swarms = swarmsAt(gaps);
    const { scene, assets } = this.#shown;
    const picture = assets.texture('sprite.bats');
    if (this.#sheet || !picture || !gaps.length) return;
    this.#sheet = new SpriteSheet(picture, FRAMES, 1, MOST);
    scene.add(this.#sheet.mesh);
  }

  #wake(time, marble) {
    this.#gaps.forEach((gap, i) => {
      if (!isOnto(gap, marble)) return;
      for (const swarm of this.#swarms.slice(i * 2, i * 2 + 2)) if (time - swarm.burst > BACK + GROW * 2) swarm.burst = time; // prettier-ignore
    });
  }

  /** @param {number} time @param {{x: number, z: number}} marble @param {THREE.Quaternion} facing the camera @param {boolean} calm less motion: they stay below */
  draw(time, marble, facing, calm) {
    if (!this.#sheet) return;
    if (!calm) this.#wake(time, marble);
    this.#sheet.begin();
    for (const swarm of this.#swarms)
      for (let k = 0; k < EACH; k++) {
        const { x, y, z, size } = batAt(swarm, k, time);
        if (!size) continue;
        const beat = Math.floor(time * (calm ? 6 : 13) + k * 1.3) % FRAMES;
        this.#sheet.pin(beat, 0, this.#at.set(x, y, z), WIDE * size, WIDE * size, facing);
      }
    this.#sheet.end();
  }
}
