// Draws the chains the platforms hang from: every link in one call, every anchor in another. One that breaks falls out of sight.
// Those of the platforms below you would hang right in front of you, so they end at your height, and grow as you come down.
import * as THREE from 'three';
import { chains, isOverLava, rooms } from '../world/level.js';
import { clamp } from '../util.js';
import { OUT, STRENGTH, UP } from './chains.js';
import { CRACKED } from './shapes.js';
import { STEP } from './staircase.js';

const LINKS = 46; // of each chain
const FALLS = 1.5; // seconds until it is out of sight
const PULL = 11; // metres a second, faster every second
const ANCHOR = { high: 1.5, out: 0.35 }; // metres
const [NEAR, FAR] = [new THREE.Color('#ffffff'), new THREE.Color('#4a2c40')]; // a chain goes up into the dark
const THIN = 5; // metres over which one that ends in the air gets thinner
const TILT = -Math.atan2(OUT, UP);

/** How far up a chain is drawn, metres above its platform. @param {number} above how high you are above that platform, metres */
export const lengthSeen = above => {
  const near = clamp(1 - (above - 1) / (STEP - 1), 0, 1); // 1 once you are on it
  return clamp(above, 0, UP) + near * (UP + THIN);
};

export class ChainArt {
  #scene;
  /** @type {THREE.InstancedMesh | null} */
  #links = null;
  /** @type {THREE.InstancedMesh | null} */
  #anchors = null;
  /** @type {{k: number, since: number}[]} */
  #falling = [];
  /** @type {THREE.Material | null} */
  #iron = null;
  /** @type {number[]} */
  #seen = [];
  #at = new THREE.Matrix4();
  #turn = new THREE.Quaternion();
  #angles = new THREE.Euler(0, 0, 0, 'YXZ');
  #place = new THREE.Vector3();
  #size = new THREE.Vector3();

  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.#scene = scene;
  }

  get meshes() {
    return { links: this.#links, anchors: this.#anchors };
  }

  /** This level's, without what is gone already. */
  build() {
    for (const mesh of [this.#links, this.#anchors]) {
      if (!mesh) continue;
      this.#scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.#links = this.#anchors = null;
    this.#falling = [];
    this.#seen = chains().map(() => UP + THIN);
    if (!isOverLava() || !chains().length) return;
    this.#makeMeshes(chains().length);
    chains().forEach(({ strength }, k) => {
      for (let i = 0; i < LINKS; i++) this.#links.setColorAt(k * LINKS + i, NEAR.clone().lerp(FAR, i / LINKS));
      this.#lay(k, strength > 0 ? 0 : FALLS);
    });
    this.glow();
  }

  /** @param {number} count chains */
  #makeMeshes(count) {
    const iron = (this.#iron ??= new THREE.MeshStandardMaterial({ color: '#a9adc6', roughness: 0.6, metalness: 0.15 }));
    const link = new THREE.TorusGeometry(0.42, 0.14, 4, 7).scale(1, 1.45, 1);
    this.#links = new THREE.InstancedMesh(link, iron, count * LINKS);
    this.#anchors = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.95, ANCHOR.high, 8), iron, count);
    this.#anchors.castShadow = true;
    for (const mesh of [this.#links, this.#anchors]) {
      mesh.frustumCulled = false; // they are all round you
      this.#scene.add(mesh);
    }
  }

  /** The cracked ones glow. */
  glow() {
    chains().forEach(({ strength }, k) => this.#anchors.setColorAt(k, strength < STRENGTH ? CRACKED : NEAR));
    this.#anchors.instanceColor.needsUpdate = true;
  }

  /** @param {number} k its place in `chains()` @param {number} time */
  drop(k, time) {
    this.#falling.push({ k, since: time });
  }

  /** @param {number} time @param {number} y how high you are */
  draw(time, y) {
    chains().forEach(({ rm, strength }, k) => {
      const seen = Math.min(UP + THIN, lengthSeen(y - rooms()[rm].y));
      if (!strength || Math.abs(seen - this.#seen[k]) < 0.05) return;
      this.#seen[k] = seen;
      this.#lay(k, 0);
    });
    for (const { k, since } of this.#falling) this.#lay(k, Math.min(FALLS, time - since));
    this.#falling = this.#falling.filter(({ since }) => time - since < FALLS);
  }

  /** @param {number} k @param {number} t seconds since it broke */
  #lay(k, t) {
    const { x, z, ux, uz, rm } = chains()[k];
    const y = rooms()[rm].y - PULL * t * t;
    const size = t >= FALLS ? 0 : 1;
    this.#angles.set(0, 0, 0);
    this.#put(this.#anchors, k, [x + ux * ANCHOR.out, y + ANCHOR.high / 2 - 0.1, z + uz * ANCHOR.out], size);
    for (let i = 0; i < LINKS; i++) {
      const u = i / LINKS;
      const out = ANCHOR.out + OUT * u + t * 3 * (1 - u);
      this.#angles.set(0, -Math.atan2(uz, ux), TILT);
      const thin = clamp((this.#seen[k] - UP * u) / THIN, 0, 1);
      this.#put(this.#links, k * LINKS + i, [x + ux * out, y + ANCHOR.high + UP * u, z + uz * out], size * thin, i % 2);
    }
    this.#anchors.instanceMatrix.needsUpdate = this.#links.instanceMatrix.needsUpdate = true;
  }

  /** @param {THREE.InstancedMesh} mesh @param {number} n @param {number[]} at @param {number} size @param {number} [isTurned] every other link stands across the last */
  #put(mesh, n, at, size, isTurned = 0) {
    this.#turn.setFromEuler(this.#angles);
    if (isTurned) this.#turn.multiply(QUARTER);
    this.#at.compose(this.#place.fromArray(at), this.#turn, this.#size.setScalar(size));
    mesh.setMatrixAt(n, this.#at);
  }
}

const QUARTER = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
