// Draws the running water: a strip laid over the ground with a stone kerb on either side, and a drain where it ends.
import * as THREE from 'three';
import { gutters } from '../world/level.js';
import { HALF } from './placing.js';

/** @typedef {import('../../types/world').Gutter} Gutter */

const PICTURE = 3; // metres one copy of the water covers
const SPEED = 5; // metres a second it seems to run
const KERB = 0.32; // metres wide
const [WATER_UP, KERB_UP] = [0.07, 0.12]; // metres above the ground
const DRAIN = 1.45; // metres, its radius
const BARS = 5;

/** A strip of ground along the water, from `a` to `b` metres off its middle. @param {Readonly<Gutter>} g @param {number} a @param {number} b @param {number} up @param {(x: number, z: number) => number} groundY */
export function stripShape({ x0, x1, z0, z1, dx, dz }, a, b, up, groundY) {
  const long = dx ? x1 - x0 : z1 - z0;
  const [x, z] = [dx > 0 ? x0 : dx < 0 ? x1 : (x0 + x1) / 2, dz > 0 ? z0 : dz < 0 ? z1 : (z0 + z1) / 2]; // where it comes from
  const [points, uv, index] = [[], [], []];
  const steps = Math.ceil(long * 2);
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * long;
    [a, (a + b) / 2, b].forEach((side, k) => {
      const [px, pz] = [x + dx * t + dz * side, z + dz * t + dx * side];
      const inside = Math.min(Math.max(t, 0.05), long - 0.05) - t; // on the edge itself there is no ground
      points.push(px, groundY(px + dx * inside, pz + dz * inside) + up, pz);
      uv.push(side / PICTURE, t / PICTURE);
      const n = i * 3 + k;
      if (i && k) index.push(n - 4, n - 3, n, n - 4, n, n - 1);
    });
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

export class WaterArt {
  #shown;
  /** @type {THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]} */
  #meshes = [];
  /** Shared by all of it, so it runs in one step. @type {THREE.Texture | null} */
  #picture = null;

  /** @param {{scene: THREE.Scene, assets: any, groundY: (x: number, z: number) => number}} shown */
  constructor(shown) {
    this.#shown = shown;
  }

  /** What it draws with, for tests. */
  get meshes() {
    return this.#meshes;
  }

  /** Lay this level's, or take the last level's away. */
  lay() {
    const { scene, assets, groundY } = this.#shown;
    for (const mesh of this.#meshes) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.#meshes = [];
    this.#picture = assets.texture('sprite.water');
    if (this.#picture) this.#picture.wrapS = this.#picture.wrapT = THREE.RepeatWrapping;
    for (const g of gutters()) {
      const map = this.#picture;
      const water = map ? { map, emissiveMap: map, emissive: '#5a6a78' } : { color: '#2f6f96', emissive: '#16303f' };
      this.#add(stripShape(g, -HALF, HALF, WATER_UP, groundY), water, 0.3);
      for (const [a, b] of [[-HALF - KERB, -HALF], [HALF, HALF + KERB]]) this.#add(stripShape(g, a, b, KERB_UP, groundY), { color: '#56658a' }, 0.35); // prettier-ignore
      this.#addDrain(g);
    }
  }

  /** @param {THREE.BufferGeometry} shape @param {THREE.MeshLambertMaterialParameters} look @param {number} order over the floor, under the bowls and the marks of an attack */
  #add(shape, look, order) {
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, ...look }); // prettier-ignore
    const mesh = new THREE.Mesh(shape, material);
    mesh.renderOrder = order;
    this.#shown.scene.add(mesh);
    this.#meshes.push(mesh);
    return mesh;
  }

  /** @param {Readonly<Gutter>} g */
  #addDrain({ x0, x1, z0, z1, dx, dz }) {
    const [x, z] = [dx > 0 ? x1 : dx < 0 ? x0 : (x0 + x1) / 2, dz > 0 ? z1 : dz < 0 ? z0 : (z0 + z1) / 2];
    /** Laid over uneven ground. */
    const lay = (shape, color, order) => {
      shape.rotateX(-Math.PI / 2).translate(x, 0, z);
      const at = shape.attributes.position;
      for (let i = 0; i < at.count; i++) at.setY(i, this.#shown.groundY(at.getX(i), at.getZ(i)) + KERB_UP);
      this.#add(shape, { color }, order);
    };
    lay(new THREE.RingGeometry(0, DRAIN, 24, 4), '#0b1020', 0.36);
    lay(new THREE.RingGeometry(DRAIN - 0.05, DRAIN + KERB, 24), '#56658a', 0.38);
    for (let i = 1; i <= BARS; i++) {
      const off = (i / (BARS + 1)) * 2 * DRAIN - DRAIN;
      const long = 2 * Math.sqrt(DRAIN * DRAIN - off * off);
      const bar = dx ? new THREE.PlaneGeometry(long, 0.16, 8, 1) : new THREE.PlaneGeometry(0.16, long, 1, 8);
      lay(bar.translate(dx ? 0 : off, dx ? off : 0, 0), '#6f7688', 0.37);
    }
  }

  /** @param {number} time */
  draw(time) {
    if (this.#picture && this.#meshes.length) this.#picture.offset.y = (-time * SPEED) / PICTURE % 1; // prettier-ignore
  }
}
