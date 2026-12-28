// Draws the small marbles and the flames.
import * as THREE from 'three';
import { clamp } from '../util.js';
import * as fires from './fires.js';
import { skill } from './levels.js';
import * as minis from './minis.js';

const at = new THREE.Object3D();

export class SkillArt {
  #minis;
  #flames;

  /** @param {{scene: THREE.Scene, picture: THREE.Texture}} on `picture`: what the small marbles are made of */
  constructor({ scene, picture }) {
    const glass = new THREE.MeshStandardMaterial({ map: picture, roughness: 0.3 });
    this.#minis = new THREE.InstancedMesh(new THREE.SphereGeometry(minis.RADIUS, 18, 12), glass, minis.MOST);
    this.#minis.castShadow = true;
    const cone = new THREE.ConeGeometry(0.42, 1.1, 7).translate(0, 0.5, 0);
    this.#flames = new THREE.InstancedMesh(cone, new THREE.MeshBasicMaterial({ color: '#ff7a1a' }), fires.MOST);
    for (const mesh of [this.#minis, this.#flames]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
    }
  }

  draw(time) {
    place(this.#minis, minis.views(), m => {
      at.position.set(m.x, m.y, m.z);
      at.quaternion.copy(m.q);
      at.scale.setScalar(1);
    });
    place(this.#flames, fires.views(), f => {
      const size = clamp((f.life - f.t) * 3, 0.01, 1) * Math.min(1, f.t * 12 + 0.2) * (0.8 + 0.12 * skill.fire);
      const waver = Math.sin(time * 17 + f.p) * 0.16;
      at.position.set(f.x, f.y, f.z);
      at.rotation.set(waver, f.p, waver);
      at.scale.set(size * (1 - waver), size * (1 + waver * 1.6), size * (1 - waver));
    });
  }
}

function place(mesh, list, pose) {
  mesh.count = list.length;
  list.forEach((item, i) => {
    pose(item);
    at.updateMatrix();
    mesh.setMatrixAt(i, at.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
}
