// Everything you see of a duel. Made when the first one starts, and hidden everywhere else.
import * as THREE from 'three';
import { isBare, slant } from '../world/level.js';
import { HeartArt } from './heart-art.js';
import { LavaArt } from './lava.js';
import { PlatformArt } from './platform-art.js';
import { RivalArt } from './rival-art.js';

export class DuelArt {
  #shown;
  #group = new THREE.Group();
  /** @type {{lava: LavaArt, platform: PlatformArt, rival: RivalArt, heart: HeartArt} | null} */
  #parts = null;

  /** @param {{scene: THREE.Scene, assets: any, closet: any}} shown */
  constructor(shown) {
    this.#shown = shown;
  }

  /** Before a duel, never while drawing. */
  make() {
    if (this.#parts) return;
    const { scene, assets, closet } = this.#shown;
    scene.add(this.#group);
    this.#parts = {
      lava: new LavaArt(this.#group),
      platform: new PlatformArt(this.#group, assets),
      rival: new RivalArt(scene, closet),
      heart: new HeartArt(this.#group, { closet, assets }),
    };
  }

  /** What you win at the end of a run. After `make`. */
  loadHeart() {
    return this.#parts?.heart.load();
  }

  /** @param {{x: number, z: number}} you @param {{time: number, calm: boolean, facing: THREE.Quaternion}} now `calm`: less motion. `facing`: the camera */
  draw(you, { time, calm, facing }) {
    if (!this.#parts) return;
    this.#group.visible = isBare();
    this.#parts.rival.draw(you, time);
    if (!isBare()) return;
    this.#parts.lava.draw(calm ? 0 : time);
    this.#parts.platform.draw(time, slant());
    this.#parts.heart.draw(calm ? 0 : time, facing);
  }
}
