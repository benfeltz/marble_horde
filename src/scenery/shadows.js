// Soft round shadows under cut-out pictures, laid flat on the slope.
import * as THREE from 'three';
import { ground, inPit, isFloor } from '../world/level.js';

const MOST = 360;
const UP = new THREE.Vector3(0, 1, 0);

export class Shadows {
  #mesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#1f1a45', transparent: true, opacity: 0.26, depthWrite: false }),
    MOST,
  );
  #count = 0;
  #slope = new THREE.Vector3();
  #spot = new THREE.Object3D();

  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.#mesh.frustumCulled = false;
    this.#mesh.count = 0;
    this.#mesh.renderOrder = 1;
    scene.add(this.#mesh);
  }

  /** Every picture starts with none. */
  begin() {
    this.#count = 0;
  }

  /** @param {number} x @param {number} z @param {number} r metres */
  add(x, z, r) {
    if (this.#count >= MOST || !isFloor(x, z) || inPit(x, z)) return;
    const g = ground(x, z);
    this.#slope.set(-g.gx, 1, -g.gz).normalize();
    this.#spot.position.set(x, g.h, z).addScaledVector(this.#slope, 0.06);
    this.#spot.quaternion.setFromUnitVectors(UP, this.#slope);
    this.#spot.scale.setScalar(r);
    this.#spot.updateMatrix();
    this.#mesh.setMatrixAt(this.#count++, this.#spot.matrix);
  }

  end() {
    this.#mesh.count = this.#count;
    this.#mesh.instanceMatrix.needsUpdate = true;
  }
}
