// The arena's gate, on a tall wall of a side room: dark until the room is clear, a heap of rubble once used. Three painted ones take turns.
import * as THREE from 'three';
import { door, exitRoom, hangDoor, isDoorOpen, isDoorUsed, nearPit, roomAt, rooms, size } from '../world/level.js';
import { paintedParts, plainParts, turnTo } from './gate-parts.js';
import { neighbours } from './walls.js';

const LOOKS = 3;
const WIDE = [-3, -2, -1, 1, 2, 3]; // the pieces of wall it needs beside it

/** Where a gate can hang: a wide stretch of tall wall in a side room, with no hole in front. @param {import('./walls.js').Piece[]} pieces */
export function gateSpots(pieces) {
  const HALF = size() / 2;
  const has = neighbours(pieces);
  const spots = [];
  for (const piece of pieces) {
    const { i, j, left } = piece;
    const [x, z] = left ? [i - HALF + 1, j - HALF + 0.5] : [i - HALF + 0.5, j - HALF + 1];
    const [inX, inZ] = left ? [1, 0] : [0, 1]; // into the room
    const room = rooms()[roomAt(x + inX / 2, z + inZ / 2)];
    if (!room || !room.id || room === exitRoom()) continue;
    if (has(piece, WIDE) && !nearPit(x + 3 * inX, z + 3 * inZ, 1.5)) spots.push({ x, z, left, id: room.id });
  }
  return spots;
}

export class Gate {
  #assets;
  #group = new THREE.Group();
  #plain = plainParts();
  /** @type {ReturnType<typeof paintedParts> | null} */
  #painted = null;
  #next = Date.now() % LOOKS;

  /** @param {{scene: THREE.Scene, assets: any}} shown */
  constructor({ scene, assets }) {
    this.#assets = assets;
    const { posts, top, gem, veil } = this.#plain;
    this.#group.add(...posts, top, gem, veil);
    this.#group.visible = false;
    scene.add(this.#group);
  }

  /** `wanted`: look for a place, if this level has no gate yet. @param {boolean} wanted @param {import('./walls.js').Piece[]} pieces of tall wall */
  hang(wanted, pieces) {
    if (wanted && !door()) {
      const spots = gateSpots(pieces);
      if (spots.length) hangDoor(spots[(Math.random() * spots.length) | 0], this.#next++ % LOOKS);
    }
    const at = door();
    this.#group.visible = !!at;
    if (!at) return;
    this.#group.position.set(at.x, at.y - 0.25, at.z);
    this.#group.rotation.y = at.left ? Math.PI / 2 : 0;
    this.#setFallen(isDoorUsed());
    this.#paint();
    if (this.#painted) turnTo(this.#painted, at.look, isDoorUsed());
  }

  /** Of a used plain one, the top has come down. */
  #setFallen(isUsed) {
    const { top, gem, veil } = this.#plain;
    gem.visible = veil.visible = !isUsed;
    if (isUsed) top.position.set(0.5, 0.45, 0.9);
    else top.position.set(0, 3.8, 0);
    top.rotation.z = isUsed ? 0.12 : 0;
  }

  /** Once the pictures have loaded they replace the boxes. */
  #paint() {
    const map = this.#assets.texture('sprite.gates');
    const swirl = this.#assets.texture('sprite.swirl');
    if (map && swirl && !this.#painted) {
      const { stone, gems, heap, thick, pools, halo } = (this.#painted = paintedParts(map, swirl));
      this.#group.add(stone, gems, heap, thick, ...pools, halo);
    }
    if (!this.#painted) return;
    const { posts, top, gem, veil } = this.#plain;
    for (const m of [...posts, top, gem, veil]) m.visible = false;
  }

  /** Every mesh of it. */
  get parts() {
    const { posts, top, gem, veil } = this.#plain;
    return { ...this.#painted, plain: [...posts, top, gem, veil] };
  }

  /** @param {number} time stands still for those who want less motion */
  draw(time) {
    if (!this.#group.visible) return;
    const isOpen = isDoorOpen();
    const beat = Math.sin(time * 4);
    const bright = isOpen ? 1 + 0.12 * beat : 0.28;
    const { gem, veil } = this.#plain;
    veil.material.color.setScalar(bright);
    gem.material.color.set('#c46bff').multiplyScalar(isOpen ? 1 : 0.4);
    gem.rotation.y = time * 1.5;
    if (!this.#painted) return;
    const { gems, halo, pools } = this.#painted;
    gems.visible = halo.visible = isOpen;
    gems.material.color.setScalar(bright);
    halo.material.opacity = 0.7 + 0.3 * beat;
    pools.forEach((pool, i) => {
      pool.visible = !isDoorUsed() && i === door().look;
      pool.material.color.setScalar(isOpen ? 1.05 + 0.1 * beat : 0.2);
      if (pool.visible) pool.material.map.rotation = isOpen ? -time * 1.1 : 0;
    });
  }
}
