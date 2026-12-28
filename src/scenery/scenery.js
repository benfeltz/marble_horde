// Everything a level looks like, put together: floor, walls, torches, columns, braziers, the gate, the way down and the view below.
import * as THREE from 'three';
import { PadArt } from '../downhill/pad-art.js';
import { colours, stone } from '../world/level.js';
import { Backdrop } from './backdrop.js';
import { Braziers } from './braziers.js';
import { Columns } from './columns.js';
import { floorShape } from './floor.js';
import { Gate } from './gate.js';
import { Hatch } from './hatch.js';
import { Shadows } from './shadows.js';
import { Stone } from './stone.js';
import { TerrainArt } from './terrain.js';
import { Torches } from './torches.js';
import { tallPieces, wallHeights, wallShape } from './walls.js';

const PLAIN = 'floor.tile'; // stands in until a floor's own stone has loaded, or for good if it can't

/** `marble`: with its radius. `push`: where you steer. `isExitLit`: light over the open way out of the arena. `calm`: less motion.
 * @typedef {{time: number, marble: {x: number, y: number, z: number, radius: number}, push: {sx: number, sy: number}, camera: THREE.Camera, isExitLit: boolean, calm: boolean}} Moment */

/** How bright the k-th fire burns, about 1. */
export const burning = (time, k) => 1 + 0.07 * Math.sin(time * 11 + k * 2.1) + 0.05 * Math.sin(time * 17.3 + k * 4.7);

export class Scenery {
  #scene;
  #assets;
  #stone = new Stone();
  /** @type {THREE.Mesh | null} */
  #floor = null;
  /** @type {THREE.Mesh | null} */
  #walls = null;
  /** @type {import('./walls.js').Piece[]} */
  #pieces = [];
  /** @type {import('./stone.js').Lamp[]} */
  #lamps = [];
  #stoneId = PLAIN;

  /** `groundY(x, z)` is the height to draw things at. @param {{scene: THREE.Scene, assets: any, groundY: (x: number, z: number) => number}} shown */
  constructor({ scene, assets, groundY }) {
    this.#scene = scene;
    this.#assets = assets;
    this.backdrop = new Backdrop({ scene, assets });
    this.hatch = new Hatch({ scene, assets });
    this.pads = new PadArt(scene);
    this.gate = new Gate({ scene, assets });
    this.terrain = new TerrainArt({ scene, assets, groundY });
    this.shadows = new Shadows(scene);
    this.columns = new Columns({ scene, assets, shadow: (x, z, r) => this.shadows.add(x, z, r) });
    this.torches = new Torches({ scene, assets });
    this.braziers = new Braziers({ scene, assets });
  }

  /** The id of this level's stone. */
  get stoneId() {
    return this.#stoneId;
  }

  /** The picture on the floor now, if any. @returns {THREE.Texture | null} */
  get stonePicture() {
    return this.#stone.material.map;
  }

  /** @param {THREE.Mesh | null} old @param {THREE.BufferGeometry} shape */
  #replace(old, shape) {
    if (old) {
      this.#scene.remove(old);
      old.geometry.dispose();
    }
    const mesh = new THREE.Mesh(shape, this.#stone.material);
    mesh.renderOrder = -2; // floor and walls first, then torches, then all that moves
    mesh.receiveShadow = true;
    this.#scene.add(mesh);
    return mesh;
  }

  /** Build the level you have just entered. `wantsGate`: look for a place for the way into the arena. */
  build(wantsGate) {
    const [background, slab, otherSlab, side, ramp, otherRamp] = colours();
    this.backdrop.tint(background);
    this.#floor = this.#replace(this.#floor, floorShape({ slabs: [slab, otherSlab], ramps: [ramp, otherRamp] }));
    const heights = wallHeights();
    this.#pieces = tallPieces(heights);
    this.#walls = this.#replace(this.#walls, wallShape(heights, { side, slab }));
    this.#walls.castShadow = true;
    this.gate.hang(wantsGate, this.#pieces);
    this.hatch.place();
    this.pads.place();
    this.#stoneId = stone();
    this.dress();
  }

  /** Put on every picture there is: for a new level, and again when they arrive. */
  dress() {
    this.wearStone();
    this.backdrop.hang(this.#stoneId);
    this.columns.build(this.#stoneId);
    const fires = this.braziers.place();
    this.#lamps = [...this.torches.hang(this.#pieces), ...fires];
    this.#stone.light(this.#floor, this.#lamps);
    this.#stone.light(this.#walls, this.#lamps);
    this.terrain.dress();
  }

  /** The floor's own stone, now or when it has loaded. */
  wearStone() {
    const id = this.#stoneId;
    const map = this.#assets.texture(id) || this.#assets.texture(PLAIN);
    if (map) this.#stone.wear(map);
    if (!this.#assets.ready || this.#assets.has(id)) return;
    this.#assets.load(id).then(loaded => {
      if (loaded && id === this.#stoneId) this.wearStone();
    });
  }

  /** @param {Moment} moment */
  draw({ time, marble, push, camera, isExitLit, calm }) {
    const fire = k => (calm ? 1 : burning(time, k));
    this.#stone.flicker(fire(0), fire(1));
    this.torches.draw(this.#lamps, camera.quaternion, fire);
    this.columns.draw(time, marble);
    this.terrain.draw(time, marble, marble.radius, push);
    this.pads.draw(time);
    this.gate.draw(calm ? 0 : time);
    this.hatch.draw(time, isExitLit);
  }

  /** What the stone is drawn with. */
  get meshes() {
    return { floor: this.#floor, walls: this.#walls };
  }
}
