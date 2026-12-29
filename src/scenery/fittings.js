// What is on the sewers' tall walls: drains, hatches and pipes, between the torches. Pictures flat on the wall; nothing without them.
import * as THREE from 'three';
import { corner, door, gutters, mood, size } from '../world/level.js';
import { TALL, neighbours } from '../world/walls.js';
import { torchSpots } from './torches.js';

const KINDS = 4; // in the sheet, side by side: barred drain, open pipe, hatch, two pipes with a valve
const PIPE = 1;
const WIDE = 1.42; // metres; as tall as the wall
/** Which comes next along a wall. */
const TURN = [0, 3, 2, 0, 3];
const EVERY = 4; // metres
const PROUD = 0.05; // metres it stands out from the wall
const GATE = 4; // metres either side of the arena's gate without any

/** Where a piece of tall wall is, metres. @param {import('../world/walls.js').Piece} piece */
function middleOf({ i, j, left }) {
  const half = size() / 2;
  return left ? [i + 1 - half, j + 0.5 - half] : [i + 0.5 - half, j + 1 - half];
}

/** The pipe the water in a room comes out of is on this piece. @param {import('../world/walls.js').Piece} piece */
const isOverWater = piece => {
  const [x, z] = middleOf(piece);
  return gutters().some(g => {
    if (!g.pipe || !!g.dx !== piece.left) return false;
    return (
      Math.abs(g.dx ? x - g.x0 : z - g.z0) < 0.1 && Math.abs(g.dx ? z - (g.z0 + g.z1) / 2 : x - (g.x0 + g.x1) / 2) < 0.1
    );
  });
};

/** A pipe where water comes from, and something every few metres where the wall is straight and has no torch. `kind`: its place in the sheet. @param {import('../world/walls.js').Piece[]} pieces of tall wall */
export function fittingSpots(pieces) {
  const has = neighbours(pieces);
  const torches = torchSpots(pieces).map(spot => spot.at);
  const pipes = pieces.filter(isOverWater);
  const taken = [...torches.map(({ x, z }) => [x, z, 1]), ...pipes.map(pipe => [...middleOf(pipe), 2])];
  const gate = door();
  if (gate) taken.push([gate.x, gate.z, GATE]);
  const others = pieces.filter(piece => {
    const along = (piece.left ? piece.j : piece.i) - size() / 2;
    if (along % EVERY || !has(piece, [-1, 1])) return false;
    const [x, z] = middleOf(piece);
    return !taken.some(([a, b, metres]) => Math.hypot(x - a, z - b) < metres);
  });
  return [
    ...pipes.map(piece => ({ ...piece, kind: PIPE })),
    ...others.map((piece, k) => ({ ...piece, kind: TURN[k % TURN.length] })),
  ];
}

/** @param {ReturnType<typeof fittingSpots>} spots */
export function fittingShape(spots) {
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

export class Fittings {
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
    const map = assets.texture('sprite.sewerwalls');
    const spots = map ? fittingSpots(pieces) : [];
    if (!spots.length) return;
    const color = new THREE.Color('#ffffff').multiplyScalar(mood().fittings);
    const look = { map, color, alphaTest: 0.4, side: THREE.DoubleSide };
    this.#mesh = new THREE.Mesh(fittingShape(spots), new THREE.MeshBasicMaterial(look));
    this.#mesh.renderOrder = -2; // with the walls, before the torches
    scene.add(this.#mesh);
  }
}
