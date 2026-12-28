// The small bar over an enemy that is hurt.
import * as THREE from 'three';

const MOST = 200;
const RIM = 1.16; // the dark part's width, against the red one's when full

function strip(scene, color, height, order) {
  const shape = new THREE.PlaneGeometry(1, height).translate(0.5, 0, order * 0.02); // grows from its left end
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ color, depthTest: false }), MOST);
  mesh.renderOrder = 5 + order;
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

/** Widths of the red part and of the dark one behind it, metres. @param {{s: number, hp: number, mhp: number}} e */
export function widths({ s, hp, mhp }) {
  const full = 0.9 * Math.sqrt(s);
  return { full, red: full * Math.max(0.05, hp / mhp), dark: full * RIM };
}

export class HealthBars {
  #dark;
  #red;
  #at = new THREE.Object3D();

  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.#dark = strip(scene, '#1f1a45', 0.22, 0);
    this.#red = strip(scene, '#f0364f', 0.12, 1);
    this.#at.rotation.set(0, Math.PI / 4, 0); // flat to the camera, which never turns
  }

  begin() {
    this.#dark.count = this.#red.count = 0;
  }

  /** @param {import('../../../types/enemies').Enemy} e @param {number} y */
  add(e, y) {
    if (e.mode || e.gone || e.hp >= e.mhp - 0.01 || this.#red.count >= MOST) return;
    const { full, red, dark } = widths(e);
    this.#put(this.#dark, e, y, -dark / 2, dark);
    this.#put(this.#red, e, y, -full / 2, red);
  }

  /** `from`: where its left end is on screen, metres from the middle. */
  #put(mesh, { x, z }, y, from, width) {
    this.#at.position.set(x + from * Math.SQRT1_2, y, z - from * Math.SQRT1_2);
    this.#at.scale.set(width, 1, 1);
    this.#at.updateMatrix();
    mesh.setMatrixAt(mesh.count++, this.#at.matrix);
  }

  end() {
    this.#dark.instanceMatrix.needsUpdate = this.#red.instanceMatrix.needsUpdate = true;
  }
}
