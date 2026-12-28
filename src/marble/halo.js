// The golden ring round the marble that says the boost is ready.
import * as THREE from 'three';
import { radial } from '../scenery/gradients.js';

const RING = () =>
  radial(
    128,
    [64, 64, 30],
    [64, 64, 63],
    [
      [0, '#ffffff00'],
      [0.12, '#ffffffe0'],
      [0.4, '#ffffff55'],
      [1, '#ffffff00'],
    ],
  );

export class Halo {
  #sprite;

  /** @param {THREE.Scene} scene */
  constructor(scene) {
    // Drawn with the solid things, after the floor and before the marble, hat and cape, so it always sits behind them.
    const look = { transparent: false, blending: THREE.CustomBlending, depthTest: false, depthWrite: false };
    this.#sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: RING(), color: '#ffcc48', ...look }));
    this.#sprite.visible = false;
    this.#sprite.renderOrder = 2;
    scene.add(this.#sprite);
  }

  get mesh() {
    return this.#sprite;
  }

  /** `calm`: less motion. @param {{x: number, y: number, z: number}} marble @param {{radius: number, time: number, isShown: boolean, calm: boolean}} now */
  draw({ x, y, z }, { radius, time, isShown, calm }) {
    this.#sprite.visible = isShown;
    this.#sprite.position.set(x, y, z);
    this.#sprite.scale.setScalar(radius * 4.2 * (calm ? 1 : 1 + 0.05 * Math.sin(time * 5)));
  }
}
