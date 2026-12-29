// The built-in 3D shapes: what enemies look like when their pictures are missing. One draw call per shape.
import * as THREE from 'three';
import { MOST } from '../roster.js';

/** A shape, and how bright it is against the rest. @typedef {[THREE.BufferGeometry, number]} Part */

const turned = (outline, steps = 14) => new THREE.LatheGeometry(outline.map(p => new THREE.Vector2(...p)), steps); // prettier-ignore
/** @returns {Part[]} */
const eyes = (size, aside, y, z) =>
  [-1, 1].map(side => [new THREE.SphereGeometry(size, 8, 6).translate(side * aside, y, z), 0.03]);

/** @type {Record<string, () => Part[]>} */
const SHAPES = {
  grunt: () => [
    [turned([[0, 0], [0.46, 0], [0.5, 0.14], [0.46, 0.42], [0.32, 0.72], [0.14, 0.86], [0, 0.9]]), 1],
    ...eyes(0.095, 0.16, 0.55, 0.38),
  ], // prettier-ignore
  toad: () => [
    [turned([[0, 0], [0.42, 0], [0.5, 0.25], [0.34, 0.55], [0.24, 0.75], [0.4, 1.02], [0.3, 1.02], [0.12, 0.8]]), 1],
    ...eyes(0.09, 0.17, 0.38, 0.42),
  ], // prettier-ignore
  turret: () => [
    [new THREE.CylinderGeometry(0.42, 0.56, 0.5, 8).translate(0, 0.25, 0), 1],
    [new THREE.SphereGeometry(0.36, 12, 8).translate(0, 0.58, 0), 1.3],
    [new THREE.CylinderGeometry(0.13, 0.17, 0.6, 8).rotateX(Math.PI / 2).translate(0, 0.62, 0.5), 0.25],
    ...eyes(0.09, 0.17, 0.74, 0.27),
  ],
};

/** One shape of several. @param {Part[]} parts */
export function merged(parts) {
  const [position, normal, color] = [[], [], []];
  for (const [part, bright] of parts) {
    const g = part.toNonIndexed();
    position.push(...g.attributes.position.array);
    normal.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) color.push(bright, bright, bright);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries({ position, normal, color }))
    g.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  return g;
}

/** Many of one shape, each with its own colour. */
export class Bodies {
  #most;
  mesh;

  /** @param {THREE.Scene} scene @param {THREE.BufferGeometry} shape @param {number} most */
  constructor(scene, shape, most) {
    this.#most = most;
    const look = { vertexColors: true, side: THREE.DoubleSide };
    this.mesh = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial(look), most);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, new THREE.Color());
    scene.add(this.mesh);
  }

  begin() {
    this.mesh.count = 0;
  }

  /** Past the most there is room for, nothing is drawn. @param {THREE.Matrix4} matrix @param {THREE.Color} colour */
  add(matrix, colour) {
    if (this.mesh.count >= this.#most) return;
    this.mesh.setMatrixAt(this.mesh.count, matrix);
    this.mesh.setColorAt(this.mesh.count++, colour);
  }

  end() {
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}

/** The three kinds that have a shape of their own; the others borrow the grunt's. @param {THREE.Scene} scene */
export function newPlainBodies(scene) {
  const make = (kind, most) => new Bodies(scene, merged(SHAPES[kind]()), most);
  return { grunt: make('grunt', MOST), toad: make('toad', 60), turret: make('turret', 60) };
}
