// The helmet of an armoured enemy: a picture that turns with its owner, or a steel cap without it.
import * as THREE from 'three';
import { isShooter } from '../kinds/index.js';
import { HIT } from '../tints.js';
import { Bodies, merged } from './plain-bodies.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** How the body is drawn: `tall` in metres, `up` off the floor, leaning by `turn`, seen from side `view` (see sprites.js), `s` its size now, `tint` as for a sheet. @typedef {{tall: number, up: number, turn: number, view: number, s: number, tint: [THREE.Color | null, number]}} Body */

/** Per body: how far up it sits, how wide it is, and how far forward in a side view. All in body heights. */
const FIT = {
  turret: [0.8, 0.52, 0],
  // the crowd: ordinary, big
  imp: [
    [0.79, 0.64, 0.06],
    [0.8, 0.5, 0],
  ],
  bones: [
    [0.79, 0.64, -0.04],
    [0.79, 0.53, -0.02],
  ],
  slime: [
    [0.7, 0.6, 0],
    [0.7, 0.6, 0],
  ],
  miner: [
    [0.7, 0.55, 0.04],
    [0.78, 0.4, 0.04],
  ],
};
const STEEL = new THREE.Color('#aab4c8');
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);

/** @param {Pick<Enemy, 'kind' | 'big' | 'body'>} e */
export function fitOf(e) {
  if (e.kind === 'turret') return FIT.turret;
  return FIT[e.body ?? 'imp'][e.big ? 1 : 0];
}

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

  /** @param {import('../../sprites.js').SpriteSheet} sheet @param {Enemy} e @param {Body} body @param {THREE.Quaternion} facing the camera */
  addPicture(sheet, e, { tall, up, turn, view, tint }, facing) {
    const [rise, girth, forward] = fitOf(e);
    const side = view === 1 ? 1 : view === 3 ? -1 : 0;
    const at = this.#middle(e, up, tall, facing);
    this.#offset.set(side * forward * tall, (rise - 0.5) * tall, 0.12);
    at.add(this.#offset.applyAxisAngle(Z, turn).applyQuaternion(facing));
    sheet.pin(view, 0, at, girth * tall, girth * tall, facing, turn, ...tint);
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
