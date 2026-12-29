// The torches on the tall walls, and the glow in the air round every fire. Without the picture you get just the glow.
import * as THREE from 'three';
import { corner, door, gutters, mood, size } from '../world/level.js';
import { radial } from './gradients.js';
import { TALL, neighbours } from '../world/walls.js';

/** @typedef {import('./stone.js').Lamp} Lamp */

const SIZE = 3.7; // metres, the picture's width
const PLATE = [200 / 512, 1 - 383 / 512]; // where in the picture it is fixed to the wall, and where it burns
const FIRE = [283 / 512, 1 - 265 / 512];
const [MOST, MOST_GLOWS] = [90, 130];
const EVERY = 8; // metres
const ONE = new THREE.Vector3(1, 1, 1);

/** Upright pictures that face the camera, which never turns. */
export const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 4, Math.PI / 4, 0, 'YXZ'));
const RIGHT = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
const UP = new THREE.Vector3(0, 1, 0).applyQuaternion(FACING);

/** From where water comes out of the wall to a piece of it, metres. @param {import('../../types/world').Gutter} g @param {import('../world/walls.js').Piece} piece @returns {[number, number]} */
function fromPipe(g, { i, j, left }) {
  const half = size() / 2;
  const [x, z] = left ? [i + 1 - half, j + 0.5 - half] : [i + 0.5 - half, j + 1 - half];
  return [x - (g.dx ? g.x0 : (g.x0 + g.x1) / 2), z - (g.dz ? g.z0 : (g.z0 + g.z1) / 2)];
}

/** Where the plates go: every eight metres, away from corners and from the arena's gate, and fewer where it is dark. @param {import('../world/walls.js').Piece[]} pieces of tall wall */
export function torchSpots(pieces) {
  const HALF = size() / 2;
  const has = neighbours(pieces);
  const gate = door();
  const { torchOf } = mood();
  const spots = [];
  for (const piece of pieces) {
    const { i, j, left } = piece;
    const along = left ? j - HALF : i - HALF;
    if (gate && Math.hypot(i - HALF - gate.x, j - HALF - gate.z) < 4.5) continue;
    if (gutters().some(g => g.pipe && Math.hypot(...fromPipe(g, piece)) < 2.5)) continue;
    if (((along % EVERY) + EVERY) % EVERY !== EVERY / 2 || !has(piece, [-1, 1])) continue;
    const foot = ((left ? corner(i + 1, j) : corner(i, j + 1)) + corner(i + 1, j + 1)) / 2;
    const y = foot + TALL * 0.52;
    const at = left ? [i - HALF + 1, y, along + 0.5] : [along + 0.5, y, j - HALF + 1]; // on the wall's face
    spots.push({ left, at: new THREE.Vector3(...at) });
  }
  return spots.filter((_, k) => k % torchOf === 0);
}

/** Drawn where it is, but sorted as if `by` metres nearer, so it doesn't sink into the wall. */
export function inFront(material, by) {
  const { onBeforeCompile, customProgramCacheKey } = material;
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>\nvec4 nz=projectionMatrix*(mvPosition+vec4(0.,0.,${by.toFixed(2)},0.));gl_Position.z=nz.z/nz.w*gl_Position.w;`,
    );
  };
  material.customProgramCacheKey = () => customProgramCacheKey.call(material) + 'front' + by;
  return material;
}

/** One picture, its plate at the origin. `way`: -1 mirrors it for the other wall. */
function card(way) {
  const [x0, x1] = [-PLATE[0] * SIZE * way, (1 - PLATE[0]) * SIZE * way];
  const [y0, y1] = [-PLATE[1] * SIZE, (1 - PLATE[1]) * SIZE];
  const corners = [x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y0, 0, x1, y1, 0, x0, y1, 0];
  const uv = [0.75, 0, 1, 0, 1, 1, 0.75, 0, 1, 1, 0.75, 1]; // the last quarter of the sheet; the rest are columns
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const look = { alphaTest: 0.4, alphaToCoverage: true, depthWrite: false, side: THREE.DoubleSide };
  const mesh = new THREE.InstancedMesh(g, inFront(new THREE.MeshBasicMaterial(look), 1.1), MOST);
  mesh.renderOrder = -1; // right after the walls, so they stay behind whatever is in the room
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

function newGlows() {
  const map = radial(
    64,
    [32, 32, 0],
    [32, 32, 32],
    [
      [0, 'rgba(255,190,90,.75)'],
      [0.35, 'rgba(255,130,40,.28)'],
      [1, 'rgba(255,90,20,0)'],
    ],
  );
  const look = { map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    inFront(new THREE.MeshBasicMaterial(look), 1.3),
    MOST_GLOWS,
  );
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 2;
  return mesh;
}

/** How bright the k-th fire burns, about 1. */
export const burning = (time, k) => 1 + 0.07 * Math.sin(time * 11 + k * 2.1) + 0.05 * Math.sin(time * 17.3 + k * 4.7);

export class Torches {
  /** The cards of the left walls, then of the right ones. */
  #cards = new THREE.Group();
  #glows = newGlows();
  #glow = new THREE.Object3D(); // made once: three.js draws a random number for every new object, which would change how a run plays
  #assets;

  /** @param {{scene: THREE.Scene, assets: any}} shown */
  constructor({ scene, assets }) {
    this.#assets = assets;
    this.#cards.add(card(1), card(-1));
    scene.add(this.#cards, this.#glows);
  }

  get cards() {
    return this.#cards;
  }

  /** Hang them for this level. @param {import('../world/walls.js').Piece[]} pieces of tall wall @returns {Lamp[]} */
  hang(pieces) {
    const spots = torchSpots(pieces);
    const picture = this.#assets.texture('sprite.decor');
    const matrix = new THREE.Matrix4();
    this.#cards.children.forEach((child, k) => {
      const mesh = /** @type {THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>} */ (child);
      const mine = spots.filter(s => s.left === !k);
      if (picture && !mesh.material.map) {
        mesh.material.map = picture;
        mesh.material.needsUpdate = true;
      }
      mesh.count = picture ? Math.min(MOST, mine.length) : 0;
      for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, matrix.compose(mine[i].at, FACING, ONE));
      mesh.instanceMatrix.needsUpdate = true;
    });
    return spots.map(({ at, left }) => {
      const fire = at
        .clone()
        .addScaledVector(RIGHT, (FIRE[0] - PLATE[0]) * SIZE * (left ? 1 : -1))
        .addScaledVector(UP, (FIRE[1] - PLATE[1]) * SIZE);
      return { x: at.x + (left ? 1 : 0.2), y: at.y + 1.3, z: at.z + (left ? 0.2 : 1), r: 8.5, fire };
    });
  }

  /** @param {Lamp[]} lamps @param {THREE.Quaternion} facing the camera @param {(k: number) => number} bright how brightly the k-th fire burns, about 1 */
  draw(lamps, facing, bright) {
    const glow = this.#glow;
    glow.quaternion.copy(facing);
    const count = Math.min(MOST_GLOWS, lamps.length);
    for (let i = 0; i < count; i++) {
      glow.position.copy(lamps[i].fire);
      glow.scale.setScalar((lamps[i].big ? 4.6 : 3.4) * bright(i * 1.7));
      glow.updateMatrix();
      this.#glows.setMatrixAt(i, glow.matrix);
    }
    this.#glows.count = count;
    this.#glows.instanceMatrix.needsUpdate = true;
  }
}
