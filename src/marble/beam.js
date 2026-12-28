// The beam: soft light on the ground, pointing where you push. Longer with more push, ember orange once you're fast enough to smash.
import * as THREE from 'three';

const STEPS = 12; // along its length
const SHORTEST = 1.4; // metres
const LONGER = 3.8; // metres more at full push
const PALE = new THREE.Color('#fffbe8');
const EMBER = new THREE.Color('#ff6a1f');

/** Three points across at every step: bright in the middle, nothing at the edges, fading to the far end. */
function newMesh() {
  const g = new THREE.BufferGeometry();
  const points = (STEPS + 1) * 3;
  const colour = new Float32Array(points * 4).fill(1);
  const index = [];
  for (let j = 0; j <= STEPS; j++) {
    const along = j / STEPS;
    colour[(j * 3 + 1) * 4 + 3] = Math.min(1, along * 5) * (1 - along) ** 0.75;
    colour[j * 12 + 3] = colour[j * 12 + 11] = 0;
    if (j === STEPS) break;
    for (const a of [j * 3, j * 3 + 1]) index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(colour, 4));
  g.setIndex(index);
  const look = { vertexColors: true, transparent: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false };
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial(look));
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

export class Beam {
  #mesh = newMesh();
  #groundY;

  /** `groundY(x, z)` is the height to draw things at. @param {{scene: THREE.Scene, groundY: (x: number, z: number) => number}} shown */
  constructor({ scene, groundY }) {
    this.#groundY = groundY;
    scene.add(this.#mesh);
  }

  get mesh() {
    return this.#mesh;
  }

  /** `push`: right and up on screen. `size`: of the marble, 1 without upgrades. @param {{x: number, z: number}} marble @param {{push: {x: number, y: number}, radius: number, size: number, isFast: boolean, isShown: boolean}} now */
  draw(marble, { push, radius, size, isFast, isShown }) {
    const far = Math.hypot(push.x, push.y);
    const power = Math.min(1, far);
    this.#mesh.visible = isShown && power > 0.03;
    if (!this.#mesh.visible) return;
    const ux = ((push.x - push.y) / far) * Math.SQRT1_2; // the same turn from screen to floor as the marble's
    const uz = ((-push.x - push.y) / far) * Math.SQRT1_2;
    const { position } = this.#mesh.geometry.attributes;
    for (let j = 0; j <= STEPS; j++) {
      const along = j / STEPS;
      const out = radius * 0.7 + along * (SHORTEST + power * LONGER);
      const wide = (0.8 - 0.35 * along) * size;
      for (const side of [-1, 0, 1]) {
        const x = marble.x + ux * out - uz * side * wide;
        const z = marble.z + uz * out + ux * side * wide;
        position.setXYZ(j * 3 + side + 1, x, this.#groundY(x, z) + 0.08, z);
      }
    }
    position.needsUpdate = true;
    this.#mesh.material.color.lerp(isFast ? EMBER : PALE, 0.15);
    this.#mesh.material.opacity = 0.7 + 0.3 * power;
  }
}
