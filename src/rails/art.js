// Draws the tracks of a level and the carts on them.
import * as THREE from 'three';
import { colours, inPit, pits, tracks } from '../world/level.js';
import { views } from './carts.js';
import { cartShape, trackShape } from './shapes.js';

const MOST = 8; // carts
const WOBBLE = 0.05; // radians, at full speed

export class RailArt {
  #material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  #track = new THREE.Mesh(new THREE.BufferGeometry(), this.#material);
  #carts;
  #at = new THREE.Object3D();
  #groundY;

  /** @param {{scene: THREE.Scene, groundY: (x: number, z: number) => number}} shown */
  constructor({ scene, groundY }) {
    this.#groundY = groundY;
    this.#track.receiveShadow = true;
    this.#track.frustumCulled = false;
    this.#track.visible = false;
    this.#carts = new THREE.InstancedMesh(cartShape(), this.#material, MOST);
    this.#carts.castShadow = true;
    this.#carts.frustumCulled = false;
    this.#carts.count = 0;
    scene.add(this.#track, this.#carts);
  }

  /** Lay this level's tracks. Levels without any make nothing new, which keeps the recorded runs as they are. */
  place() {
    this.#track.visible = tracks().length > 0;
    if (!this.#track.visible) return;
    this.#track.geometry.dispose();
    this.#track.geometry = trackShape(tracks(), {
      groundY: this.#groundY,
      isHole: (x, z) => !!inPit(x, z),
      gaps: pits().filter(p => p.gap),
      dark: colours()[0],
    });
  }

  /** @param {number} time */
  draw(time) {
    const shown = tracks().length ? views().slice(0, MOST) : [];
    const at = this.#at;
    shown.forEach(({ x, z, tx, tz, v }, i) => {
      at.position.set(x, this.#groundY(x, z), z);
      at.rotation.set(0, Math.atan2(tx, tz), Math.sin(time * 31 + i) * WOBBLE * Math.min(1, Math.abs(v) / 16));
      at.updateMatrix();
      this.#carts.setMatrixAt(i, at.matrix);
    });
    this.#carts.count = shown.length;
    this.#carts.instanceMatrix.needsUpdate = true;
  }
}
