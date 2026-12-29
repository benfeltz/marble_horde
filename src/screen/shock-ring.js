// The ring that spreads over the floor from a blast or a slam.
import * as THREE from 'three';

const LASTS = 0.45; // seconds

export class ShockRing {
  #age = Infinity;
  #radius = 0;

  /** @param {THREE.Scene} scene */
  constructor(scene) {
    const flat = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2);
    const look = { color: '#ff7a1a', transparent: true, side: THREE.DoubleSide, depthTest: false };
    this.mesh = new THREE.Mesh(flat, new THREE.MeshBasicMaterial(look));
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** @param {{x: number, y: number, z: number}} at @param {number} radius @param {string} colour */
  start({ x, y, z }, radius, colour) {
    this.#age = 0;
    this.#radius = radius;
    this.mesh.material.color.set(colour);
    this.mesh.position.set(x, y, z);
  }

  stop() {
    this.#age = Infinity;
  }

  /** @param {number} dt */
  draw(dt) {
    this.#age += dt;
    this.mesh.visible = this.#age < LASTS;
    if (!this.mesh.visible) return;
    const share = this.#age / LASTS;
    this.mesh.scale.setScalar(0.5 + share * this.#radius);
    this.mesh.material.opacity = 1 - share;
  }
}
