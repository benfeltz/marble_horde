// Draws chains: the ones between tether goblins, and a hookhand's with the hook at its end. Looks only: the rules are in kinds/tethers.js and kinds/hookhand.js.
import * as THREE from 'three';
import { flatMesh } from '../flat-mesh.js';
import * as tethers from '../kinds/tethers.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {{x: number, y: number, z: number}} Spot */

const STEP = 0.26; // metres from link to link
const HAND = 0.75; // metres off the floor that a goblin holds it, and a hook flies
const ARM = { up: 1.35, out: 0.75 }; // metres: a hookhand's, stretched out
const CLEAR = 0.7; // metres the red line stays off the goblins themselves
const SAG = { slack: 0.6, warn: 0.25, tight: 0 }; // metres it hangs through in the middle
const MOST = 400; // links
const at = new THREE.Object3D(); // scratch

function iron(scene, geometry, color, max) {
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ color, emissive: '#3a3f52' }), max);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

function put(mesh) {
  if (mesh.count >= mesh.instanceMatrix.count) return;
  at.updateMatrix();
  mesh.setMatrixAt(mesh.count++, at.matrix);
}

export class TetherArt {
  #groundY;
  #links;
  #hooks;
  #lines;

  constructor({ scene, groundY }) {
    this.#groundY = groundY;
    this.#links = iron(scene, new THREE.TorusGeometry(0.15, 0.05, 5, 9).scale(1.25, 0.8, 1), '#aab4c8', MOST);
    this.#hooks = iron(scene, new THREE.TorusGeometry(0.42, 0.11, 6, 14, 4.2).rotateX(Math.PI / 2), '#c9d2e4', 12);
    const plank = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.#lines = flatMesh(scene, plank, { color: '#ff3b52', opacity: 0.5, max: 12 });
  }

  /** `marble`: where a hook holds on. @param {readonly Enemy[]} enemies @param {Spot} marble */
  draw(enemies, marble) {
    const meshes = [this.#links, this.#hooks, this.#lines];
    for (const mesh of meshes) mesh.count = 0;
    for (const { a, b, st } of tethers.views()) {
      this.#hang(handOf(a), handOf(b), SAG[st]);
      if (st !== 'slack') this.#mark(a, b);
    }
    for (const e of enemies) if (!e.mode && (e.st === 'throw' || e.st === 'reel')) this.#hook(e, marble);
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  }

  /** On the floor under a chain that is being pulled tight, like every warning. @param {Spot} a @param {Spot} b */
  #mark(a, b) {
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    at.position.set(x, this.#groundY(x, z) + 0.12, z);
    at.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), 0);
    at.scale.set(0.7, 1, Math.max(0.1, Math.hypot(b.x - a.x, b.z - a.z) - 2 * CLEAR));
    put(this.#lines);
  }

  /** @param {Enemy} e @param {Spot} marble */
  #hook(e, marble) {
    const [x, z] = e.st === 'reel' ? [marble.x, marble.z] : [e.x + e.ax * e.out, e.z + e.az * e.out];
    const y = e.st === 'reel' ? marble.y : this.#groundY(x, z) + HAND;
    const far = Math.hypot(x - e.x, z - e.z) || 1;
    const reach = Math.min(ARM.out, far) / far;
    this.#hang({ x: e.x + (x - e.x) * reach, y: e.y + ARM.up, z: e.z + (z - e.z) * reach }, { x, y, z }, 0.1);
    at.position.set(x, y, z);
    at.rotation.set(0, Math.atan2(x - e.x, z - e.z), 0);
    at.scale.setScalar(1);
    put(this.#hooks);
  }

  /** @param {Spot} from @param {Spot} to @param {number} sag metres */
  #hang(from, to, sag) {
    const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const count = Math.ceil(Math.hypot(dx, dy, dz) / STEP);
    const turn = Math.atan2(-dz, dx);
    at.scale.setScalar(1);
    for (let i = 1; i < count; i++) {
      const u = i / count;
      at.position.set(from.x + dx * u, from.y + dy * u - 4 * sag * u * (1 - u), from.z + dz * u);
      at.rotation.set(i % 2 ? Math.PI / 2 : 0, turn, 0, 'YXZ');
      put(this.#links);
    }
    at.rotation.order = 'XYZ';
  }
}

/** @param {Enemy} e @returns {Spot} */
const handOf = e => ({ x: e.x, y: e.y + HAND, z: e.z });
