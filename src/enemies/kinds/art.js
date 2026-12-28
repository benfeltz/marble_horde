// Draws the special enemies: which picture each shows, and what they leave on the floor (slime, opening graves, a mole's heap). Looks only. Toads and turrets are drawn in `render` in main.js.
import * as THREE from 'three';
import { stride } from '../../sprites.js';
import { flatMesh } from '../flat-mesh.js';
import * as graves from './graves.js';
import * as slime from './slime.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** What to show: which walking frame (0 to 2), how far off the floor, and how far it leans in radians. @typedef {[number, number, number]} Pose */

/* ---------- Poses. `dt` is the time since the last picture ---------- */

/** Up as the legs pass, rocking from foot to foot. `length`: of a step, against its size. @returns {Pose} */
function walk(e, dt, length, fast = false) {
  const frame = stride(e, dt, length * e.s);
  const a = (Math.PI / 2) * ((e.wk ?? 0) - 0.5);
  if (e.still >= 0.1) return [0, 0, 0];
  const lift = Math.abs(Math.sin(a)) * (fast ? 0.22 : 0.1);
  return [fast ? 1 + (Math.floor(e.wk) & 1) : frame, lift, Math.cos(a) * 0.06];
}

const reel = (e, time) => Math.sin(time * 9 + e.ph) * 0.13;
const isReeling = e => e.stun > 0 && e.awake;

/** @type {Record<string, (e: Enemy, dt: number, time: number) => Pose>} */
const POSE = {
  knight(e, dt, time) {
    if (e.mode) return [1, 0, 0];
    return isReeling(e) ? [0, 0, reel(e, time)] : walk(e, dt, 1.5);
  },
  ram(e, dt, time) {
    const walking = walk(e, dt, e.st === 'run' ? 2.4 : 1.6, true);
    if (e.mode) return [1, 0, 0];
    if (isReeling(e)) return [0, 0, reel(e, time)];
    return e.wind > 0 ? [2, 0, Math.sin(time * 40) * 0.05] : walking; // shakes before it charges
  },
  spider(e, dt) {
    const [, lift] = walk(e, dt, 0.8);
    if (e.mode || e.st === 'leap') return [2, 0, 0];
    return e.st === 'crouch' || isReeling(e) ? [1, 0, 0] : [0, lift * 0.8, 0];
  },
  mole(e, dt, time) {
    const isFresh = e.st === 'up' && e.tm > 1.9;
    return e.mode || isFresh ? [1, 0, 0] : [2, 0, reel(e, time) * 0.5];
  },
  snake(e, dt) {
    stride(e, dt, 1.8 * e.s);
    if (e.mode) return [2, 0, 0];
    return [e.still < 0.1 ? 1 + (Math.floor(e.wk / 2) & 1) : 0, 0, 0];
  },
  caller(e, dt, time) {
    stride(e, dt, 2);
    const casting = e.st === 'cast' || e.mode;
    return [casting ? 2 : e.still < 0.1 ? 1 : 0, 0.12 + Math.sin(time * 3 + e.ph) * 0.08, 0]; // floats
  },
};
export const poseOf = (e, dt, time) => POSE[e.kind](e, dt, time);

/* ---------- On the floor ---------- */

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

export class SpecialArt {
  #groundY;
  #slime;
  #rises;
  #mounds;

  constructor({ scene, groundY }) {
    this.#groundY = groundY;
    const puddle = { color: '#7b2fd0', opacity: 0.6, max: 150 };
    this.#slime = underfoot(flatMesh(scene, lie(new THREE.CircleGeometry(1, 16)), puddle));
    const circle = { color: '#ff3fa4', opacity: 0.95, max: 24 };
    this.#rises = underfoot(flatMesh(scene, lie(new THREE.RingGeometry(0.62, 1, 20)), circle));
    this.#mounds = newMounds(scene);
  }

  /** @param {readonly Enemy[]} enemies */
  draw(enemies, time) {
    const meshes = [this.#slime, this.#rises, this.#mounds];
    for (const m of meshes) m.count = 0;
    at.rotation.set(0, 0, 0);
    for (const p of slime.views()) {
      const left = slime.SLIME_LIFE - p.t;
      this.#lay(this.#slime, p, p.r * Math.min(1, p.t * 5 + 0.1, left * 2), 0.07);
    }
    for (const r of graves.views()) this.#lay(this.#rises, r, 0.35 + (0.6 * r.t) / r.T, 0.1);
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
