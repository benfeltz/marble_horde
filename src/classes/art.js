// Draws arrows, fireballs and the shield's bubble.
import * as THREE from 'three';
import { shieldLeft } from './ability.js';
import * as shots from './shots.js';

const at = new THREE.Object3D();
const flat = color => new THREE.MeshBasicMaterial({ color });

export class ClassArt {
  #arrows;
  #balls;
  #bubble;

  constructor(scene) {
    const cone = new THREE.ConeGeometry(0.22, 1.9, 6).rotateX(Math.PI / 2);
    this.#arrows = new THREE.InstancedMesh(cone, flat('#0c8a5b'), 12);
    this.#balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 14, 10), flat('#ff5a1a'), 6);
    for (const mesh of [this.#arrows, this.#balls]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
    }
    const glass = { color: '#2447e0', transparent: true, opacity: 0.28, depthWrite: false };
    this.#bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial(glass));
    this.#bubble.visible = false;
    scene.add(this.#bubble);
  }

  /** @param {{x: number, y: number, z: number}} marble @param {number} radius */
  draw(marble, radius) {
    const flying = shots.views();
    place(this.#arrows, flying.filter(s => s.k === 'arrow')); // prettier-ignore
    place(this.#balls, flying.filter(s => s.k === 'ball')); // prettier-ignore
    const left = shieldLeft();
    this.#bubble.visible = left > 0 && (left > 0.7 || Math.floor(left * 12) % 2 === 0); // blinks before it goes
    this.#bubble.position.set(marble.x, marble.y, marble.z);
    this.#bubble.scale.setScalar(radius + 0.55);
  }
}

/** As many as there are places for. */
function place(mesh, list) {
  const count = Math.min(list.length, mesh.instanceMatrix.count);
  for (let i = 0; i < count; i++) {
    const s = list[i];
    at.position.set(s.x, s.y, s.z);
    at.rotation.set(0, s.k === 'arrow' ? Math.atan2(s.vx, s.vz) : 0, 0);
    at.updateMatrix();
    mesh.setMatrixAt(i, at.matrix);
  }
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
}
