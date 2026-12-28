// One picture carved in the floor: a dark groove with light in it.
import * as THREE from 'three';
import { clamp } from '../util.js';

/** Where each picture is on the sheet: three across, two down. */
export const CELLS = { phone: 0, arrows: 1, hand: 2, rings: 3, flick: 4 };
export const ON_SCREEN = Math.PI / 4; // turned like this, a picture stands upright on screen

export class Carving extends THREE.Group {
  /** Where it was carved; it may sway round it. @type {import('./layout.js').Spot} */
  at;
  #groove;
  #light;
  #halo;

  /** @param {{map: THREE.Texture, cell: number, at: import('./layout.js').Spot, size: [number, number], y: number, turn?: number}} look `y`: the floor's height there */
  constructor({ map, cell, at, size, y, turn = ON_SCREEN }) {
    super();
    const shape = new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2);
    const uv = shape.attributes.uv;
    const [column, row] = [cell % 3, Math.floor(cell / 3)];
    for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) + column) / 3, (uv.getY(i) + 1 - row) / 2);
    const layer = (order, across, up, look = {}) => {
      const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...look });
      const mesh = new THREE.Mesh(shape, material);
      mesh.position.set(across, up, across);
      mesh.renderOrder = order;
      this.add(mesh);
      return material;
    };
    this.#groove = [layer(1, -0.1, -0.02, { color: '#000' }), layer(1, 0.07, -0.02, { color: '#000' })];
    this.#light = layer(2, 0, 0);
    this.#halo = layer(2, 0, 0.01, { blending: THREE.AdditiveBlending });
    this.at = at;
    this.position.set(at[0], y + 0.08, at[1]);
    this.rotation.y = turn;
  }

  /** How brightly it shines, and how deep the groove looks: both 0 to 1. */
  shine(light, groove = 1) {
    this.#light.opacity = Math.min(1, light * 1.15);
    this.#halo.opacity = 0.45 * light * light;
    for (const material of this.#groove) material.opacity = (0.45 + 0.35 * light) * groove;
  }

  /** Move it a little from where it was carved, metres. */
  shift(x, z) {
    this.position.x = this.at[0] + x;
    this.position.z = this.at[1] + z;
  }

  /** 1 next to it, 0 from `far` metres further off. @param {{x: number, z: number}} marble */
  nearness(marble, far) {
    const away = Math.hypot(this.at[0] - marble.x, this.at[1] - marble.z);
    return 1 - clamp((away - 3) / far, 0, 1);
  }

  dispose() {
    for (const mesh of /** @type {THREE.Mesh[]} */ (this.children)) mesh.geometry.dispose();
    for (const material of [...this.#groove, this.#light, this.#halo]) material.dispose();
  }
}
