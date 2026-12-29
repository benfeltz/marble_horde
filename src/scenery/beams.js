// The timber frame along the mines' tall walls: a picture that repeats, and follows the wall up and down. Only levels with it make anything.
import * as THREE from 'three';
import { corner, door, size, stone } from '../world/level.js';
import { TALL } from '../world/walls.js';
import { moodOf } from '../world/looks.js';

const BAY = 4; // metres one copy of the picture covers, its post in the middle. Torches hang halfway between posts
const PROUD = 0.06; // metres it stands out from the wall
const GATE = 3.2; // metres either side of the arena's gate without it

/** @param {import('../world/walls.js').Piece[]} pieces of tall wall */
export function beamShape(pieces) {
  const half = size() / 2;
  const gate = door();
  const points = [];
  const uv = [];
  for (const { i, j, left } of pieces) {
    if (gate && Math.hypot(i - half - gate.x, j - half - gate.z) < GATE) continue;
    const along = left ? j : i;
    const at = (t, up) =>
      left
        ? [i + 1 - half + PROUD, corner(i + 1, t) + up, t - half]
        : [t - half, corner(t, j + 1) + up, j + 1 - half + PROUD];
    const [a, b, c, d] = [at(along, 0), at(along + 1, 0), at(along + 1, TALL), at(along, TALL)];
    points.push(...a, ...b, ...c, ...a, ...c, ...d);
    const [u, w] = [(along - half) / BAY, (along + 1 - half) / BAY];
    uv.push(u, 0, w, 0, w, 1, u, 0, w, 1, u, 1);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return shape;
}

export class Beams {
  #shown;
  /** @type {THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null} */
  #mesh = null;

  /** @param {{scene: THREE.Scene, assets: any}} shown */
  constructor(shown) {
    this.#shown = shown;
  }

  get mesh() {
    return this.#mesh;
  }

  /** Put them up for this level, or take the last level's down. @param {import('../world/walls.js').Piece[]} pieces of tall wall, none for a level without beams */
  build(pieces) {
    const { scene, assets } = this.#shown;
    if (this.#mesh) {
      scene.remove(this.#mesh);
      this.#mesh.geometry.dispose();
      this.#mesh.material.dispose();
      this.#mesh = null;
    }
    const map = assets.texture('sprite.beams');
    if (!map || !pieces.length) return;
    map.wrapS = THREE.RepeatWrapping;
    const color = new THREE.Color('#fff4e6').multiplyScalar(moodOf(stone()).timber);
    const look = { map, color, alphaTest: 0.4, side: THREE.DoubleSide };
    this.#mesh = new THREE.Mesh(beamShape(pieces), new THREE.MeshBasicMaterial(look));
    this.#mesh.renderOrder = -2; // with the walls, before the torches
    scene.add(this.#mesh);
  }
}
