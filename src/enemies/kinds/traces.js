// Draws what special enemies do to the floor: slime, opening graves, a mole's heap, a plugfish's whirl. Looks only.
import * as THREE from 'three';
import { flatMesh } from '../flat-mesh.js';
import * as graves from './graves.js';
import { WHIRL } from './plugfish.js';
import * as slime from './slime.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
const lie = g => g.rotateX(-Math.PI / 2);
const at = new THREE.Object3D(); // scratch

/** Under everyone's feet, and overlapping puddles read as one. */
function underfoot(mesh) {
  Object.assign(mesh.material, { depthTest: true, depthWrite: true, depthFunc: THREE.LessDepth });
  return mesh;
}

function newMounds(scene) {
  const look = { color: '#8a5a35', flatShading: true };
  const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.42), new THREE.MeshLambertMaterial(look), 80);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
}

/** Add one more, where `at` is, if there is room. */
function put(mesh) {
  if (mesh.count >= mesh.instanceMatrix.count) return;
  at.updateMatrix();
  mesh.setMatrixAt(mesh.count++, at.matrix);
}

export class TraceArt {
  #groundY;
  #slime;
  #rises;
  #mounds;
  #whirls;

  constructor({ scene, groundY }) {
    this.#groundY = groundY;
    const puddle = { color: '#7b2fd0', opacity: 0.6, max: 150 };
    this.#slime = underfoot(flatMesh(scene, lie(new THREE.CircleGeometry(1, 16)), puddle));
    const circle = { color: '#ff3fa4', opacity: 0.95, max: 24 };
    this.#rises = underfoot(flatMesh(scene, lie(new THREE.RingGeometry(0.62, 1, 20)), circle));
    this.#mounds = newMounds(scene);
    const foam = { color: '#e4f8ff', opacity: 0.75, max: 24 };
    this.#whirls = underfoot(flatMesh(scene, lie(new THREE.RingGeometry(0.9, 1, 32, 1, 0, 5)), foam));
  }

  /** @param {readonly Enemy[]} enemies */
  draw(enemies, time) {
    const meshes = [this.#slime, this.#rises, this.#mounds, this.#whirls];
    for (const m of meshes) m.count = 0;
    at.rotation.set(0, 0, 0);
    for (const p of slime.views()) {
      const left = slime.SLIME_LIFE - p.t;
      this.#lay(this.#slime, p, p.r * Math.min(1, p.t * 5 + 0.1, left * 2), 0.07);
    }
    for (const r of graves.views()) this.#lay(this.#rises, r, 0.35 + (0.6 * r.t) / r.T, 0.1);
    for (const e of enemies) if (e.st === 'whirl') this.#whirl(e, time);
    for (const e of enemies) if (e.kind === 'mole' && e.gone && !e.mode) this.#heap(e, time);
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  }

  /** `size` in metres, `h` above the floor. */
  #lay(mesh, { x, z }, size, h) {
    if (size <= 0) return;
    at.position.set(x, this.#groundY(x, z) + h, z);
    at.scale.set(size, 1, size);
    put(mesh);
  }

  /** Open rings that turn and close in on it. @param {Enemy} e */
  #whirl(e, time) {
    for (let i = 0; i < 4; i++) {
      at.rotation.set(0, -time * 9 - i, 0);
      this.#lay(this.#whirls, e, WHIRL.reach * (1 - ((time * 1.4 + i / 4) % 1)), 0.16);
    }
    at.rotation.set(0, 0, 0);
  }

  /** A rolling heap of earth over a mole. @param {Enemy} e */
  #heap(e, time) {
    const pace = e.st === 'rise' ? 26 : 11;
    for (let i = 0; i < 5; i++) {
      const turn = i * 1.257 + e.ph;
      const out = i ? 0.5 : 0;
      const jump = e.awake ? Math.abs(Math.sin(time * pace + i * 2)) * 0.16 : 0;
      at.position.set(e.x + Math.cos(turn) * out, e.y + (i ? 0.06 : 0.2) + jump, e.z + Math.sin(turn) * out);
      at.rotation.set(turn, i, time * (e.awake ? 2 : 0) + i);
      at.scale.setScalar(i ? 0.75 : 1.35);
      put(this.#mounds);
    }
  }
}
