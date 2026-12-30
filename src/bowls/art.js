// Draws the fire bowls: the iron dish, let into the floor, and the flames in it once it is lit.
import * as THREE from 'three';
import { SpriteSheet } from '../sprites.js';
import { bowls } from '../world/level.js';
import { burnedFor, canThrow, isLit } from './bowls.js';

/** @typedef {import('./bowls.js').Bowl} Bowl */
/** @typedef {import('../scenery/stone.js').Lamp} Lamp */

const MOST = 40;
const [FRAMES, A_SECOND] = [4, 9]; // pictures of the flames, and how many it shows
const [TALL, GROWS] = [2.3, 0.35]; // metres, and seconds to get there
const [ROARS, ROARS_IN] = [2, 0.4]; // times as tall when it can throw you up, and about how many seconds it takes to get there
const COLD = 0.75; // how much an unlit one shows by itself, so you can find it in the dark
const PLAIN = 0.12; // of that, for a dish without its picture, or it would be white
const [SIDES, RINGS] = [28, 5]; // of the dish, so it lies on uneven stone

/** The light of a burning one. @param {Bowl} bowl @param {number} y the floor there @returns {Lamp} */
export const lampOf = ({ x, z }, y) => ({ x, y: y + 3, z, r: 12.5, fire: new THREE.Vector3(x, y + 1, z), big: true });

export class BowlArt {
  #shown;
  /** @type {THREE.Mesh<THREE.RingGeometry, THREE.MeshLambertMaterial>[]} */
  #dishes = [];
  /** How far each has grown, 0 to 1. @type {number[]} */
  #roar = [];
  #drawn = 0;
  /** Made for the first level with bowls. @type {SpriteSheet | null} */
  #flames = null;

  /** @param {{scene: THREE.Scene, assets: any, groundY: (x: number, z: number) => number}} shown */
  constructor(shown) {
    this.#shown = shown;
  }

  /** What it draws with, for tests. */
  get meshes() {
    return { dishes: this.#dishes, flames: this.#flames?.mesh ?? null };
  }

  /** Lay out this level's. @returns {Lamp[]} the light of those that burn already */
  place() {
    const { scene, assets, groundY } = this.#shown;
    for (const dish of this.#dishes) {
      scene.remove(dish);
      dish.geometry.dispose();
      dish.material.dispose();
    }
    const map = assets.texture('sprite.firebowl');
    this.#dishes = bowls().map(bowl => this.#lay(bowl, map));
    this.#roar = bowls().map(() => 0);
    const flames = assets.texture('sprite.flames');
    if (flames && this.#dishes.length && !this.#flames) {
      this.#flames = new SpriteSheet(flames, FRAMES, 1, MOST);
      scene.add(this.#flames.mesh);
    }
    return bowls()
      .filter(isLit)
      .map(bowl => lampOf(bowl, groundY(bowl.x, bowl.z)));
  }

  /** @param {Bowl} bowl @param {THREE.Texture | null} map */
  #lay({ x, z, r }, map) {
    const { scene, groundY } = this.#shown;
    const shape = new THREE.RingGeometry(0, r, SIDES, RINGS).rotateX(-Math.PI / 2);
    const at = shape.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, groundY(x + at.getX(i), z + at.getZ(i)) + 0.09);
    const look = map ? { map, emissiveMap: map, transparent: true } : { color: '#2b2f3d' };
    const dish = new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ ...look, depthWrite: false }));
    dish.position.set(x, 0, z);
    dish.renderOrder = 0.5; // over the floor, under the marks of an attack
    scene.add(dish);
    return dish;
  }

  /** @param {number} time the run's clock @param {THREE.Quaternion} facing the camera @param {boolean} calm less motion */
  draw(time, facing, calm) {
    const { groundY } = this.#shown;
    bowls().forEach((bowl, i) => {
      const heat = Math.min(1, burnedFor(bowl, time) / GROWS);
      const material = this.#dishes[i]?.material;
      const share = material?.map ? 1 : PLAIN;
      material?.emissive.setRGB((COLD + 3.2 * heat) * share, (COLD + 1.1 * heat) * share, (COLD + 0.1 * heat) * share);
    });
    if (!this.#flames) return;
    const passed = Math.min(0.1, Math.max(0, time - this.#drawn));
    this.#drawn = time;
    this.#flames.begin();
    for (const [i, bowl] of bowls().entries()) {
      if (!isLit(bowl)) continue;
      this.#roar[i] += ((canThrow(bowl, time) ? 1 : 0) - this.#roar[i]) * Math.min(1, passed / ROARS_IN);
      const { x, z } = bowl;
      const tall = 1 + (ROARS - 1) * this.#roar[i];
      const size = TALL * Math.min(1, 0.3 + burnedFor(bowl, time) / GROWS);
      const frame = calm ? 0 : Math.floor(time * A_SECOND + x) % FRAMES;
      this.#flames.add(
        ((frame % FRAMES) + FRAMES) % FRAMES,
        0,
        x,
        groundY(x, z) + 0.1,
        z,
        size * (1 + (tall - 1) / 3),
        size * tall,
        facing,
      );
    }
    this.#flames.end();
  }
}
