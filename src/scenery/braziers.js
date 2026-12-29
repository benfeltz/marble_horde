// The braziers: big fires just outside the far corners of each room, where they can't block the view or a roll.
import * as THREE from 'three';
import { hasRooms, isFloor, isSlope, rooms, size, stone } from '../world/level.js';
import { isMine } from '../world/looks.js';

const MOST = 40;
const HEIGHT = 8; // metres
const OUT = 2; // metres beyond the corner
const SUNK = 3.6; // metres its foot is below the floor

/** Where they stand, `[x, y, z]`. None in the mines: with bridges and open drops beside the rooms they would hang in the air. */
export function brazierSpots() {
  if (isMine(stone())) return [];
  const HALF = size() / 2 + OUT;
  const corner = (m, x, z) => [m.cx + x * (m.hx + OUT), m.y, m.cz + z * (m.hz + OUT)];
  let spots;
  if (isSlope()) spots = rooms().map(m => corner(m, -1, -1));
  else if (hasRooms()) spots = rooms().flatMap(m => [corner(m, -1, -1), corner(m, 1, -1), corner(m, -1, 1)]);
  else spots = [[-HALF, 0, -HALF], [HALF, 0, -HALF], [-HALF, 0, HALF]]; // prettier-ignore
  return spots.filter(([x, , z]) => !isFloor(x, z)).slice(0, MOST);
}

export class Braziers {
  #scene;
  #assets;
  /** @type {THREE.InstancedMesh | null} there are none without a picture or a model */
  #mesh = null;

  /** @param {{scene: THREE.Scene, assets: any}} shown */
  constructor({ scene, assets }) {
    this.#scene = scene;
    this.#assets = assets;
  }

  get mesh() {
    return this.#mesh;
  }

  #make() {
    const map = this.#assets.texture('sprite.brazier');
    const model = map ? null : this.#assets.geometry('prop.brazier');
    if (!map && !model) return;
    if (map) {
      const width = (HEIGHT * Math.SQRT1_2 * map.image.width) / map.image.height; // drawn as seen from above, so an upright card is stretched back to full height
      this.#mesh = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(width, HEIGHT).translate(0, HEIGHT / 2, 0).rotateY(Math.PI / 4),
        new THREE.MeshBasicMaterial({ map, alphaTest: 0.35, alphaToCoverage: true }),
        MOST,
      );
    } else {
      this.#mesh = new THREE.InstancedMesh(model.geometry, model.material, MOST);
      this.#mesh.castShadow = true;
    }
    this.#mesh.frustumCulled = false;
    this.#scene.add(this.#mesh);
  }

  /** Stand them round this level. @returns {import('./stone.js').Lamp[]} */
  place() {
    if (!this.#mesh) this.#make();
    if (!this.#mesh) return [];
    const spots = brazierSpots();
    const matrix = new THREE.Matrix4();
    spots.forEach(([x, y, z], i) => this.#mesh.setMatrixAt(i, matrix.makeTranslation(x, y - SUNK, z)));
    this.#mesh.count = spots.length;
    this.#mesh.instanceMatrix.needsUpdate = true;
    return spots.map(([x, y, z]) => {
      const fire = new THREE.Vector3(x, y - SUNK + 6.6, z);
      return { x: x + 1.6, y: y - SUNK + 5.2, z: z + 1.6, r: 11, fire, big: true };
    });
  }
}
