// The way down: shut doors over the hole, and the shaft of light over the open one in the arena behind the gate.
import * as THREE from 'three';
import { exitPit, isDen, isExitOpen } from '../world/level.js';
import { fade } from './gradients.js';

function newLight() {
  const map = fade(64, [
    [0, 'rgba(255,196,90,0)'],
    [1, 'rgba(255,196,90,.6)'],
  ]);
  const look = { map, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
  const shape = new THREE.CylinderGeometry(2.5, 1.9, 11, 24, 1, true).translate(0, 5.5, 0);
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial(look));
  mesh.position.set(0, -0.4, 0);
  mesh.visible = false;
  return mesh;
}

export class Hatch {
  #assets;
  #lid = new THREE.Mesh(
    new THREE.CylinderGeometry(2.75, 2.75, 0.12, 4, 1).rotateY(Math.PI / 4),
    new THREE.MeshLambertMaterial({ color: '#1f1a45' }),
  );
  #light = newLight();

  /** @param {{scene: THREE.Scene, assets: any}} shown */
  constructor({ scene, assets }) {
    this.#assets = assets;
    this.#lid.visible = false;
    scene.add(this.#lid, this.#light);
  }

  /** The painted doors, lit a little by themselves so they show in the dark. */
  #dress() {
    const map = this.#assets.texture('prop.hatch');
    if (!map || this.#lid.children.length) return;
    const look = { map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25 };
    const picture = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial(look),
    );
    picture.position.y = 0.08;
    this.#lid.add(picture);
  }

  /** Lay the doors over this level's hole, if it has one. */
  place() {
    this.#dress();
    const hole = exitPit();
    this.#lid.visible = !!hole && !isExitOpen();
    this.#lid.material.color.set(isDen() ? '#a9a0c8' : '#1f1a45');
    if (hole) this.#lid.position.set((hole.x0 + hole.x1) / 2, hole.y, (hole.z0 + hole.z1) / 2);
  }

  get meshes() {
    return { lid: this.#lid, light: this.#light };
  }

  open() {
    this.#lid.visible = false;
  }
  shut() {
    this.#lid.visible = true;
  }
  get isShut() {
    return this.#lid.visible;
  }

  /** @param {number} time @param {boolean} isLit */
  draw(time, isLit) {
    this.#light.visible = isLit;
    this.#light.material.opacity = 0.8 + 0.2 * Math.sin(time * 5);
  }
}
