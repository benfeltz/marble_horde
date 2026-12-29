// The picture far below. It fills the screen and slides slower than the floor, so it looks deep. Plain colour until it has loaded.
import * as THREE from 'three';

/** By floor stone; crystal cavern otherwise. A new one needs music too: PLACES in src/sound/play.js. */
const BELOW = {
  'floor.flagstone': 'back.forge',
  'floor.mossy': 'back.ruins',
  'floor.planks': 'back.mine',
  'floor.earth': 'back.mine',
  'floor.basalt': 'back.forge',
  'floor.cobbles': 'back.prison',
  'floor.ironbound': 'back.prison',
  'floor.crypt': 'back.prison',
};
const COVERS = 54; // metres one copy of the picture spans
const SPEED = 0.45; // against the floor's
const BRIGHT = 0.45; // of the picture itself

/** The picture that goes with a floor's stone. @param {string} stone */
export const pictureFor = stone => BELOW[stone] || 'back.crystal';

export class Backdrop {
  #scene;
  #assets;
  #plain = new THREE.Color('#ffc531');
  #light = 1;
  #id = pictureFor('');
  /** @type {THREE.Texture | null} */
  #picture = null;

  /** @param {{scene: THREE.Scene, assets: any}} shown */
  constructor({ scene, assets }) {
    this.#scene = scene;
    this.#assets = assets;
    scene.background = this.#plain;
  }

  get id() {
    return this.#id;
  }

  /** The colour until the picture is there. */
  tint(colour) {
    this.#plain.set(colour);
  }

  /** Hang a picture, now or when it has loaded. @param {string} id @param {number} light 1 for as bright as the dungeon's */
  hang(id, light) {
    this.#light = light;
    this.#id = id;
    this.#show();
  }

  #show() {
    const id = this.#id;
    this.#picture = this.#assets.texture(id);
    this.#scene.background = this.#picture || this.#plain;
    this.#scene.backgroundIntensity = this.#picture ? BRIGHT * this.#light : 1;
    if (this.#picture || !this.#assets.ready || this.#assets.cache.has(id)) return;
    this.#assets.load(id).then(loaded => {
      if (loaded) this.#show();
    });
  }

  /** @param {THREE.PerspectiveCamera} camera @param {THREE.Vector3} look what it looks at @param {number} away metres from there */
  slide(camera, look, away) {
    if (!this.#picture) {
      if (this.#assets.has(this.#id)) this.#show();
      return;
    }
    const h = (2 * away * Math.tan((camera.fov * Math.PI) / 360)) / COVERS;
    const w = h * camera.aspect;
    const k = SPEED / COVERS;
    this.#picture.repeat.set(w, h);
    this.#picture.offset.set(
      0.5 - w / 2 + (look.x - look.z) * Math.SQRT1_2 * k,
      0.5 - h / 2 + (look.y * Math.SQRT1_2 - (look.x + look.z) * 0.5) * k,
    );
  }
}
