// Everything a level looks like, put together: floor, walls, torches, columns, braziers, the gate, the way down and the view below.
import * as THREE from 'three';
import { BowlArt, lampOf } from '../bowls/art.js';
import { PadArt } from '../downhill/pad-art.js';
import { RailArt } from '../rails/art.js';
import { colours, isBare, isDark, isOverLava, mood, pits, rims, stone } from '../world/level.js';
import { Backdrop, pictureFor } from './backdrop.js';
import { Bats } from './bats.js';
import { Beams } from './beams.js';
import { Braziers } from './braziers.js';
import { Fittings } from './fittings.js';
import { Columns } from './columns.js';
import { brightnessAt } from './figure-light.js';
import { floorShape } from './floor.js';
import { Gate } from './gate.js';
import { Hatch } from './hatch.js';
import { Mushrooms } from './mushrooms.js';
import { Shadows } from './shadows.js';
import { Stone } from './stone.js';
import { TerrainArt } from './terrain-art.js';
import { Torches, burning } from './torches.js';
import { wallShape } from './walls.js';
import { Vaults } from '../sewers/vaults.js';
import { ChainArt } from '../depths/chain-art.js';
import { RimArt } from '../depths/rim-art.js';
import { Sea } from '../depths/sea.js';
import { rockShape } from '../depths/shapes.js';
import { WaterArt } from '../sewers/water-art.js';
import { isMine } from '../world/looks.js';
import { tallPieces, wallHeights } from '../world/walls.js';

const PLAIN = 'floor.tile'; // stands in until a floor's own stone has loaded, or for good if it can't

/** `marble`: with its radius. `push`: where you steer. `isExitLit`: light over the open way out of the arena. `calm`: less motion.
 * @typedef {{time: number, marble: {x: number, y: number, z: number, radius: number, speed: number}, push: {sx: number, sy: number}, camera: THREE.Camera, isExitLit: boolean, calm: boolean}} Moment */

export class Scenery {
  #scene;
  #assets;
  #stone = new Stone();
  /** @type {THREE.Mesh | null} */
  #floor = null;
  /** @type {THREE.Mesh | null} */
  #walls = null;
  /** @type {import('../world/walls.js').Piece[]} */
  #pieces = [];
  /** @type {import('./stone.js').Lamp[]} */
  #lamps = [];
  #stoneId = PLAIN;
  #groundY;

  /** `groundY(x, z)` is the height to draw things at. @param {{scene: THREE.Scene, assets: any, groundY: (x: number, z: number) => number}} shown */
  constructor({ scene, assets, groundY }) {
    this.#scene = scene;
    this.#assets = assets;
    this.#groundY = groundY;
    this.backdrop = new Backdrop({ scene, assets });
    this.hatch = new Hatch({ scene, assets });
    this.pads = new PadArt(scene);
    this.gate = new Gate({ scene, assets });
    this.terrain = new TerrainArt({ scene, assets, groundY });
    this.shadows = new Shadows(scene);
    this.columns = new Columns({ scene, assets, shadow: (x, z, r) => this.shadows.add(x, z, r) });
    this.torches = new Torches({ scene, assets });
    this.beams = new Beams({ scene, assets });
    this.fittings = new Fittings({ scene, assets });
    this.water = new WaterArt({ scene, assets, groundY });
    this.vaults = new Vaults({ scene, assets, groundY });
    this.mushrooms = new Mushrooms({ scene, assets, groundY });
    this.bats = new Bats({ scene, assets });
    this.braziers = new Braziers({ scene, assets });
    this.rails = new RailArt({ scene, groundY });
    this.bowls = new BowlArt({ scene, assets, groundY });
    this.sea = new Sea({ scene, assets });
    this.rim = new RimArt({ scene, material: this.#stone.material });
    this.chains = new ChainArt(scene);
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
    this.#pieces = isBare() ? [] : tallPieces(heights);
    this.#walls = this.#replace(this.#walls, isOverLava() ? rockShape() : wallShape(heights, { side, slab }));
    this.rim.build();
    this.chains.build();
    this.#walls.castShadow = true;
    this.#floor.visible = this.#walls.visible = !isBare();
    this.gate.hang(wantsGate, this.#pieces);
    this.hatch.place();
    this.pads.place();
    this.rails.place();
    this.#stoneId = stone();
    this.dress();
  }

  /** Put on every picture there is: for a new level, and again when they arrive. */
  dress() {
    this.dressFloor();
    this.beams.build(isMine(this.#stoneId) ? this.#pieces : []);
    this.fittings.build(isDark() ? this.#pieces : []);
    this.bats.place(isMine(this.#stoneId) ? pits().filter(pit => pit.gap) : []);
    this.columns.build(this.#stoneId);
    const fires = this.braziers.place();
    this.#lamps = [...this.torches.hang(this.#pieces), ...fires, ...this.bowls.place()];
    for (const mesh of this.#lit()) this.#stone.light(mesh, this.#lamps);
    this.sea.fill();
    this.terrain.dress();
    this.mushrooms.plant();
    this.water.lay();
    this.vaults.build();
    if (isMine(this.#stoneId)) this.#fetch('mine');
    if (isDark()) this.#fetch('dark');
    if (isOverLava()) this.#fetch('depths');
  }

  /** What only some parts of the dungeon have isn't in the first download. @param {'mine' | 'dark' | 'depths'} group */
  #fetch(group) {
    const level = this.#floor;
    const missing = this.#assets.group(group).filter(id => !this.#assets.has(id));
    if (!missing.length || !this.#assets.ready) return;
    this.#assets.preload(missing).then(() => {
      if (level === this.#floor && missing.some(id => this.#assets.has(id))) this.dress();
    });
  }

  /** All that is made of the level's stone. */
  #lit() {
    return [this.#floor, this.#walls, this.rim.mesh].filter(mesh => !!mesh);
  }

  /** A fire bowl was lit: its light falls on the stone round it. @param {import('../bowls/bowls.js').Bowl} bowl */
  lightBowl(bowl) {
    const lamp = lampOf(bowl, this.#groundY(bowl.x, bowl.z));
    const k = this.#lamps.push(lamp) - 1;
    for (const mesh of this.#lit()) this.#stone.brighten(mesh, lamp, k);
  }

  /** A platform's rim was hit hard: a piece cracks or falls, or the chain it hangs from does, with all it held. @param {number} i its place in `rims()` @param {'cracked' | 'broke'} end @param {number} time */
  hitRim(i, end, time) {
    const { chain } = rims()[i];
    if (end === 'cracked') return chain === undefined ? this.rim.crack(i) : this.chains.crack(chain);
    if (chain === undefined) return this.rim.drop(i, time);
    this.chains.drop(chain, time);
    rims().forEach((rim, k) => rim.chain === chain && this.rim.drop(k, time));
  }

  /** How bright an enemy is drawn where it stands, up to 1. @param {{x: number, z: number}} marble @returns {(at: {x: number, z: number}) => number} */
  lightRound(marble) {
    const dark = mood().figures;
    if (dark >= 1) return () => 1;
    return at => brightnessAt(at, { lamps: this.#lamps, marble, dark });
  }

  /** The stone and the view below that go with this floor, now or when they have loaded. */
  dressFloor() {
    this.#wearStone();
    this.backdrop.hang(pictureFor(this.#stoneId), mood().below);
  }

  #wearStone() {
    const id = this.#stoneId;
    const map = this.#assets.texture(id) || this.#assets.texture(PLAIN);
    if (map) this.#stone.wear(map);
    if (!this.#assets.ready || this.#assets.has(id)) return;
    this.#assets.load(id).then(loaded => {
      if (loaded && id === this.#stoneId) this.#wearStone();
    });
  }

  /** @param {Moment} moment */
  draw({ time, marble, push, camera, isExitLit, calm }) {
    const fire = k => (calm ? 1 : burning(time, k));
    this.#stone.flicker(fire(0), fire(1));
    this.torches.draw(this.#lamps, camera.quaternion, fire);
    this.columns.draw(time, marble);
    this.terrain.draw(time, marble, marble.radius, push);
    this.mushrooms.draw(time, camera.quaternion);
    this.water.draw(calm ? 0 : time, marble);
    this.vaults.draw(time, marble);
    this.sea.draw(calm ? 0 : time, marble);
    this.rim.draw(time);
    this.chains.draw(time, marble.y);
    this.pads.draw(time);
    this.rails.draw(time);
    this.bowls.draw(time, camera.quaternion, calm);
    this.bats.draw(time, marble, camera.quaternion, calm);
    this.gate.draw(calm ? 0 : time);
    this.hatch.draw(calm ? 0 : time, isExitLit);
  }

  /** What the stone is drawn with. */
  get meshes() {
    return { floor: this.#floor, walls: this.#walls };
  }
}
