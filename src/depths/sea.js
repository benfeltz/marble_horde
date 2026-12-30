// The view under the platforms of the depths: a sea of lava, with jagged rocks standing in it and embers rising round you.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Embers, lavaLake } from '../scenery/lava.js';
import { isOverLava, rooms, size } from '../world/level.js';
import { roughness } from './shapes.js';

const BELOW = 11; // metres under the lowest platform
const BEYOND = 260; // metres of sea more than the floor: from the first platform, high above it, you see far
const [EVERY, MOVED] = [17, 13]; // metres from rock to rock, and how far one can be off its place
const [SMALL, BIG] = [8, 17]; // metres wide
const SHAPE = 0.75; // how tall the picture is for its width
const FACING = Math.PI / 4; // the camera's: it never turns

/** One of the four painted rocks, standing upright. @param {number} x @param {number} z @param {number} wide @param {number} which 0 to 3 */
function rock(x, z, wide, which) {
  const tall = wide * SHAPE * Math.SQRT2; // seen from above, so it looks its real height
  const card = new THREE.PlaneGeometry(wide, tall)
    .translate(0, tall * 0.46, 0)
    .rotateY(FACING)
    .translate(x, 0, z);
  const { uv } = card.attributes;
  const [column, row] = [which % 2, which >> 1];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + column) / 2, (uv.getY(i) + row) / 2);
  return card;
}

/** Rocks all over the sea, from the back to the front. */
export function rocksShape() {
  const far = size() / 2 + 30;
  const places = [];
  for (let x = -far; x < far; x += EVERY)
    for (let z = -far; z < far; z += EVERY) {
      const by = k => roughness(x + k, z - k);
      places.push({
        x: x + by(1) * MOVED,
        z: z + by(2) * MOVED,
        wide: SMALL + (BIG - SMALL) * by(3) ** 2,
        which: Math.floor(by(4) * 4),
      });
    }
  places.sort((p, q) => p.x + p.z - q.x - q.z);
  const cards = places.map(({ x, z, wide, which }) => rock(x, z, wide, which));
  const shape = mergeGeometries(cards);
  for (const card of cards) card.dispose();
  return shape;
}

export class Sea {
  #shown;
  #time = { value: 0 };
  #group = new THREE.Group();
  /** Made for the first level over lava. @type {{lake: THREE.Mesh, embers: Embers} | null} */
  #parts = null;
  /** @type {THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null} */
  #rocks = null;

  /** @param {{scene: THREE.Scene, assets: any}} shown */
  constructor(shown) {
    this.#shown = shown;
  }

  /** What it draws with, for tests. */
  get meshes() {
    return this.#group.visible && this.#parts ? this.#group.children : [];
  }

  /** This level's, if it has one. */
  fill() {
    this.#group.visible = isOverLava();
    if (!this.#group.visible) return;
    if (!this.#parts) {
      this.#parts = {
        lake: lavaLake(size() + BEYOND, [999, 1000], this.#time, 0.8),
        embers: new Embers({ count: 60, wide: 44, rises: 18 }),
      };
      this.#group.add(this.#parts.lake, this.#parts.embers.mesh);
      this.#shown.scene.add(this.#group);
    }
    this.#group.position.y = Math.min(...rooms().map(room => room.y)) - BELOW;
    this.#stand();
  }

  /** The rocks, once their picture is there. */
  #stand() {
    if (this.#rocks) {
      this.#group.remove(this.#rocks);
      this.#rocks.geometry.dispose();
      this.#rocks.material.dispose();
      this.#rocks = null;
    }
    const map = this.#shown.assets.texture('sprite.crags');
    if (!map) return;
    this.#rocks = new THREE.Mesh(
      rocksShape(),
      new THREE.MeshBasicMaterial({ map, transparent: true, color: '#a58c9c' }),
    );
    this.#rocks.renderOrder = -3;
    this.#rocks.material.depthWrite = false; // they are in order already
    this.#group.add(this.#rocks);
  }

  /** @param {number} time 0 to hold it still @param {{x: number, y: number, z: number}} marble */
  draw(time, marble) {
    if (!this.#group.visible || !this.#parts) return;
    this.#time.value = time;
    const { mesh } = this.#parts.embers;
    const up = marble.y - this.#group.position.y - BELOW;
    mesh.position.set(marble.x, Math.max(0, up), marble.z); // round the platform you are on, however high
    this.#parts.embers.draw(time, 0);
  }
}
