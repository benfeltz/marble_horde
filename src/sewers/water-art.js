// Draws the running water: every stream with a stone kerb on either side, the outlets and the drains. Four meshes for the whole floor.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drains, sources, streams } from '../world/level.js';
import { archShape, fallShape } from './outlet.js';
import { DRAIN } from './placing.js';
import { HALF } from './route.js';

/** @typedef {import('../../types/world').Stream} Stream */
/** @typedef {(x: number, z: number) => number} GroundY */

const PICTURE = 3; // metres one copy of the water covers
const SPEED = 5; // metres a second it seems to run
const KERB = 0.42; // metres wide
const BLOCKS = 1.8; // metres of kerb one copy of the bricks covers, two to a copy
const ROW = 1 / 8; // of the bricks' picture is one row
const [WATER_UP, KERB_UP, DRAIN_UP] = [0.1, 0.07, 0.13]; // metres above the ground

/**
 * A strip of ground along a stream, from `a` to `b` metres off its middle. `u`: the picture from side to side, there and there. `each`: metres of it to a copy.
 * @param {Readonly<Stream>} stream @param {{a: number, b: number, up: number, u: number[], each: number}} how @param {GroundY} groundY
 */
export function stripShape({ points, length }, { a, b, up, u, each }, groundY) {
  const [at, uv, index] = [[], [], []];
  const copies = Math.max(1, Math.round(length / each)); // whole ones, so the next stream fits on
  const last = points.length - 1;
  points.forEach(([x, z], i) => {
    const [from, to] = [points[Math.max(0, i - 1)], points[Math.min(last, i + 1)]];
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
    const l = Math.hypot(dx, dz) || 1;
    for (const [k, side] of [a, (a + b) / 2, b].entries()) {
      const [px, pz] = [x - (dz / l) * side, z + (dx / l) * side];
      const inside = i ? (i === last ? -0.05 : 0) : 0.05; // on a room's very edge there is no ground
      at.push(px, groundY(px + (dx / l) * inside, pz + (dz / l) * inside) + up, pz);
      uv.push(u[0] + ((u[1] - u[0]) * k) / 2, (i / last) * copies);
      const n = i * 3 + k;
      if (i && k) index.push(n - 4, n - 3, n, n - 4, n, n - 1);
    }
  });
  return shapeOf(at, uv, index);
}

/** @param {number[]} at @param {number[]} uv @param {number[]} index */
function shapeOf(at, uv, index) {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/** @param {Readonly<Stream>} stream @param {GroundY} groundY */
const kerbs = (stream, groundY) =>
  [-1, 1].map(side => {
    const [inner, outer] = [side * HALF, side * (HALF + KERB)];
    const [a, b] = [Math.min(inner, outer), Math.max(inner, outer)];
    const strip = stripShape(stream, { a, b, up: KERB_UP, u: [0, ROW], each: BLOCKS }, groundY);
    const uv = strip.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) / 2, uv.getX(i)); // the bricks lie along it
    return strip;
  });

/** Laid over uneven ground. @param {{x: number, z: number}} drain @param {GroundY} groundY */
function drainShape({ x, z }, groundY) {
  const shape = new THREE.RingGeometry(0, DRAIN, 28, 4).rotateX(-Math.PI / 2).translate(x, 0, z);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) at.setY(i, groundY(at.getX(i), at.getZ(i)) + DRAIN_UP);
  return shape;
}

export class WaterArt {
  #shown;
  /** @type {THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]} */
  #meshes = [];
  /** @type {THREE.Texture | null} */
  #picture = null;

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
      mesh.material.dispose();
    }
    this.#meshes = [];
    if (!streams().length) return;
    const [water, bricks, drain] = ['sprite.water', 'sprite.bricks', 'sprite.drain'].map(id => this.#repeating(id));
    this.#picture = water;
    const stone = bricks ? { map: bricks, color: '#8f9dc0' } : { color: '#56658a' };
    this.#add(streams().flatMap(stream => kerbs(stream, groundY)), stone, 0.3); // prettier-ignore
    const arch = this.#shown.assets.texture('sprite.outlet');
    const look = arch ? { map: arch, emissiveMap: arch, emissive: '#3a3f4c' } : { color: '#0b1020' };
    this.#add(sources().map(source => archShape(source, groundY)), look, 0.31); // prettier-ignore
    const wet = water ? { map: water, emissiveMap: water, emissive: '#5a6a78' } : { color: '#2f6f96', emissive: '#16303f' }; // prettier-ignore
    const across = { a: -HALF, b: HALF, up: WATER_UP, u: [0, (2 * HALF) / PICTURE], each: PICTURE };
    const falls = sources().map(source => fallShape(source, groundY, { wide: across.u[1], picture: PICTURE }));
    this.#add([...streams().map(stream => stripShape(stream, across, groundY)), ...falls], wet, 0.32); // over the kerbs, so streams run into each other
    const iron = drain ? { map: drain, emissiveMap: drain, emissive: '#3a3f4c' } : { color: '#0b1020' };
    this.#add(drains().map(spot => drainShape(spot, groundY)), iron, 0.34); // prettier-ignore
  }

  /** @param {string} id @returns {THREE.Texture | null} */
  #repeating(id) {
    const picture = this.#shown.assets.texture(id);
    if (picture) picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
    return picture;
  }

  /** @param {THREE.BufferGeometry[]} shapes @param {THREE.MeshLambertMaterialParameters} look @param {number} order over the floor, under the bowls and the marks of an attack */
  #add(shapes, look, order) {
    if (!shapes.length) return;
    const material = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, ...look });
    const mesh = new THREE.Mesh(mergeGeometries(shapes), material);
    for (const shape of shapes) shape.dispose();
    mesh.renderOrder = order;
    this.#shown.scene.add(mesh);
    this.#meshes.push(mesh);
  }

  /** @param {number} time */
  draw(time) {
    if (this.#picture && this.#meshes.length) this.#picture.offset.y = ((-time * SPEED) / PICTURE) % 1;
  }
}
