// Draws the rims round the platforms: one mesh, and the pieces you hit glow, then fall out of it.
import * as THREE from 'three';
import { isOverLava, rims } from '../world/level.js';
import { CRACKED, rimShape } from './shapes.js';

const FALLS = 1.4; // seconds until a piece is out of sight
const LOOSE = 0.12; // metres a cracked one has moved
const [OUT, DOWN] = [2.6, 13]; // metres a second, and a second faster every second

export class RimArt {
  #scene;
  #material;
  /** @type {THREE.Mesh | null} */
  #mesh = null;
  /** @type {{first: number, count: number}[]} */
  #parts = [];
  /** @type {{i: number, since: number, from: Float32Array}[]} */
  #falling = [];

  /** @param {{scene: THREE.Scene, material: THREE.Material}} shown `material`: the floor's own stone */
  constructor({ scene, material }) {
    this.#scene = scene;
    this.#material = material;
  }

  get mesh() {
    return this.#mesh;
  }

  /** This level's, without what is gone already. */
  build() {
    if (this.#mesh) {
      this.#scene.remove(this.#mesh);
      this.#mesh.geometry.dispose();
    }
    this.#mesh = null;
    this.#falling = [];
    if (!isOverLava()) return;
    const { shape, parts } = rimShape(rims());
    this.#parts = parts;
    this.#mesh = new THREE.Mesh(shape, this.#material);
    this.#mesh.castShadow = this.#mesh.receiveShadow = true;
    this.#mesh.frustumCulled = false; // it is all round you, and pieces of it move
    this.#scene.add(this.#mesh);
  }

  /** It glows and hangs a little loose. @param {number} i its place in `rims()` */
  crack(i) {
    const { first, count } = this.#parts[i];
    const { a, in: way } = rims()[i];
    const { position, color } = this.#mesh.geometry.attributes;
    for (let k = first; k < first + count; k++) {
      color.setXYZ(k, CRACKED.r, CRACKED.g, CRACKED.b);
      const [x, z] = a === 'x' ? [-way * LOOSE, 0] : [0, -way * LOOSE];
      position.setXYZ(k, position.getX(k) + x, position.getY(k) - LOOSE / 2, position.getZ(k) + z);
    }
    position.needsUpdate = color.needsUpdate = true;
  }

  /** @param {number} i its place in `rims()` @param {number} time */
  drop(i, time) {
    const { first, count } = this.#parts[i];
    const from = this.#mesh.geometry.attributes.position.array.slice(first * 3, (first + count) * 3);
    this.#falling.push({ i, since: time, from: Float32Array.from(from) });
  }

  /** @param {number} time */
  draw(time) {
    if (!this.#falling.length) return;
    const position = /** @type {THREE.BufferAttribute} */ (this.#mesh.geometry.attributes.position);
    for (const piece of this.#falling) {
      this.#move(piece, time - piece.since);
      position.addUpdateRange(this.#parts[piece.i].first * 3, piece.from.length); // not the whole rim, every frame
    }
    this.#falling = this.#falling.filter(piece => time - piece.since < FALLS);
    position.needsUpdate = true;
  }

  /** Out and down; at the end it shrinks to nothing. @param {{i: number, from: Float32Array}} piece @param {number} t seconds */
  #move({ i, from }, t) {
    const { a, in: way } = rims()[i];
    const at = this.#mesh.geometry.attributes.position.array;
    const start = this.#parts[i].first * 3;
    const isGone = t >= FALLS;
    const [dx, dz] = a === 'x' ? [-way * OUT * t, 0] : [0, -way * OUT * t];
    for (let k = 0; k < from.length; k += 3) {
      at[start + k] = isGone ? 0 : from[k] + dx;
      at[start + k + 1] = isGone ? 0 : from[k + 1] - (DOWN * t * t) / 2;
      at[start + k + 2] = isGone ? 0 : from[k + 2] + dz;
    }
  }
}
