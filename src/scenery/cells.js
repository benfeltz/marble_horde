// What hangs on the dark dungeon's tall walls: barred cells, iron doors and chains, between the torches. Pictures flat on the wall; nothing without them.
import * as THREE from 'three';
import { corner, door, mood, size } from '../world/level.js';
import { TALL, neighbours } from '../world/walls.js';
import { torchSpots } from './torches.js';

const KINDS = 4; // in the sheet, side by side: barred cell, shackles, iron door, hook
const WIDE = 1.42; // metres; as tall as the wall
/** Which comes next along a wall. */
const TURN = [0, 1, 2, 0, 3];
const EVERY = 4; // metres
const PROUD = 0.05; // metres it stands out from the wall
const GATE = 4; // metres either side of the arena's gate without any

/** Where there is room for one: straight wall, with no torch on it. `kind`: its place in the sheet. @param {import('../world/walls.js').Piece[]} pieces of tall wall */
export function cellSpots(pieces) {
  const half = size() / 2;
  const has = neighbours(pieces);
  const gate = door();
  const torches = torchSpots(pieces).map(spot => spot.at);
  const isNear = (x, z, thing, metres) => Math.hypot(x - thing.x, z - thing.z) < metres;
  return pieces
    .filter(piece => {
      const { i, j, left } = piece;
      if (((left ? j : i) - half) % EVERY || !has(piece, [-1, 1])) return false;
      const [x, z] = left ? [i + 1 - half, j + 0.5 - half] : [i + 0.5 - half, j + 1 - half];
      return !(gate && isNear(x, z, gate, GATE)) && !torches.some(torch => isNear(x, z, torch, 1));
    })
    .map((piece, k) => ({ ...piece, kind: TURN[k % TURN.length] }));
}

/** @param {ReturnType<typeof cellSpots>} spots */
export function cellShape(spots) {
  const half = size() / 2;
  const points = [];
  const uv = [];
  for (const { i, j, left, kind } of spots) {
    const middle = (left ? j : i) + 0.5;
    const foot = t => {
      const [a, b] = [Math.floor(middle), Math.floor(middle) + 1];
      const height = n => (left ? corner(i + 1, n) : corner(n, j + 1));
      return height(a) + (height(b) - height(a)) * (t - a); // on along the slope it hangs on
    };
    const at = (t, up) =>
      left ? [i + 1 - half + PROUD, foot(t) + up, t - half] : [t - half, foot(t) + up, j + 1 - half + PROUD];
    const [from, to] = [middle - WIDE / 2, middle + WIDE / 2];
    const [a, b, c, d] = [at(from, 0), at(to, 0), at(to, TALL), at(from, TALL)];
    points.push(...a, ...b, ...c, ...a, ...c, ...d);
    const [u, w] = [kind / KINDS, (kind + 1) / KINDS];
    uv.push(u, 0, w, 0, w, 1, u, 0, w, 1, u, 1);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return shape;
}

export class Cells {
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

  /** Put them up for this level, or take the last level's down. @param {import('../world/walls.js').Piece[]} pieces of tall wall, none for a level without cells */
  build(pieces) {
    const { scene, assets } = this.#shown;
    if (this.#mesh) {
      scene.remove(this.#mesh);
      this.#mesh.geometry.dispose();
      this.#mesh.material.dispose();
      this.#mesh = null;
    }
    const map = assets.texture('sprite.cells');
    const spots = map ? cellSpots(pieces) : [];
    if (!spots.length) return;
    const color = new THREE.Color('#ffffff').multiplyScalar(mood().cells);
    const look = { map, color, alphaTest: 0.4, side: THREE.DoubleSide };
    this.#mesh = new THREE.Mesh(cellShape(spots), new THREE.MeshBasicMaterial(look));
    this.#mesh.renderOrder = -2; // with the walls, before the torches
    scene.add(this.#mesh);
  }
}
