// Draws the running water with its kerbs, its outlet and its drains: five meshes for the whole floor.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drains, sources, streams } from '../world/level.js';
import { archShape, fallShape } from './outlet.js';
import { HALF } from './route.js';
import { waterLook } from './water-look.js';
import { grateShape, kerbShapes, stonesShape, streamShape, swirlShape } from './water-shapes.js';

/** @typedef {(x: number, z: number) => number} GroundY */

export class WaterArt {
  #shown;
  /** @type {THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]} */
  #meshes = [];
  /** Made for the first level with water, then kept. @type {ReturnType<typeof waterLook> | null} */
  #look = null;

  /** @param {{scene: THREE.Scene, assets: any, groundY: GroundY}} shown */
  constructor(shown) {
    this.#shown = shown;
  }

  /** What it draws with, for tests. */
  get meshes() {
    return this.#meshes;
  }

  /** Lay this level's, or take the last level's away. */
  lay() {
    const { scene, groundY } = this.#shown;
    for (const mesh of this.#meshes) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      if (mesh.material !== this.#look?.material) mesh.material.dispose();
    }
    this.#meshes = [];
    if (!streams().length) return;
    this.#look ??= waterLook(HALF);
    const kerbs = streams().flatMap(stream => kerbShapes(stream, groundY));
    const arches = sources().map(source => archShape(source, groundY));
    const stones = drains().map(drain => stonesShape(drain, groundY));
    const grates = drains().map(drain => grateShape(drain, groundY));
    const water = [
      ...sources().map(source => fallShape(source, groundY)),
      ...streams().map(stream => streamShape(stream, groundY)), // those that run into others come after them
      ...drains().map(drain => swirlShape(drain, groundY)),
    ];
    this.#add(kerbs, this.#painted('sprite.bricks', '#56658a', '#8f9dc0'), 0.3);
    this.#add(arches, this.#painted('sprite.outlet', '#0b1020'), 0.31);
    this.#add(stones, this.#painted('sprite.drain', '#0b1020'), 0.31);
    this.#add(water, this.#look.material, 0.32);
    if (this.#shown.assets.texture('sprite.grate')) this.#add(grates, this.#painted('sprite.grate', ''), 0.34);
  }

  /** @param {string} id @param {string} plain the colour without its picture @param {string} [tint] of the picture; without one it glows a little by itself */
  #painted(id, plain, tint) {
    const map = this.#shown.assets.texture(id);
    if (map) map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const look = !map ? { color: plain } : tint ? { map, color: tint } : { map, emissiveMap: map, emissive: '#3a3f4c' };
    return new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, ...look });
  }

  /** @param {THREE.BufferGeometry[]} shapes @param {THREE.Material} material @param {number} order over the floor, under the bowls and the marks of an attack */
  #add(shapes, material, order) {
    if (!shapes.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(shapes), material);
    for (const shape of shapes) shape.dispose();
    mesh.renderOrder = order;
    this.#shown.scene.add(mesh);
    this.#meshes.push(mesh);
  }

  /** @param {number} time 0 to hold it still @param {{x: number, z: number, speed: number}} marble */
  draw(time, marble) {
    if (this.#meshes.length) this.#look?.move(time, marble);
  }
}
