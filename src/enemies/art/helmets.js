// The steel cap of an armoured enemy, for as long as the picture of it in armour hasn't loaded.
import * as THREE from 'three';
import { isShooter } from '../kinds/index.js';
import { HIT } from '../tints.js';
import { Bodies, merged } from './plain-bodies.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** How the body is drawn: `tall` in metres, `up` off the floor, leaning by `turn`, `s` its size now. @typedef {{tall: number, up: number, turn: number, s: number}} Body */

const STEEL = new THREE.Color('#aab4c8');
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);

const cap = () =>
  merged([
    [new THREE.SphereGeometry(0.5, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1, 1.05, 1).translate(0, 0.46, 0), 1],
    [new THREE.ConeGeometry(0.1, 0.3, 6).translate(0, 1.08, 0), 1],
  ]); // prettier-ignore

export class Helmets {
  #caps;
  #at = new THREE.Object3D();
  #offset = new THREE.Vector3();
  #turn = new THREE.Quaternion();

  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.#caps = new Bodies(scene, cap(), 200);
    /** @type {THREE.MeshLambertMaterial} */ (this.#caps.mesh.material).emissive.set('#565a6e');
  }

  get mesh() {
    return this.#caps.mesh;
  }
  begin() {
    this.#caps.begin();
  }
  end() {
    this.#caps.end();
  }

  /** A cap on the brow of a painted enemy, clear of the eyes. @param {Enemy} e @param {Body} body @param {THREE.Quaternion} facing */
  addCap(e, { tall, up, turn, s }, facing) {
    const brow = (e.big ? 0.3 : isShooter(e) ? 0.24 : 0.36) * tall;
    const at = this.#middle(e, up, tall, facing);
    at.addScaledVector(this.#offset.set(-Math.sin(turn), Math.cos(turn), 0).applyQuaternion(facing), brow);
    this.#at.quaternion
      .copy(facing)
      .multiply(this.#turn.setFromAxisAngle(Z, turn))
      .multiply(this.#turn.setFromAxisAngle(X, 0.55));
    this.#at.scale.setScalar(0.8 * s);
    this.#at.translateY(-0.42 * s);
    this.#at.updateMatrix();
    this.capAt(e, this.#at.matrix);
  }

  /** A cap where the plain body is. @param {Enemy} e @param {THREE.Matrix4} matrix */
  capAt(e, matrix) {
    this.#caps.add(matrix, e.flash > 0 ? HIT : STEEL);
  }

  /** The middle of the picture. */
  #middle(e, up, tall, facing) {
    this.#offset.set(0, 1, 0).applyQuaternion(facing);
    return this.#at.position.set(e.x, e.y + up, e.z).addScaledVector(this.#offset, tall / 2);
  }
}
